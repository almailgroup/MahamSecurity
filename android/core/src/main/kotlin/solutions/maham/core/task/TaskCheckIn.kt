package solutions.maham.core.task

import java.time.ZoneId
import kotlin.time.Instant
import solutions.maham.core.home.AttendanceStatus
import solutions.maham.core.repository.HomeRepository
import solutions.maham.core.time.dayAt

/**
 * Whether the caller has an open check-in now, read from yesterday's and today's attendance as
 * Home reads it: a night shift that began yesterday is still the open check-in. The assignee
 * may update a task day only while checked in.
 */
suspend fun HomeRepository.isCheckedIn(now: Instant, zone: ZoneId): Boolean {
    val today = now.dayAt(zone)
    val days = attendance(fromDate = today.minusDays(1).toString(), toDate = today.toString())
    return AttendanceStatus.of(days, now, zone).isCheckedIn
}
