package solutions.maham.core.home

import java.time.ZoneId
import kotlin.time.Duration
import kotlin.time.Duration.Companion.hours
import kotlin.time.Duration.Companion.minutes
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.RunningSchedule
import solutions.maham.core.model.ScheduleSite

class AttendanceStatusTest {

    private val kuwait = ZoneId.of("Asia/Kuwait")
    private val now = Instant.parse("2026-03-10T12:00:00Z")

    private fun punch(id: String, checkIn: String?, checkOut: String? = null) =
        AttendancePunch(id = id, checkIn = checkIn?.let(Instant::parse), checkOut = checkOut?.let(Instant::parse))

    private fun day(id: String, date: String, vararg punches: AttendancePunch) =
        DailyAttendance(id = id, date = Instant.parse(date), attendances = punches.toList())

    @Test
    fun `with no attendance the user is not checked in`() {
        val status = AttendanceStatus.of(emptyList(), now, kuwait)

        assertEquals(AttendancePhase.NOT_CHECKED_IN, status.phase)
        assertFalse(status.isCheckedIn)
        assertNull(status.latestRecordId)
        assertNull(status.openPunchId)
        assertEquals(Duration.ZERO, status.workedUntil(now))
    }

    @Test
    fun `an open check-in means checked in, and its time runs`() {
        val days = listOf(day("day-1", "2026-03-09T21:00:00Z", punch("a-1", "2026-03-10T09:30:00Z")))

        val status = AttendanceStatus.of(days, now, kuwait)

        assertTrue(status.isCheckedIn)
        assertEquals("day-1", status.latestRecordId)
        assertEquals("a-1", status.openPunchId)
        assertEquals(Instant.parse("2026-03-10T09:30:00Z"), status.checkedInAt)
        assertEquals(2.hours + 30.minutes, status.workedUntil(now))
        assertEquals(2.hours + 31.minutes, status.workedUntil(now + 1.minutes))
    }

    @Test
    fun `earlier check-ins of the open day count towards the total`() {
        val days = listOf(
            day(
                "day-1",
                "2026-03-09T21:00:00Z",
                punch("a-1", "2026-03-10T05:00:00Z", "2026-03-10T07:00:00Z"),
                punch("a-2", "2026-03-10T11:00:00Z"),
            ),
        )

        val status = AttendanceStatus.of(days, now, kuwait)

        assertEquals("a-2", status.openPunchId)
        assertEquals(3.hours, status.workedUntil(now))
    }

    @Test
    fun `a night shift that began yesterday is still the open check-in`() {
        val days = listOf(
            day("today", "2026-03-09T21:00:00Z"),
            day("yesterday", "2026-03-08T21:00:00Z", punch("a-1", "2026-03-09T16:00:00Z")),
        )

        val status = AttendanceStatus.of(days, now, kuwait)

        assertTrue(status.isCheckedIn)
        assertEquals("a-1", status.openPunchId)
        // The details open on the newest record, as in the Flutter app.
        assertEquals("today", status.latestRecordId)
        assertEquals(20.hours, status.workedUntil(now))
    }

    @Test
    fun `a broken record with the check-out before the check-in adds nothing`() {
        val days = listOf(
            day(
                "day-1",
                "2026-03-09T21:00:00Z",
                punch("a-1", "2026-03-10T08:00:00Z", "2026-03-10T07:00:00Z"),
                punch("a-2", "2026-03-10T11:00:00Z"),
            ),
        )

        assertEquals(1.hours, AttendanceStatus.of(days, now, kuwait).workedUntil(now))
    }

    @Test
    fun `checked in and out again today means checked out, and nothing runs`() {
        val days = listOf(day("day-1", "2026-03-09T21:00:00Z", punch("a-1", "2026-03-10T05:00:00Z", "2026-03-10T09:00:00Z")))

        val status = AttendanceStatus.of(days, now, kuwait)

        assertEquals(AttendancePhase.CHECKED_OUT, status.phase)
        assertNull(status.openPunchId)
        assertEquals(Duration.ZERO, status.workedUntil(now))
    }

    @Test
    fun `yesterday's finished shift does not make today checked out`() {
        val days = listOf(day("yesterday", "2026-03-08T21:00:00Z", punch("a-1", "2026-03-09T05:00:00Z", "2026-03-09T13:00:00Z")))

        assertEquals(AttendancePhase.NOT_CHECKED_IN, AttendanceStatus.of(days, now, kuwait).phase)
    }

    private val site = ScheduleSite(id = "site-1", name = "Marina Mall")
    private val from = Instant.parse("2026-03-01T21:00:00Z")
    private val to = Instant.parse("2026-03-31T20:59:59Z")

    @Test
    fun `the running schedule is found among today's schedules by its id`() {
        val running = RunningSchedule(id = "sch-2", site = site)
        val shifts = listOf(AssignedShift(id = "sch-1", site = site), AssignedShift(id = "sch-2", site = site))

        assertEquals("sch-2", running.matchIn(shifts)?.id)
    }

    @Test
    fun `without the id it is the only schedule at the same site`() {
        val running = RunningSchedule(id = "sch-9", site = site)
        val shifts = listOf(AssignedShift(id = "sch-1", site = site), AssignedShift(id = "sch-3", site = ScheduleSite(id = "site-2")))

        assertEquals("sch-1", running.matchIn(shifts)?.id)
    }

    @Test
    fun `with several at the site it is the one with the same period`() {
        val running = RunningSchedule(id = "sch-9", site = site, fromDate = from, toDate = to)
        val shifts = listOf(
            AssignedShift(id = "sch-1", site = site, fromDate = from, toDate = Instant.parse("2026-03-15T20:59:59Z")),
            AssignedShift(id = "sch-2", site = site, fromDate = from, toDate = to),
        )

        assertEquals("sch-2", running.matchIn(shifts)?.id)
    }

    @Test
    fun `when nothing singles one out there is no match`() {
        val running = RunningSchedule(id = "sch-9", site = site, fromDate = from, toDate = to)
        val twins = listOf(
            AssignedShift(id = "sch-1", site = site, fromDate = from, toDate = to),
            AssignedShift(id = "sch-2", site = site, fromDate = from, toDate = to),
        )

        assertNull(running.matchIn(twins))
        assertNull(running.matchIn(emptyList()))
        assertNull(RunningSchedule(id = "sch-9").matchIn(listOf(AssignedShift(id = "sch-1", site = site))))
    }
}
