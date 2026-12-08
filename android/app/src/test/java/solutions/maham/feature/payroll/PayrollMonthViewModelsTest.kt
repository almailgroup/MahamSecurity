package solutions.maham.feature.payroll

import java.time.LocalDate
import java.time.YearMonth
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
import solutions.maham.core.leave.LeaveDecision
import solutions.maham.core.leave.LeaveListFilter
import solutions.maham.core.leave.LeaveListScope
import solutions.maham.core.leave.LeaveRecords
import solutions.maham.core.leave.LeaveStatus
import solutions.maham.core.leave.LeaveWorkforce
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Leave
import solutions.maham.core.model.PayrollMonthStatus
import solutions.maham.core.model.PayrollProfile
import solutions.maham.core.model.PayrollSalaryData
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.payroll.PayrollBankField
import solutions.maham.core.payroll.PayrollBankUpdate
import solutions.maham.core.payroll.PayrollBonusUpdate
import solutions.maham.core.payroll.PayrollDashboardTile
import solutions.maham.core.payroll.PayrollMonth
import solutions.maham.core.payroll.PayrollMonthBadge
import solutions.maham.core.payroll.PayrollRecords
import solutions.maham.core.repository.LeaveBulkDecision
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.ScriptedDashboardRepository
import solutions.maham.testing.ScriptedLeaveRepository
import solutions.maham.testing.ScriptedPayrollRepository
import solutions.maham.testing.ScriptedPayslipRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testMonthlySummary
import solutions.maham.testing.testPayrollPerson
import solutions.maham.testing.testUser

private val EMPLOYEES = TaskWorkforce.EMPLOYEES.userType

private fun companyUser(type: AccountType = AccountType.COMPANY): User = testUser(type).copy(attendanceTimezone = "Asia/Kuwait")

