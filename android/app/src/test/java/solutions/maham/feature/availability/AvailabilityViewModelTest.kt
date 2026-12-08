package solutions.maham.feature.availability

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.EmployeeAvailability
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.repository.Workforce
import solutions.maham.core.scheduling.AvailabilityTab
import solutions.maham.core.scheduling.AvailabilityWindow
import solutions.maham.core.scheduling.UnstaffedSite
import solutions.maham.designsystem.component.SEARCH_DELAY
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedCompanyScheduleRepository
import solutions.maham.testing.ScriptedCompanyScheduleRepository.AvailabilityQuery
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

private val company: User = testUser(AccountType.COMPANY).copy(attendanceTimezone = "Asia/Kuwait")
private val role: User = company.copy(accountType = AccountType.COMPANY_ROLE)

@OptIn(ExperimentalCoroutinesApi::class)
class AvailabilityViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val sara = EmployeeAvailability(guardId = "g-1", guardName = "Sara", status = "free")
    private val gate = UnstaffedSite(siteManagementId = "s-1", siteName = "North Gate")

    private val server = ScriptedCompanyScheduleRepository().apply {
        people = { listOf(sara) }
        noEmployeeSites = { listOf(gate) }
    }

    private suspend fun viewModel(siteSupervisors: Boolean = false, user: User = company, vararg permissions: Permission) =
        AvailabilityViewModel(siteSupervisors, server, signedInSession(user, *permissions))

    @Test
    fun `the employees are searched as typed, only trimmed, and filtered by the days left`() = runTest {
        val viewModel = viewModel()

        assertEquals(AvailabilityQuery(1, null, null, Workforce.EMPLOYEES), server.availabilityQueries.last())
        assertEquals(listOf(sara), viewModel.state.value.people.items)

        viewModel.search.type(" Sara Q ")
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
        assertEquals(AvailabilityQuery(1, "Sara Q", null, Workforce.EMPLOYEES), server.availabilityQueries.last())

        viewModel.openFilter()
        assertEquals(AvailabilityWindow.ALL, viewModel.state.value.filterDraft)
        viewModel.chooseWindow(AvailabilityWindow.DAY3)
        viewModel.applyFilter()
        assertEquals(AvailabilityQuery(1, "Sara Q", "3", Workforce.EMPLOYEES), server.availabilityQueries.last())
        assertTrue(viewModel.state.value.isFilterApplied)
        assertNull(viewModel.state.value.filterDraft)

        viewModel.clearFilter()
        assertEquals(AvailabilityQuery(1, "Sara Q", null, Workforce.EMPLOYEES), server.availabilityQueries.last())
        assertFalse(viewModel.state.value.isFilterApplied)
    }

    @Test
    fun `another tab starts without search or window and loads once`() = runTest {
        val viewModel = viewModel()
        viewModel.search.type("Sara")
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
        viewModel.openFilter()
        viewModel.chooseWindow(AvailabilityWindow.FREE)
        viewModel.applyFilter()

        viewModel.chooseTab(AvailabilityTab.SITE_SUPERVISORS)
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
        assertEquals("", viewModel.search.text.toString())
        assertEquals(AvailabilityWindow.ALL, viewModel.state.value.window)
        assertEquals(
            listOf(AvailabilityQuery(1, null, null, Workforce.SITE_SUPERVISORS)),
            server.availabilityQueries.filter { it.workforce == Workforce.SITE_SUPERVISORS },
        )

        viewModel.chooseTab(AvailabilityTab.SITES_WITHOUT_EMPLOYEE)
        val state = viewModel.state.value
        assertFalse(state.showsPeople || state.showsFilter)
        assertEquals(listOf(gate), state.sites.items)
        viewModel.openFilter()
        assertNull("the site tabs have no window", viewModel.state.value.filterDraft)

        viewModel.search.type(" gate ")
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
        assertEquals(listOf("employee" to null, "employee" to "gate"), server.siteSearches)

        viewModel.chooseTab(AvailabilityTab.SITES_WITHOUT_SUPERVISOR)
        assertEquals("supervisor" to null, server.siteSearches.last())
    }

    @Test
    fun `opened for the site supervisors, their tab comes first`() = runTest {
        val viewModel = viewModel(siteSupervisors = true)

        assertEquals(AvailabilityTab.SITE_SUPERVISORS, viewModel.state.value.tab)
        assertEquals(listOf(AvailabilityQuery(1, null, null, Workforce.SITE_SUPERVISORS)), server.availabilityQueries)
    }

    @Test
    fun `a role needs both the availability and the schedule keys`() = runTest {
        val outsider = viewModel(false, role, Permission.EMPLOYEE_AVAILABILITY_LIST)
        assertFalse(outsider.state.value.canView)
        assertTrue(server.calls.isEmpty())

        val allowed = viewModel(false, role, Permission.EMPLOYEE_AVAILABILITY_LIST, Permission.SCHEDULING_LIST)
        assertTrue(allowed.state.value.canView)
        assertEquals("availability(1)", server.calls.single())
    }
}
