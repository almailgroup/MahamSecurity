package solutions.maham.core.home

import java.time.ZoneId
import kotlin.time.Duration
import kotlin.time.Instant
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.RunningSchedule
import solutions.maham.core.time.dayAt

enum class AttendancePhase {
    NOT_CHECKED_IN,
    CHECKED_IN,

    /** Checked in and out again today, and not in at the moment. */
    CHECKED_OUT,
}

/**
 * Where the caller stands with today's attendance, read from the attendance of yesterday and
 * today. Yesterday is part of it because a night shift that started then is still running.
 *
 * @property latestRecordId the newest day record; the attendance details open with it.
 * @property openPunchId the check-in that has no check-out yet; a check-out closes it.
 * @property latestCheckInAt the most recent check-in of these days, finished or not; a new
 *   scan has to wait a little after it.
 * @property countedPunches the check-ins whose time adds up to the running total.
 */
data class AttendanceStatus(
    val phase: AttendancePhase = AttendancePhase.NOT_CHECKED_IN,
    val latestRecordId: String? = null,
    val openPunchId: String? = null,
    val checkedInAt: Instant? = null,
    val latestCheckInAt: Instant? = null,
    private val countedPunches: List<AttendancePunch> = emptyList(),
) {
    val isCheckedIn: Boolean
        get() = phase == AttendancePhase.CHECKED_IN

    /**
     * The time worked so far in the day that is still open: every finished check-in of that
     * day plus the running one up to [now]. Zero while not checked in.
     */
    fun workedUntil(now: Instant): Duration {
        if (!isCheckedIn) return Duration.ZERO
        return countedPunches.fold(Duration.ZERO) { total, punch ->
            val start = punch.checkIn ?: return@fold total
            val span = (punch.checkOut ?: now) - start
            // A check-out before its check-in is a broken record, not negative work.
            if (span.isNegative()) total else total + span
        }
    }

    companion object {
        /** @param days newest day first, as the server sends them. */
        fun of(days: List<DailyAttendance>, now: Instant, zone: ZoneId): AttendanceStatus {
            val openDay = days.firstOrNull { day -> day.attendances.any(AttendancePunch::isOpen) }
            val openPunch = openDay?.attendances?.firstOrNull(AttendancePunch::isOpen)
            val phase = when {
                openPunch != null -> AttendancePhase.CHECKED_IN
                days.any { it.isFinished(now, zone) } -> AttendancePhase.CHECKED_OUT
                else -> AttendancePhase.NOT_CHECKED_IN
            }
            return AttendanceStatus(
                phase = phase,
                latestRecordId = days.firstOrNull()?.id,
                openPunchId = openPunch?.id,
                checkedInAt = openPunch?.checkIn,
                latestCheckInAt = openPunch?.checkIn
                    ?: days.flatMap(DailyAttendance::attendances).mapNotNull(AttendancePunch::checkIn).maxOrNull(),
                countedPunches = openDay?.attendances.orEmpty(),
            )
        }

        private fun DailyAttendance.isFinished(now: Instant, zone: ZoneId): Boolean =
            date?.dayAt(zone) == now.dayAt(zone) && attendances.any { it.checkIn != null && it.checkOut != null }
    }
}

private val AttendancePunch.isOpen: Boolean
    get() = checkIn != null && checkOut == null

/**
 * The entry of today's schedules that the running schedule is: the same id, else the only one
 * at the same site, else the only one at that site with the same period. Null when that does
 * not single one out; the card then shows the running schedule's own period.
 */
fun RunningSchedule.matchIn(shifts: List<AssignedShift>): AssignedShift? {
    if (shifts.isEmpty()) return null
    if (!id.isNullOrEmpty()) shifts.firstOrNull { it.id == id }?.let { return it }

    val siteId = site?.id
    if (siteId.isNullOrEmpty()) return null
    val atSite = shifts.filter { it.site?.id == siteId }
    if (atSite.size == 1) return atSite.single()

    val samePeriod = atSite.filter { shift ->
        (fromDate == null || shift.fromDate == fromDate) && (toDate == null || shift.toDate == toDate)
    }
    return samePeriod.singleOrNull()
}
