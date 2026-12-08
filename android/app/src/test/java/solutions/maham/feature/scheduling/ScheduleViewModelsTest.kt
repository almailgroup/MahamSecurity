package solutions.maham.feature.scheduling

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
import solutions.maham.core.employee.EmployeeSite
import solutions.maham.core.instruction.Instruction
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.Permission
import solutions.maham.core.model.ScheduleInstruction
import solutions.maham.core.model.User
import solutions.maham.core.repository.Workforce
import solutions.maham.core.scheduling.CompanySchedule
import solutions.maham.core.scheduling.CompanyScheduleQuery
import solutions.maham.core.scheduling.PeriodChangeDraft
import solutions.maham.core.scheduling.PeriodChangeError
import solutions.maham.core.scheduling.PeriodChangeField
import solutions.maham.core.scheduling.PeriodChangeOutcome
import solutions.maham.core.scheduling.ScheduleAction
import solutions.maham.core.scheduling.ScheduleChanges
import solutions.maham.core.scheduling.ScheduleDraft
import solutions.maham.core.scheduling.ScheduleParty
import solutions.maham.core.scheduling.SchedulePrerequisite
import solutions.maham.core.scheduling.ScheduleShift
import solutions.maham.core.scheduling.ScheduleStatusFilter
import solutions.maham.core.scheduling.ShiftPickMode
import solutions.maham.core.session.SessionManager
import solutions.maham.core.shifting.ShiftName
import solutions.maham.core.shifting.ShiftTime
import solutions.maham.core.shifting.Shifting
import solutions.maham.core.sitesupervisor.SiteSupervisor
import solutions.maham.core.sitesupervisor.SupervisorSite
import solutions.maham.designsystem.component.SEARCH_DELAY
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedCompanyScheduleRepository
import solutions.maham.testing.ScriptedEmployeeRepository
import solutions.maham.testing.ScriptedInstructionRepository
import solutions.maham.testing.ScriptedLookupRepository
import solutions.maham.testing.ScriptedShiftingRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

// 10:00 on 8 December 2026 in Kuwait, where the company keeps its clock.
private val now = Instant.parse("2026-12-08T07:00:00Z")
private val today = LocalDate.of(2026, 12, 8)

private val company: User = testUser(AccountType.COMPANY).copy(attendanceTimezone = "Asia/Kuwait", createdAt = Instant.parse("2025-01-01T00:00:00Z"))
private val role: User = company.copy(accountType = AccountType.COMPANY_ROLE)
private val supervisor: User = company.copy(accountType = AccountType.SITE_SUPERVISOR)

private fun day(text: String): Instant = Instant.parse("${text}T00:00:00Z")

private val coming = CompanySchedule(
    id = "sc-1",
    shiftId = "sh-1",
    assigneeId = "g-1",
    assigneeUserType = 5,
    siteManagementId = "s-1",
    fromDate = day("2026-12-10"),
    toDate = day("2026-12-20"),
    isCancel = 1,
    instructions = listOf(ScheduleInstruction(id = "i-1", title = "Keys")),
    guard = ScheduleParty(name = "Sara", isActive = 1, isDeleted = 0),
    site = ScheduleParty(name = "North Gate", isActive = 1, isDeleted = 0),
    shift = ScheduleShift(shiftName = "Morning", startTime = "08:00", endTime = "16:00", isActive = 1, isDeleted = 0),
)
private val running = coming.copy(id = "sc-2", fromDate = day("2026-12-01"))
private val supervisorsOwn = coming.copy(id = "sc-3", assigneeId = "u-1", assigneeUserType = 8)

private val sites = listOf(
    EmployeeSite(id = "s-1", name = "North Gate", isActive = 1),
    EmployeeSite(id = "s-2", name = "Harbour", isActive = 1),
    EmployeeSite(id = "s-3", name = "Old Yard", isActive = 2),
)
private val staff = listOf(
    EmployeeOption(id = "g-1", name = "Sara", assignedSiteId = "s-1", isActive = 1),
    EmployeeOption(id = "g-2", name = "Omar", assignedSiteId = "s-2", isActive = 1),
    EmployeeOption(id = "g-3", name = "Lina", assignedSiteId = "s-1", isActive = 2),
)
private val supervisors = listOf(
    SiteSupervisor(id = "u-1", name = "Ali", isActive = 1, sites = listOf(SupervisorSite(id = "s-2"), SupervisorSite(id = "s-1"))),
)

