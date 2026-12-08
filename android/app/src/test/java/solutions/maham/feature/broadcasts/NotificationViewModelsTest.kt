package solutions.maham.feature.broadcasts

import androidx.compose.foundation.text.input.clearText
import androidx.compose.runtime.snapshots.Snapshot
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
import solutions.maham.core.broadcast.NotificationChanges
import solutions.maham.core.broadcast.SentNotification
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.model.RoleTemplate
import solutions.maham.core.model.User
import solutions.maham.core.policy.PolicyTextError
import solutions.maham.core.settings.AppLanguage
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
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

private val company: User = testUser(AccountType.COMPANY)
private val role: User = company.copy(accountType = AccountType.COMPANY_ROLE)

private val drill = SentNotification(id = "n-1", targetType = "company", title = "Fire drill")
private val parade = SentNotification(id = "n-2", targetType = "site", title = "Parade")

@OptIn(ExperimentalCoroutinesApi::class)
class NotificationListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedBroadcastRepository().apply { notificationRows = listOf(drill, parade) }
    private val changes = NotificationChanges()
    private val messenger = AppMessenger()

    private suspend fun viewModel(user: User = company, vararg permissions: Permission) =
        NotificationListViewModel(server, changes, signedInSession(user, *permissions), messenger)

    @Test
    fun `the company lists and searches its notifications and opens the form`() = runTest {
        val viewModel = viewModel()

        assertEquals(listOf(drill, parade), viewModel.state.value.list.items)
        assertTrue(viewModel.state.value.canSend)
        viewModel.search.type(" drill ")
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
        assertEquals(" drill ", server.searches.last())
        viewModel.add()
        assertEquals(NotificationListEvent.OpenForm, viewModel.events.first())
        viewModel.showDetails(parade)
        assertEquals(parade, viewModel.state.value.shown)
        viewModel.dismissDetails()
        assertNull(viewModel.state.value.shown)

        val reads = server.calls.count { it == "notifications(1)" }
        changes.markChanged()
        assertEquals(reads + 1, server.calls.count { it == "notifications(1)" })
    }

    @Test
    fun `a role reads with the list key and sends with the add key too`() = runTest {
        val reader = viewModel(role, Permission.COMPANY_SEND_NOTIFICATION_LIST)
        assertTrue(reader.state.value.canView)
        assertFalse(reader.state.value.canSend)
        reader.askResend(drill)
        assertNull(reader.state.value.resendQuestion)

        assertTrue(viewModel(role, Permission.COMPANY_SEND_NOTIFICATION_LIST, Permission.COMPANY_SEND_NOTIFICATION_ADD).state.value.canSend)
        server.calls.clear()
        assertFalse(viewModel(role, Permission.COMPANY_SEND_NOTIFICATION_ADD).state.value.canView)
        assertTrue(server.calls.isEmpty())
    }

    @Test
    fun `resending asks first and reads the list again`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.askResend(drill)
        assertEquals(drill, viewModel.state.value.resendQuestion)
        viewModel.dismissResend()
        assertNull(viewModel.state.value.resendQuestion)

        server.changeFailure = httpFailure(404, "Notification not found")
        viewModel.askResend(drill)
        viewModel.confirmResend()
        assertEquals(MessageKind.ERROR, shown.last().kind)

        server.changeFailure = null
        val reads = server.calls.count { it == "notifications(1)" }
        viewModel.askResend(drill)
        viewModel.confirmResend()
        assertEquals(AppMessage(uiText(R.string.notification_resent_successfully), MessageKind.SUCCESS), shown.last())
        assertEquals(reads + 1, server.calls.count { it == "notifications(1)" })
        assertNull(viewModel.state.value.resendQuestion)
    }
}

class NotificationFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedBroadcastRepository().apply {
        roleRows = { listOf(RoleTemplate(id = "r-1", roleName = "Guard", roleCode = "guard"), RoleTemplate(id = "r-2", roleName = "Driver")) }
        siteRows = { listOf(BroadcastOption("s-1", "Gate", "gate@example.com")) }
        supervisorRows = { listOf(BroadcastOption("sv-1", "Sara")) }
    }
    private val changes = NotificationChanges()
    private val messenger = AppMessenger()

    private suspend fun viewModel(user: User = company, vararg permissions: Permission) =
        NotificationFormViewModel(server, changes, signedInSession(user, *permissions), messenger).also { Snapshot.sendApplyNotifications() }

    private fun NotificationFormViewModel.fillEveryLanguage() {
        AppLanguage.entries.forEach { language ->
            titles.getValue(language).type(" Fire drill ")
            descriptions.getValue(language).type("Meet at the main gate")
        }
    }

    @Test
    fun `roles load first and are sent by their code, else their id`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        assertEquals(listOf("roles"), server.calls)
        assertEquals(listOf(BroadcastChoice("r-1", "Guard"), BroadcastChoice("r-2", "Driver")), viewModel.state.value.audience.choices)
        viewModel.fillEveryLanguage()
        assertFalse(viewModel.state.value.canSend)

        viewModel.openPicker()
        viewModel.togglePickAll()
        viewModel.applyPick()
        assertEquals("Guard, Driver", viewModel.state.value.audience.summary)
        assertTrue(viewModel.state.value.canSend)
        viewModel.send()

        val sent = server.sentNotifications.single()
        assertEquals(BroadcastRecipients(BroadcastTarget.COMPANY, roleCodes = listOf("guard", "r-2")), sent.recipients)
        assertEquals("Fire drill", sent.titles[AppLanguage.URDU])
        assertEquals(AppMessage(uiText(R.string.notification_sent_successfully), MessageKind.SUCCESS), shown.last())
        assertEquals(NotificationFormEvent.Sent, viewModel.events.first())
        assertEquals(1, changes.version.value)
    }

    @Test
    fun `each audience loads its people once, and changing it clears the chosen sites`() = runTest {
        val viewModel = viewModel()

        viewModel.openTargets()
        assertTrue(viewModel.state.value.audience.isPickingTarget)
        viewModel.chooseTarget(BroadcastTarget.SITE_MANAGEMENT)
        assertFalse(viewModel.state.value.audience.isPickingTarget)
        assertEquals(listOf(BroadcastChoice("s-1", "gate@example.com")), viewModel.state.value.audience.choices)
        viewModel.openPicker()
        viewModel.togglePick("s-1")
        viewModel.applyPick()
        assertEquals(listOf("s-1"), viewModel.state.value.audience.selectedIds)

        viewModel.chooseTarget(BroadcastTarget.SITE_SUPERVISOR)
        assertTrue(viewModel.state.value.audience.selectedIds.isEmpty())
        viewModel.chooseTarget(BroadcastTarget.SITE_MANAGEMENT)
        assertTrue(viewModel.state.value.audience.selectedIds.isEmpty())
        assertEquals(1, server.calls.count { it == "sites" })

        viewModel.chooseTarget(BroadcastTarget.COMPANY)
        assertEquals(1, server.calls.count { it == "roles" })
    }

    @Test
    fun `a failed load is asked again when the picker opens`() = runTest {
        var fails = true
        server.employeeRows = { if (fails) throw httpFailure(500) else listOf(BroadcastOption("g-1", "Ali", "")) }
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.chooseTarget(BroadcastTarget.EMPLOYEE)
        assertEquals(MessageKind.ERROR, shown.last().kind)
        assertTrue(viewModel.state.value.audience.choices.isEmpty())
        fails = false
        viewModel.openPicker()
        assertEquals(listOf(BroadcastChoice("g-1", "Ali")), viewModel.state.value.audience.pick?.let { viewModel.state.value.audience.choices })
        viewModel.togglePick("g-1")
        viewModel.applyPick()
        assertEquals(listOf("g-1"), viewModel.state.value.audience.selectedIds)
    }

    @Test
    fun `each language is checked once typed, and a refused send keeps the form`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.titles.getValue(AppLanguage.ARABIC).type("قصير")
        assertEquals(PolicyTextError.TOO_SHORT, viewModel.state.value.titleErrors[AppLanguage.ARABIC]?.error)
        assertTrue(viewModel.state.value.hasError(AppLanguage.ARABIC))
        assertFalse(viewModel.state.value.hasError(AppLanguage.ENGLISH))
        viewModel.selectLanguage(AppLanguage.ARABIC)
        assertEquals(AppLanguage.ARABIC, viewModel.state.value.language)

        viewModel.fillEveryLanguage()
        viewModel.openPicker()
        viewModel.togglePick("r-1")
        viewModel.applyPick()
        server.changeFailure = httpFailure(400, "No recipients")
        viewModel.send()
        assertEquals(MessageKind.ERROR, shown.last().kind)
        assertFalse(viewModel.state.value.isSending)
        assertEquals(0, changes.version.value)
    }

    @Test
    fun `a tap on Send names the missing people and brings the first unfinished language on screen`() = runTest {
        val viewModel = viewModel()
        viewModel.fillEveryLanguage()
        viewModel.descriptions.getValue(AppLanguage.HINDI).clearText()
        Snapshot.sendApplyNotifications()
        assertFalse(viewModel.state.value.recipientsMissing)

        viewModel.showAllErrors()

        val state = viewModel.state.value
        assertTrue(state.recipientsMissing)
        assertEquals(AppLanguage.HINDI, state.language)
        assertEquals(setOf(AppLanguage.HINDI), state.descriptionErrors.keys)
        assertTrue(state.titleErrors.isEmpty())
        viewModel.send()
        assertTrue(server.sentNotifications.isEmpty())
    }

    @Test
    fun `the form needs only the add key`() = runTest {
        assertTrue(viewModel(role, Permission.COMPANY_SEND_NOTIFICATION_ADD).state.value.canUse)
        server.calls.clear()
        assertFalse(viewModel(role, Permission.COMPANY_SEND_NOTIFICATION_LIST).state.value.canUse)
        assertTrue(server.calls.isEmpty())
    }
}
