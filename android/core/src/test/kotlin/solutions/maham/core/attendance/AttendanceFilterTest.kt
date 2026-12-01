package solutions.maham.core.attendance

import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.EmployeeSite
import solutions.maham.core.model.EmployeeSiteDetails
import solutions.maham.core.model.SiteOption

class AttendanceFilterTest {

    private val north = SiteOption(id = "site-north", name = "North Gate", email = "north@example.com")
    private val south = SiteOption(id = "site-south", name = "South Gate")
    private val sites = listOf(north, south)

    private val omar = EmployeeOption(id = "e-1", name = "Omar", email = "omar@example.com", assignedSiteId = "site-north")
    private val sara = EmployeeOption(id = "e-2", name = "Sara", guard = EmployeeSite(siteId = "site-south"))
    private val noor = EmployeeOption(id = "e-3", name = "Noor", siteDetails = EmployeeSiteDetails(id = "site-south"))
    private val employees = listOf(omar, sara, noor)

    @Test
    fun `the status choices are sent as a status or as the timing of the check-in`() {
        assertEquals(
            listOf(null to null, null to "onTime", null to "late", 2 to null, 3 to null),
            AttendanceStatusFilter.entries.map { it.status to it.checkInTiming },
        )
        assertEquals(listOf(AccountType.GUARD, AccountType.SITE_SUPERVISOR), AttendanceWorkforce.entries.map { it.accountType })
    }

    @Test
    fun `options are labelled with name and email, or with whichever there is`() {
        assertEquals("North Gate (north@example.com)", north.label)
        assertEquals("South Gate", south.label)
        assertEquals("only@example.com", SiteOption(email = " only@example.com ").label)
        assertEquals("Omar (omar@example.com)", omar.label)
    }

    @Test
    fun `an employee's site is read from the record, then the details, then the attached site`() {
        assertEquals("site-north", omar.siteId)
        assertEquals("site-south", sara.siteId)
        assertEquals("site-south", noor.siteId)
        assertNull(EmployeeOption(id = "e-4").siteId)
    }

    @Test
    fun `a filter counts as applied once anything is chosen`() {
        assertFalse(AttendanceFilter().isApplied())
        assertTrue(AttendanceFilter(site = north).isApplied())
        assertTrue(AttendanceFilter(employee = omar).isApplied())
        assertTrue(AttendanceFilter(status = AttendanceStatusFilter.LATE).isApplied())
        assertTrue(AttendanceFilter(fromDate = LocalDate.of(2026, 11, 1)).isApplied())
        assertTrue(AttendanceFilter(toDate = LocalDate.of(2026, 11, 1)).isApplied())
    }

    @Test
    fun `the site a list was opened for is not a choice`() {
        assertFalse(AttendanceFilter(site = north).isApplied(fixedSiteId = "site-north"))
        assertTrue(AttendanceFilter(site = south).isApplied(fixedSiteId = "site-north"))
    }

    @Test
    fun `the employees on offer are those of the chosen site`() {
        assertEquals(employees, AttendanceFilter().employeesOf(employees))
        assertEquals(listOf(sara, noor), AttendanceFilter(site = south).employeesOf(employees))
    }

    @Test
    fun `choosing a site drops an employee of another site`() {
        val chosen = AttendanceFilter(employee = omar)

        assertNull(chosen.withSite(south).employee)
        assertEquals(omar, chosen.withSite(north).employee)
        assertEquals(omar, chosen.withSite(null).employee)
    }

    @Test
    fun `choosing an employee also chooses the employee's site where the site is on offer`() {
        assertEquals(AttendanceFilter(site = south, employee = sara), AttendanceFilter().withEmployee(sara, sites))
        assertEquals(AttendanceFilter(site = south, employee = sara), AttendanceFilter(site = north).withEmployee(sara, sites))
        // The sheet of a site supervisor offers no sites.
        assertEquals(AttendanceFilter(employee = sara), AttendanceFilter().withEmployee(sara, emptyList()))
        // Taking the employee out leaves the site.
        assertEquals(AttendanceFilter(site = south), AttendanceFilter(site = south, employee = sara).withEmployee(null, sites))
    }

    @Test
    fun `the two ends of the range never cross`() {
        val range = AttendanceFilter(fromDate = LocalDate.of(2026, 11, 5), toDate = LocalDate.of(2026, 11, 10))

        assertNull(range.withFromDate(LocalDate.of(2026, 11, 11)).toDate)
        assertEquals(LocalDate.of(2026, 11, 10), range.withFromDate(LocalDate.of(2026, 11, 10)).toDate)
        assertNull(range.withToDate(LocalDate.of(2026, 11, 4)).fromDate)
        assertEquals(LocalDate.of(2026, 11, 5), range.withToDate(LocalDate.of(2026, 11, 5)).fromDate)
        assertEquals(AttendanceFilter(toDate = LocalDate.of(2026, 11, 10)), range.withFromDate(null))
    }
}
