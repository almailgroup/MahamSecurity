package solutions.maham.core.schedule

import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.User

class MySchedulesTest {

    private val kuwait = ZoneId.of("Asia/Kuwait")
    private val today = LocalDate.of(2026, 11, 12)

    @Test
    fun `only a site supervisor narrows the list to the own schedules`() {
        assertEquals(8, MySchedules.assigneeUserTypeFor(AccountType.SITE_SUPERVISOR))
        assertNull(MySchedules.assigneeUserTypeFor(AccountType.GUARD))
        assertNull(MySchedules.assigneeUserTypeFor(null))
    }

    @Test
    fun `the filter reaches from the day the account was created to five years ahead`() {
        // 22:30 UTC on the 1st of March is already the 2nd in Kuwait.
        val user = User(createdAt = Instant.parse("2025-03-01T22:30:00Z"))

        assertEquals(LocalDate.of(2025, 3, 2), MySchedules.earliestDay(user, kuwait, today))
        assertEquals(today, MySchedules.earliestDay(User(), kuwait, today))
        assertEquals(LocalDate.of(2031, 11, 12), MySchedules.latestDay(today))
    }

    @Test
    fun `the range never turns upside down`() {
        val range = MyScheduleFilter().withFromDate(LocalDate.of(2026, 11, 1)).withToDate(LocalDate.of(2026, 11, 30))
        assertTrue(range.isApplied)

        assertEquals(MyScheduleFilter(toDate = LocalDate.of(2026, 10, 1)), range.withToDate(LocalDate.of(2026, 10, 1)))
        assertEquals(MyScheduleFilter(fromDate = LocalDate.of(2026, 12, 5)), range.withFromDate(LocalDate.of(2026, 12, 5)))
        assertFalse(MyScheduleFilter().isApplied)
    }

    @Test
    fun `the search is sent trimmed and in lower case, and not at all when blank`() {
        assertEquals("north gate", MySchedules.searchTerm("  North Gate "))
        assertNull(MySchedules.searchTerm("   "))
    }

    @Test
    fun `opened schedules are found by id until the session ends`() = runBlocking {
        val opened = OpenedSchedules()
        opened.remember(AssignedShift(id = "s-1"))
        opened.remember(AssignedShift(id = "s-2"))
        opened.remember(AssignedShift(id = "s-1", toDate = Instant.parse("2026-12-01T00:00:00Z")))

        assertEquals(Instant.parse("2026-12-01T00:00:00Z"), opened.find("s-1")?.toDate)
        assertEquals("s-2", opened.find("s-2")?.id)
        assertNull(opened.find("s-3"))

        opened.onSessionEnded()
        assertNull(opened.find("s-1"))
    }
}
