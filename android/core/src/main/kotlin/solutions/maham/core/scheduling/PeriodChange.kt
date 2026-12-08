package solutions.maham.core.scheduling

import java.time.LocalDate
import java.time.ZoneId
import solutions.maham.core.repository.Workforce
import solutions.maham.core.shifting.ShiftName
import solutions.maham.core.shifting.ShiftTime

/** Whether the new period keeps one of the site's shifts or names new hours. */
enum class ShiftPickMode { EXISTING, NEW }

/** The fields of "Change Period" an error can stand under. */
enum class PeriodChangeField { SITE, PEOPLE, FROM_DATE, TO_DATE, SCHEDULE, SHIFT, SHIFT_NAME, START_TIME, END_TIME }

/** Why a field of "Change Period" is refused, in the Flutter sheet's words. */
enum class PeriodChangeError {
    SELECT_SITE,
    SELECT_EMPLOYEE,
    SELECT_SITE_SUPERVISOR,
    FROM_DATE_REQUIRED,
    PAST_PERIOD,
    OUTSIDE_SCHEDULE,
    TO_DATE_REQUIRED,
    FROM_AFTER_TO,
    SELECT_SHIFT,
    SELECT_SHIFT_NAME,
    SELECT_START_TIME,
    SELECT_END_TIME,
    SAME_TIMES,
    SELECT_SCHEDULE,
    PAST_TIME,
}

/**
 * What "Change Period" holds when it is sent.
 *
 * @property isLocked opened from one schedule: the person is fixed and the period stays inside it.
 * @property earliestDay the first day the period may start.
 * @property latestDay a locked schedule's last day.
 * @property overlapping the active schedules of the one chosen person that the period overlaps.
 */
data class PeriodChangeInput(
    val siteId: String?,
    val personIds: List<String>,
    val workforce: Workforce,
    val fromDay: LocalDate?,
    val toDay: LocalDate?,
    val mode: ShiftPickMode,
    val shiftId: String?,
    val shiftName: String,
    val startTime: ShiftTime?,
    val endTime: ShiftTime?,
    val isLocked: Boolean,
    val earliestDay: LocalDate,
    val latestDay: LocalDate?,
    val overlapping: List<ScheduleChoice>,
    val scheduleId: String?,
)

/** The rules of "Change Period" (Flutter `ChangeSchedulePeriodView`). */
object PeriodChangeRules {

    /** The checks of the Flutter sheet, in its order; the first error of each field shows. */
    fun validate(input: PeriodChangeInput, clock: ScheduleClock): Map<PeriodChangeField, PeriodChangeError> {
        val errors = mutableMapOf<PeriodChangeField, PeriodChangeError>()
        val today = clock.today
        if (input.siteId == null) errors[PeriodChangeField.SITE] = PeriodChangeError.SELECT_SITE
        if (input.personIds.isEmpty()) {
            errors[PeriodChangeField.PEOPLE] =
                if (input.workforce == Workforce.SITE_SUPERVISORS) PeriodChangeError.SELECT_SITE_SUPERVISOR else PeriodChangeError.SELECT_EMPLOYEE
        }
        val from = input.fromDay
        val to = input.toDay
        when {
            from == null -> errors[PeriodChangeField.FROM_DATE] = PeriodChangeError.FROM_DATE_REQUIRED
            from.isBefore(today) -> errors[PeriodChangeField.FROM_DATE] = PeriodChangeError.PAST_PERIOD
            input.isLocked && (from.isBefore(input.earliestDay) || input.latestDay?.let { from.isAfter(it) } == true) ->
                errors[PeriodChangeField.FROM_DATE] = PeriodChangeError.OUTSIDE_SCHEDULE
        }
        when {
            to == null -> errors[PeriodChangeField.TO_DATE] = PeriodChangeError.TO_DATE_REQUIRED
            from != null && from.isAfter(to) -> errors[PeriodChangeField.TO_DATE] = PeriodChangeError.FROM_AFTER_TO
            input.isLocked && input.latestDay?.let { to.isAfter(it) } == true -> errors[PeriodChangeField.TO_DATE] = PeriodChangeError.OUTSIDE_SCHEDULE
        }
        when (input.mode) {
            ShiftPickMode.EXISTING -> if (input.shiftId == null) errors[PeriodChangeField.SHIFT] = PeriodChangeError.SELECT_SHIFT
            ShiftPickMode.NEW -> if (ShiftName.of(input.shiftName) == null) errors[PeriodChangeField.SHIFT_NAME] = PeriodChangeError.SELECT_SHIFT_NAME
        }
        if (input.startTime == null) errors[PeriodChangeField.START_TIME] = PeriodChangeError.SELECT_START_TIME
        if (input.endTime == null) errors[PeriodChangeField.END_TIME] = PeriodChangeError.SELECT_END_TIME
        if (input.startTime != null && input.startTime == input.endTime) errors[PeriodChangeField.END_TIME] = PeriodChangeError.SAME_TIMES
        if (!input.isLocked && input.overlapping.size > 1 && input.scheduleId == null) {
            errors[PeriodChangeField.SCHEDULE] = PeriodChangeError.SELECT_SCHEDULE
        }
        if (PeriodChangeField.START_TIME !in errors && from == today && input.startTime != null && clock.now > input.startTime) {
            errors[PeriodChangeField.START_TIME] = PeriodChangeError.PAST_TIME
        }
        return errors
    }

    /**
     * The duty type sent with the period: the chosen one for new hours, or the existing shift's
     * when it is one of the three; null lets the server name the hours itself.
     */
    fun shiftNameToSend(mode: ShiftPickMode, shiftName: String): String? {
        val name = shiftName.trim()
        val prefersName = mode == ShiftPickMode.NEW || (ShiftName.of(name) != null && !ShiftName.isCustom(name))
        return name.takeIf { prefersName && it.isNotEmpty() }
    }

    /**
     * The schedules of [schedules] the period from [from] to [to] overlaps, labelled for the
     * picker. Only active ones count.
     */
    fun overlapping(schedules: List<CompanySchedule>, from: LocalDate, to: LocalDate, zone: ZoneId): List<ScheduleChoice> {
        val choices = schedules.mapNotNull { schedule ->
            val id = schedule.id ?: return@mapNotNull null
            val start = schedule.fromDay(zone) ?: return@mapNotNull null
            val end = schedule.toDay(zone) ?: return@mapNotNull null
            if (!schedule.isActiveSchedule || start.isAfter(to) || end.isBefore(from)) return@mapNotNull null
            ScheduleChoice(id, ScheduleRules.scheduleLabel(schedule, start, end))
        }
        return ScheduleRules.uniqueLabels(choices)
    }

    /** Shifts with hours of their own go last, as in the Flutter list. */
    fun <T> standardFirst(shifts: List<T>, name: (T) -> String?): List<T> {
        val (custom, standard) = shifts.partition { ShiftName.isCustom(name(it)) }
        return standard + custom
    }
}