@OptIn(ExperimentalCoroutinesApi::class)
class PayrollLeaveSummaryViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedLeaveRepository()
    private val leaveRecords = LeaveRecords()
    private val payrollRecords = PayrollRecords()
    private val messenger = AppMessenger()

    private val first = Leave(id = "l-1", status = LeaveStatus.PENDING.value)
    private val second = Leave(id = "l-2", status = LeaveStatus.PENDING.value)
    private val approved = Leave(id = "l-3", status = LeaveStatus.APPROVED.value)

    private suspend fun viewModel(type: AccountType = AccountType.COMPANY, vararg permissions: Permission): PayrollLeaveSummaryViewModel {
        val session = signedInSession(companyUser(type), *permissions)
        val route = PayrollLeaveSummaryRoute(month = 11, year = 2026, userType = EMPLOYEES)
        return PayrollLeaveSummaryViewModel(route, server, leaveRecords, payrollRecords, pendingCountsOf(session, ScriptedDashboardRepository()), session, testMediaUrls, messenger)
    }

    @Test
    fun `the workforce's leaves of the month are listed, by status and search`() = runTest {
        server.leaves = { listOf(first, second, approved) }
        val viewModel = viewModel()

        val query = server.queries.single()
        assertEquals(LeaveListScope.COMPANY, query.scope)
        assertEquals(LeaveWorkforce.EMPLOYEES, query.workforce)
        assertEquals(LeaveListFilter(fromDate = LocalDate.of(2026, 11, 1), toDate = LocalDate.of(2026, 11, 30)), query.filter)

        viewModel.selectStatus(LeaveStatus.PENDING)
        assertEquals(LeaveStatus.PENDING, server.queries.last().filter.status)

        viewModel.search.type(" Omar ")
        advanceTimeBy(600)
        assertEquals("Omar", server.queries.last().search)
    }

    @Test
    fun `a pending leave is approved on its own after the question, and the month follows`() = runTest {
        val shown = record(messenger)
        server.leaves = { listOf(first, approved) }
        val viewModel = viewModel()
        assertTrue(viewModel.state.value.canDecideAlone(first))
        assertFalse(viewModel.state.value.isDecidable(approved))

        viewModel.askApprove(first)
        assertEquals(LeaveSummaryConfirmation.One("l-1", approve = true), viewModel.state.value.confirmation)
        viewModel.confirm()

        assertEquals(listOf(Triple("l-1", LeaveDecision.APPROVE, null as String?)), server.decisions)
        assertEquals(LeaveStatus.APPROVED.value, viewModel.state.value.list.items.first().status)
        assertNull(viewModel.state.value.confirmation)
        assertEquals(uiText(R.string.leave_approved_successfully), shown.single().text)
        assertEquals(1, leaveRecords.version.value)
        assertEquals(1, payrollRecords.version.value)
    }

    @Test
    fun `a rejection on its own needs a reason, which goes trimmed`() = runTest {
        val shown = record(messenger)
        server.leaves = { listOf(first) }
        val viewModel = viewModel()

        viewModel.askReject(first)
        assertNull(viewModel.state.value.confirmation)
        assertTrue("l-1" in viewModel.state.value.reasonErrors)

        viewModel.reason(first).type("  Short staffed ")
        viewModel.askReject(first)
        viewModel.confirm()

        assertEquals(listOf(Triple("l-1", LeaveDecision.REJECT, "Short staffed")), server.decisions)
        assertEquals(LeaveStatus.REJECTED.value, viewModel.state.value.list.items.single().status)
        assertEquals(uiText(R.string.leave_rejected_successfully), shown.single().text)
    }

    @Test
    fun `ticked leaves are decided together, and a rejection needs a reason on each`() = runTest {
        val shown = record(messenger)
        server.leaves = { listOf(first, second, approved) }
        val viewModel = viewModel()

        viewModel.toggleAll()
        assertEquals(setOf("l-1", "l-2"), viewModel.state.value.selectedIds)
        assertTrue(viewModel.state.value.showsBulkActions)
        assertFalse(viewModel.state.value.canDecideAlone(first))

        viewModel.reason(first).type(" Busy week ")
        viewModel.askTicked(approve = false)
        assertNull(viewModel.state.value.confirmation)
        assertEquals(setOf("l-2"), viewModel.state.value.reasonErrors.keys)
        assertEquals(MessageKind.ERROR, shown.single().kind)

        viewModel.reason(second).type("Holiday")
        viewModel.askTicked(approve = false)
        assertEquals(LeaveSummaryConfirmation.Ticked(approve = false), viewModel.state.value.confirmation)
        viewModel.confirm()

        assertEquals(
            listOf(LeaveBulkDecision("l-1", LeaveDecision.REJECT, "Busy week"), LeaveBulkDecision("l-2", LeaveDecision.REJECT, "Holiday")),
            server.bulkDecisions.single(),
        )
        assertTrue(viewModel.state.value.selectedIds.isEmpty())
        assertEquals(uiText(R.string.leave_rejected_successfully), shown.last().text)
    }

    @Test
    fun `a refused decision closes the question and says why`() = runTest {
        val shown = record(messenger)
        server.leaves = { listOf(first) }
        val viewModel = viewModel()
        server.changeFailure = httpFailure(422, "Leave already decided")

        viewModel.askApprove(first)
        viewModel.confirm()

        assertNull(viewModel.state.value.confirmation)
        assertFalse(viewModel.state.value.isWorking)
        assertEquals(MessageKind.ERROR, shown.single().kind)
        assertEquals(0, payrollRecords.version.value)
    }

    @Test
    fun `staff decide only with leave_status_update`() = runTest {
        server.leaves = { listOf(first) }
        val reader = viewModel(AccountType.COMPANY_ROLE, Permission.PAYROLL_RELEASE, Permission.PAYROLL_SETTING_LIST)
        assertTrue(reader.state.value.canUse)
        assertFalse(reader.state.value.canDecide)
        reader.askApprove(first)
        reader.toggle(first)
        assertNull(reader.state.value.confirmation)
        assertTrue(reader.state.value.selectedIds.isEmpty())

        val decider = viewModel(AccountType.COMPANY_ROLE, Permission.PAYROLL_RELEASE, Permission.PAYROLL_SETTING_LIST, Permission.LEAVE_STATUS_UPDATE)
        assertTrue(decider.state.value.canDecide)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class PayrollBonusesViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedPayrollRepository()
    private val records = PayrollRecords()
    private val messenger = AppMessenger()

    private val omar = testPayrollPerson("a", name = "Omar", salary = PayrollSalaryData(bonus = 0.0, penaltyDeductions = 12.5))
    private val sara = testPayrollPerson("b", name = "Sara", salary = PayrollSalaryData(bonus = 20.0, bonusNote = "Extra shift"))

    private suspend fun viewModel(): PayrollBonusesViewModel {
        val session = signedInSession(companyUser())
        return PayrollBonusesViewModel(PayrollBonusesRoute(11, 2026, EMPLOYEES), server, records, session, testMediaUrls, messenger)
    }

    @Test
    fun `nothing changed says so and sends nothing`() = runTest {
        val shown = record(messenger)
        server.people = { listOf(omar, sara) }
        val viewModel = viewModel()

        viewModel.toggle(sara)
        viewModel.save()

        assertEquals(uiText(R.string.nothing_changed), shown.single().text)
        assertTrue(server.bonusUpdates.isEmpty())
    }

    @Test
    fun `a bonus without a note lists the person, and each name brings the row into view`() = runTest {
        server.people = { listOf(omar, sara) }
        val viewModel = viewModel()
        viewModel.toggle(omar)
        viewModel.draft(omar)!!.bonus.type("50")

        viewModel.save()
        val issues = viewModel.bonusState.value.issues
        assertEquals(listOf(PayrollBonusIssue("a", "Omar", "a@example.com")), issues)
        assertTrue(viewModel.showsNoteError(omar))
        assertEquals("a", viewModel.scrollRequests.first())
        assertEquals("a", viewModel.bonusState.value.highlightedId)
        assertTrue(server.bonusUpdates.isEmpty())

        viewModel.draft(omar)!!.note.type("Night cover")
        assertTrue(viewModel.openIssues(issues).isEmpty())
        assertFalse(viewModel.showsNoteError(omar))
    }

    @Test
    fun `Save shows a mistake while a changed bonus has no note, and a tap on it lists the person`() = runTest {
        server.people = { listOf(omar, sara) }
        val viewModel = viewModel()
        viewModel.toggle(omar)
        assertFalse("nothing changed is not a mistake", viewModel.hasMistakes)

        viewModel.draft(omar)!!.bonus.type("50")
        assertTrue(viewModel.hasMistakes)
        viewModel.showMistakes()

        assertEquals(listOf("a"), viewModel.bonusState.value.issues.map { it.id })
        assertEquals("a", viewModel.scrollRequests.first())
        assertTrue(server.bonusUpdates.isEmpty())
        viewModel.draft(omar)!!.note.type("Night cover")
        assertFalse(viewModel.hasMistakes)
    }

    @Test
    fun `a bonus with its note is sent with the penalties as they were`() = runTest {
        val shown = record(messenger)
        server.people = { listOf(omar, sara) }
        val viewModel = viewModel()
        viewModel.toggle(omar)
        viewModel.draft(omar)!!.bonus.type("50")
        viewModel.draft(omar)!!.note.type("  Night cover ")

        viewModel.save()

        assertEquals(listOf(listOf(PayrollBonusUpdate("a", bonus = 50.0, bonusNote = "Night cover", penaltyDeductions = 12.5))), server.bonusUpdates)
        assertEquals(uiText(R.string.bonus_updated_successfully), shown.single().text)
        assertTrue(viewModel.people.value.selectedIds.isEmpty())
        assertEquals(1, records.version.value)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class PayrollBankDetailsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedPayrollRepository()
    private val records = PayrollRecords()
    private val messenger = AppMessenger()

    @Test
    fun `the first chosen row with a mistake is brought into view, and right rows are sent trimmed`() = runTest {
        val omar = testPayrollPerson("a", name = "Omar")
        val sara = testPayrollPerson("b", name = "Sara")
        server.people = { listOf(omar, sara) }
        val session = signedInSession(companyUser())
        val viewModel = PayrollBankDetailsViewModel(PayrollBankDetailsRoute(11, 2026, EMPLOYEES), server, records, session, testMediaUrls, messenger)

        viewModel.toggle(sara)
        viewModel.toggle(omar)
        viewModel.save()
        assertEquals(setOf("a", "b"), viewModel.checkedIds.value)
        // List order, not the order they were ticked in.
        assertEquals("a", viewModel.scrollRequests.first())
        assertTrue(server.bankUpdates.isEmpty())

        viewModel.toggle(sara)
        assertEquals(setOf("a"), viewModel.checkedIds.value)
        val fields = viewModel.draft(omar)!!.fields
        fields.getValue(PayrollBankField.ACCOUNT_HOLDER_NAME).type(" Omar Hassan ")
        fields.getValue(PayrollBankField.ACCOUNT_NUMBER).type("1234567890123456")
        fields.getValue(PayrollBankField.BANK_NAME).type("Gulf Bank")
        fields.getValue(PayrollBankField.SWIFT_CODE).type("GULFKWKW")
        viewModel.save()

        assertEquals(
            listOf(listOf(PayrollBankUpdate(personId = "a", accountNumber = "1234567890123456", accountHolderName = "Omar Hassan", bankName = "Gulf Bank", swiftCode = "GULFKWKW"))),
            server.bankUpdates,
        )
        assertTrue(viewModel.checkedIds.value.isEmpty())
        assertEquals(1, records.version.value)
    }

    @Test
    fun `Save shows a mistake while a chosen row is wrong, and a tap on it marks the rows and sends nothing`() = runTest {
        val omar = testPayrollPerson("a", name = "Omar")
        val sara = testPayrollPerson("b", name = "Sara")
        server.people = { listOf(omar, sara) }
        val session = signedInSession(companyUser())
        val viewModel = PayrollBankDetailsViewModel(PayrollBankDetailsRoute(11, 2026, EMPLOYEES), server, records, session, testMediaUrls, messenger)
        assertFalse(viewModel.hasMistakes)

        viewModel.toggle(sara)
        assertTrue(viewModel.hasMistakes)
        assertTrue("the rows start quiet", viewModel.checkedIds.value.isEmpty())
        viewModel.showMistakes()

        assertEquals(setOf("b"), viewModel.checkedIds.value)
        assertEquals("b", viewModel.scrollRequests.first())
        assertTrue(server.bankUpdates.isEmpty())
        val fields = viewModel.draft(sara)!!.fields
        fields.getValue(PayrollBankField.ACCOUNT_HOLDER_NAME).type("Sara Ali")
        fields.getValue(PayrollBankField.ACCOUNT_NUMBER).type("1234567890123456")
        fields.getValue(PayrollBankField.BANK_NAME).type("Gulf Bank")
        fields.getValue(PayrollBankField.SWIFT_CODE).type("GULFKWKW")
        assertFalse(viewModel.hasMistakes)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class PayrollPayslipViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedPayrollRepository()
    private val messenger = AppMessenger()

    private suspend fun viewModel(now: Instant, vararg permissions: Permission, type: AccountType = AccountType.COMPANY): PayrollPayslipViewModel {
        val session = signedInSession(companyUser(type), *permissions)
        return PayrollPayslipViewModel(
            PayrollPayslipRoute(personId = "g-1", userType = EMPLOYEES),
            server,
            ScriptedPayslipRepository(),
            FakeExportFileStore(),
            session,
            TestTime(now),
            messenger,
        )
    }

    @Test
    fun `in January the viewer opens on December of the year before, on the company's clock`() = runTest {
        server.profile = { PayrollProfile(ownJoinDate = Instant.parse("2025-03-01T00:00:00Z")) }
        server.summary = { id, _, _ -> testMonthlySummary(id, released = true) }
        // Still 31 December in UTC, already 1 January in Kuwait.
        val viewModel = viewModel(Instant.parse("2026-12-31T22:00:00Z"))

        val state = viewModel.state.value
        assertEquals(YearMonth.of(2026, 12), state.month)
        assertTrue("monthlySummary(g-1, 12, 2026)" in server.calls)
        assertTrue("profile(g-1, EMPLOYEES)" in server.calls)
        assertEquals(PayrollPayslipPhase.Loaded, state.phase)
        // January has no payslip yet, so its year is not offered.
        assertEquals(listOf(2025, 2026), state.years)
        assertTrue(state.showsPickers)
        assertTrue(state.canDownload)
    }

    @Test
    fun `a year without the chosen month moves to its last month`() = runTest {
        server.profile = { PayrollProfile(ownJoinDate = Instant.parse("2025-03-01T00:00:00Z")) }
        val viewModel = viewModel(Instant.parse("2026-06-10T08:00:00Z"))
        assertEquals(YearMonth.of(2026, 5), viewModel.state.value.month)

        viewModel.selectMonth(1)
        assertEquals(YearMonth.of(2026, 1), viewModel.state.value.month)
        assertTrue("monthlySummary(g-1, 1, 2026)" in server.calls)

        // 2025 starts in March, when the person joined, so January is not offered there.
        viewModel.selectYear(2025)
        assertEquals(YearMonth.of(2025, 12), viewModel.state.value.month)
        assertEquals((3..12).toList(), viewModel.state.value.months)

        viewModel.selectMonth(11)
        viewModel.selectYear(2026)
        assertEquals(YearMonth.of(2026, 5), viewModel.state.value.month)
    }

    @Test
    fun `staff need payroll_summary`() = runTest {
        val viewModel = viewModel(Instant.parse("2026-06-10T08:00:00Z"), type = AccountType.COMPANY_ROLE)
        assertFalse(viewModel.state.value.canView)
        assertTrue(server.calls.isEmpty())

        val allowed = viewModel(Instant.parse("2026-06-10T08:00:00Z"), Permission.PAYROLL_SUMMARY, type = AccountType.COMPANY_ROLE)
        assertTrue(allowed.state.value.canView)
        assertEquals(2, server.calls.size)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class ManagePayslipsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedPayrollRepository()
    private val records = PayrollRecords()
    private val messenger = AppMessenger()

    private suspend fun viewModel(now: Instant, user: User = companyUser()): ManagePayslipsViewModel {
        val session = signedInSession(user)
        return ManagePayslipsViewModel(ManagePayslipsRoute(EMPLOYEES), server, records, session, TestTime(now), messenger)
    }

    @Test
    fun `the dashboard opens on the company's current month, which is not processed yet`() = runTest {
        server.statuses = { year -> listOf(PayrollMonthStatus(month = 1, year = year), PayrollMonthStatus(month = 2, year = year)) }
        // Still 31 December in UTC, already 1 January in Kuwait.
        val viewModel = viewModel(Instant.parse("2026-12-31T22:00:00Z"))
        val state = viewModel.state.value

        assertEquals(YearMonth.of(2027, 1), state.selected)
        assertEquals(listOf("monthStatuses(2027, EMPLOYEES)", "dashboardSummary(1, 2027, EMPLOYEES)"), server.calls)
        assertEquals(listOf(PayrollMonthBadge.CURRENT, PayrollMonthBadge.UPCOMING), state.cards.map { it.badge })
        assertFalse(state.cards[1].isSelectable)
        assertFalse(state.canProcess)
        assertFalse(PayrollDashboardTile.BONUSES in state.enabledTiles)

        viewModel.select(state.cards[1])
        assertEquals(YearMonth.of(2027, 1), viewModel.state.value.selected)

        viewModel.open(PayrollDashboardTile.PENALTIES)
        assertEquals(PayrollMonthDestination.Penalties(PayrollMonth(1, 2027, TaskWorkforce.EMPLOYEES)), viewModel.events.first())
    }

    @Test
    fun `another year opens on January, a past month is processed, and a change elsewhere reloads the month`() = runTest {
        server.statuses = { year -> (1..12).map { PayrollMonthStatus(month = it, year = year, status = "PENDING") } }
        val user = companyUser().copy(createdAt = Instant.parse("2025-05-01T00:00:00Z"))
        val viewModel = viewModel(Instant.parse("2026-03-10T08:00:00Z"), user)
        assertEquals(listOf(2026, 2025), viewModel.state.value.years)

        viewModel.selectYear(2025)
        val state = viewModel.state.value
        assertEquals(YearMonth.of(2025, 1), state.selected)
        assertTrue("monthStatuses(2025, EMPLOYEES)" in server.calls)
        // Nothing before the company's first month is shown.
        assertEquals(YearMonth.of(2025, 5), state.cards.first().month)

        viewModel.select(state.cards.first())
        assertTrue(viewModel.state.value.canProcess)
        assertTrue(PayrollDashboardTile.BONUSES in viewModel.state.value.enabledTiles)
        viewModel.processPayroll()
        assertEquals(PayrollMonthDestination.Process(PayrollMonth(5, 2025, TaskWorkforce.EMPLOYEES)), viewModel.events.first())

        val reads = server.calls.count { it.startsWith("monthStatuses") }
        records.markChanged()
        advanceUntilIdle()
        assertEquals(reads + 1, server.calls.count { it.startsWith("monthStatuses") })
    }

    @Test
    fun `a failed first read can be tried again`() = runTest {
        var fails = true
        server.statuses = { if (fails) throw httpFailure(500, "Down") else emptyList() }
        val viewModel = viewModel(Instant.parse("2026-03-10T08:00:00Z"))
        assertTrue(viewModel.state.value.phase is ManagePayslipsPhase.Failed)

        fails = false
        viewModel.retry()
        assertEquals(ManagePayslipsPhase.Loaded, viewModel.state.value.phase)
    }
}
