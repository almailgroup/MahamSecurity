package solutions.maham.feature.payroll

import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.attendance.ApprovalRequestBody
import solutions.maham.core.attendance.AttendanceChanges
import solutions.maham.core.attendance.AttendanceRejectionAction
import solutions.maham.core.attendance.AttendanceRequestChanges
import solutions.maham.core.attendance.AttendanceRequestRecords
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AttendanceApproval
import solutions.maham.core.model.AttendanceApprovalDetail
import solutions.maham.core.model.Penalty
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SelfieRequest
import solutions.maham.core.model.TaskPenaltyRecord
import solutions.maham.core.payroll.PayrollMonth
import solutions.maham.core.payroll.PayrollPenaltyCounts
import solutions.maham.core.payroll.PayrollPenaltyRules
import solutions.maham.core.payroll.PayrollPenaltyTab
import solutions.maham.core.payroll.PayrollRecords
import solutions.maham.core.penalty.PenaltyRecords
import solutions.maham.core.penalty.PenaltySource
import solutions.maham.core.repository.Workforce
import solutions.maham.core.selfie.ApprovalStep
import solutions.maham.core.selfie.SelfieListType
import solutions.maham.core.task.RevokeReasonError
import solutions.maham.core.task.TaskPenaltyDecision
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.feature.penalties.PenaltyDecision
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedAttendanceApprovalRepository
import solutions.maham.testing.ScriptedDashboardRepository
import solutions.maham.testing.ScriptedPenaltyRepository
import solutions.maham.testing.ScriptedSelfieReminderRepository
import solutions.maham.testing.ScriptedTaskRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val NOW = Instant.parse("2026-12-02T10:00:00Z")

private val NOVEMBER = PayrollMonth(11, 2026, TaskWorkforce.EMPLOYEES)

private val pendingPenalty = Penalty(id = "p-1", guardName = "Ali", sitePenaltyAmount = 15.0, status = 1)

private fun waitingRequest(id: String) = AttendanceApproval(
    id = id,
    type = 1,
    siteStatus = ApprovalStep.APPROVED.value,
    companyStatus = ApprovalStep.PENDING.value,
)

private fun approvedRequest(id: String) = waitingRequest(id).copy(companyStatus = ApprovalStep.APPROVED.value)

private fun finalRejection(id: String) = waitingRequest(id).copy(
    companyStatus = ApprovalStep.REJECTED.value,
    rejectionActionType = AttendanceRejectionAction.FULL_DAY_ABSENT.value,
    isDayFinalAttendanceAction = true,
)

private fun appliedTaskPenalty(id: String) = TaskPenaltyRecord(id = id, incompletePenaltyDecision = TaskPenaltyDecision.APPLIED.value)

