package solutions.maham.feature.shifting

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
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.shifting.ShiftName
import solutions.maham.core.shifting.ShiftTime
import solutions.maham.core.shifting.Shifting
import solutions.maham.core.shifting.ShiftingAction
import solutions.maham.core.shifting.ShiftingChanges
import solutions.maham.core.shifting.ShiftingDraft
import solutions.maham.core.shifting.ShiftingPrerequisite
import solutions.maham.core.shifting.ShiftingQuery
import solutions.maham.core.shifting.ShiftingSite
import solutions.maham.designsystem.component.SEARCH_DELAY
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedEmployeeRepository
import solutions.maham.testing.ScriptedShiftingRepository
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

private val company: User = testUser(AccountType.COMPANY).copy(attendanceTimezone = "Asia/Kuwait")
private val role: User = company.copy(accountType = AccountType.COMPANY_ROLE)
private val supervisor: User = company.copy(accountType = AccountType.SITE_SUPERVISOR)

private val gateSite = ShiftingSite(id = "s-1", name = "North Gate", isActive = 1, isDeleted = 0)
private val morning = Shifting(id = "sh-1", shiftName = "Morning", startTime = "08:00", endTime = "16:00", isActive = 1, siteManagementId = "s-1", site = gateSite)
private val custom = Shifting(id = "sh-2", shiftName = "Custom 20:00-04:00", startTime = "20:00", endTime = "04:00", isActive = 2, siteManagementId = "s-1", site = gateSite)

private val sites = listOf(
    EmployeeSite(id = "s-1", name = "North Gate", isActive = 1),
    EmployeeSite(id = "s-2", name = "Harbour", isActive = 2),
)

