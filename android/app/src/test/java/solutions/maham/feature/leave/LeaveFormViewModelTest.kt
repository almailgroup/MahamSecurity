package solutions.maham.feature.leave

import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.leave.LeaveDateBody
import solutions.maham.core.leave.LeaveDuration
import solutions.maham.core.leave.LeaveRecords
import solutions.maham.core.leave.LeaveRequestBody
import solutions.maham.core.leave.LeaveSubject
import solutions.maham.core.leave.LeaveWorkforce
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AdvanceNotice
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.EmployeeSite
import solutions.maham.core.model.GuardDetails
import solutions.maham.core.model.Leave
import solutions.maham.core.model.LeaveAssignment
import solutions.maham.core.model.LeaveBalance
import solutions.maham.core.model.LeaveBalances
import solutions.maham.core.model.LeaveDay
import solutions.maham.core.model.LeaveDocument
import solutions.maham.core.model.LeavePerson
import solutions.maham.core.model.LeaveTypeOption
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteSupervisorDetails
import solutions.maham.core.model.SiteSupervisorOption
import solutions.maham.core.model.SiteSupervisorRecord
import solutions.maham.core.model.User
import solutions.maham.core.task.LocalFile
import solutions.maham.core.task.UploadedDocument
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedLeaveRepository
import solutions.maham.testing.ScriptedLookupRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.kuwaitDay
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls

