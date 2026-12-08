package solutions.maham.feature.selfie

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
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.CheckedInGuard
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SelfieExistingAction
import solutions.maham.core.model.SelfieReminderActions
import solutions.maham.core.model.SelfieRequest
import solutions.maham.core.model.SelfieShiftContext
import solutions.maham.core.model.SiteOption
import solutions.maham.core.model.User
import solutions.maham.core.selfie.ApprovalActionLabel
import solutions.maham.core.selfie.ApprovalStep
import solutions.maham.core.selfie.RevokeAttendanceAction
import solutions.maham.core.selfie.SelfieListType
import solutions.maham.core.selfie.SelfieReminderRecords
import solutions.maham.core.selfie.SelfieRequestStatus
import solutions.maham.core.selfie.SelfieReviewAction
import solutions.maham.core.selfie.SelfieReviewBody
import solutions.maham.core.selfie.SelfieSendBody
import solutions.maham.core.selfie.SelfieSendTarget
import solutions.maham.core.session.SessionManager
import solutions.maham.core.task.RevokeReasonError
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.navigation.MissedSelfieActionsRoute
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.ScriptedDashboardRepository
import solutions.maham.testing.ScriptedLookupRepository
import solutions.maham.testing.ScriptedSelfieReminderRepository
import solutions.maham.testing.ScriptedTaskRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val NOW = Instant.parse("2026-12-02T10:00:00Z")

private fun selfieUser(type: AccountType): User = testUser(type).copy(attendanceTimezone = "Asia/Kuwait")

private fun missed(id: String, site: ApprovalStep = ApprovalStep.APPROVED) = SelfieRequest(
    id = id,
    status = SelfieRequestStatus.MISSED.value,
    siteStatus = site.value,
    companyStatus = ApprovalStep.PENDING.value,
    guardReason = "Phone died",
)

private fun finalRejection(id: String) = SelfieRequest(
    id = id,
    status = SelfieRequestStatus.RESOLVED.value,
    reviewDecision = 2,
    reviewAction = SelfieReviewAction.ABSENT.value,
    isDayFinalAttendanceAction = true,
    hasPreviousDayFinalAction = true,
    previousDayFinalRejectionActionType = 2,
)

