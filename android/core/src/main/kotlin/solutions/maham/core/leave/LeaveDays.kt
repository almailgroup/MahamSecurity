package solutions.maham.core.leave

import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.Holiday
import solutions.maham.core.time.dayAt

/*
 * The days of a leave range as the apply form counts them: week-offs are skipped, holidays are
 * counted but shown, and the server drops both from the request.
 */

/** The server's number of a weekday: 0 Sunday to 6 Saturday. */
val LocalDate.serverWeekday: Int
    get() = dayOfWeek.value % 7

fun isWeekOff(day: LocalDate, weekOffDays: Collection<Int>): Boolean = day.serverWeekday in weekOffDays

/** The days from [start] to [end] that are not week-offs. */
fun workingDays(start: LocalDate, end: LocalDate, weekOffDays: Collection<Int>): List<LocalDate> {
    if (end.isBefore(start)) return emptyList()
    return generateSequence(start) { it.plusDays(1) }
        .takeWhile { !it.isAfter(end) }
        .filterNot { isWeekOff(it, weekOffDays) }
        .toList()
}

/** True when every day from [start] to [end] is a week-off, so the range counts no day at all. */
fun onlyWeekOffs(start: LocalDate, end: LocalDate, weekOffDays: Collection<Int>): Boolean =
    weekOffDays.isNotEmpty() && !end.isBefore(start) && workingDays(start, end, weekOffDays).isEmpty()

/**
 * The company's holidays by day on its clock, with their titles; a holiday without a title has
 * a blank one. Where two fall on one day the first listed wins, as in the Flutter form.
 */
fun holidaysByDay(holidays: List<Holiday>, zone: ZoneId): Map<LocalDate, String> {
    val days = LinkedHashMap<LocalDate, String>()
    holidays.forEach { holiday ->
        val day = holiday.date?.dayAt(zone) ?: return@forEach
        days.putIfAbsent(day, holiday.title?.trim().orEmpty())
    }
    return days
}

/**
 * Why a day is not worked.
 *
 * @property holiday the holiday's title, blank for one without a title; null when the day is no holiday.
 */
data class NonWorkingReason(val weekOff: Boolean, val holiday: String?)

/** One line of the days of a range: a working day, or a run of days off for the same reason. */
sealed interface LeaveRangeEntry {
    data class Working(val day: LocalDate) : LeaveRangeEntry

    data class NonWorking(val start: LocalDate, val end: LocalDate, val reason: NonWorkingReason) : LeaveRangeEntry
}

/**
 * The days from [start] to [end] for the custom durations and the notices of the form. Days off
 * that follow each other for the same reason are one entry.
 *
 * @param holidays the company's holidays as [holidaysByDay] gives them.
 */
fun leaveRangeEntries(
    start: LocalDate,
    end: LocalDate,
    weekOffDays: Collection<Int>,
    holidays: Map<LocalDate, String>,
): List<LeaveRangeEntry> {
    if (end.isBefore(start)) return emptyList()
    val entries = mutableListOf<LeaveRangeEntry>()
    var run: LeaveRangeEntry.NonWorking? = null
    var day = start
    while (!day.isAfter(end)) {
        val weekOff = isWeekOff(day, weekOffDays)
        val holiday = holidays[day]
        val current = run
        if (!weekOff && holiday == null) {
            current?.let(entries::add)
            run = null
            entries += LeaveRangeEntry.Working(day)
        } else {
            val reason = NonWorkingReason(weekOff, holiday)
            if (current != null && current.reason == reason && ChronoUnit.DAYS.between(current.end, day) == 1L) {
                run = current.copy(end = day)
            } else {
                current?.let(entries::add)
                run = LeaveRangeEntry.NonWorking(day, day, reason)
            }
        }
        day = day.plusDays(1)
    }
    run?.let(entries::add)
    return entries
}

/**
 * The days a site supervisor's request for an employee must cover with that employee's
 * schedules on the supervisor's sites, and which of them do not.
 *
 * @property noActiveSchedule the employee has no schedule there at all.
 */
data class LeaveScheduleConflict(val days: List<LocalDate>, val noActiveSchedule: Boolean) {
    companion object {
        /**
         * The working days of [workingDays] outside every schedule of [schedules] (first and
         * last day, on the company's clock); null when all are covered.
         */
        fun of(workingDays: List<LocalDate>, schedules: List<ClosedRange<LocalDate>>): LeaveScheduleConflict? {
            if (workingDays.isEmpty()) return null
            val uncovered = workingDays.filter { day -> schedules.none { day in it } }
            if (uncovered.isEmpty()) return null
            return LeaveScheduleConflict(uncovered, noActiveSchedule = schedules.isEmpty())
        }
    }
}

/**
 * The first and last days of [schedules] on the company's clock. A schedule without both, or
 * that ends before it starts, covers nothing.
 */
fun scheduleWindows(schedules: List<AssignedShift>, zone: ZoneId): List<ClosedRange<LocalDate>> = schedules.mapNotNull { schedule ->
    val from = schedule.fromDate?.dayAt(zone) ?: return@mapNotNull null
    val to = schedule.toDate?.dayAt(zone) ?: return@mapNotNull null
    if (to.isBefore(from)) null else from..to
}