@OptIn(ExperimentalCoroutinesApi::class)
class PayrollPenaltyListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val penalties = ScriptedPenaltyRepository()
    private val tasks = ScriptedTaskRepository()
    private val requests = ScriptedAttendanceApprovalRepository()
    private val selfies = ScriptedSelfieReminderRepository()
    private val penaltyRecords = PenaltyRecords()
    private val requestRecords = AttendanceRequestRecords()
    private val payrollRecords = PayrollRecords()
    private val dashboard = ScriptedDashboardRepository()
    private val messenger = AppMessenger()

    private suspend fun viewModel(type: AccountType = AccountType.COMPANY, vararg permissions: Permission): PayrollPenaltyListViewModel {
        val session = signedInSession(testUser(type).copy(attendanceTimezone = "Asia/Kuwait"), *permissions)
        val counts = pendingCountsOf(session, dashboard)
        return PayrollPenaltyListViewModel(
            route = PayrollPenaltyListRoute(month = 11, year = 2026, userType = TaskWorkforce.EMPLOYEES.userType),
            penaltyRepository = penalties,
            taskRepository = tasks,
            approvalRepository = requests,
            selfieRepository = selfies,
            penaltyRecords = penaltyRecords,
            requestRecords = requestRecords,
            requestChanges = AttendanceRequestChanges(requestRecords, AttendanceChanges(), counts),
            payrollRecords = payrollRecords,
            pendingCounts = counts,
            sessionManager = session,
            time = TestTime(NOW),
            mediaUrls = testMediaUrls,
            messenger = messenger,
        )
    }

    /** The queries of the penalty tabs, without those of the counts. */
    private fun penaltyListQueries() = penalties.queries.filter { it.source != PenaltySource.STANDARD }

    private fun approvalListQueries() = requests.approvalQueries.filter { it.statuses.isNotEmpty() }

    @Test
    fun `the list opens on the employees' penalties of the month and counts what waits in both workforces`() = runTest {
        penalties.rows = listOf(pendingPenalty)
        penalties.total = { query ->
            if (query.source == PenaltySource.STANDARD) (if (query.workforce == TaskWorkforce.EMPLOYEES) 3 else 1) else null
        }
        selfies.rows = { query -> if (query.listType == SelfieListType.MISSED) listOf(SelfieRequest(id = "s-1"), SelfieRequest(id = "s-2")) else emptyList() }
        requests.approvals = { query ->
            if (query.filter.companyStatus == ApprovalStep.PENDING) listOf(waitingRequest("a-1")) else emptyList()
        }
        val viewModel = viewModel()
        val state = viewModel.state.value

        assertTrue(state.canUse)
        assertEquals(PayrollPenaltyTab.PENALTIES, state.tab)
        assertEquals(PayrollPenaltyTab.entries.toList(), state.tabs)
        assertEquals(listOf(PayrollPenaltyRules.penaltiesQuery(NOVEMBER, TaskWorkforce.EMPLOYEES, null)), penaltyListQueries())
        assertEquals(listOf("p-1"), state.lists.penalties.items.map { it.id })
        // Only the tab on screen loads.
        assertTrue(tasks.penaltyQueries.isEmpty())
        assertTrue(approvalListQueries().isEmpty())
        assertTrue(requests.manualQueries.all { it.statuses.isEmpty() })

        assertEquals(PayrollPenaltyCounts(penalties = 3, selfie = 2, approvals = 1), state.counts[TaskWorkforce.EMPLOYEES])
        assertEquals(PayrollPenaltyCounts(penalties = 1, approvals = 1), state.counts[TaskWorkforce.SITE_SUPERVISORS])
        assertEquals(6, state.count(TaskWorkforce.EMPLOYEES))
        assertEquals(2, state.count(TaskWorkforce.SITE_SUPERVISORS))
        assertEquals(2, state.count(PayrollPenaltyTab.SELFIE))
        assertNull(state.count(PayrollPenaltyTab.TASKS))
        // Site supervisors are not asked for selfies, so nobody counts theirs.
        assertEquals(listOf(Workforce.EMPLOYEES), selfies.queries.map { it.workforce })
    }

    @Test
    fun `the site supervisors have no selfie tab, so leaving it for them shows their penalties`() = runTest {
        val viewModel = viewModel()
        viewModel.selectTab(PayrollPenaltyTab.SELFIE)
        assertEquals(PayrollPenaltyRules.selfieQuery(NOVEMBER, TaskWorkforce.EMPLOYEES, null), penaltyListQueries().last())

        viewModel.selectWorkforce(TaskWorkforce.SITE_SUPERVISORS)
        val state = viewModel.state.value
        assertEquals(PayrollPenaltyTab.PENALTIES, state.tab)
        assertFalse(PayrollPenaltyTab.SELFIE in state.tabs)
        assertEquals(PayrollPenaltyRules.penaltiesQuery(NOVEMBER, TaskWorkforce.SITE_SUPERVISORS, null), penaltyListQueries().last())

        viewModel.selectTab(PayrollPenaltyTab.SELFIE)
        assertEquals(PayrollPenaltyTab.PENALTIES, viewModel.state.value.tab)
    }

    @Test
    fun `one search narrows every tab, and a tab loads again only when its choices changed`() = runTest {
        val viewModel = viewModel()

        viewModel.search.type("  Omar ")
        advanceTimeBy(600)
        assertEquals("Omar", penaltyListQueries().last().search)

        viewModel.selectTab(PayrollPenaltyTab.APPROVALS)
        assertEquals(PayrollPenaltyRules.approvalsQuery(NOVEMBER, TaskWorkforce.EMPLOYEES, "Omar"), approvalListQueries().single())

        val loaded = penaltyListQueries().size
        viewModel.selectTab(PayrollPenaltyTab.PENALTIES)
        assertEquals(loaded, penaltyListQueries().size)

        viewModel.refresh()
        assertEquals(loaded + 1, penaltyListQueries().size)
    }

    @Test
    fun `the task tab sends the workforce, and a revoked task penalty leaves it`() = runTest {
        val shown = record(messenger)
        tasks.penaltyRows = listOf(appliedTaskPenalty("d-1"), appliedTaskPenalty("d-2"))
        val viewModel = viewModel()

        viewModel.selectTab(PayrollPenaltyTab.TASKS)
        assertEquals(PayrollPenaltyRules.tasksQuery(NOVEMBER, TaskWorkforce.EMPLOYEES, null), tasks.penaltyQueries.single())
        val row = viewModel.state.value.lists.tasks.items.first()
        assertTrue(viewModel.state.value.canRevoke(row))

        viewModel.askToRevokeTask(row)
        viewModel.confirmTaskRevoke()
        assertEquals(RevokeReasonError.REQUIRED, viewModel.state.value.taskRevoke?.error)

        viewModel.taskRevokeReason.type("  Wrong day ")
        viewModel.confirmTaskRevoke()
        assertTrue("revoke(d-1, Wrong day)" in tasks.calls)
        assertEquals(listOf("d-2"), viewModel.state.value.lists.tasks.items.map { it.id })
        assertNull(viewModel.state.value.taskRevoke)
        assertFalse(viewModel.state.value.isRevokingTask)
        assertEquals(uiText(R.string.penalty_revoked_successfully), shown.last().text)
        assertEquals(1, payrollRecords.version.value)
    }

    @Test
    fun `the approval tab keeps what can still change the month, and an answer reloads it and the counts`() = runTest {
        requests.approvals = { listOf(waitingRequest("a-1"), approvedRequest("a-2"), finalRejection("a-3")) }
        requests.approvalDetail = { id -> AttendanceApprovalDetail(waitingRequest(id)) }
        val viewModel = viewModel()
        viewModel.selectTab(PayrollPenaltyTab.APPROVALS)
        assertEquals(listOf("a-1", "a-3"), viewModel.state.value.lists.approvals.items.map { it.id })
        val countReads = requests.approvalQueries.size - approvalListQueries().size

        viewModel.approveRequest(viewModel.state.value.lists.approvals.items.first())
        assertTrue(viewModel.decision.decision.value!!.canAnswer)
        viewModel.decision.submit()
        advanceUntilIdle()

        assertEquals(listOf<Any>(ApprovalRequestBody("a-1")), requests.sent)
        assertEquals(2, approvalListQueries().size)
        assertTrue(requests.approvalQueries.size - approvalListQueries().size > countReads)
        assertEquals(1, payrollRecords.version.value)
    }

    @Test
    fun `a penalty decided here stays in its tab with its new status and the month changes`() = runTest {
        penalties.rows = listOf(pendingPenalty)
        penalties.details = mapOf("p-1" to pendingPenalty.copy(status = 2, companyPenaltyAmount = 15.0))
        val viewModel = viewModel()

        viewModel.approvePenalty(pendingPenalty)
        assertEquals(PenaltyDecision.APPROVE, viewModel.review.dialog.value?.decision)
        viewModel.review.confirm()
        advanceUntilIdle()

        assertEquals("p-1", penalties.reviews.single().first)
        assertNull(viewModel.review.dialog.value)
        assertEquals(1, penaltyRecords.version.value)
        assertEquals(1, payrollRecords.version.value)
        assertEquals(2, penaltyListQueries().size)
    }

    @Test
    fun `opening a row goes to its own screen`() = runTest {
        penalties.rows = listOf(pendingPenalty)
        val viewModel = viewModel()

        viewModel.openPenalty(pendingPenalty)
        assertEquals(PayrollPenaltyListEvent.OpenPenalty("p-1"), viewModel.events.first())
        assertEquals(pendingPenalty, penaltyRecords.penalty("p-1"))

        viewModel.openApproval(waitingRequest("a-1"))
        assertEquals(PayrollPenaltyListEvent.OpenApproval("a-1"), viewModel.events.first())
    }

    @Test
    fun `each tab checks its own list permission, and no count is read for a list the account cannot open`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY_ROLE, Permission.PAYROLL_RELEASE, Permission.PAYROLL_SETTING_LIST, Permission.PENALTY_LIST)
        val state = viewModel.state.value
        assertTrue(state.canUse)
        assertTrue(state.access.canView(PayrollPenaltyTab.PENALTIES))
        assertFalse(state.access.canView(PayrollPenaltyTab.APPROVALS))
        assertFalse(state.access.canView(PayrollPenaltyTab.MANUAL_ENTRIES))
        assertEquals(1, penaltyListQueries().size)
        assertTrue(requests.calls.isEmpty())

        viewModel.selectTab(PayrollPenaltyTab.APPROVALS)
        assertEquals(PayrollPenaltyTab.APPROVALS, viewModel.state.value.tab)
        assertTrue(requests.calls.isEmpty())
        assertEquals(0, viewModel.state.value.counts.getValue(TaskWorkforce.EMPLOYEES).approvals)
    }

    @Test
    fun `without the payroll keys nothing is read`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY_ROLE, Permission.PENALTY_LIST, Permission.ATTENDANCE_APPROVAL_LIST)
        assertFalse(viewModel.state.value.canUse)
        viewModel.refresh()
        viewModel.selectTab(PayrollPenaltyTab.APPROVALS)

        assertTrue(penalties.queries.isEmpty())
        assertTrue(requests.calls.isEmpty())
        assertTrue(selfies.calls.isEmpty())
        assertTrue(tasks.calls.isEmpty())
    }

    @Test
    fun `coming back to the screen reads the counts again`() = runTest {
        val viewModel = viewModel()
        val read = selfies.queries.size

        viewModel.resumed()
        assertEquals(read, selfies.queries.size)

        viewModel.resumed()
        assertEquals(read + 1, selfies.queries.size)
    }
}