@OptIn(ExperimentalCoroutinesApi::class)
class SelfieRequestsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedSelfieReminderRepository()
    private val lookups = ScriptedLookupRepository(sites = listOf(SiteOption(id = "s-1", name = "North")))
    private val penalties = ScriptedTaskRepository()
    private val records = SelfieReminderRecords()
    private val messenger = AppMessenger()
    private val dashboard = ScriptedDashboardRepository()
    private val files = FakeExportFileStore()

    private suspend fun viewModel(
        type: AccountType = AccountType.COMPANY,
        vararg permissions: Permission,
        route: MissedSelfieActionsRoute = MissedSelfieActionsRoute(),
        signedIn: SessionManager? = null,
    ): SelfieRequestsViewModel {
        val session = signedIn ?: signedInSession(selfieUser(type), *permissions)
        return SelfieRequestsViewModel(
            route,
            server, lookups, penalties, records, session, pendingCountsOf(session, dashboard), TestTime(NOW), testMediaUrls, messenger, files,
        )
    }

    @Test
    fun `the list opens on Missed and follows the tabs`() = runTest {
        val viewModel = viewModel()
        assertEquals(SelfieListType.MISSED, server.queries.single().listType)

        viewModel.selectListType(SelfieListType.RESOLVED)
        assertEquals(SelfieListType.RESOLVED, server.queries.last().listType)
        viewModel.selectListType(SelfieListType.RESOLVED)
        assertEquals(2, server.queries.size)
    }

    @Test
    fun `a company role needs missed_selfie_list, and sending its own key`() = runTest {
        val blind = viewModel(AccountType.COMPANY_ROLE)
        assertFalse(blind.state.value.rights.canView)
        assertTrue(server.queries.isEmpty())

        val reader = viewModel(AccountType.COMPANY_ROLE, Permission.MISSED_SELFIE_LIST)
        reader.openSend()
        assertNull(reader.send.sheet.value)
    }

    @Test
    fun `the search goes in lower case, and the export is narrowed as the tab`() = runTest {
        val viewModel = viewModel()

        viewModel.search.type(" OMAR ")
        advanceTimeBy(600)
        runCurrent()
        viewModel.export(ExportFormat.PDF)

        assertEquals("omar", server.queries.last().search)
        assertTrue(files.saved.single().file.name.startsWith("missed-selfie-actions-"))
    }

    @Test
    fun `the company's filter loads its sites once`() = runTest {
        val viewModel = viewModel()

        viewModel.openFilter()
        assertEquals(listOf("s-1"), viewModel.state.value.filterSheet!!.sites!!.map { it.id })
        viewModel.chooseSite(SiteOption(id = "s-1", name = "North"))
        viewModel.applyFilter()
        viewModel.openFilter()

        assertEquals("s-1", server.queries.last().filter.site?.id)
        assertEquals(1, lookups.calls.size)

        val supervisor = viewModel(AccountType.SITE_SUPERVISOR)
        supervisor.openFilter()
        assertFalse(supervisor.state.value.filterSheet!!.showsSites)
    }

    @Test
    fun `opened from a count it shows every missed selfie, without the site used last`() = runTest {
        val session = signedInSession(selfieUser(AccountType.COMPANY))
        val general = viewModel(signedIn = session)
        general.openFilter()
        general.chooseSite(SiteOption(id = "s-1", name = "North"))
        general.applyFilter()

        viewModel(route = MissedSelfieActionsRoute(pending = true), signedIn = session)
        assertEquals(SelfieListType.MISSED, server.queries.last().listType)
        assertNull(server.queries.last().filter.site)

        viewModel(signedIn = session)
        assertEquals("s-1", server.queries.last().filter.site?.id)
    }

    @Test
    fun `an approval needs a reason of five characters`() = runTest {
        server.rows = { listOf(missed("r-1")) }
        val shown = record(messenger)
        val viewModel = viewModel()
        val row = viewModel.state.value.list.items.single()

        viewModel.approve(row)
        viewModel.review.notes.type("ok")
        viewModel.review.submit()
        assertTrue(viewModel.review.dialog.value!!.showsErrors)
        assertTrue(server.reviews.isEmpty())

        viewModel.review.notes.type("Was on patrol")
        viewModel.review.submit()

        assertEquals("r-1" to SelfieReviewBody.approve("Was on patrol"), server.reviews.single())
        assertNull(viewModel.review.dialog.value)
        assertEquals(uiText(R.string.selfie_reminder_reviewed_successfully), shown.last().text)
        // The list loads again, and the badges with it.
        assertEquals(2, server.queries.size)
        assertEquals(1, dashboard.calls)
    }

    @Test
    fun `a rejection with a penalty needs the option and the amount`() = runTest {
        server.rows = { listOf(missed("r-1")) }
        penalties.options = listOf(PenaltyOption(id = "o-1", name = "Late", amount = 5.0))
        val shown = record(messenger)
        val viewModel = viewModel()

        viewModel.reject(viewModel.state.value.list.items.single())
        viewModel.review.notes.type("Not on site")
        viewModel.review.chooseAction(SelfieReviewAction.PENALTY)
        assertEquals(listOf("o-1"), viewModel.review.dialog.value!!.options.map { it.id })
        viewModel.review.submit()
        assertEquals(uiText(R.string.selfie_reminder_penalty_option_required), shown.last().text)

        viewModel.review.chooseOption(penalties.options.single())
        assertEquals("5.00", viewModel.review.amount.text.toString())
        viewModel.review.amount.type("0")
        viewModel.review.submit()
        assertEquals(uiText(R.string.selfie_reminder_penalty_amount_required), shown.last().text)

        viewModel.review.amount.type("7.5")
        viewModel.review.submit()

        assertEquals(
            SelfieReviewBody(decision = 2, reviewAction = 3, reviewNotes = "Not on site", penaltyOptionId = "o-1", penaltyAmount = 7.5),
            server.reviews.single().second,
        )
    }

    @Test
    fun `a rejection offers the last reasons typed, and an approval offers none`() = runTest {
        server.rows = { listOf(missed("r-1")) }
        val viewModel = viewModel()
        val row = viewModel.state.value.list.items.single()

        viewModel.reject(row)
        viewModel.review.notes.type("Not on site")
        viewModel.review.submit()
        viewModel.reject(row)
        assertEquals(listOf("Not on site"), viewModel.review.dialog.value!!.recentReasons)

        viewModel.review.dismiss()
        viewModel.approve(row)
        assertTrue(viewModel.review.dialog.value!!.recentReasons.isEmpty())
    }

    @Test
    fun `review is offered only where the rules allow it`() = runTest {
        server.rows = { listOf(missed("r-1", site = ApprovalStep.PENDING)) }
        val company = viewModel()
        company.approve(company.state.value.list.items.single())
        assertNull(company.review.dialog.value)

        val supervisor = viewModel(AccountType.SITE_SUPERVISOR)
        supervisor.reject(supervisor.state.value.list.items.single())
        assertFalse(supervisor.review.dialog.value!!.approve)
    }

    @Test
    fun `a refused review keeps the sheet open with the server's words`() = runTest {
        server.rows = { listOf(missed("r-1")) }
        server.changeFailure = httpFailure(400, "Already resolved")
        val shown = record(messenger)
        val viewModel = viewModel()

        viewModel.reject(viewModel.state.value.list.items.single())
        viewModel.review.notes.type("Not on site")
        viewModel.review.submit()

        assertEquals(uiText("Already resolved"), shown.last().text)
        assertFalse(viewModel.review.dialog.value!!.isWorking)
    }

    @Test
    fun `a rejection that decides the day is revoked with a Latin reason and a choice`() = runTest {
        server.rows = { listOf(finalRejection("r-1")) }
        val viewModel = viewModel()
        viewModel.selectListType(SelfieListType.RESOLVED)
        val row = viewModel.state.value.list.items.single()

        viewModel.askToRevoke(row)
        val dialog = viewModel.revoke.dialog.value!!
        assertFalse(dialog.choices.approveOnly)
        assertNull(dialog.chosen)
        assertEquals(ApprovalActionLabel.HalfDay, dialog.choices.previousAction)

        viewModel.revoke.reason.type("١٢٣")
        viewModel.revoke.confirm()
        assertEquals(RevokeReasonError.NO_LATIN_LETTER, viewModel.revoke.dialog.value!!.reasonError)
        assertTrue(viewModel.revoke.dialog.value!!.attendanceMissing)

        viewModel.revoke.reason.type("Wrong guard")
        viewModel.revoke.choose(RevokeAttendanceAction.KEEP_PREVIOUS)
        viewModel.revoke.confirm()

        assertEquals(Triple("r-1", "Wrong guard", RevokeAttendanceAction.KEEP_PREVIOUS), server.revokes.single())
        assertNull(viewModel.revoke.dialog.value)
    }

    @Test
    fun `revoking needs the company or penalty_review`() = runTest {
        server.rows = { listOf(finalRejection("r-1")) }
        val role = viewModel(AccountType.COMPANY_ROLE, Permission.MISSED_SELFIE_LIST)
        role.selectListType(SelfieListType.RESOLVED)

        role.askToRevoke(role.state.value.list.items.single())

        assertNull(role.revoke.dialog.value)
    }

    @Test
    fun `a reminder to a group of employees goes as single employees, and the list shows the Sent tab`() = runTest {
        server.guards = listOf(CheckedInGuard(id = "g-1", name = "Omar"), CheckedInGuard(id = "g-2", name = "Sara"))
        val shown = record(messenger)
        val viewModel = viewModel()

        viewModel.openSend()
        assertEquals(2, viewModel.send.sheet.value!!.guards.size)
        viewModel.send.send()
        assertEquals(uiText(R.string.selfie_reminder_select_target), shown.last().text)

        viewModel.send.chooseTarget(SelfieSendTarget.GUARD_GROUP)
        viewModel.send.toggle("g-1")
        viewModel.send.toggle("g-2")
        viewModel.send.send()

        assertEquals(SelfieSendBody(targetType = 1, guardIds = listOf("g-1", "g-2")), server.sends.single())
        assertNull(viewModel.send.sheet.value)
        assertEquals(SelfieListType.SENT, viewModel.state.value.listType)
        assertEquals(SelfieListType.SENT, server.queries.last().listType)
        assertEquals(uiText(R.string.selfie_reminder_sent_successfully), shown.last().text)
    }

    @Test
    fun `a reminder to several sites loads the sites`() = runTest {
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR)

        viewModel.openSend()
        viewModel.send.chooseTarget(SelfieSendTarget.SITES)
        assertEquals(listOf("s-1"), viewModel.send.sheet.value!!.sites.map { it.id })
        viewModel.send.toggle("s-1")
        viewModel.send.send()

        assertEquals(SelfieSendBody(targetType = 4, siteIds = listOf("s-1")), server.sends.single())
    }

    @Test
    fun `a request opens its details, except on the Sent tab`() = runTest {
        server.rows = { listOf(missed("r-1")) }
        val viewModel = viewModel()

        viewModel.open(viewModel.state.value.list.items.single())
        assertEquals(SelfieRequestsEvent.OpenDetails("r-1"), viewModel.events.first())
        assertEquals("r-1", records.row("r-1")?.id)

        viewModel.selectListType(SelfieListType.SENT)
        viewModel.open(viewModel.state.value.list.items.single())
        records.markChanged()
        assertEquals(SelfieListType.SENT, server.queries.last().listType)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class SelfieRequestDetailsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedSelfieReminderRepository()
    private val records = SelfieReminderRecords()
    private val messenger = AppMessenger()
    private val dashboard = ScriptedDashboardRepository()

    private suspend fun viewModel(id: String, type: AccountType = AccountType.COMPANY): SelfieRequestDetailsViewModel {
        val session = signedInSession(selfieUser(type))
        return SelfieRequestDetailsViewModel(id, server, records, session, pendingCountsOf(session, dashboard), testMediaUrls, messenger)
    }

    @Test
    fun `the details load the decisions of the shift, and a revoke closes the screen`() = runTest {
        records.remember(finalRejection("r-1"))
        server.actions = {
            SelfieReminderActions(shiftContext = SelfieShiftContext(displayableExistingActions = listOf(SelfieExistingAction(requestNumber = 1, type = 1))))
        }
        val viewModel = viewModel("r-1")

        assertFalse(viewModel.state.value.isLoadingActions)
        assertEquals(1, viewModel.state.value.actions.existingActions.size)
        assertTrue(viewModel.state.value.canRevoke)

        viewModel.askToRevoke()
        viewModel.revoke.reason.type("Wrong guard")
        viewModel.revoke.choose(RevokeAttendanceAction.APPROVE)
        viewModel.revoke.confirm()

        assertEquals(SelfieRequestDetailsEvent.Close, viewModel.events.first())
        assertEquals(1, records.version.value)
        assertEquals(1, dashboard.calls)
    }

    @Test
    fun `a site supervisor never revokes, and an unknown request closes`() = runTest {
        records.remember(finalRejection("r-1"))
        assertFalse(viewModel("r-1", AccountType.SITE_SUPERVISOR).state.value.canRevoke)

        val gone = viewModel("r-unknown")
        assertEquals(SelfieRequestDetailsEvent.Close, gone.events.first())
        assertTrue(server.calls.none { it == "actions(r-unknown)" })
    }
}
