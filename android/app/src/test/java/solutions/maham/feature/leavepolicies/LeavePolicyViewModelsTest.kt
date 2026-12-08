package solutions.maham.feature.leavepolicies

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
import solutions.maham.core.leavepolicy.CompanyLeavePolicy
import solutions.maham.core.leavepolicy.CompanyLeaveType
import solutions.maham.core.leavepolicy.LeaveNoticeRule
import solutions.maham.core.leavepolicy.LeavePolicyAudience
import solutions.maham.core.leavepolicy.LeavePolicyChanges
import solutions.maham.core.leavepolicy.LeavePolicyQuery
import solutions.maham.core.leavepolicy.LeaveTypeFormError
import solutions.maham.core.leavepolicy.LeaveTypePayFilter
import solutions.maham.core.leavepolicy.LeaveTypeStatusFilter
import solutions.maham.core.leavepolicy.LeaveYearType
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AdvanceNotice
import solutions.maham.core.model.LeaveAssignment
import solutions.maham.core.model.LeaveBalance
import solutions.maham.core.model.LeaveBalances
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.designsystem.component.SEARCH_DELAY
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedCompanyLeavePolicyRepository
import solutions.maham.testing.ScriptedLeaveRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

private val company: User = testUser(AccountType.COMPANY).copy(attendanceTimezone = "Asia/Kuwait")
private val role: User = company.copy(accountType = AccountType.COMPANY_ROLE)

private val staff = CompanyLeavePolicy(id = "p-1", policyName = "Staff", leaveYearType = "2", applicableFor = 3, totalLeaves = 20)
private val guards = CompanyLeavePolicy(id = "p-2", policyName = "Guards", leaveYearType = "1")

private val sick = CompanyLeaveType(id = "t-1", name = "Sick", code = "SL", daysPerYear = 12, noticeRules = listOf(LeaveNoticeRule(3.0, 2)), advanceNoticeRequired = true)
private val unpaid = CompanyLeaveType(id = "t-2", name = "Unpaid", code = "UL", isPaid = false, isActive = false, daysPerYear = 30)

