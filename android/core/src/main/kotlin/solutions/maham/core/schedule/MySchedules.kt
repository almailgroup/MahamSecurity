package solutions.maham.core.schedule

import java.time.LocalDate
import java.time.ZoneId
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.User
import solutions.maham.core.session.SessionEndListener
import solutions.maham.core.time.dayAt

/**
 * What the list of the caller's own schedules asks the server for.
 *
 * @property search matched by the server against the site, the person and the shift name.
 * @property assigneeUserType see [MySchedules.assigneeUserTypeFor].
 */
data class MyScheduleQuery(
    val search: String? = null,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
    val assigneeUserType: Int? = null,
)

/**
 * The range of days the list is narrowed to. Either end may be left open; an end that would
 * come before the start clears the other end, so the range is never upside down.
 */
data class MyScheduleFilter(val fromDate: LocalDate? = null, val toDate: LocalDate? = null) {

    val isApplied: Boolean
        get() = fromDate != null || toDate != null

    /** A start after the chosen end clears the end. */
    fun withFromDate(date: LocalDate?): MyScheduleFilter =
        copy(fromDate = date, toDate = toDate?.takeUnless { date != null && it.isBefore(date) })

    /** An end before the chosen start clears the start. */
    fun withToDate(date: LocalDate?): MyScheduleFilter =
        copy(toDate = date, fromDate = fromDate?.takeUnless { date != null && it.isAfter(date) })
}

/** The rules of the "Shift" screen of a guard and a site supervisor. */
object MySchedules {

    /** The date pickers reach this many years past today, as in the Flutter filter. */
    const val YEARS_AHEAD = 5L

    /**
     * A site supervisor asks for the own schedules only (8); without it the server also lists
     * the schedules of the employees at the supervisor's sites. A guard sends nothing.
     */
    fun assigneeUserTypeFor(accountType: AccountType?): Int? =
        if (accountType == AccountType.SITE_SUPERVISOR) AccountType.SITE_SUPERVISOR.value else null

    /**
     * The first day the filter offers: the day the account was created on the company's clock,
     * else [today].
     */
    fun earliestDay(user: User?, zone: ZoneId, today: LocalDate): LocalDate = user?.createdAt?.dayAt(zone) ?: today

    /** The last day the filter offers. */
    fun latestDay(today: LocalDate): LocalDate = today.plusYears(YEARS_AHEAD)

    /**
     * The search as the Flutter screen sends it: trimmed and in lower case, nothing when blank.
     * The server matches without regard to case either way.
     */
    fun searchTerm(typed: String): String? = typed.trim().lowercase().takeIf { it.isNotEmpty() }
}

/**
 * The schedules the list last showed, so that the details screen opens on the same record
 * without asking the server again. Cleared when the session ends.
 */
class OpenedSchedules : SessionEndListener {

    @Volatile
    private var schedules: List<AssignedShift> = emptyList()

    fun remember(schedule: AssignedShift) {
        schedules = listOf(schedule) + schedules.filterNot { it.id == schedule.id }.take(KEPT - 1)
    }

    fun find(schedulingId: String): AssignedShift? = schedules.firstOrNull { it.id == schedulingId }

    override suspend fun onSessionEnded() {
        schedules = emptyList()
    }

    private companion object {
        // A few are enough: the user goes from the list to one schedule and back.
        const val KEPT = 5
    }
}
