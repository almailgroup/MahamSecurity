package solutions.maham.core.home

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access

class HomeDashboardTest {

    private fun role(vararg permissions: Permission) =
        Access(AccountType.COMPANY_ROLE, permissions.map { it.key }.toSet())

    private val company = Access(AccountType.COMPANY, emptySet())
    private val supervisor = Access(AccountType.SITE_SUPERVISOR, emptySet())
    private val guard = Access(AccountType.GUARD, emptySet())

    @Test
    fun `the company sees every card, in the Flutter order, then Payroll and News`() {
        assertEquals(
            listOf(
                HomeShortcut.SITE,
                HomeShortcut.SITE_SUPERVISORS,
                HomeShortcut.EMPLOYEES,
                HomeShortcut.SHIFTING,
                HomeShortcut.SCHEDULING,
                HomeShortcut.TASKS,
                HomeShortcut.PENALTIES,
                HomeShortcut.LEAVE,
                HomeShortcut.DELIVERY,
                HomeShortcut.DELIVERY_TYPES,
                HomeShortcut.PAYROLL,
                HomeShortcut.NEWS,
            ),
            HomeDashboard.shortcuts(company),
        )
    }

    @Test
    fun `a company role sees only the cards whose list it may open`() {
        assertEquals(emptyList<HomeShortcut>(), HomeDashboard.shortcuts(role()))
        assertEquals(
            listOf(HomeShortcut.SITE, HomeShortcut.TASKS, HomeShortcut.DELIVERY_TYPES),
            HomeDashboard.shortcuts(role(Permission.DELIVERY_TYPE_LIST, Permission.TASK_MAIN_LIST, Permission.SITE_LIST)),
        )
    }

    @Test
    fun `each card of a company role hangs on its own permission`() {
        val needed = mapOf(
            HomeShortcut.SITE to Permission.SITE_LIST,
            HomeShortcut.SITE_SUPERVISORS to Permission.SITE_SUPERVISOR_LIST,
            HomeShortcut.EMPLOYEES to Permission.EMPLOYEE_LIST,
            HomeShortcut.SHIFTING to Permission.SHIFTING_LIST,
            HomeShortcut.SCHEDULING to Permission.SCHEDULING_LIST,
            HomeShortcut.TASKS to Permission.TASK_MAIN_LIST,
            HomeShortcut.PENALTIES to Permission.PENALTY_LIST,
            HomeShortcut.LEAVE to Permission.LEAVE_LIST,
            HomeShortcut.DELIVERY to Permission.DELIVERY_LIST,
            HomeShortcut.DELIVERY_TYPES to Permission.DELIVERY_TYPE_LIST,
            HomeShortcut.NEWS to Permission.NEWS_CREATE_LIST,
        )

        needed.forEach { (shortcut, permission) ->
            assertEquals(listOf(shortcut), HomeDashboard.shortcuts(role(permission)))
        }
    }

    @Test
    fun `Delivery Types shows to a role that may list the types or add one`() {
        assertEquals(listOf(HomeShortcut.DELIVERY_TYPES), HomeDashboard.shortcuts(role(Permission.DELIVERY_TYPE_ADD)))
        assertEquals(emptyList<HomeShortcut>(), HomeDashboard.shortcuts(role(Permission.DELIVERY_TYPE_UPDATE)))
    }

    @Test
    fun `Payroll shows to a role that may both list the payroll and release it`() {
        assertEquals(emptyList<HomeShortcut>(), HomeDashboard.shortcuts(role(Permission.PAYROLL_SETTING_LIST)))
        assertEquals(emptyList<HomeShortcut>(), HomeDashboard.shortcuts(role(Permission.PAYROLL_RELEASE)))
        assertEquals(
            listOf(HomeShortcut.PAYROLL),
            HomeDashboard.shortcuts(role(Permission.PAYROLL_SETTING_LIST, Permission.PAYROLL_RELEASE)),
        )
    }