@OptIn(ExperimentalCoroutinesApi::class)
class LeavePolicyListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedCompanyLeavePolicyRepository().apply { rows = listOf(staff, guards) }
    private val changes = LeavePolicyChanges()

    private suspend fun viewModel(user: User = company, vararg permissions: Permission) =
        LeavePolicyListViewModel(server, changes, signedInSession(user, *permissions))

    @Test
    fun `the company lists, searches and filters its policies, opens one and adds one`() = runTest {
        val viewModel = viewModel()

        assertEquals(listOf(staff, guards), viewModel.state.value.list.items)
        assertTrue(viewModel.state.value.canManage)
        viewModel.search.type(" Sta ")
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
        assertEquals(LeavePolicyQuery(search = " Sta "), server.queries.last())

        viewModel.openFilter()
        viewModel.chooseYear(LeaveYearType.ANNIVERSARY)
        assertNull("nothing changes before Apply", viewModel.state.value.yearFilter)
        viewModel.applyFilter()
        assertFalse(viewModel.state.value.isFiltering)
        assertEquals(LeavePolicyQuery(search = " Sta ", yearType = LeaveYearType.ANNIVERSARY), server.queries.last())
        viewModel.openFilter()
        viewModel.clearFilter()
        assertEquals(null, server.queries.last().yearType)

        viewModel.open(staff)
        assertEquals(LeavePolicyListEvent.OpenDetails(staff), viewModel.events.first())
        viewModel.add()
        assertEquals(LeavePolicyListEvent.OpenForm, viewModel.events.first())

        val reads = server.calls.count { it == "policies(1)" }
        changes.markChanged()
        assertEquals(reads + 1, server.calls.count { it == "policies(1)" })
    }

    @Test
    fun `a role reads with the list key and adds only with the upsert key as well`() = runTest {
        assertFalse(viewModel(role).state.value.canView)
        assertTrue(server.calls.isEmpty())

        val reader = viewModel(role, Permission.LEAVE_POLICY_LIST)
        assertTrue(reader.state.value.canView)
        assertFalse(reader.state.value.canManage)
        assertEquals(listOf("policies(1)"), server.calls)

        val manager = viewModel(role, Permission.LEAVE_POLICY_LIST, Permission.LEAVE_POLICY_UPSERT)
        assertTrue(manager.state.value.canManage)
        assertFalse(viewModel(role, Permission.LEAVE_POLICY_UPSERT).state.value.canManage)
    }

    @Test
    fun `the details route carries what the list read`() {
        val route = LeavePolicyDetailsRoute.of(staff.copy(financialYearStart = Instant.parse("2026-04-01T00:00:00Z")))
        assertEquals(LeavePolicyDetailsRoute("p-1", "Staff", yearType = 2, audience = 3, startDay = "2026-04-01", totalDays = 20), route)
        assertNull(LeavePolicyDetailsRoute.of(staff.copy(leaveYearType = "weekly")).yearType)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class LeavePolicyFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedCompanyLeavePolicyRepository()
    private val changes = LeavePolicyChanges()
    private val messenger = AppMessenger()

    // Late on 8 December in UTC is already 9 December in Kuwait.
    private val time = TestTime(Instant.parse("2026-12-08T22:30:00Z"))

    private suspend fun viewModel(user: User = company, vararg permissions: Permission) =
        LeavePolicyFormViewModel(server, changes, signedInSession(user, *permissions), messenger, time).also { Snapshot.sendApplyNotifications() }

    private fun LeavePolicyFormViewModel.addSickLeave() {
        openAddType()
        val editor = state.value.editor!!
        editor.name.type("Sick")
        editor.code.type("sl")
        editor.daysPerYear.type("12")
        submitType()
    }

    @Test
    fun `a complete policy is checked against the year, sent with its trimmed name and start, and closes`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        assertEquals(LocalDate.of(2026, 12, 9), viewModel.state.value.suggestedStartDay)
        viewModel.name.type("  Staff  ")
        viewModel.chooseAudience(LeavePolicyAudience.BOTH)
        viewModel.chooseYearType(LeaveYearType.FINANCIAL)
        viewModel.addSickLeave()
        assertFalse("a financial year needs its first day", viewModel.state.value.canSave)

        viewModel.openStartPicker()
        assertTrue(viewModel.state.value.isPickingStart)
        viewModel.chooseStartDay(LocalDate.of(2026, 4, 1))
        assertEquals(LocalDate.of(2027, 3, 31), viewModel.state.value.endDay)
        assertTrue(viewModel.state.value.canSave)
        viewModel.save()

        assertEquals(listOf("canAddPolicy(2,3)", "addPolicy"), server.calls)
        val sent = server.addedPolicies.single()
        assertEquals("Staff", sent.policyName)
        assertEquals(LocalDate.of(2026, 4, 1), sent.financialYearStart)
        assertEquals(listOf("Sick"), sent.leaveTypes.map { it.name })
        assertEquals("SL", sent.leaveTypes.single().code)
        assertNull("a type not stored yet sends no id", sent.leaveTypes.single().id)
        assertEquals(AppMessage(uiText(R.string.leave_policy_saved_success), MessageKind.SUCCESS), shown.last())
        assertEquals(LeavePolicyFormEvent.Saved, viewModel.events.first())
        assertEquals(1, changes.version.value)
    }

    @Test
    fun `a tap on the unfinished policy names everything still empty, the start once the year is financial`() = runTest {
        val viewModel = viewModel()
        assertTrue(viewModel.state.value.missingFields.isEmpty())

        viewModel.showAllErrors()
        assertEquals(
            setOf(LeavePolicyFormField.NAME, LeavePolicyFormField.AUDIENCE, LeavePolicyFormField.YEAR_TYPE, LeavePolicyFormField.LEAVE_TYPES),
            viewModel.state.value.missingFields,
        )

        viewModel.name.type("Staff")
        viewModel.chooseYearType(LeaveYearType.FINANCIAL)
        assertEquals(
            setOf(LeavePolicyFormField.AUDIENCE, LeavePolicyFormField.START_DAY, LeavePolicyFormField.LEAVE_TYPES),
            viewModel.state.value.missingFields,
        )
        viewModel.save()
        assertTrue(server.addedPolicies.isEmpty())
    }

    @Test
    fun `a year the audience already has is refused with its own message`() = runTest {
        server.yearIsFree = { year, _ -> year != LeaveYearType.CALENDAR }
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.name.type("Guards")
        viewModel.chooseAudience(LeavePolicyAudience.EMPLOYEE)
        viewModel.chooseYearType(LeaveYearType.FINANCIAL)
        viewModel.chooseStartDay(LocalDate.of(2026, 1, 1))
        viewModel.chooseYearType(LeaveYearType.CALENDAR)
        assertNull("another year has no first day", viewModel.state.value.startDay)
        viewModel.addSickLeave()
        viewModel.save()

        assertTrue(server.addedPolicies.isEmpty())
        assertEquals(AppMessage(uiText(R.string.calendar_policy_already_exists), MessageKind.ERROR), shown.last())
        assertFalse(viewModel.state.value.isSaving)
    }

    @Test
    fun `the type form shows its messages until it is complete, and a type is removed only once confirmed`() = runTest {
        val viewModel = viewModel()

        viewModel.openAddType()
        val editor = viewModel.state.value.editor!!
        assertTrue(editor.errors.isEmpty())
        viewModel.submitType()
        assertEquals(setOf(LeaveTypeFormError.NAME_REQUIRED, LeaveTypeFormError.DAYS_INVALID), editor.errors)
        assertEquals(editor, viewModel.state.value.editor)

        editor.name.type("Sick")
        editor.daysPerYear.type("12")
        editor.advanceNoticeRequired = true
        editor.rules.single().leaveDays.type("3")
        editor.rules.single().applyBeforeDays.type("2")
        editor.addRule()
        editor.askRemoveRule(editor.rules.last().key)
        editor.confirmRemoveRule()
        assertEquals(1, editor.rules.size)
        editor.askRemoveRule(editor.rules.single().key)
        assertNull("the last rule stays", editor.removingRule)
        viewModel.submitType()

        val added = viewModel.state.value.leaveTypes.single()
        assertNull(viewModel.state.value.editor)
        assertEquals(listOf(LeaveNoticeRule(3.0, 2)), added.noticeRules)

        viewModel.askRemoveType(added)
        viewModel.dismissRemoveType()
        assertEquals(1, viewModel.state.value.leaveTypes.size)
        viewModel.askRemoveType(added)
        viewModel.confirmRemoveType()
        assertTrue(viewModel.state.value.leaveTypes.isEmpty())
    }

    @Test
    fun `a tap on the unfinished type turns on its messages, and it is complete with a name and its days`() = runTest {
        val viewModel = viewModel()
        viewModel.openAddType()
        val editor = viewModel.state.value.editor!!
        assertFalse(editor.isComplete)

        editor.showErrors()

        assertEquals(setOf(LeaveTypeFormError.NAME_REQUIRED, LeaveTypeFormError.DAYS_INVALID), editor.errors)
        assertEquals("nothing is handed back", editor, viewModel.state.value.editor)
        assertTrue(viewModel.state.value.leaveTypes.isEmpty())
        editor.name.type("Sick")
        assertFalse(editor.isComplete)
        editor.daysPerYear.type("12")
        assertTrue(editor.isComplete)
        assertTrue(editor.errors.isEmpty())
    }

    @Test
    fun `a role needs both keys to open the form`() = runTest {
        val reader = viewModel(role, Permission.LEAVE_POLICY_LIST)
        assertFalse(reader.state.value.canOpen)
        reader.openAddType()
        assertNull(reader.state.value.editor)

        assertTrue(viewModel(role, Permission.LEAVE_POLICY_LIST, Permission.LEAVE_POLICY_UPSERT).state.value.canOpen)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class LeavePolicyDetailsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedCompanyLeavePolicyRepository().apply { types = { listOf(sick, unpaid) } }
    private val changes = LeavePolicyChanges()
    private val messenger = AppMessenger()
    private val route = LeavePolicyDetailsRoute.of(staff)

    private suspend fun viewModel(user: User = company, vararg permissions: Permission, route: LeavePolicyDetailsRoute = this.route) =
        LeavePolicyDetailsViewModel(route, server, changes, signedInSession(user, *permissions), messenger).also { Snapshot.sendApplyNotifications() }

    @Test
    fun `the policy's facts and types show, searched and filtered on the phone`() = runTest {
        val viewModel = viewModel()
        val state = viewModel.state.value

        assertEquals(LeavePolicyFacts("Staff", LeavePolicyAudience.BOTH, LeaveYearType.FINANCIAL, null, 20), state.facts)
        assertEquals(listOf(sick, unpaid), state.visibleTypes)
        viewModel.search.type("ul")
        assertEquals(listOf(unpaid), viewModel.state.value.visibleTypes)
        viewModel.search.type("")
        viewModel.openFilter()
        viewModel.chooseStatus(LeaveTypeStatusFilter.ACTIVE)
        viewModel.choosePay(LeaveTypePayFilter.PAID)
        viewModel.applyFilter()
        assertEquals(listOf(sick), viewModel.state.value.visibleTypes)
        viewModel.clearFilter()
        assertEquals(2, viewModel.state.value.visibleTypes.size)
        assertNull(viewModel(route = route.copy(yearType = null)).state.value.facts.yearType)
    }

    @Test
    fun `a type is switched once the server agrees, and the list is told`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.toggleStatus(unpaid)
        assertTrue(viewModel.state.value.types.single { it.id == "t-2" }.isActive)
        assertEquals(AppMessage(uiText(R.string.leave_type_status_updated), MessageKind.SUCCESS), shown.last())
        assertEquals(1, changes.version.value)

        server.changeFailure = httpFailure(500, "Down")
        viewModel.toggleStatus(sick)
        assertTrue(viewModel.state.value.types.single { it.id == "t-1" }.isActive)
        assertEquals(MessageKind.ERROR, shown.last().kind)
        assertTrue(viewModel.state.value.switching.isEmpty())
    }

    @Test
    fun `types are added and changed, an unchanged edit sends nothing, and the types are read again`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.openEdit(sick)
        viewModel.submitType()
        assertNull(viewModel.state.value.editor)
        assertTrue(server.updatedTypes.isEmpty())
        assertEquals(AppMessage(uiText(R.string.leave_type_status_updated), MessageKind.SUCCESS), shown.last())

        viewModel.openEdit(sick)
        viewModel.state.value.editor!!.daysPerYear.type("15")
        server.types = { listOf(sick.copy(daysPerYear = 15), unpaid) }
        viewModel.submitType()
        val (id, draft) = server.updatedTypes.single()
        assertEquals("t-1", id)
        assertEquals("t-1", draft.id)
        assertEquals(15, draft.daysPerYear)
        assertEquals(15, viewModel.state.value.types.first().daysPerYear)

        viewModel.openAdd()
        val editor = viewModel.state.value.editor!!
        editor.name.type("Annual")
        editor.daysPerYear.type("30")
        editor.isPaid = false
        viewModel.submitType()
        assertEquals("Annual", server.addedTypes.single().name)
        assertNull(server.addedTypes.single().id)
        assertFalse(server.addedTypes.single().isPaid)
        assertEquals(listOf("leaveTypes(p-1)", "updateLeaveType(t-1)", "leaveTypes(p-1)", "addLeaveType(p-1)", "leaveTypes(p-1)"), server.calls)
        assertEquals(2, changes.version.value)
    }

    @Test
    fun `a reader sees the types but changes none`() = runTest {
        val reader = viewModel(role, Permission.LEAVE_POLICY_LIST)
        assertTrue(reader.state.value.isLoaded)
        assertFalse(reader.state.value.canManage)
        reader.toggleStatus(sick)
        reader.openAdd()
        reader.openEdit(sick)
        assertNull(reader.state.value.editor)
        assertEquals(listOf("leaveTypes(p-1)"), server.calls)
    }

    @Test
    fun `types that fail to load show the error, and the retry reads them`() = runTest {
        server.types = { throw httpFailure(500, "Down") }
        val viewModel = viewModel()
        assertTrue(viewModel.state.value.loadError != null)
        assertFalse(viewModel.state.value.isLoaded)

        server.types = { listOf(sick) }
        viewModel.load()
        assertNull(viewModel.state.value.loadError)
        assertEquals(listOf(sick), viewModel.state.value.types)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class MyLeavePolicyViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val guard: User = testUser(AccountType.GUARD).copy(attendanceTimezone = "Asia/Kuwait", guardLeavePolicyVisible = true)

    private val balances = LeaveBalances(
        assignment = LeaveAssignment(policyName = "Staff", leaveYearType = 2, effectiveFrom = Instant.parse("2026-03-31T22:00:00Z")),
        leaveBalances = listOf(
            LeaveBalance(
                leaveName = "Sick", leaveCode = "SL", leaveType = 1, allocatedDays = 12.0, takenDays = 1.5, remainingDays = 10.5,
                carryForwardDays = 2, advanceNoticeRequired = true, advanceNoticeDays = listOf(AdvanceNotice(3.0, 2)),
            ),
            LeaveBalance(leaveName = "Unpaid", leaveType = 0, allocatedDays = 30.0, advanceNoticeDays = listOf(AdvanceNotice(1.0, 1))),
        ),
    )

    private val leaves = ScriptedLeaveRepository().apply { balances = { this@MyLeavePolicyViewModelTest.balances } }

    private suspend fun viewModel(user: User = guard) = MyLeavePolicyViewModel(leaves, signedInSession(user))

    @Test
    fun `the employee's policy reads in sentences, its start on the company's clock`() = runTest {
        val summary = viewModel().state.value.summary!!

        assertEquals(listOf("balances(${guard.id})"), leaves.calls)
        assertEquals("Staff", summary.policyName)
        assertEquals(LocalDate.of(2026, 4, 1), summary.effectiveDay)
        assertEquals(LeaveYearType.FINANCIAL, summary.yearType)
        val sickType = summary.types[0]
        assertEquals("Sick (SL)", sickType.title)
        assertEquals(listOf("12", "1.5", "10.5"), listOf(sickType.allocated, sickType.taken, sickType.remaining))
        assertEquals(listOf(LeaveNoticeRule(3.0, 2)), sickType.noticeRules)
        val unpaidType = summary.types[1]
        assertEquals("Unpaid", unpaidType.title)
        assertFalse(unpaidType.isPaid)
        assertTrue("rules show only while notice is required", unpaidType.noticeRules.isEmpty())
        assertEquals("30", unpaidType.remaining)
    }

    @Test
    fun `only an employee whose company shows the policy may open it`() = runTest {
        assertFalse(viewModel(guard.copy(guardLeavePolicyVisible = false)).state.value.canView)
        assertFalse(viewModel(company).state.value.canView)
        assertTrue(leaves.calls.isEmpty())
    }

    @Test
    fun `no policy reads as none, and a failure offers the retry`() = runTest {
        leaves.balances = { LeaveBalances() }
        val none = viewModel()
        assertTrue(none.state.value.isLoaded)
        assertNull(none.state.value.summary)

        leaves.balances = { throw httpFailure(500, "Down") }
        val failed = viewModel()
        assertTrue(failed.state.value.loadError != null)
        leaves.balances = { balances }
        failed.load()
        assertNull(failed.state.value.loadError)
        assertEquals("Staff", failed.state.value.summary?.policyName)
    }
}
