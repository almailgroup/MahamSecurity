package solutions.maham.feature.leave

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
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.leave.LeaveCategory
import solutions.maham.core.leave.LeaveDecision
import solutions.maham.core.leave.LeaveListScope
import solutions.maham.core.leave.LeaveRecords
import solutions.maham.core.leave.LeaveStatus
import solutions.maham.core.leave.LeaveStepStatus
import solutions.maham.core.leave.LeaveWorkforce
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.LeaveBalance
import solutions.maham.core.model.LeaveBalances
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.network.ApiException
import solutions.maham.core.session.SessionManager
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.LeaveListRoute
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.ScriptedDashboardRepository
import solutions.maham.testing.ScriptedLeaveRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testLeave
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val NOW = Instant.parse("2026-12-02T10:00:00Z")
private val TODAY: LocalDate = LocalDate.of(2026, 12, 2)

/** A user of [type] whose company keeps time in Kuwait. */
internal fun leaveUser(type: AccountType): User = testUser(type).copy(attendanceTimezone = "Asia/Kuwait")

@OptIn(ExperimentalCoroutinesApi::class)
class LeaveListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedLeaveRepository()
    private val records = LeaveRecords()
    private val messenger = AppMessenger()
    private val files = FakeExportFileStore()
    private val dashboard = ScriptedDashboardRepository()

    private suspend fun viewModel(
        type: AccountType = AccountType.COMPANY,
        vararg permissions: Permission,
        route: LeaveListRoute = LeaveListRoute(),
        signedIn: SessionManager? = null,
    ): LeaveListViewModel {
        val session: SessionManager = signedIn ?: signedInSession(leaveUser(type), *permissions)
        return LeaveListViewModel(route, server, records, session, pendingCountsOf(session, dashboard), TestTime(NOW), testMediaUrls, messenger, files)
    }

    @Test
    fun `a company lists its employees' leave and switches to the site supervisors'`() = runTest {
        dashboard.answer = { DashboardSummary(pendingLeaveRequests = 3, pendingLeaveRequestsSiteSupervisors = 1) }
        server.leaves = { listOf(testLeave("l-1", TODAY.plusDays(3))) }
        val viewModel = viewModel(route = LeaveListRoute(siteId = "site-1"))

        val state = viewModel.state.value
        assertTrue(state.showsWorkforceTabs)
        assertTrue(state.canAdd)
        assertEquals(3, state.counts?.pendingLeaveRequests)
        val query = server.queries.single()
        assertEquals(LeaveListScope.COMPANY, query.scope)
        assertEquals(LeaveWorkforce.EMPLOYEES, query.workforce)
        assertEquals("site-1", query.siteId)
        assertEquals(listOf("l-1"), state.list.items.map { it.id })

        viewModel.selectWorkforce(LeaveWorkforce.SITE_SUPERVISORS)

        assertEquals(LeaveWorkforce.SITE_SUPERVISORS, server.queries.last().workforce)
        // A leave on the site supervisors' tab shows the company's step only.
        assertTrue(viewModel.state.value.isSupervisorLeave(testLeave("l-2", TODAY)))
    }

    @Test
    fun `a company role needs leave_list to see the list, and more to add or open a leave`() = runTest {
        val blind = viewModel(AccountType.COMPANY_ROLE, Permission.LEAVE_ADD)
        assertFalse(blind.state.value.canView)
        assertTrue(server.calls.isEmpty())

        server.leaves = { listOf(testLeave("l-1", TODAY)) }
        val listOnly = viewModel(AccountType.COMPANY_ROLE, Permission.LEAVE_LIST)
        assertFalse(listOnly.state.value.canAdd)
        assertFalse(listOnly.state.value.canOpenDetails)
        // With the keys, opening a leave is offered.
        val viewer = viewModel(AccountType.COMPANY_ROLE, Permission.LEAVE_LIST, Permission.LEAVE_VIEW)
        viewer.open(viewer.state.value.list.items.single())
        assertEquals(LeaveListEvent.OpenDetails("l-1"), viewer.events.first())
    }

    @Test
    fun `a site supervisor lists the employees of their sites and applies for an employee`() = runTest {
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR)

        assertFalse(viewModel.state.value.showsWorkforceTabs)
        assertEquals(LeaveListScope.SITE, server.queries.single().scope)
        assertNull(server.queries.single().workforce)
        viewModel.add()
        assertEquals(LeaveListEvent.OpenForm(LeaveWorkforce.EMPLOYEES), viewModel.events.first())
    }

    @Test
    fun `the search is sent in lower case once the user stops typing`() = runTest {
        val viewModel = viewModel()

        viewModel.search.type("  Omar ")
        advanceTimeBy(600)
        runCurrent()

        assertEquals("omar", server.queries.last().search)
    }

    @Test
    fun `the filter is applied, kept in the export, and cleared`() = runTest {
        val shown = record(messenger)
        val viewModel = viewModel()

        viewModel.openFilter()
        viewModel.chooseStatus(LeaveStatus.CANCELLED)
        viewModel.chooseCategory(LeaveCategory.FLOATER)
        viewModel.chooseToDate(TODAY)
        viewModel.chooseFromDate(TODAY.plusDays(1))
        assertNull(viewModel.state.value.filterSheet?.draft?.toDate)
        viewModel.applyFilter()

        val filter = server.queries.last().filter
        assertEquals(LeaveStatus.CANCELLED, filter.status)
        assertEquals(LeaveCategory.FLOATER, filter.category)
        assertTrue(viewModel.state.value.filter.isApplied)

        viewModel.export(ExportFormat.PDF)
        assertEquals("export(PDF)", server.calls.last())
        assertEquals(filter, server.queries.last().filter)
        assertTrue(files.saved.single().file.name.startsWith("leave-list-"))
        assertEquals(MessageKind.SUCCESS, shown.single().kind)

        viewModel.clearFilter()
        assertFalse(server.queries.last().filter.isApplied)
    }

    @Test
    fun `Clear on a list that nothing matches takes out the filter and the search and loads the list once`() = runTest {
        val viewModel = viewModel()
        viewModel.openFilter()
        viewModel.chooseStatus(LeaveStatus.CANCELLED)
        viewModel.applyFilter()
        viewModel.search.type("nobody")
        advanceTimeBy(600)
        runCurrent()
        val asked = server.queries.size

        viewModel.clearFilterAndSearch()
        Snapshot.sendApplyNotifications()
        advanceTimeBy(600)
        runCurrent()

        assertFalse(viewModel.state.value.filter.isApplied)
        assertEquals("", viewModel.search.text.toString())
        assertEquals(asked + 1, server.queries.size)
        assertFalse(server.queries.last().filter.isApplied)
        assertNull(server.queries.last().search)
    }

    @Test
    fun `the filter is kept for the session, and a list opened for a site neither reads nor changes it`() = runTest {
        val session = signedInSession(leaveUser(AccountType.COMPANY))
        val general = viewModel(signedIn = session)
        general.openFilter()
        general.chooseStatus(LeaveStatus.CANCELLED)
        general.applyFilter()

        val forSite = viewModel(route = LeaveListRoute(siteId = "site-1"), signedIn = session)
        assertFalse(forSite.state.value.filter.isApplied)
        forSite.openFilter()
        forSite.chooseStatus(LeaveStatus.APPROVED)
        forSite.applyFilter()

        viewModel(signedIn = session)
        assertEquals(LeaveStatus.CANCELLED, server.queries.last().filter.status)

        general.clearFilter()
        viewModel(signedIn = session)
        assertFalse(server.queries.last().filter.isApplied)
    }

    @Test
    fun `a list opened from a count asks for pending leave, keeps the remembered filter, and Clear shows everything`() = runTest {
        val session = signedInSession(leaveUser(AccountType.COMPANY))
        val general = viewModel(signedIn = session)
        general.openFilter()
        general.chooseStatus(LeaveStatus.CANCELLED)
        general.applyFilter()

        val fromCount = viewModel(route = LeaveListRoute(pending = true), signedIn = session)
        assertEquals(LeaveStatus.PENDING, fromCount.state.value.filter.status)
        assertEquals(LeaveStatus.PENDING, server.queries.last().filter.status)

        fromCount.clearFilter()
        assertNull(server.queries.last().filter.status)

        viewModel(signedIn = session)
        assertEquals(LeaveStatus.CANCELLED, server.queries.last().filter.status)
    }

    @Test
    fun `approving changes the card, the counts and the other leave screens`() = runTest {
        server.leaves = { listOf(testLeave("l-1", TODAY.plusDays(3), site = LeaveStepStatus.APPROVED)) }
        val viewModel = viewModel()
        val countsBefore = dashboard.calls
        val version = records.version.value

        viewModel.askToApprove(viewModel.state.value.list.items.single())
        assertTrue(viewModel.state.value.confirmation is LeaveConfirmation.Approve)
        server.leaves = { listOf(testLeave("l-1", TODAY.plusDays(3), status = LeaveStatus.APPROVED, company = LeaveStepStatus.APPROVED)) }
        viewModel.confirm()

        assertEquals(Triple("l-1", LeaveDecision.APPROVE, null), server.decisions.single())
        assertNull(viewModel.state.value.confirmation)
        assertEquals(LeaveStatus.APPROVED.value, viewModel.state.value.list.items.single().status)
        assertEquals(countsBefore + 1, dashboard.calls)
        assertEquals(version + 1, records.version.value)
    }

    @Test
    fun `a rejection needs a reason, which is sent trimmed`() = runTest {
        server.leaves = { listOf(testLeave("l-1", TODAY.plusDays(3))) }
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR)

        viewModel.askToReject(viewModel.state.value.list.items.single())
        viewModel.confirm()
        assertTrue(viewModel.state.value.reasonMissing)
        assertTrue(server.decisions.isEmpty())

        viewModel.rejectReason.type("  Short staffed ")
        server.leaves = { listOf(testLeave("l-1", TODAY.plusDays(3), site = LeaveStepStatus.REJECTED)) }
        viewModel.confirm()

        assertEquals(Triple("l-1", LeaveDecision.REJECT, "Short staffed"), server.decisions.single())
        // A site supervisor's answer is the site's step only.
        val item = viewModel.state.value.list.items.single()
        assertEquals(LeaveStepStatus.REJECTED.value, item.siteStatus)
        assertEquals(LeaveStatus.PENDING.value, item.status)
    }

    @Test
    fun `the reason of the last rejection is offered on the next one`() = runTest {
        server.leaves = { listOf(testLeave("l-1", TODAY.plusDays(3)), testLeave("l-2", TODAY.plusDays(4))) }
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR)
        val (first, second) = viewModel.state.value.list.items

        viewModel.askToReject(first)
        assertEquals(LeaveConfirmation.Reject("l-1"), viewModel.state.value.confirmation)
        viewModel.rejectReason.type("Short staffed")
        viewModel.confirm()
        viewModel.askToReject(second)

        assertEquals(LeaveConfirmation.Reject("l-2", recentReasons = listOf("Short staffed")), viewModel.state.value.confirmation)
    }

    @Test
    fun `an action that is not offered is not asked, and a refusal is shown`() = runTest {
        server.leaves = { listOf(testLeave("l-1", TODAY.plusDays(3))) }
        val shown = record(messenger)
        val viewModel = viewModel()

        // A pending leave cannot be cancelled by the company; it is rejected instead.
        viewModel.askToCancel(viewModel.state.value.list.items.single())
        assertNull(viewModel.state.value.confirmation)

        server.changeFailure = httpFailure(409, "Leave already approved")
        viewModel.askToApprove(viewModel.state.value.list.items.single())
        viewModel.confirm()

        assertEquals(listOf(AppMessage(uiText("Leave already approved"), MessageKind.ERROR)), shown)
        assertFalse(viewModel.state.value.isWorking)
    }

    @Test
    fun `editing remembers the leave and opens the form for its kind of person`() = runTest {
        server.leaves = { listOf(testLeave("l-1", TODAY.plusDays(3))) }
        val viewModel = viewModel()

        viewModel.edit(viewModel.state.value.list.items.single())

        assertEquals(LeaveListEvent.OpenForm(LeaveWorkforce.EMPLOYEES, "l-1"), viewModel.events.first())
        assertEquals("l-1", records.leave("l-1")?.id)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class OwnLeaveViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedLeaveRepository()
    private val records = LeaveRecords()
    private val messenger = AppMessenger()

    private suspend fun viewModel(history: Boolean, type: AccountType = AccountType.GUARD): OwnLeaveViewModel {
        val session = signedInSession(leaveUser(type))
        return OwnLeaveViewModel(history, server, records, session, pendingCountsOf(session), TestTime(NOW), messenger)
    }

    @Test
    fun `the pending list asks for pending leave only and the history for all`() = runTest {
        viewModel(history = false)
        viewModel(history = true)

        assertEquals(LeaveStatus.PENDING, server.queries.first().filter.status)
        assertEquals(LeaveListScope.OWN, server.queries.first().scope)
        assertNull(server.queries.last().filter.status)
    }

    @Test
    fun `the days left of each type stand above Apply Leave, and the history does not ask for them`() = runTest {
        server.balances = {
            LeaveBalances(
                leaveBalances = listOf(
                    LeaveBalance(companyLeaveTypeId = "t-1", leaveName = "Annual", allowed = 30.0, consumed = 18.0),
                    LeaveBalance(companyLeaveTypeId = "t-2", leaveName = "Sick", remaining = 5.0),
                ),
            )
        }

        val pending = viewModel(history = false)
        assertEquals(listOf(12.0, 5.0), pending.state.value.balances.map { it.left })

        server.calls.clear()
        val history = viewModel(history = true)
        assertTrue(history.state.value.balances.isEmpty())
        assertTrue(server.calls.none { it.startsWith("balances") })
    }

    @Test
    fun `balances that cannot be read leave the screen as it was`() = runTest {
        server.balances = { throw ApiException.NoConnection() }
        val viewModel = viewModel(history = false)
        assertTrue(viewModel.state.value.balances.isEmpty())
    }

    @Test
    fun `a leave that has not started is cancelled and leaves the pending list`() = runTest {
        server.leaves = { listOf(testLeave("l-1", TODAY.plusDays(2)), testLeave("l-2", TODAY)) }
        val shown = record(messenger)
        val viewModel = viewModel(history = false)
        val (future, started) = viewModel.state.value.list.items

        viewModel.askToCancel(started)
        assertNull(viewModel.state.value.cancelling)
        viewModel.askToCancel(future)
        server.leaves = { listOf(testLeave("l-2", TODAY)) }
        viewModel.confirmCancel()

        assertTrue("cancel(l-1)" in server.calls)
        assertEquals(listOf("l-2"), viewModel.state.value.list.items.map { it.id })
        assertEquals(AppMessage(uiText(R.string.leave_cancelled_successfully), MessageKind.SUCCESS), shown.first())
    }

    @Test
    fun `the history keeps a cancelled leave, shown as cancelled`() = runTest {
        server.leaves = { listOf(testLeave("l-1", TODAY.plusDays(2))) }
        val viewModel = viewModel(history = true, type = AccountType.SITE_SUPERVISOR)
        assertTrue(viewModel.state.value.isSiteSupervisor)
        server.leaves = { listOf(testLeave("l-1", TODAY.plusDays(2), status = LeaveStatus.CANCELLED)) }

        viewModel.askToCancel(viewModel.state.value.list.items.single())
        viewModel.confirmCancel()

        assertEquals(LeaveStatus.CANCELLED.value, viewModel.state.value.list.items.single().status)
    }
}