@OptIn(ExperimentalCoroutinesApi::class)
class LeaveFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val now = Instant.parse("2026-12-02T10:00:00Z")
    private val monday = LocalDate.of(2026, 12, 14)
    private val sick = LeaveTypeOption(id = "type-1", leaveName = "Sick", leaveCode = "SL", leaveType = 1, numberOfDaysPerYear = 12.0)
    private val policy = LeaveBalances(
        assignment = LeaveAssignment(policyId = "p-1"),
        leaveBalances = listOf(LeaveBalance(companyLeaveTypeId = "type-1", leaveName = "Sick", leaveType = 1, allocatedDays = 12.0, takenDays = 2.0, remainingDays = 10.0)),
    )
    private val server = ScriptedLeaveRepository().apply {
        balances = { policy }
        types = { _, _ -> listOf(sick) }
    }
    private val lookups = ScriptedLookupRepository(
        employees = listOf(
            EmployeeOption(id = "g-1", name = "Omar", email = "omar@example.com", isActive = 1),
            EmployeeOption(id = "g-2", name = "Omar", email = "omar@example.com", isActive = 1, guard = EmployeeSite(guardNumber = "E-2")),
            EmployeeOption(id = "g-3", name = "Old", isActive = 2),
        ),
    )
    private val uploads = ScriptedUploadRepository().apply { answer = { "document/note.pdf" } }
    private val records = LeaveRecords()
    private val messenger = AppMessenger()

    private val guard: User = leaveUser(AccountType.GUARD).copy(
        guardDetails = GuardDetails(user = "user-5", weekOffDays = listOf(5, 6), joinDate = kuwaitDay(LocalDate.of(2026, 1, 1)), leavePolicyId = "p-1"),
    )

    private suspend fun viewModel(route: LeaveFormRoute, user: User, vararg permissions: Permission) =
        LeaveFormViewModel(route, server, lookups, uploads, records, signedInSession(user, *permissions), TestTime(now), testMediaUrls, messenger)

    @Test
    fun `a guard applies for their own leave and the files are uploaded first`() = runTest {
        val shown = record(messenger)
        val viewModel = viewModel(LeaveFormRoute(), guard)

        assertTrue(server.calls.containsAll(listOf("holidays", "balances(user-5)", "leaveTypes(p-1, null)")))
        val state = viewModel.state.value
        assertFalse(state.draft.onBehalf)
        assertEquals(listOf(5, 6), state.facts.weekOffDays)
        assertEquals(LocalDate.of(2026, 11, 27)..LocalDate.of(2027, 3, 2), state.check.dateWindow)
        assertFalse(state.canSave)

        viewModel.chooseLeaveType(sick)
        // Friday and Saturday are the guard's week-offs and are not counted.
        viewModel.chooseDates(monday.minusDays(3), monday)
        viewModel.chooseCustom(true)
        viewModel.chooseDuration(monday, LeaveDuration.SECOND_HALF)
        viewModel.note.type("Family event")
        viewModel.onFilesPicked(listOf(LocalFile("/cache/note.pdf", "note.pdf", "application/pdf", 20)))
        assertEquals(1.5, viewModel.state.value.draft.leaveDays, 0.0)
        assertTrue(viewModel.state.value.canSave)

        viewModel.save()

        assertEquals(
            LeaveRequestBody(
                leaveType = 1,
                companyLeaveTypeId = "type-1",
                leaveDate = listOf(LeaveDateBody("2026-12-13", 3), LeaveDateBody("2026-12-14", 2)),
                reason = "Family event",
                attachments = listOf(UploadedDocument("document/note.pdf", "note.pdf", 20, "document")),
            ),
            server.saved.single(),
        )
        assertEquals("document", uploads.uploads.single().folder)
        assertEquals(LeaveFormEvent.Saved, viewModel.events.first())
        assertEquals(AppMessage(uiText(R.string.leave_applied_successfully), MessageKind.SUCCESS), shown.single())
        assertEquals(1, records.version.value)
    }

    @Test
    fun `the only leave type of the policy is chosen by itself and shown as fixed`() = runTest {
        val viewModel = viewModel(LeaveFormRoute(), guard)

        assertEquals("type-1", viewModel.state.value.draft.leaveTypeId)
        assertEquals("Sick", viewModel.state.value.draft.leaveTypeLabel)
        assertTrue(viewModel.state.value.hasOnlyLeaveType)
    }

    @Test
    fun `a tap on an unfinished leave turns on every missing field's message`() = runTest {
        val annual = LeaveTypeOption(id = "type-2", leaveName = "Annual", leaveCode = "AL", leaveType = 1, numberOfDaysPerYear = 30.0)
        server.types = { _, _ -> listOf(sick, annual) }
        val viewModel = viewModel(LeaveFormRoute(), guard)

        viewModel.showAllErrors()

        val state = viewModel.state.value
        assertTrue(state.showsAllErrors)
        assertFalse("the days are missing", state.draft.hasRange)
        assertTrue(state.draft.leaveTypeTouched && state.draft.leaveTypeId == null)
        assertTrue(state.draft.noteTouched)
        assertNotNull(state.draft.noteError)
        assertTrue(server.saved.isEmpty())
    }

    @Test
    fun `with two leave types none is chosen and the picker stays`() = runTest {
        val annual = LeaveTypeOption(id = "type-2", leaveName = "Annual", leaveCode = "AL", leaveType = 1, numberOfDaysPerYear = 30.0)
        server.types = { _, _ -> listOf(sick, annual) }
        val viewModel = viewModel(LeaveFormRoute(), guard)

        assertNull(viewModel.state.value.draft.leaveTypeId)
        assertFalse(viewModel.state.value.hasOnlyLeaveType)
        viewModel.chooseLeaveType(annual)
        assertFalse(viewModel.state.value.hasOnlyLeaveType)
    }

    @Test
    fun `a day outside the window is not taken, and a type's advance notice holds a guard back`() = runTest {
        val notice = sick.copy(advanceNoticeRequired = true, advanceNoticeDays = listOf(AdvanceNotice(1.0, 30)))
        server.types = { _, _ -> listOf(notice) }
        val viewModel = viewModel(LeaveFormRoute(), guard)

        viewModel.chooseDates(LocalDate.of(2027, 6, 1), LocalDate.of(2027, 6, 1))
        assertFalse(viewModel.state.value.draft.hasRange)

        viewModel.chooseLeaveType(notice)
        viewModel.chooseDates(monday, monday)
        viewModel.note.type("Family event")

        assertEquals(30, viewModel.state.value.check.advanceNotice?.applyBeforeDays)
        assertFalse(viewModel.state.value.canSave)
    }

    @Test
    fun `the company picks an employee, whose record and policy are read, and applies on their behalf`() = runTest {
        server.employee = { id -> EmployeeOption(id = id, guard = EmployeeSite(weekOffDays = listOf(0), joinDate = kuwaitDay(LocalDate.of(2026, 12, 10)), leavePolicyId = "p-9")) }
        server.balances = { policy.copy(assignment = null) }
        val viewModel = viewModel(LeaveFormRoute(workforce = 5), leaveUser(AccountType.COMPANY))

        val state = viewModel.state.value
        assertTrue(state.draft.onBehalf)
        assertTrue(state.showsWorkforce)
        assertEquals(
            listOf(LeaveSubject("g-1", "Omar (omar@example.com) · g-1"), LeaveSubject("g-2", "Omar (omar@example.com) · E-2")),
            state.people,
        )
        // The company may go a month back.
        assertEquals(LocalDate.of(2026, 11, 2), state.check.dateWindow.start)

        viewModel.choosePerson(state.people.first())

        assertTrue(server.calls.containsAll(listOf("employee(g-1)", "balances(g-1)", "leaveTypes(p-9, g-1)")))
        assertEquals(listOf(0), viewModel.state.value.facts.weekOffDays)
        // The employee joined on the 10th: the window starts there.
        assertEquals(LocalDate.of(2026, 12, 10), viewModel.state.value.check.dateWindow.start)

        viewModel.chooseLeaveType(sick)
        viewModel.chooseDates(monday, monday)
        viewModel.note.type("Sick child")
        viewModel.save()

        assertEquals("g-1", server.saved.single().assigneeId)
        assertNull(server.saved.single().id)
    }

    @Test
    fun `the company switches to site supervisors, whose details name the policy`() = runTest {
        server.supervisors = listOf(SiteSupervisorOption(id = "ss-1", name = "Sara", email = "sara@example.com", isActive = 1))
        server.supervisor = { id -> SiteSupervisorDetails(id = id, supervisor = SiteSupervisorRecord(weekOffDays = listOf(5), leavePolicyId = "p-2")) }
        val viewModel = viewModel(LeaveFormRoute(workforce = 5), leaveUser(AccountType.COMPANY_ROLE), Permission.LEAVE_ADD)

        viewModel.openPicker(LeaveFormPicker.WORKFORCE)
        viewModel.chooseWorkforce(LeaveWorkforce.SITE_SUPERVISORS)
        assertEquals(listOf(LeaveSubject("ss-1", "Sara (sara@example.com)")), viewModel.state.value.people)

        viewModel.choosePerson(viewModel.state.value.people.single())

        assertTrue(server.calls.containsAll(listOf("siteSupervisor(ss-1)", "balances(ss-1)", "leaveTypes(p-2, ss-1)")))
        assertEquals(LeaveWorkforce.SITE_SUPERVISORS, viewModel.state.value.draft.workforce)
    }

    @Test
    fun `a site supervisor's request for an employee waits for the employee's schedules on their sites`() = runTest {
        server.schedules = { listOf(AssignedShift(id = "s-1", fromDate = kuwaitDay(LocalDate.of(2026, 12, 1)), toDate = kuwaitDay(monday))) }
        val viewModel = viewModel(LeaveFormRoute(workforce = 5), leaveUser(AccountType.SITE_SUPERVISOR))
        assertFalse(viewModel.state.value.showsWorkforce)

        viewModel.choosePerson(viewModel.state.value.people.first())
        assertTrue(server.calls.containsAll(listOf("leaveTypes(p-1, g-1)", "employeeSchedules(g-1)")))
        viewModel.chooseLeaveType(sick)
        viewModel.note.type("Family event")
        viewModel.chooseDates(monday, monday.plusDays(1))

        assertEquals(listOf(monday.plusDays(1)), viewModel.state.value.check.scheduleConflict?.days)
        assertFalse(viewModel.state.value.canSave)

        viewModel.chooseDates(monday, monday)
        assertTrue(viewModel.state.value.canSave)
    }

    @Test
    fun `an edit on someone's behalf changes only the leave type, and no change is not sent`() = runTest {
        val shown = record(messenger)
        val leave = Leave(
            id = "l-1",
            userId = LeavePerson(id = "g-1", name = "Omar", userType = 5),
            companyLeaveTypeId = "type-1",
            leaveName = "Sick",
            totalDays = 1.0,
            reason = "Family event",
            leaveDate = listOf(LeaveDay(kuwaitDay(monday), 3)),
            document = listOf(LeaveDocument(id = "doc-1", fileUrl = "document/a.pdf")),
        )
        records.remember(leave)
        val viewModel = viewModel(LeaveFormRoute(leaveId = "l-1", workforce = 5), leaveUser(AccountType.COMPANY))

        val draft = viewModel.state.value.draft
        assertTrue(draft.isReadOnly)
        assertEquals(LeaveSubject("g-1", "Omar"), draft.subject)
        viewModel.chooseDates(monday.plusDays(1), monday.plusDays(1))
        viewModel.removeExistingFile(draft.existingFiles.single())
        assertEquals(monday, viewModel.state.value.draft.start)
        assertEquals(1, viewModel.state.value.draft.fileCount)

        viewModel.save()

        assertTrue(server.saved.isEmpty())
        assertEquals(LeaveFormEvent.Saved, viewModel.events.first())
        assertEquals(AppMessage(uiText(R.string.leave_updated_successfully), MessageKind.SUCCESS), shown.single())

        viewModel.chooseLeaveType(sick.copy(id = "type-2", leaveName = "Casual"))
        viewModel.save()
        assertEquals("l-1", server.saved.single().id)
        assertEquals("g-1", server.saved.single().assigneeId)
        assertEquals("type-2", server.saved.single().companyLeaveTypeId)
        assertEquals(emptyList<String>(), server.saved.single().removeAttachments)
    }

    @Test
    fun `a company role needs leave_add to apply and leave_update to change, and a lost record cannot be changed`() = runTest {
        assertFalse(viewModel(LeaveFormRoute(), leaveUser(AccountType.COMPANY_ROLE), Permission.LEAVE_LIST).state.value.canOpen)
        records.remember(Leave(id = "l-1", userId = LeavePerson(id = "g-1")))
        assertFalse(viewModel(LeaveFormRoute(leaveId = "l-1"), leaveUser(AccountType.COMPANY_ROLE), Permission.LEAVE_ADD).state.value.canOpen)
        assertTrue(viewModel(LeaveFormRoute(leaveId = "l-1"), leaveUser(AccountType.COMPANY_ROLE), Permission.LEAVE_UPDATE).state.value.canOpen)
        assertTrue(viewModel(LeaveFormRoute(leaveId = "l-9"), guard).state.value.missing)
    }

    @Test
    fun `a person without days left cannot apply`() = runTest {
        server.balances = { LeaveBalances(assignment = LeaveAssignment(policyId = "p-1"), leaveBalances = listOf(LeaveBalance(companyLeaveTypeId = "type-1", allocatedDays = 2.0, takenDays = 2.0))) }
        val viewModel = viewModel(LeaveFormRoute(), guard)

        viewModel.chooseLeaveType(sick)
        viewModel.chooseDates(monday, monday)
        viewModel.note.type("Family event")

        assertTrue(viewModel.state.value.check.hasNoBalance)
        assertFalse(viewModel.state.value.canSave)
    }
}