    @Test
    fun `a site supervisor has a fixed set of cards`() {
        assertEquals(
            listOf(
                HomeShortcut.TASKS,
                HomeShortcut.TASK_PENALTIES,
                HomeShortcut.LEAVE,
                HomeShortcut.VISITORS,
                HomeShortcut.DELIVERY,
                HomeShortcut.SHIFTING,
                HomeShortcut.SCHEDULING,
            ),
            HomeDashboard.shortcuts(supervisor),
        )
    }

    @Test
    fun `a guard has nine buttons by daily use, ending with More, and no dashboard cards`() {
        assertEquals(emptyList<HomeShortcut>(), HomeDashboard.shortcuts(guard))
        assertEquals(
            listOf(
                GuardShortcut.LEAVE,
                GuardShortcut.PAYSLIPS,
                GuardShortcut.NEWS,
                GuardShortcut.VISITOR_LOG,
                GuardShortcut.DELIVERY,
                GuardShortcut.INCIDENT_REPORT,
                GuardShortcut.CHAT,
                GuardShortcut.ASSETS,
                GuardShortcut.MORE,
            ),
            HomeDashboard.GUARD_SHORTCUTS,
        )
    }

    @Test
    fun `the dashboard is denied only to a company role without the permission`() {
        assertTrue(HomeDashboard.maySeeDashboard(company))
        assertTrue(HomeDashboard.maySeeDashboard(supervisor))
        assertTrue(HomeDashboard.maySeeDashboard(role(Permission.COMPANY_DASHBOARD)))
        assertFalse(HomeDashboard.maySeeDashboard(role(Permission.SITE_LIST)))
    }

    @Test
    fun `who has the dashboard and who checks in`() {
        assertTrue(HomeDashboard.hasDashboard(AccountType.COMPANY))
        assertTrue(HomeDashboard.hasDashboard(AccountType.COMPANY_ROLE))
        assertTrue(HomeDashboard.hasDashboard(AccountType.SITE_SUPERVISOR))
        assertFalse(HomeDashboard.hasDashboard(AccountType.GUARD))
        assertFalse(HomeDashboard.hasDashboard(null))

        assertTrue(HomeDashboard.checksIn(AccountType.GUARD))
        assertTrue(HomeDashboard.checksIn(AccountType.SITE_SUPERVISOR))
        assertFalse(HomeDashboard.checksIn(AccountType.COMPANY))
        assertFalse(HomeDashboard.checksIn(AccountType.COMPANY_ROLE))
    }

    @Test
    fun `the availability overview is for the company and for a role that may list availability`() {
        assertTrue(HomeDashboard.showsAvailability(company))
        assertTrue(HomeDashboard.showsAvailability(role(Permission.EMPLOYEE_AVAILABILITY_LIST)))
        assertFalse(HomeDashboard.showsAvailability(role(Permission.SCHEDULING_LIST)))
        assertFalse(HomeDashboard.showsAvailability(supervisor))
        assertFalse(HomeDashboard.showsAvailability(guard))
    }

    @Test
    fun `site counts are for the company side only`() {
        assertTrue(HomeDashboard.showsSiteCounts(AccountType.COMPANY))
        assertTrue(HomeDashboard.showsSiteCounts(AccountType.COMPANY_ROLE))
        assertFalse(HomeDashboard.showsSiteCounts(AccountType.SITE_SUPERVISOR))
    }

    @Test
    fun `a guard sees the alerts of supervisors and site management only`() {
        assertEquals(
            setOf(AccountType.SITE_SUPERVISOR, AccountType.SITE_MANAGEMENT),
            HomeDashboard.sosSenderTypes(AccountType.GUARD),
        )
        assertNull(HomeDashboard.sosSenderTypes(AccountType.COMPANY))
        assertNull(HomeDashboard.sosSenderTypes(AccountType.SITE_SUPERVISOR))
    }
}