private val morning = Shifting(id = "sh-1", shiftName = "Morning", startTime = "08:00", endTime = "16:00", isActive = 1, siteManagementId = "s-1")
private val evening = Shifting(id = "sh-4", shiftName = "Evening", startTime = "20:00", endTime = "04:00", isActive = 1, siteManagementId = "s-1")
private val switchedOff = Shifting(id = "sh-9", shiftName = "Afternoon", startTime = "12:00", endTime = "20:00", isActive = 2, siteManagementId = "s-1")
private val keys = Instruction(id = "i-1", title = "Keys")
private val radio = Instruction(id = "i-2", title = "Radio")

@OptIn(ExperimentalCoroutinesApi::class)
class ScheduleListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedCompanyScheduleRepository().apply {
        rows = { listOf(coming, running) }
        this.supervisors = { solutions.maham.feature.scheduling.supervisors }
    }
    private val employees = ScriptedEmployeeRepository().apply { this.sites = { solutions.maham.feature.scheduling.sites } }
    private val lookups = ScriptedLookupRepository(employees = staff)
    private val changes = ScheduleChanges()
    private val time = TestTime(now)
    private val messenger = AppMessenger()

    private suspend fun viewModel(
        user: User = company,
        vararg permissions: Permission,
        siteId: String? = null,
        siteName: String? = null,
        signedIn: SessionManager? = null,
    ) = ScheduleListViewModel(siteId, siteName, server, employees, lookups, changes, signedIn ?: signedInSession(user, *permissions), time, messenger)

    @Test
    fun `the company lists each kind on its own tab and searches in lower case`() = runTest {
        val viewModel = viewModel()

        val state = viewModel.state.value
        assertEquals(CompanyScheduleQuery(workforce = Workforce.EMPLOYEES), server.queries.last())
        assertEquals(listOf(coming, running), state.list.items)
        assertTrue(state.canView && state.canAdd && state.canChangePeriods && state.showsTabs)

        viewModel.search.type(" SARA ")
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
        assertEquals(CompanyScheduleQuery(search = "sara", workforce = Workforce.EMPLOYEES), server.queries.last())

        viewModel.chooseWorkforce(Workforce.SITE_SUPERVISORS)
        assertEquals(CompanyScheduleQuery(search = "sara", workforce = Workforce.SITE_SUPERVISORS), server.queries.last())

        viewModel.changePeriods()
        assertEquals(ScheduleListEvent.OpenPeriodChange(Workforce.SITE_SUPERVISORS, null, null, null), viewModel.events.first())
        viewModel.add()
        assertEquals(ScheduleListEvent.OpenForm(null), viewModel.events.first())
    }

    @Test
    fun `the filter offers the tab's people, keeps the site and person together, and sends every choice`() = runTest {
        val viewModel = viewModel()

        viewModel.openFilter()
        var sheet = viewModel.state.value.filterSheet!!
        assertTrue(sheet.showsStatus && sheet.showsSiteFilter)
        assertEquals(listOf("Sara", "Omar", "Lina"), sheet.people.map { it.label })
        assertEquals("the filter reaches back to the day the account was made", LocalDate.of(2025, 1, 1), sheet.earliestDay)
        assertEquals(today.plusYears(5), sheet.latestDay)

        val omar = sheet.people.first { it.id == "g-2" }
        viewModel.choosePerson(omar)
        assertEquals("a person brings their site", "s-2", viewModel.state.value.filterSheet?.draft?.siteId)
        viewModel.chooseSite(sites[0])
        assertNull("a person of another site is taken out", viewModel.state.value.filterSheet?.draft?.personId)
        sheet = viewModel.state.value.filterSheet!!
        assertEquals(listOf("g-1", "g-3"), sheet.choices.map { it.id })
        viewModel.choosePerson(sheet.choices.first())
        viewModel.chooseStatus(ScheduleStatusFilter.CANCELLED)
        viewModel.chooseDay(ScheduleDayField.FROM, LocalDate.of(2026, 12, 10))
        viewModel.chooseDay(ScheduleDayField.TO, LocalDate.of(2026, 12, 5))
        assertNull("a last day before the first takes the first out", viewModel.state.value.filterSheet?.draft?.fromDate)
        viewModel.chooseDay(ScheduleDayField.FROM, LocalDate.of(2026, 12, 1))

        viewModel.applyFilter()
        assertEquals(
            CompanyScheduleQuery(isCancel = 2, siteId = "s-1", assigneeId = "g-1", fromDate = "2026-12-01", toDate = "2026-12-05", workforce = Workforce.EMPLOYEES),
            server.queries.last(),
        )
        assertTrue(viewModel.state.value.isFilterApplied)

        viewModel.openFilter()
        assertEquals("the lists are read once", 1, lookups.calls.count { it == "employees" })
        assertEquals(1, server.calls.count { it == "activeSupervisors" })
        viewModel.chooseWorkforce(Workforce.SITE_SUPERVISORS)
        viewModel.openFilter()
        assertEquals(listOf("Ali"), viewModel.state.value.filterSheet?.people?.map { it.label })
        viewModel.clearFilter()
        assertEquals(CompanyScheduleQuery(workforce = Workforce.SITE_SUPERVISORS), server.queries.last())
        assertFalse(viewModel.state.value.isFilterApplied)
    }

    @Test
    fun `the filter is kept for the session, without a site supervisor chosen on their tab or a site's own list`() = runTest {
        val session = signedInSession(company)
        val first = viewModel(signedIn = session)
        first.openFilter()
        first.chooseStatus(ScheduleStatusFilter.CANCELLED)
        first.applyFilter()

        val forSite = viewModel(siteId = "s-1", siteName = "North Gate", signedIn = session)
        assertFalse(forSite.state.value.isFilterApplied)
        forSite.openFilter()
        forSite.chooseStatus(ScheduleStatusFilter.ACTIVE)
        forSite.applyFilter()

        val reopened = viewModel(signedIn = session)
        assertEquals(CompanyScheduleQuery(isCancel = 2, workforce = Workforce.EMPLOYEES), server.queries.last())
        reopened.chooseWorkforce(Workforce.SITE_SUPERVISORS)
        reopened.openFilter()
        reopened.choosePerson(reopened.state.value.filterSheet!!.people.single())
        reopened.applyFilter()
        assertEquals("u-1", server.queries.last().assigneeId)

        viewModel(signedIn = session)
        val query = server.queries.last()
        assertNull("the list reopens on the employees, so the supervisor is not kept", query.assigneeId)
        assertEquals(Workforce.EMPLOYEES, query.workforce)
        assertEquals(2, query.isCancel)
    }

    @Test
    fun `a site supervisor reads the employees' schedules at their sites, without tabs or status`() = runTest {
        server.supervisedRows = { listOf(coming, supervisorsOwn) }
        val viewModel = viewModel(supervisor, siteId = "s-1", siteName = "North Gate")

        assertTrue(server.queries.isEmpty())
        assertEquals(CompanyScheduleQuery(workforce = Workforce.EMPLOYEES), server.supervisedQueries.last())
        val state = viewModel.state.value
        assertEquals("their own schedules are not listed here", listOf(coming), state.list.items)
        assertFalse(state.showsTabs || state.canAdd || state.canChangePeriods)
        assertTrue(state.actions(coming).isEmpty())

        viewModel.openFilter()
        val sheet = viewModel.state.value.filterSheet!!
        assertFalse(sheet.showsStatus || sheet.showsSiteFilter)
        assertFalse("no supervisors are read", "activeSupervisors" in server.calls)
        viewModel.choosePerson(sheet.choices.first { it.id == "g-1" })
        viewModel.applyFilter()
        assertEquals(CompanyScheduleQuery(assigneeId = "g-1", workforce = Workforce.EMPLOYEES), server.supervisedQueries.last())
    }

    @Test
    fun `opened from a site, the list stays on that site`() = runTest {
        val viewModel = viewModel(siteId = "s-1", siteName = "North Gate")

        assertEquals(CompanyScheduleQuery(siteId = "s-1", workforce = Workforce.EMPLOYEES), server.queries.last())
        assertFalse(viewModel.state.value.isFilterApplied)
        assertEquals("North Gate", viewModel.state.value.siteName)

        viewModel.openFilter()
        assertFalse(viewModel.state.value.filterSheet!!.showsSiteFilter)
        assertTrue("no site list is read", employees.calls.none { it == "sites" })
        viewModel.chooseStatus(ScheduleStatusFilter.ACTIVE)
        viewModel.applyFilter()
        assertEquals(CompanyScheduleQuery(isCancel = 1, siteId = "s-1", workforce = Workforce.EMPLOYEES), server.queries.last())

        viewModel.changePeriods()
        assertEquals(ScheduleListEvent.OpenPeriodChange(Workforce.EMPLOYEES, "s-1", "North Gate", null), viewModel.events.first())
    }

    @Test
    fun `editing and changing a period open their screens, checked again on the day they are tapped`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.act(coming, ScheduleAction.EDIT)
        assertEquals(ScheduleListEvent.OpenForm(coming), viewModel.events.first())
        viewModel.act(coming, ScheduleAction.CHANGE_PERIOD)
        assertEquals(ScheduleListEvent.OpenPeriodChange(Workforce.EMPLOYEES, "s-1", "North Gate", coming), viewModel.events.first())

        // The card was drawn on the 8th; it is tapped on the 20th, after the shift started.
        time.now = Instant.parse("2026-12-20T07:00:00Z")
        viewModel.act(coming, ScheduleAction.EDIT)
        viewModel.act(coming, ScheduleAction.CHANGE_PERIOD)
        assertEquals(
            listOf(
                AppMessage(uiText(R.string.you_cannot_edit_running_or_past_schedules), MessageKind.ERROR),
                AppMessage(uiText(R.string.cannot_change_started_scheduling), MessageKind.ERROR),
            ),
            shown,
        )
    }

    @Test
    fun `cancelling and deleting ask first, then change the row in place`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.act(coming, ScheduleAction.CANCEL)
        assertEquals(ScheduleQuestion(ScheduleAction.CANCEL, coming), viewModel.state.value.question)
        viewModel.confirmQuestion()
        assertEquals("cancel(sc-1)", server.calls.last())
        assertEquals(2, viewModel.state.value.list.items.first { it.id == "sc-1" }.isCancel)
        assertNull(viewModel.state.value.question)

        viewModel.act(coming, ScheduleAction.DELETE)
        viewModel.confirmQuestion()
        assertEquals("delete(sc-1)", server.calls.last())
        assertEquals(listOf("sc-2"), viewModel.state.value.list.items.map { it.id })
        assertEquals(
            listOf(
                AppMessage(uiText(R.string.cancel_schedule_successfully), MessageKind.SUCCESS),
                AppMessage(uiText(R.string.delete_schedule_successfully), MessageKind.SUCCESS),
            ),
            shown,
        )

        viewModel.act(running, ScheduleAction.DELETE)
        assertNull("a running schedule cannot be deleted", viewModel.state.value.question)

        server.changeFailure = httpFailure(400, "Already checked in")
        viewModel.act(running, ScheduleAction.CANCEL)
        viewModel.confirmQuestion()
        assertEquals(MessageKind.ERROR, shown.last().kind)
        assertEquals(1, viewModel.state.value.list.items.single().isCancel)
    }

    @Test
    fun `a role sees what its keys allow, and nothing is read without the list`() = runTest {
        val updater = viewModel(role, Permission.SCHEDULING_LIST, Permission.SCHEDULING_UPDATE)
        assertFalse(updater.state.value.canAdd)
        assertTrue(updater.state.value.canChangePeriods)
        assertEquals(listOf(ScheduleAction.EDIT, ScheduleAction.CHANGE_PERIOD, ScheduleAction.CANCEL), updater.state.value.actions(coming))

        val lister = viewModel(role, Permission.SCHEDULING_LIST)
        lister.changePeriods()
        lister.act(coming, ScheduleAction.CANCEL)
        assertNull(lister.state.value.question)

        server.calls.clear()
        val outsider = viewModel(role, Permission.SCHEDULING_ADD)
        assertFalse(outsider.state.value.canView)
        assertTrue(server.calls.isEmpty())
    }

    @Test
    fun `a schedule saved elsewhere reloads the list`() = runTest {
        viewModel()
        val before = server.queries.size
        changes.markChanged()
        assertEquals(before + 1, server.queries.size)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class ScheduleFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedCompanyScheduleRepository().apply { this.supervisors = { solutions.maham.feature.scheduling.supervisors } }
    private val employees = ScriptedEmployeeRepository().apply { this.sites = { solutions.maham.feature.scheduling.sites } }
    private val lookups = ScriptedLookupRepository(employees = staff)
    private val shiftings = ScriptedShiftingRepository().apply { siteShifts = { id -> if (id == "s-1") listOf(morning, switchedOff) else emptyList() } }
    private val instructions = ScriptedInstructionRepository().apply { siteRows = { listOf(keys, radio) } }
    private val changes = ScheduleChanges()
    private val messenger = AppMessenger()

    private suspend fun viewModel(edited: CompanySchedule? = null, user: User = company, vararg permissions: Permission) =
        ScheduleFormViewModel(edited, server, employees, lookups, shiftings, instructions, changes, signedInSession(user, *permissions), TestTime(now), messenger)

    @Test
    fun `a person brings their site, the site its shifts and instructions, and the schedule is sent`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        var state = viewModel.state.value
        assertTrue(state.canUse && state.isLoaded && !state.isEditing)
        assertTrue(state.missing.isEmpty())
        assertEquals("only active people are offered", listOf("Sara", "Omar"), state.people.map { it.label })
        assertEquals(listOf("s-1", "s-2"), state.sites.map { it.id })
        assertEquals("a schedule starts today unless another day is chosen", today, state.fromDate)
        assertFalse(state.canSave)

        viewModel.openPicker(ScheduleFormPicker.SHIFT)
        assertNull(viewModel.state.value.picker)

        viewModel.choosePerson(state.people.first { it.id == "g-1" })
        state = viewModel.state.value
        assertEquals("s-1", state.siteId)
        assertTrue("activeShiftings(s-1)" in shiftings.calls && "siteInstructions(s-1)" in instructions.calls)
        assertEquals("switched-off shifts are left out", listOf(ScheduleShiftOption("sh-1", "Morning", "08:00", "16:00")), state.shifts)

        viewModel.openPicker(ScheduleFormPicker.SHIFT)
        viewModel.chooseShift(state.shifts.single())
        viewModel.toggleInstruction(radio)
        viewModel.toggleInstruction(keys)
        assertEquals(listOf("Radio", "Keys"), viewModel.state.value.instructionTitles)
        viewModel.openDay(ScheduleDayField.TO)
        viewModel.chooseDay(LocalDate.of(2026, 12, 20))
        assertTrue(viewModel.state.value.canSave)

        viewModel.save()
        assertEquals(
            listOf(ScheduleDraft("s-1", "sh-1", "g-1", Workforce.EMPLOYEES, today, LocalDate.of(2026, 12, 20), listOf("i-2", "i-1"))),
            server.created,
        )
        assertEquals(ScheduleFormEvent.Saved, viewModel.events.first())
        assertEquals(1, changes.version.value)
        assertEquals(
            listOf(
                AppMessage(uiText(R.string.please_select_site_first), MessageKind.ERROR),
                AppMessage(uiText(R.string.schedule_created_successfully), MessageKind.SUCCESS),
            ),
            shown,
        )
    }

    @Test
    fun `a tap on the unfinished schedule names every empty choice and sends nothing`() = runTest {
        val viewModel = viewModel()
        assertTrue(viewModel.state.value.canAskForMissing)

        viewModel.showAllErrors()
        assertEquals(
            "the first day starts as today, and the shift waits for a site",
            setOf(ScheduleFormField.PERSON, ScheduleFormField.SITE, ScheduleFormField.TO_DATE),
            viewModel.state.value.missingFields,
        )

        viewModel.choosePerson(viewModel.state.value.people.first { it.id == "g-1" })
        assertEquals("the person's site brings its only shift", setOf(ScheduleFormField.TO_DATE), viewModel.state.value.missingFields)
        viewModel.save()
        assertTrue(server.created.isEmpty())
    }

    @Test
    fun `a site with one active shift has it chosen by itself, shown as fixed`() = runTest {
        val viewModel = viewModel()

        viewModel.choosePerson(viewModel.state.value.people.first { it.id == "g-1" })

        assertEquals("sh-1", viewModel.state.value.shift?.id)
        assertTrue(viewModel.state.value.hasOnlyShift)
    }

    @Test
    fun `a site with two active shifts leaves the shift to choose`() = runTest {
        shiftings.siteShifts = { listOf(morning, evening) }
        val viewModel = viewModel()

        viewModel.choosePerson(viewModel.state.value.people.first { it.id == "g-1" })

        assertNull(viewModel.state.value.shift)
        assertFalse(viewModel.state.value.hasOnlyShift)
        viewModel.chooseShift(viewModel.state.value.shifts.last())
        assertFalse(viewModel.state.value.hasOnlyShift)
    }

    @Test
    fun `a site supervisor comes with their first site, and a new first day after the last takes the last out`() = runTest {
        val viewModel = viewModel()

        viewModel.chooseWorkforce(Workforce.SITE_SUPERVISORS)
        viewModel.choosePerson(viewModel.state.value.people.single())
        assertEquals("s-2", viewModel.state.value.siteId)

        viewModel.chooseSite(sites[2])
        assertEquals("an inactive site cannot be chosen", "s-2", viewModel.state.value.siteId)

        viewModel.openDay(ScheduleDayField.TO)
        viewModel.chooseDay(LocalDate.of(2026, 12, 12))
        viewModel.openDay(ScheduleDayField.FROM)
        viewModel.chooseDay(LocalDate.of(2026, 12, 15))
        assertNull(viewModel.state.value.toDate)
    }

    @Test
    fun `the form says what has to exist first`() = runTest {
        lookups.employees = emptyList()
        employees.sites = { listOf(sites[2]) }
        val empty = viewModel()
        assertEquals(listOf(SchedulePrerequisite.ADD_EMPLOYEE, SchedulePrerequisite.ADD_SITE), empty.state.value.missing)
        empty.chooseWorkforce(Workforce.SITE_SUPERVISORS)
        assertEquals(listOf(SchedulePrerequisite.ADD_SITE), empty.state.value.missing)

        lookups.employees = staff
        employees.sites = { sites }
        val noShift = viewModel()
        noShift.chooseSite(sites[1])
        assertEquals(listOf(SchedulePrerequisite.ADD_SHIFT), noShift.state.value.missing)
        assertFalse(noShift.state.value.canSave)

        val inactiveSite = viewModel(coming.copy(siteManagementId = "s-3"))
        assertEquals("an edit whose site was switched off", SchedulePrerequisite.INACTIVE_SITE, inactiveSite.state.value.missing.first())
    }

    @Test
    fun `a started schedule keeps its person and first day, and an unchanged edit is not sent`() = runTest {
        val viewModel = viewModel(running)
        val shown = record(messenger)

        val state = viewModel.state.value
        assertTrue(state.isEditing && state.isStarted)
        assertEquals("Sara", state.personLabel)
        assertEquals(ScheduleShiftOption("sh-1", "Morning", "08:00", "16:00"), state.shift)
        assertEquals(listOf("Keys"), state.instructionTitles)
        viewModel.openPicker(ScheduleFormPicker.PERSON)
        viewModel.openDay(ScheduleDayField.FROM)
        assertNull(viewModel.state.value.picker)
        assertNull(viewModel.state.value.pickingDay)
        assertTrue(state.canSave)

        viewModel.save()
        assertTrue(server.updated.isEmpty())
        assertEquals(ScheduleFormEvent.Saved, viewModel.events.first())
        assertEquals(0, changes.version.value)

        viewModel.openDay(ScheduleDayField.TO)
        viewModel.chooseDay(LocalDate.of(2026, 12, 25))
        viewModel.save()
        assertEquals(
            listOf("sc-2" to ScheduleDraft("s-1", "sh-1", "g-1", Workforce.EMPLOYEES, LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 25), listOf("i-1"))),
            server.updated,
        )
        assertEquals(List(2) { AppMessage(uiText(R.string.schedule_updated_successfully), MessageKind.SUCCESS) }, shown)
    }

    @Test
    fun `a refusal is shown and the form stays`() = runTest {
        val viewModel = viewModel(coming)
        val shown = record(messenger)
        server.changeFailure = httpFailure(400, "Sara already works then")

        viewModel.openDay(ScheduleDayField.TO)
        viewModel.chooseDay(LocalDate.of(2026, 12, 22))
        viewModel.save()

        assertEquals(MessageKind.ERROR, shown.single().kind)
        assertFalse(viewModel.state.value.isSaving)
        assertEquals(0, changes.version.value)
    }

    @Test
    fun `a role needs the key of its form`() = runTest {
        lookups.calls.clear()
        val outsider = viewModel(null, role, Permission.SCHEDULING_LIST, Permission.SCHEDULING_UPDATE)
        assertFalse(outsider.state.value.canUse)
        assertTrue("nothing is read without the key", lookups.calls.isEmpty())
        assertTrue(viewModel(coming, role, Permission.SCHEDULING_UPDATE).state.value.canUse)
        assertTrue(viewModel(null, role, Permission.SCHEDULING_ADD).state.value.canUse)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class PeriodChangeViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedCompanyScheduleRepository().apply { this.supervisors = { solutions.maham.feature.scheduling.supervisors } }
    private val employees = ScriptedEmployeeRepository().apply { this.sites = { solutions.maham.feature.scheduling.sites } }
    private val lookups = ScriptedLookupRepository(employees = staff)
    private val shiftings = ScriptedShiftingRepository().apply { siteShifts = { listOf(evening, morning) } }
    private val changes = ScheduleChanges()
    private val messenger = AppMessenger()

    private suspend fun viewModel(start: PeriodChangeStart, user: User = company, vararg permissions: Permission) =
        PeriodChangeViewModel(start, server, employees, lookups, shiftings, changes, signedInSession(user, *permissions), TestTime(now), messenger)

    @Test
    fun `over the list, the chosen person's overlapping schedules are looked up and one is asked for`() = runTest {
        server.rows = { query -> if (query.assigneeId == "g-1") listOf(coming, coming.copy(id = "sc-5")) else emptyList() }
        val viewModel = viewModel(PeriodChangeStart(Workforce.EMPLOYEES))
        val shown = record(messenger)

        var state = viewModel.state.value
        assertTrue(state.canUse && !state.loading && !state.isLocked)
        assertEquals(listOf("s-1", "s-2"), state.sites.map { it.id })
        assertEquals(listOf("Sara", "Omar"), state.people.map { it.label })

        viewModel.submit()
        assertEquals(
            setOf(
                PeriodChangeField.SITE, PeriodChangeField.PEOPLE, PeriodChangeField.FROM_DATE, PeriodChangeField.TO_DATE,
                PeriodChangeField.SHIFT, PeriodChangeField.START_TIME, PeriodChangeField.END_TIME,
            ),
            viewModel.state.value.errors.keys,
        )

        viewModel.chooseSite(sites[0])
        assertEquals("the standard shifts are listed as the site has them", listOf("sh-4", "sh-1"), viewModel.state.value.shifts.map { it.id })
        viewModel.togglePerson(state.people.first { it.id == "g-1" })
        viewModel.closePeople()
        assertTrue("no lookup without the days", server.queries.isEmpty())
        viewModel.openDay(ScheduleDayField.FROM)
        viewModel.chooseDay(LocalDate.of(2026, 12, 12))
        viewModel.openDay(ScheduleDayField.TO)
        viewModel.chooseDay(LocalDate.of(2026, 12, 14))
        assertEquals(CompanyScheduleQuery(isCancel = 1, siteId = "s-1", assigneeId = "g-1", workforce = Workforce.EMPLOYEES), server.queries.last())
        state = viewModel.state.value
        assertTrue(state.showsSchedulePicker)
        assertEquals(listOf("Morning (10-12-2026 – 20-12-2026) (1)", "Morning (10-12-2026 – 20-12-2026) (2)"), state.overlapping.map { it.label })

        viewModel.chooseShift(state.shifts.first { it.id == "sh-1" })
        viewModel.submit()
        assertEquals(mapOf(PeriodChangeField.SCHEDULE to PeriodChangeError.SELECT_SCHEDULE), viewModel.state.value.errors)
        viewModel.openPicker(PeriodChangePicker.SCHEDULE)
        viewModel.chooseSchedule(viewModel.state.value.overlapping[1])
        viewModel.submit()

        assertEquals(
            listOf(PeriodChangeDraft(listOf("g-1"), "sc-5", "s-1", Workforce.EMPLOYEES, LocalDate.of(2026, 12, 12), LocalDate.of(2026, 12, 14), "08:00", "16:00", "Morning")),
            server.periodChanges,
        )
        assertEquals(PeriodChangeEvent.Done, viewModel.events.first())
        assertEquals(1, changes.version.value)
        assertEquals(listOf(AppMessage(uiText(R.string.period_changed_successfully), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `the button stays tappable while the form fails its checks, and a tap shows them without sending`() = runTest {
        val viewModel = viewModel(PeriodChangeStart(Workforce.EMPLOYEES))
        assertTrue(viewModel.state.value.canSubmit)
        assertFalse(viewModel.state.value.isComplete)
        assertTrue("nothing is said before the tap", viewModel.state.value.errors.isEmpty())

        viewModel.showAllErrors()

        assertTrue(PeriodChangeField.SITE in viewModel.state.value.errors)
        assertTrue(PeriodChangeField.TO_DATE in viewModel.state.value.errors)
        assertTrue(server.periodChanges.isEmpty())
    }

    @Test
    fun `on one schedule, the person is fixed and a partial change shows the server's sentence`() = runTest {
        server.periodOutcome = PeriodChangeOutcome(successCount = 0, total = 1, message = "The days overlap a leave")
        val viewModel = viewModel(PeriodChangeStart(Workforce.EMPLOYEES, "s-1", "North Gate", running))
        val shown = record(messenger)

        val state = viewModel.state.value
        assertTrue(state.isLocked)
        assertEquals(listOf("g-1"), state.personIds)
        assertEquals("Sara", state.peopleLabel)
        assertEquals("s-1", state.siteId)
        assertEquals("today's shift has started", today.plusDays(1), state.earliestDay)
        assertEquals(LocalDate.of(2026, 12, 20), state.latestDay)
        viewModel.togglePerson(state.people.first { it.id == "g-2" })
        viewModel.openPicker(PeriodChangePicker.PEOPLE)
        assertEquals(listOf("g-1"), viewModel.state.value.personIds)
        assertNull(viewModel.state.value.picker)

        viewModel.chooseMode(ShiftPickMode.NEW)
        viewModel.openPicker(PeriodChangePicker.SHIFT_NAME)
        viewModel.chooseShiftName(ShiftName.EVENING)
        assertEquals("the site's evening hours are taken", ShiftTime(20, 0) to ShiftTime(4, 0), viewModel.state.value.startTime to viewModel.state.value.endTime)
        viewModel.openDay(ScheduleDayField.FROM)
        viewModel.chooseDay(LocalDate.of(2026, 12, 9))
        viewModel.openDay(ScheduleDayField.TO)
        viewModel.chooseDay(LocalDate.of(2026, 12, 10))
        assertTrue("no lookup on one schedule", server.queries.isEmpty())

        viewModel.submit()
        assertEquals(
            listOf(PeriodChangeDraft(listOf("g-1"), "sc-2", "s-1", Workforce.EMPLOYEES, LocalDate.of(2026, 12, 9), LocalDate.of(2026, 12, 10), "20:00", "04:00", "Evening")),
            server.periodChanges,
        )
        assertEquals(listOf(AppMessage(uiText("The days overlap a leave"), MessageKind.INFO)), shown)
        assertEquals(PeriodChangeEvent.Done, viewModel.events.first())
    }

    @Test
    fun `opened from an inactive site, no site is chosen and only the active ones are offered`() = runTest {
        val viewModel = viewModel(PeriodChangeStart(Workforce.EMPLOYEES, "s-3", "Old Yard"))

        val state = viewModel.state.value
        assertNull(state.siteId)
        assertNull(state.siteLabel)
        assertEquals(listOf("s-1", "s-2"), state.sites.map { it.id })
        assertTrue(shiftings.calls.none { it.startsWith("activeShiftings") })
    }

    @Test
    fun `opened from an active site, that site starts chosen`() = runTest {
        val viewModel = viewModel(PeriodChangeStart(Workforce.EMPLOYEES, "s-1", "North Gate"))

        val state = viewModel.state.value
        assertEquals("s-1", state.siteId)
        assertEquals(listOf("s-1", "s-2"), state.sites.map { it.id })
        assertTrue("activeShiftings(s-1)" in shiftings.calls)
    }

    @Test
    fun `a schedule keeps its own site, even one that is no longer active`() = runTest {
        val viewModel = viewModel(PeriodChangeStart(Workforce.EMPLOYEES, "s-3", "Old Yard", coming.copy(siteManagementId = "s-3")))

        val state = viewModel.state.value
        assertEquals("s-3", state.siteId)
        assertEquals(listOf("s-3", "s-1", "s-2"), state.sites.map { it.id })
    }

    @Test
    fun `a schedule whose days have run out leaves nothing to choose`() = runTest {
        val viewModel = viewModel(PeriodChangeStart(Workforce.EMPLOYEES, "s-1", "North Gate", running.copy(toDate = day("2026-12-08"))))
        val shown = record(messenger)

        viewModel.openDay(ScheduleDayField.FROM)
        assertNull(viewModel.state.value.pickingDay)
        assertEquals(listOf(AppMessage(uiText(R.string.cannot_change_past_period), MessageKind.ERROR)), shown)
    }

    @Test
    fun `a refusal is shown and the sheet stays`() = runTest {
        server.changeFailure = httpFailure(400, "Nothing to change")
        val viewModel = viewModel(PeriodChangeStart(Workforce.EMPLOYEES, "s-1", "North Gate", coming))
        val shown = record(messenger)

        viewModel.chooseShift(viewModel.state.value.shifts.first { it.id == "sh-1" })
        viewModel.openDay(ScheduleDayField.FROM)
        viewModel.chooseDay(LocalDate.of(2026, 12, 10))
        viewModel.openDay(ScheduleDayField.TO)
        viewModel.chooseDay(LocalDate.of(2026, 12, 11))
        viewModel.submit()

        assertEquals("changePeriod", server.calls.last())
        assertEquals(MessageKind.ERROR, shown.single().kind)
        assertFalse(viewModel.state.value.isSubmitting)
        assertEquals(0, changes.version.value)
    }

    @Test
    fun `a role needs the update key, and nothing is read without it`() = runTest {
        val outsider = viewModel(PeriodChangeStart(Workforce.EMPLOYEES), role, Permission.SCHEDULING_LIST)
        assertFalse(outsider.state.value.canUse)
        assertTrue(lookups.calls.isEmpty() && employees.calls.isEmpty())
        assertTrue(viewModel(PeriodChangeStart(Workforce.EMPLOYEES), role, Permission.SCHEDULING_UPDATE).state.value.canUse)
    }
}
