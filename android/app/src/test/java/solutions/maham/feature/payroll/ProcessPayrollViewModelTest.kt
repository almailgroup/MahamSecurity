package solutions.maham.feature.payroll

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.core.employee.EmployeeType
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.IncompleteTaskPenalty
import solutions.maham.core.model.Permission
import solutions.maham.core.payroll.IncompleteTaskChoice
import solutions.maham.core.payroll.IncompleteTaskDecision
import solutions.maham.core.payroll.PayrollRecords
import solutions.maham.core.payroll.PayrollReleaseFailure
import solutions.maham.core.payroll.PayrollReleaseOutcome
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedEmployeeRepository
import solutions.maham.testing.ScriptedPayrollRepository
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testMonthlySummary
import solutions.maham.testing.testUser

@OptIn(ExperimentalCoroutinesApi::class)
class ProcessPayrollViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedPayrollRepository()
    private val employees = ScriptedEmployeeRepository()
    private val records = PayrollRecords()
    private val messenger = AppMessenger()

    private val waiting = testMonthlySummary("a", name = "Omar")
    private val released = testMonthlySummary("b", name = "Sara", released = true)
    private val noWages = testMonthlySummary("c", name = "Huda", wages = null)

    private suspend fun viewModel(type: AccountType = AccountType.COMPANY, vararg permissions: Permission): ProcessPayrollViewModel {
        val session = signedInSession(testUser(type).copy(attendanceTimezone = "Asia/Kuwait"), *permissions)
        val route = ProcessPayrollRoute(month = 11, year = 2026, userType = TaskWorkforce.EMPLOYEES.userType)
        return ProcessPayrollViewModel(route, server, employees, records, session, testMediaUrls, messenger)
    }

    @Test
    fun `the month's people are listed, and select all takes those with wages still to release or email`() = runTest {
        server.summaries = { listOf(waiting, released, noWages) }
        val viewModel = viewModel()

        val query = server.summaryQueries.single()
        assertEquals(11, query.month)
        assertEquals(2026, query.year)
        assertEquals(TaskWorkforce.EMPLOYEES, query.workforce)
        assertEquals(listOf("a", "b", "c"), viewModel.state.value.list.items.map { it.id })

        viewModel.toggleAll()
        assertEquals(setOf("a", "b"), viewModel.state.value.selectedIds)
        assertTrue(viewModel.state.value.isAllSelected)
        assertEquals(listOf("a"), viewModel.state.value.releasableIds)
        assertEquals(listOf("b"), viewModel.state.value.emailableIds)

        viewModel.toggle(noWages)
        assertEquals(setOf("a", "b"), viewModel.state.value.selectedIds)
        viewModel.toggleAll()
        assertTrue(viewModel.state.value.selectedIds.isEmpty())
    }

    @Test
    fun `the search and the employee type narrow the list`() = runTest {
        employees.typeRows = listOf(EmployeeType(id = "t-1", title = "Guards", isActive = 1), EmployeeType(id = null, title = "Broken"))
        val viewModel = viewModel()

        viewModel.search.type("  Omar ")
        advanceTimeBy(600)
        assertEquals("Omar", server.summaryQueries.last().search)

        viewModel.openTypeFilter()
        val sheet = viewModel.state.value.typeSheet!!
        assertFalse(sheet.isLoading)
        assertEquals(listOf("t-1"), sheet.types.map { it.id })
        assertEquals(listOf("allTypes(null)"), employees.calls)

        viewModel.chooseType(sheet.types.single())
        assertNull(viewModel.state.value.typeSheet)
        assertEquals("t-1", server.summaryQueries.last().employeeTypeId)

        viewModel.openTypeFilter()
        assertEquals(listOf("allTypes(null)"), employees.calls)
    }

    @Test
    fun `a release without incomplete task days is confirmed, then the chosen people are released and the month changes`() = runTest {
        server.summaries = { listOf(waiting, released) }
        val viewModel = viewModel()
        viewModel.toggle(waiting)

        viewModel.startRelease()
        assertTrue("incompleteTasks([a])" in server.calls)
        assertEquals(ProcessPayrollPrompt.ConfirmRelease, viewModel.state.value.prompt)
        assertTrue(server.releases.isEmpty())

        viewModel.confirmRelease()
        assertEquals(listOf(listOf("a")), server.releases)
        assertNull(viewModel.state.value.prompt)
        assertTrue(viewModel.state.value.selectedIds.isEmpty())
        assertNull(viewModel.state.value.work)
        assertEquals(1, records.version.value)
        assertEquals(2, server.summaryQueries.size)
    }

    @Test
    fun `incomplete task days are decided first, and the release is asked only once their sheet has closed`() = runTest {
        val day = IncompleteTaskPenalty(id = "t-1")
        server.summaries = { listOf(waiting) }
        server.incompleteTasks = { listOf(day) }
        val viewModel = viewModel()
        viewModel.toggle(waiting)
        viewModel.startRelease()

        val form = (viewModel.state.value.prompt as ProcessPayrollPrompt.IncompleteTasks).form
        viewModel.submitDecisions(form)
        assertTrue(form.state.value.hasTried)
        assertEquals(0, form.firstInvalidIndex())
        assertEquals(1, form.pendingCount(form.state.value))
        assertTrue(server.decisions.isEmpty())

        form.choose(day, IncompleteTaskChoice.APPLY)
        form.amount(day).type("0")
        viewModel.submitDecisions(form)
        assertTrue(server.decisions.isEmpty())

        form.amount(day).type(" 12.5 ")
        form.comment(day).type("  Left early ")
        assertNull(form.firstInvalidIndex())
        viewModel.submitDecisions(form)
        assertEquals(listOf(listOf(IncompleteTaskDecision("t-1", appliesPenalty = true, penaltyAmount = 12.5, comments = "Left early"))), server.decisions)
        assertFalse(form.state.value.isSubmitting)

        // The sheet is on its way out; the release question waits for it.
        assertNull(viewModel.state.value.prompt)
        viewModel.decisionsClosed()
        assertEquals(ProcessPayrollPrompt.ConfirmRelease, viewModel.state.value.prompt)

        viewModel.confirmRelease()
        assertEquals(listOf(listOf("a")), server.releases)
    }

    @Test
    fun `closing the decision sheet without saving gives the release up`() = runTest {
        server.summaries = { listOf(waiting) }
        server.incompleteTasks = { listOf(IncompleteTaskPenalty(id = "t-1")) }
        val viewModel = viewModel()
        viewModel.toggle(waiting)
        viewModel.startRelease()

        viewModel.dismissPrompt()
        viewModel.decisionsClosed()
        assertNull(viewModel.state.value.prompt)

        viewModel.confirmRelease()
        assertTrue(server.releases.isEmpty())
    }

    @Test
    fun `a month to work out again is calculated from the warning, then the release is asked again`() = runTest {
        val answers = mutableListOf<PayrollReleaseOutcome>(PayrollReleaseOutcome.RecalculationRequired, PayrollReleaseOutcome.Released)
        server.summaries = { listOf(waiting) }
        server.release = { answers.removeAt(0) }
        val viewModel = viewModel()
        viewModel.toggle(waiting)
        viewModel.startRelease()
        viewModel.confirmRelease()
        assertEquals(ProcessPayrollPrompt.RecalculationRequired, viewModel.state.value.prompt)
        assertEquals(setOf("a"), viewModel.state.value.selectedIds)

        viewModel.calculateAndRetry()
        assertTrue("calculate(11, 2026, EMPLOYEES)" in server.calls)
        assertEquals(ProcessPayrollPrompt.ConfirmRelease, viewModel.state.value.prompt)
        assertFalse(viewModel.state.value.isCalculating)

        viewModel.confirmRelease()
        assertEquals(listOf(listOf("a"), listOf("a")), server.releases)
        assertTrue(viewModel.state.value.selectedIds.isEmpty())
    }

    @Test
    fun `a calculation that leaves people without a net wage names them and gives the release up`() = runTest {
        server.summaries = { listOf(waiting) }
        server.release = { PayrollReleaseOutcome.RecalculationRequired }
        server.calculation = { listOf("Omar") }
        val viewModel = viewModel()
        viewModel.toggle(waiting)
        viewModel.startRelease()
        viewModel.confirmRelease()

        viewModel.calculateAndRetry()
        assertEquals(ProcessPayrollPrompt.MissingNetWage(listOf("Omar")), viewModel.state.value.prompt)

        viewModel.dismissPrompt()
        viewModel.confirmRelease()
        assertEquals(1, server.releases.size)
    }

    @Test
    fun `a failed calculation keeps the warning open to try again`() = runTest {
        val shown = record(messenger)
        server.summaries = { listOf(waiting) }
        server.release = { PayrollReleaseOutcome.RecalculationRequired }
        val viewModel = viewModel()
        viewModel.toggle(waiting)
        viewModel.startRelease()
        viewModel.confirmRelease()

        server.changeFailure = httpFailure(500, "Try later")
        viewModel.calculateAndRetry()
        assertEquals(ProcessPayrollPrompt.RecalculationRequired, viewModel.state.value.prompt)
        assertEquals(MessageKind.ERROR, shown.single().kind)
    }

    @Test
    fun `a partial release names those left out and reloads the month`() = runTest {
        val failures = listOf(PayrollReleaseFailure("Omar", "No bank details"))
        server.summaries = { listOf(waiting) }
        server.release = { PayrollReleaseOutcome.PartiallyReleased(failures) }
        val viewModel = viewModel()
        viewModel.toggle(waiting)
        viewModel.startRelease()
        viewModel.confirmRelease()

        assertEquals(ProcessPayrollPrompt.PartiallyReleased(failures), viewModel.state.value.prompt)
        assertEquals(1, records.version.value)
        assertEquals(2, server.summaryQueries.size)
    }

    @Test
    fun `released payslips are emailed without a success message, as in the Flutter app`() = runTest {
        val shown = record(messenger)
        server.summaries = { listOf(waiting, released) }
        val viewModel = viewModel()
        viewModel.toggle(released)
        assertFalse(viewModel.state.value.canRelease)
        assertTrue(viewModel.state.value.canEmail)

        viewModel.emailPayslips()
        assertEquals(listOf(listOf("b")), server.emails)
        assertTrue(viewModel.state.value.selectedIds.isEmpty())
        assertNull(viewModel.state.value.work)
        assertTrue(shown.isEmpty())
    }

    @Test
    fun `a refused release says why and keeps the choice`() = runTest {
        val shown = record(messenger)
        server.summaries = { listOf(waiting) }
        val viewModel = viewModel()
        viewModel.toggle(waiting)
        viewModel.startRelease()

        server.changeFailure = httpFailure(422, "Payroll is locked")
        viewModel.confirmRelease()
        assertEquals(MessageKind.ERROR, shown.single().kind)
        assertEquals(setOf("a"), viewModel.state.value.selectedIds)
        assertNull(viewModel.state.value.work)
        assertEquals(0, records.version.value)
    }

    @Test
    fun `staff need payroll_release and payroll_setting_list, and nothing is read without them`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY_ROLE, Permission.PAYROLL_RELEASE)
        assertFalse(viewModel.state.value.canUse)
        assertTrue(server.calls.isEmpty())

        val allowed = viewModel(AccountType.COMPANY_ROLE, Permission.PAYROLL_RELEASE, Permission.PAYROLL_SETTING_LIST)
        assertTrue(allowed.state.value.canUse)
        assertEquals(1, server.summaryQueries.size)
    }
}