@OptIn(ExperimentalCoroutinesApi::class)
class ShiftingListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedShiftingRepository().apply {
        rows = { query -> listOf(morning, custom).filter { query.isActive == null || it.isActive == query.isActive } }
    }
    private val employees = ScriptedEmployeeRepository().apply { this.sites = { solutions.maham.feature.shifting.sites } }
    private val changes = ShiftingChanges()
    private val messenger = AppMessenger()

    private suspend fun viewModel(user: User = company, vararg permissions: Permission, siteId: String? = null, siteName: String? = null) =
        ShiftingListViewModel(siteId, siteName, server, employees, changes, signedInSession(user, *permissions), messenger)

    @Test
    fun `the company lists, searches and filters the shifts by status and site`() = runTest {
        val viewModel = viewModel()

        val state = viewModel.state.value
        assertEquals(listOf(morning, custom), state.list.items)
        assertTrue(state.canView && state.canAdd)
        assertEquals(ShiftingAction.entries, state.actions(morning))

        viewModel.search.type(" GATE ")
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
        assertEquals(ShiftingQuery(search = "gate"), server.queries.last())

        viewModel.openFilter()
        val sheet = viewModel.state.value.filterSheet!!
        assertTrue(sheet.showsSiteFilter)
        assertEquals(sites, sheet.sites)
        viewModel.chooseStatus(ActiveStatusFilter.INACTIVE)
        viewModel.chooseSite(sites[0])
        assertEquals("North Gate", viewModel.state.value.filterSheet?.siteLabel)
        viewModel.applyFilter()
        assertEquals(ShiftingQuery(search = "gate", isActive = 2, siteId = "s-1"), server.queries.last())
        assertTrue(viewModel.state.value.isFilterApplied)
        assertEquals(listOf(custom), viewModel.state.value.list.items)

        viewModel.openFilter()
        assertEquals("the sites are read once", 1, employees.calls.count { it == "sites" })
        viewModel.clearFilter()
        assertEquals(ShiftingQuery(search = "gate"), server.queries.last())
        assertFalse(viewModel.state.value.isFilterApplied)
    }

    @Test
    fun `opened from a site, the list stays on that site`() = runTest {
        val viewModel = viewModel(siteId = "s-1", siteName = "North Gate")

        assertEquals(ShiftingQuery(siteId = "s-1"), server.queries.last())
        assertFalse(viewModel.state.value.isFilterApplied)
        assertEquals("North Gate", viewModel.state.value.siteName)
        viewModel.openFilter()
        assertFalse(viewModel.state.value.filterSheet!!.showsSiteFilter)
        viewModel.chooseStatus(ActiveStatusFilter.ACTIVE)
        viewModel.applyFilter()
        assertEquals(ShiftingQuery(isActive = 1, siteId = "s-1"), server.queries.last())
        viewModel.clearFilter()
        assertEquals(ShiftingQuery(siteId = "s-1"), server.queries.last())
        assertTrue("no site list is read", employees.calls.none { it == "sites" })
    }

    @Test
    fun `a site supervisor reads their sites' shifts without a site and changes nothing`() = runTest {
        val viewModel = viewModel(supervisor, siteId = "s-1")

        assertEquals("the server takes no site from a site supervisor", ShiftingQuery(), server.queries.last())
        val state = viewModel.state.value
        assertTrue(state.canView)
        assertFalse(state.canAdd)
        assertTrue(state.actions(morning).isEmpty())
        viewModel.add()
        viewModel.act(morning, ShiftingAction.DELETE)
        assertNull(viewModel.state.value.question)
    }

    @Test
    fun `a role sees what its keys allow, and nothing is read without the list`() = runTest {
        val lister = viewModel(role, Permission.SHIFTING_LIST, Permission.SHIFTING_ADD)
        assertTrue(lister.state.value.canAdd)
        assertTrue(lister.state.value.actions(morning).isEmpty())

        val updater = viewModel(role, Permission.SHIFTING_LIST, Permission.SHIFTING_UPDATE)
        assertFalse(updater.state.value.canAdd)
        assertEquals(listOf(ShiftingAction.TOGGLE_STATUS, ShiftingAction.EDIT), updater.state.value.actions(morning))
        updater.act(morning, ShiftingAction.EDIT)
        assertEquals(ShiftingListEvent.OpenForm(morning), updater.events.first())

        server.calls.clear()
        val outsider = viewModel(role, Permission.SHIFTING_ADD)
        assertFalse(outsider.state.value.canView)
        assertTrue(server.calls.isEmpty())
    }

    @Test
    fun `switching and deleting ask first, then change the row in place`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.act(morning, ShiftingAction.TOGGLE_STATUS)
        assertEquals(ShiftingQuestion(ShiftingAction.TOGGLE_STATUS, morning), viewModel.state.value.question)
        viewModel.confirmQuestion()
        assertEquals("toggleStatus(sh-1)", server.calls.last())
        assertEquals(2, viewModel.state.value.list.items.first { it.id == "sh-1" }.isActive)
        assertNull(viewModel.state.value.question)

        viewModel.act(custom, ShiftingAction.DELETE)
        viewModel.confirmQuestion()
        assertEquals("delete(sh-2)", server.calls.last())
        assertEquals(listOf("sh-1"), viewModel.state.value.list.items.map { it.id })
        assertEquals(listOf(AppMessage(uiText(R.string.shift_deleted_successfully), MessageKind.SUCCESS)), shown)

        server.changeFailure = httpFailure(400, "Shift is scheduled")
        viewModel.act(morning, ShiftingAction.DELETE)
        viewModel.confirmQuestion()
        assertEquals(MessageKind.ERROR, shown.last().kind)
        assertEquals(listOf("sh-1"), viewModel.state.value.list.items.map { it.id })
    }

    @Test
    fun `a shift saved on the form reloads the list`() = runTest {
        viewModel()
        val before = server.queries.size
        changes.markChanged()
        assertEquals(before + 1, server.queries.size)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class ShiftingFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedShiftingRepository()
    private val employees = ScriptedEmployeeRepository().apply { this.sites = { solutions.maham.feature.shifting.sites } }
    private val changes = ShiftingChanges()
    private val messenger = AppMessenger()

    private suspend fun viewModel(edited: Shifting? = null, user: User = company, vararg permissions: Permission) =
        ShiftingFormViewModel(edited, server, employees, changes, signedInSession(user, *permissions), messenger)

    @Test
    fun `a new shift takes a duty type, an active site and its hours`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        var state = viewModel.state.value
        assertTrue(state.canUse && state.isLoaded && !state.isEditing)
        assertEquals(listOf(sites[0]), state.activeSites)
        assertFalse(state.canSave)

        viewModel.chooseName(ShiftName.MORNING)
        viewModel.chooseSite(sites[1])
        assertNull("an inactive site cannot take a shift", viewModel.state.value.siteId)
        viewModel.chooseSite(sites[0])

        viewModel.openTime(ShiftTimeField.TO)
        assertNull("the end is chosen after the start", viewModel.state.value.pickingTime)
        viewModel.openTime(ShiftTimeField.FROM)
        viewModel.chooseTime(ShiftTime(8, 0))
        viewModel.openTime(ShiftTimeField.TO)
        viewModel.chooseTime(ShiftTime(8, 0))
        state = viewModel.state.value
        assertTrue(state.hasTimeError)
        assertFalse(state.canSave)

        viewModel.openTime(ShiftTimeField.FROM)
        viewModel.chooseTime(ShiftTime(20, 0))
        assertNull("a new start clears the end", viewModel.state.value.toTime)
        viewModel.openTime(ShiftTimeField.TO)
        viewModel.chooseTime(ShiftTime(4, 0))
        assertTrue("a shift may run past midnight", viewModel.state.value.canSave)

        viewModel.save()
        assertEquals(listOf(ShiftingDraft("s-1", "Morning", "20:00", "04:00")), server.created)
        assertEquals(ShiftingFormEvent.Saved, viewModel.events.first())
        assertEquals(1, changes.version.value)
        assertEquals(listOf(AppMessage(uiText(R.string.shifting_created_successfully), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `a tap on the unfinished form names every empty choice, the end only once the start is set`() = runTest {
        val viewModel = viewModel()
        assertTrue(viewModel.state.value.canAskForMissing)
        assertTrue(viewModel.state.value.missingFields.isEmpty())

        viewModel.showAllErrors()
        assertEquals(setOf(ShiftingFormField.NAME, ShiftingFormField.SITE, ShiftingFormField.FROM_TIME), viewModel.state.value.missingFields)

        viewModel.chooseName(ShiftName.MORNING)
        viewModel.openTime(ShiftTimeField.FROM)
        viewModel.chooseTime(ShiftTime(8, 0))
        assertEquals(setOf(ShiftingFormField.SITE, ShiftingFormField.TO_TIME), viewModel.state.value.missingFields)
        viewModel.save()
        assertTrue(server.created.isEmpty())
    }

    @Test
    fun `an edit keeps the site, and a custom name is read-only`() = runTest {
        val viewModel = viewModel(custom)

        val state = viewModel.state.value
        assertTrue(state.isEditing)
        assertFalse(state.canChooseSite)
        assertEquals("Custom 20:00-04:00", state.keptName)
        assertEquals("North Gate", state.siteTitle)
        viewModel.openPicker(ShiftingFormPicker.NAME)
        viewModel.openPicker(ShiftingFormPicker.SITE)
        assertNull(viewModel.state.value.picker)
        viewModel.chooseName(ShiftName.EVENING)

        viewModel.save()
        assertEquals(listOf("sh-2" to ShiftingDraft("s-1", "Custom 20:00-04:00", "20:00", "04:00")), server.updated)
    }

    @Test
    fun `the form says what is missing first, and a role needs the key of its form`() = runTest {
        employees.sites = { listOf(sites[1]) }
        val adding = viewModel()
        assertEquals(ShiftingPrerequisite.ADD_SITE, adding.state.value.missing)

        employees.sites = { sites }
        val editing = viewModel(morning.copy(siteManagementId = "s-2"))
        assertEquals(ShiftingPrerequisite.INACTIVE_SITE, editing.state.value.missing)
        assertFalse(editing.state.value.canSave)

        employees.calls.clear()
        val outsider = viewModel(null, role, Permission.SHIFTING_LIST, Permission.SHIFTING_UPDATE)
        assertFalse(outsider.state.value.canUse)
        assertTrue("nothing is read without the key", employees.calls.isEmpty())
        assertTrue(viewModel(morning, role, Permission.SHIFTING_UPDATE).state.value.canUse)
    }
}
