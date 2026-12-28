package solutions.maham.core.scheduling

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.EmployeeAvailability
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access

class AvailabilityRulesTest {

    private fun access(type: AccountType, vararg permissions: Permission) = Access(type, permissions.map { it.key }.toSet())

    @Test
    fun aCompanyRole_needsTheAvailabilityKeyOnly() {
        assertTrue(access(AccountType.COMPANY).allows(AvailabilityRules.LIST))
        assertTrue(access(AccountType.COMPANY_ROLE, Permission.EMPLOYEE_AVAILABILITY_LIST).allows(AvailabilityRules.LIST))
        assertTrue(access(AccountType.COMPANY_ROLE, Permission.EMPLOYEE_AVAILABILITY_LIST, Permission.SCHEDULING_LIST).allows(AvailabilityRules.LIST))
        // The schedule key alone no longer opens it, as the server asks for the availability key.
        assertFalse(access(AccountType.COMPANY_ROLE, Permission.SCHEDULING_LIST).allows(AvailabilityRules.LIST))
        assertFalse(access(AccountType.COMPANY_ROLE).allows(AvailabilityRules.LIST))
        assertFalse(access(AccountType.SITE_SUPERVISOR).allows(AvailabilityRules.LIST))
        assertFalse(access(AccountType.GUARD).allows(AvailabilityRules.LIST))
    }

    @Test
    fun theBadge_readsFreeTheWindowOrTheDays() {
        assertEquals(AvailabilityBadge.Free, AvailabilityRules.badge(EmployeeAvailability(status = "Free", daysLeft = 4)))
        assertEquals(AvailabilityBadge.Window(AvailabilityWindow.DAY3), AvailabilityRules.badge(EmployeeAvailability(status = "busy", daysLeft = 3)))
        assertEquals(AvailabilityBadge.EndsToday, AvailabilityRules.badge(EmployeeAvailability(status = "busy", daysLeft = 0)))
        assertEquals(AvailabilityBadge.EndsToday, AvailabilityRules.badge(EmployeeAvailability(status = "busy")))
        assertEquals(AvailabilityBadge.Days(12), AvailabilityRules.badge(EmployeeAvailability(status = "busy", daysLeft = 12)))
    }

    @Test
    fun theGap_showsOnlyWhenThereAreFreeDays() {
        assertEquals(2, AvailabilityRules.gapDays(EmployeeAvailability(gapFreeDays = 2)))
        assertNull(AvailabilityRules.gapDays(EmployeeAvailability(gapFreeDays = 0)))
        assertNull(AvailabilityRules.gapDays(EmployeeAvailability()))
    }
}
