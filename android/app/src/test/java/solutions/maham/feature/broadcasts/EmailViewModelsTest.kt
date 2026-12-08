package solutions.maham.feature.broadcasts

import androidx.compose.runtime.snapshots.Snapshot
import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.broadcast.BroadcastChoice
import solutions.maham.core.broadcast.BroadcastOption
import solutions.maham.core.broadcast.BroadcastRecipients
import solutions.maham.core.broadcast.BroadcastTarget
import solutions.maham.core.broadcast.EmailAttachmentDraft
import solutions.maham.core.broadcast.EmailChanges
import solutions.maham.core.broadcast.SentEmail
import solutions.maham.core.broadcast.SentEmailQuery
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.model.RoleTemplate
import solutions.maham.core.model.User
import solutions.maham.core.policy.PolicyTextError
import solutions.maham.core.richtext.InlineStyle
import solutions.maham.core.richtext.RichText
import solutions.maham.core.richtext.StyleSpan
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.component.SEARCH_DELAY
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedBroadcastRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val company: User = testUser(AccountType.COMPANY).copy(attendanceTimezone = "Asia/Kuwait")
private val role: User = company.copy(accountType = AccountType.COMPANY_ROLE)

private val welcome = SentEmail(id = "e-1", targetType = "company", subject = "Welcome")
private val roster = SentEmail(id = "e-2", targetType = "site", subject = "Roster")

@OptIn(ExperimentalCoroutinesApi::class)
class EmailListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedBroadcastRepository().apply { emailRows = { listOf(welcome, roster) } }
    private val changes = EmailChanges()
    private val messenger = AppMessenger()

    // Late on 8 December in UTC is already 9 December in Kuwait.
    private val time = TestTime(Instant.parse("2026-12-08T22:30:00Z"))

    private suspend fun viewModel(user: User = company, vararg permissions: Permission) =
        EmailListViewModel(server, changes, signedInSession(user, *permissions), messenger, testMediaUrls, time)

    @Test
    fun `the company lists and searches its emails, sees an old site email as a supervisor one, and opens the form`() = runTest {
        val viewModel = viewModel()

        assertEquals(listOf(welcome, roster), viewModel.state.value.list.items)
        assertEquals(BroadcastTarget.SITE_SUPERVISOR, viewModel.state.value.list.items[1].target)
        assertTrue(viewModel.state.value.canSend)
        viewModel.search.type(" roster ")
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
        assertEquals(SentEmailQuery(search = "roster"), server.emailQueries.last())
        viewModel.add()
        assertEquals(EmailListEvent.OpenForm, viewModel.events.first())
        viewModel.showDetails(roster)
        assertEquals(roster, viewModel.state.value.shown)
        viewModel.dismissDetails()
        assertNull(viewModel.state.value.shown)

        val reads = server.calls.count { it == "emails(1)" }
        changes.markChanged()
        assertEquals(reads + 1, server.calls.count { it == "emails(1)" })
    }

    @Test
    fun `the filter reaches the list only on apply, and clearing it lists everything again`() = runTest {
        val viewModel = viewModel()

        viewModel.openFilter()
        val sheet = viewModel.state.value.filterSheet!!
        assertEquals(LocalDate.of(2026, 12, 9), sheet.latestDay)
        assertEquals(LocalDate.of(2021, 1, 1), sheet.earliestDay)
        assertFalse(sheet.canClear)
        viewModel.chooseTarget(BroadcastTarget.EMPLOYEE)
        viewModel.chooseFromDate(LocalDate.of(2026, 11, 1))
        viewModel.chooseToDate(LocalDate.of(2026, 11, 30))
        assertFalse(viewModel.state.value.filter.isApplied)
        viewModel.applyFilter()

        assertNull(viewModel.state.value.filterSheet)
        assertEquals(SentEmailQuery(target = BroadcastTarget.EMPLOYEE, fromDate = "2026-11-01", toDate = "2026-11-30"), server.emailQueries.last())
        viewModel.openFilter()
        assertTrue(viewModel.state.value.filterSheet!!.canClear)
        viewModel.dismissFilter()
        assertNull(viewModel.state.value.filterSheet)
        assertTrue(viewModel.state.value.filter.isApplied)

        viewModel.openFilter()
        viewModel.clearFilter()
        assertEquals(SentEmailQuery(), server.emailQueries.last())
        assertFalse(viewModel.state.value.filter.isApplied)
    }

    @Test
    fun `a role reads with the list key and sends with the add key too`() = runTest {
        val reader = viewModel(role, Permission.COMPANY_SEND_EMAIL_LIST)
        assertTrue(reader.state.value.canView)
        assertFalse(reader.state.value.canSend)

        assertTrue(viewModel(role, Permission.COMPANY_SEND_EMAIL_LIST, Permission.COMPANY_SEND_EMAIL_ADD).state.value.canSend)

        server.calls.clear()
        val sender = viewModel(role, Permission.COMPANY_SEND_EMAIL_ADD)
        assertFalse(sender.state.value.canView)
        assertTrue(server.calls.isEmpty())
    }

    @Test
    fun `a file of an email opens from the storage address`() = runTest {
        val viewModel = viewModel()
        assertEquals(testMediaUrls.url("send-email/a.pdf"), viewModel.fileUrl("send-email/a.pdf"))
        assertEquals("https://example.com/b.pdf", viewModel.fileUrl("https://example.com/b.pdf"))
    }
}

class EmailFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedBroadcastRepository().apply {
        roleRows = { listOf(RoleTemplate(id = "r-1", roleName = "Guard", roleCode = "guard"), RoleTemplate(id = "r-2", roleName = "Driver")) }
        siteRows = { listOf(BroadcastOption("s-1", "Gate", "gate@example.com")) }
        employeeRows = { listOf(BroadcastOption("g-1", "Ali", "ali@example.com")) }
    }
    private val uploads = ScriptedUploadRepository().apply { answer = { "send-email/stored.pdf" } }
    private val changes = EmailChanges()
    private val messenger = AppMessenger()

    private val schedule = LocalFile(path = "/cache/schedule.pdf", name = "schedule.pdf", mimeType = "application/pdf", size = 2_048)

    private suspend fun viewModel(user: User = company, vararg permissions: Permission) =
        EmailFormViewModel(server, uploads, changes, signedInSession(user, *permissions), messenger).also { Snapshot.sendApplyNotifications() }

    private fun EmailFormViewModel.fillEveryLanguage() {
        AppLanguage.entries.forEach { language ->
            subjects.getValue(language).type(" New roster ")
            descriptions.getValue(language).setDocument(RichText.of("Check the gate roster today", styles = listOf(StyleSpan(0, 5, InlineStyle.BOLD))))
        }
        Snapshot.sendApplyNotifications()
    }

    @Test
    fun `the files are stored first, then the email is sent with its subjects and formatted texts`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        assertEquals(listOf("roles"), server.calls)
        viewModel.fillEveryLanguage()
        viewModel.openPicker()
        viewModel.togglePick("r-1")
        viewModel.applyPick()
        viewModel.onFilesPicked(listOf(schedule))
        assertEquals(listOf(schedule), viewModel.state.value.files)
        assertTrue(viewModel.state.value.canSend)
        viewModel.send()

        assertEquals(listOf(ScriptedUploadRepository.Upload("schedule.pdf", "application/pdf", "send-email")), uploads.uploads)
        val sent = server.sentEmails.single()
        assertEquals(BroadcastRecipients(BroadcastTarget.COMPANY, roleCodes = listOf("guard")), sent.recipients)
        assertEquals("New roster", sent.subjects[AppLanguage.HINDI])
        assertEquals("<p><strong>Check</strong> the gate roster today</p>", sent.descriptions[AppLanguage.ENGLISH])
        assertEquals(listOf(EmailAttachmentDraft("send-email/stored.pdf", "schedule.pdf", "application/pdf", 2_048)), sent.attachments)
        assertEquals(AppMessage(uiText(R.string.email_sent_successfully), MessageKind.SUCCESS), shown.last())
        assertEquals(EmailFormEvent.Sent, viewModel.events.first())
        assertEquals(1, changes.version.value)
    }

    @Test
    fun `the email form offers every employee and every site by name`() = runTest {
        val viewModel = viewModel()

        viewModel.chooseTarget(BroadcastTarget.EMPLOYEE)
        assertEquals(listOf(BroadcastChoice("g-1", "Ali")), viewModel.state.value.audience.choices)
        assertTrue("employees" in server.calls)
        assertFalse("activeEmployees" in server.calls)
        viewModel.chooseTarget(BroadcastTarget.SITE_MANAGEMENT)
        assertEquals(listOf(BroadcastChoice("s-1", "Gate")), viewModel.state.value.audience.choices)
        assertEquals(BroadcastKind.EMAIL, viewModel.state.value.audience.kind)
    }

    @Test
    fun `the text is checked without its formats, and a failed upload sends nothing`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.descriptions.getValue(AppLanguage.URDU).setDocument(RichText.of("   short   ", styles = listOf(StyleSpan(3, 8, InlineStyle.BOLD))))
        Snapshot.sendApplyNotifications()
        assertEquals(PolicyTextError.TOO_SHORT, viewModel.state.value.descriptionErrors[AppLanguage.URDU]?.error)
        assertTrue(viewModel.state.value.hasError(AppLanguage.URDU))
        assertFalse(viewModel.state.value.hasError(AppLanguage.ENGLISH))

        viewModel.fillEveryLanguage()
        viewModel.openPicker()
        viewModel.togglePickAll()
        viewModel.applyPick()
        viewModel.onFilesPicked(listOf(schedule))
        uploads.answer = { throw httpFailure(500) }
        viewModel.send()

        assertTrue(server.sentEmails.isEmpty())
        assertEquals(MessageKind.ERROR, shown.last().kind)
        assertFalse(viewModel.state.value.isSending)
        assertEquals(0, changes.version.value)
    }

    @Test
    fun `a tap on Send on an empty form shows every language's messages, starting with the first, and the people`() = runTest {
        val viewModel = viewModel()
        viewModel.selectLanguage(AppLanguage.URDU)

        viewModel.showAllErrors()

        val state = viewModel.state.value
        assertTrue(state.recipientsMissing)
        assertEquals(AppLanguage.entries.first(), state.language)
        assertEquals(AppLanguage.entries.toSet(), state.subjectErrors.keys)
        assertEquals(AppLanguage.entries.toSet(), state.descriptionErrors.keys)
        assertEquals(PolicyTextError.REQUIRED, state.subjectErrors[AppLanguage.URDU]?.error)
        viewModel.send()
        assertTrue(server.sentEmails.isEmpty())
    }

    @Test
    fun `the form takes up to six pictures and documents`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.onFilesPicked(listOf(schedule.copy(name = "clip.mp4", path = "/cache/clip.mp4", mimeType = "video/mp4")))
        assertTrue(viewModel.state.value.files.isEmpty())
        assertEquals(AppMessage(uiText(R.string.files_unsupported_type_desc), MessageKind.ERROR), shown.last())

        viewModel.onFilesPicked((1..7).map { schedule.copy(path = "/cache/$it.pdf", name = "$it.pdf") })
        assertEquals(6, viewModel.state.value.files.size)
        assertEquals(AppMessage(uiText(R.string.file_count_limit, 6), MessageKind.ERROR), shown.last())
        assertFalse(viewModel.state.value.canAddFiles)
        viewModel.addFiles()
        assertFalse(viewModel.state.value.choosingFileSource)

        viewModel.removeFile(viewModel.state.value.files.first())
        viewModel.addFiles()
        assertTrue(viewModel.state.value.choosingFileSource)
        viewModel.closeFileSource()
        assertFalse(viewModel.state.value.choosingFileSource)
    }

    @Test
    fun `the form needs only the add key`() = runTest {
        assertTrue(viewModel(role, Permission.COMPANY_SEND_EMAIL_ADD).state.value.canUse)
        server.calls.clear()
        assertFalse(viewModel(role, Permission.COMPANY_SEND_EMAIL_LIST).state.value.canUse)
        assertTrue(server.calls.isEmpty())
    }
}
