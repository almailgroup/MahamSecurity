package solutions.maham.core.task

import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.SiteOption
import solutions.maham.core.model.Task
import solutions.maham.core.model.TaskDay

class TaskFiltersTest {

    private val north = SiteOption(id = "site-1", name = "North")
    private val south = SiteOption(id = "site-2", name = "South")
    private val omar = EmployeeOption(id = "g-1", name = "Omar", assignedSiteId = "site-1")
    private val sara = EmployeeOption(id = "g-2", name = "Sara", assignedSiteId = "site-2")

    @Test
    fun `the search is trimmed and lower-cased, a blank one is not sent`() {
        assertEquals("north gate", taskSearchTerm("  North Gate "))
        assertNull(taskSearchTerm("   "))
    }

    @Test
    fun `a site narrows the employees, an employee brings their site along`() {
        val withSite = TaskListFilter().withEmployee(omar, sites = listOf(north, south))
        assertEquals(north, withSite.site)
        assertEquals(listOf(omar), withSite.employeesOf(listOf(omar, sara)))
        assertNull(withSite.withSite(south).employee)
        assertEquals(omar, withSite.withSite(north).employee)
        // Where the site cannot be chosen it stays out of it.
        assertNull(TaskListFilter().withEmployee(omar, sites = emptyList()).site)
        assertTrue(withSite.isApplied)
        assertFalse(TaskListFilter().isApplied)
    }

    @Test
    fun `an end before a new start is dropped, and the other way round`() {
        val day = LocalDate.of(2026, 12, 10)
        val filter = TaskListFilter(fromDate = day, toDate = day.plusDays(2))
        assertNull(filter.withFromDate(day.plusDays(5)).toDate)
        assertNull(filter.withToDate(day.minusDays(1)).fromDate)
        assertNull(TaskDayFilter(toDate = day).withFromDate(day.plusDays(1)).toDate)
        assertNull(AssignedTaskFilter(fromDate = day).withToDate(day.minusDays(1)).fromDate)
        assertNull(TaskPenaltyFilter(toDate = day).withFromDate(day.plusDays(1)).toDate)
    }

    @Test
    fun `filters reach back to the account's creation, penalties two years`() {
        val zone = ZoneId.of("Asia/Kuwait")
        val today = LocalDate.of(2026, 12, 2)
        assertEquals(LocalDate.of(2025, 3, 2), TaskFilter.earliestDay(Instant.parse("2025-03-01T22:00:00Z"), today, zone))
        assertEquals(today.minusYears(5), TaskFilter.earliestDay(null, today, zone))
        assertEquals(LocalDate.of(2024, 1, 1), TaskPenaltyFilter.earliestDay(today))
        assertEquals(listOf(null, "1", "2", "3", "4", "5", "incomplete"), TaskDayStatusFilter.entries.map { it.query })
    }

    @Test
    fun `the records hand a row to the screen it opens and announce an update`() = runBlocking {
        val records = TaskRecords()
        records.rememberDay(TaskDay(id = "d-1", status = 1))
        records.rememberTask(Task(id = "t-1"))
        assertEquals(1, records.day("d-1")?.status)
        assertEquals("t-1", records.task("t-1")?.id)

        records.recordUpdate(TaskDay(id = "d-1", status = 2))
        assertEquals(2, records.day("d-1")?.status)
        assertEquals(2, records.updatedDay.value?.status)

        records.onSessionEnded()
        assertNull(records.day("d-1"))
        assertNull(records.task("t-1"))
        assertNull(records.updatedDay.value)
    }
}
