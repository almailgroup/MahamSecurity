package solutions.maham.core.scheduling

import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import kotlin.time.Instant
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.Permission
import solutions.maham.core.repository.Workforce
import solutions.maham.core.session.Access
import solutions.maham.core.session.AccessRule
import solutions.maham.core.shifting.ChangeLog
import solutions.maham.core.shifting.ShiftTime
import solutions.maham.core.sitesupervisor.SiteSupervisor
import solutions.maham.core.time.at

/** What the buttons of a schedule card do, in the Flutter card's order. */
enum class ScheduleAction { EDIT, CHANGE_PERIOD, DELETE, CANCEL }

/** The status filter of the schedule list; [isCancel] is the server's value, null for both. */
enum class ScheduleStatusFilter(val isCancel: Int?) {
    ALL(null),
    ACTIVE(CompanySchedule.ACTIVE_SCHEDULE),
    CANCELLED(CompanySchedule.CANCELLED_SCHEDULE),
}

/** The day and the time of day on the company's clock, which every schedule rule is read on. */
data class ScheduleClock(val today: LocalDate, val now: ShiftTime) {

    val tomorrow: LocalDate
        get() = today.plusDays(1)

    companion object {
        fun of(instant: Instant, zone: ZoneId): ScheduleClock {
            val local = instant.at(zone)
            return ScheduleClock(local.toLocalDate(), ShiftTime(local.hour, local.minute))
        }
    }
}

/**
 * Who may do what with schedules. The server checks the same keys (`schedulingRouter`): every
 * call needs `scheduling_list`; adding needs `scheduling_add`; changing, changing a period and
 * cancelling need `scheduling_update`; deleting needs `scheduling_delete`. A site supervisor sees
 * the schedules at their sites and changes nothing.
 */
object ScheduleRules {

    private val COMPANY_SIDE = setOf(AccountType.COMPANY, AccountType.COMPANY_ROLE)
    private val MANAGERS = COMPANY_SIDE + AccountType.SITE_SUPERVISOR

    val LIST = AccessRule(MANAGERS, listOf(Permission.SCHEDULING_LIST))

    /** The add button needs the list key as well, as in the Flutter list. */
    val ADD = AccessRule(COMPANY_SIDE, listOf(Permission.SCHEDULING_LIST, Permission.SCHEDULING_ADD))

    /** The add form itself (Flutter `PermissionGuard`). */
    val ADD_FORM = AccessRule(COMPANY_SIDE, listOf(Permission.SCHEDULING_ADD))
    val UPDATE = AccessRule(COMPANY_SIDE, listOf(Permission.SCHEDULING_UPDATE))
    val DELETE = AccessRule(COMPANY_SIDE, listOf(Permission.SCHEDULING_DELETE))

    /** The form's dates reach this far, as the Flutter date pickers do. */
    val LATEST_DAY: LocalDate = LocalDate.of(2100, 1, 1)

    /**
     * The first day a schedule's period can still be changed from: today, or tomorrow once
     * today's shift has started, and never before the schedule itself starts (Flutter
     * `changePeriodMinYmd`). A schedule without a start time counts as started.
     */
    fun earliestChangeDay(clock: ScheduleClock, scheduleFrom: LocalDate?, shiftStart: String?): LocalDate {
        var earliest = clock.today
        if (scheduleFrom != null && !scheduleFrom.isAfter(clock.today)) {
            val start = ShiftTime.parse(shiftStart)
            if (start == null || clock.now >= start) earliest = clock.tomorrow
        }
        if (scheduleFrom != null && scheduleFrom.isAfter(earliest)) earliest = scheduleFrom
        return earliest
    }

    /** The Flutter list's rules, on calendar days of the company's clock. */
    fun actions(access: Access, schedule: CompanySchedule, clock: ScheduleClock, zone: ZoneId): List<ScheduleAction> {
        val canUpdate = access.allows(UPDATE)
        val canDelete = access.allows(DELETE)
        val from = schedule.fromDay(zone)
        val to = schedule.toDay(zone)
        val isActive = schedule.isActiveSchedule
        val nothingDeleted = schedule.site?.isDeletedRecord != true && schedule.guard?.isDeletedRecord != true &&
            schedule.shift?.isDeletedRecord != true
        val nothingInactive = schedule.site?.isInactive != true && schedule.guard?.isInactive != true && schedule.shift?.isInactive != true
        val endsAfterToday = to != null && to.isAfter(clock.today)
        return buildList {
            if (canUpdate && isActive && endsAfterToday && nothingDeleted && nothingInactive) add(ScheduleAction.EDIT)
            if (canUpdate && isActive && nothingDeleted && to != null &&
                !earliestChangeDay(clock, from, schedule.shift?.startTime).isAfter(to)
            ) {
                add(ScheduleAction.CHANGE_PERIOD)
            }
            if (canDelete && from != null && from.isAfter(clock.today)) add(ScheduleAction.DELETE)
            // The server asks `scheduling_update` to cancel, where the Flutter list asked for the delete key.
            if (canUpdate && isActive && endsAfterToday && nothingDeleted) add(ScheduleAction.CANCEL)
        }
    }

    /** A schedule that has started keeps its person and its first day. */
    fun hasStarted(schedule: CompanySchedule, clock: ScheduleClock, zone: ZoneId): Boolean {
        val from = schedule.fromDay(zone) ?: return false
        return !from.isAfter(clock.today)
    }

    /** `2026-12-01 To 2026-12-31`, with "To" in English as in the Flutter card. */
    fun dates(schedule: CompanySchedule, zone: ZoneId): String? {
        val from = schedule.fromDay(zone) ?: return null
        val to = schedule.toDay(zone) ?: return null
        return "$from To $to"
    }

    /** `Morning (01-12-2026 – 31-12-2026)`, as the period change lists a schedule. */
    fun scheduleLabel(schedule: CompanySchedule, from: LocalDate, to: LocalDate): String {
        val name = schedule.shift?.shiftName?.trim()?.takeIf { it.isNotEmpty() }
        val times = listOfNotNull(schedule.shift?.startTime, schedule.shift?.endTime).map { it.trim() }.filter { it.isNotEmpty() }
        val shift = name ?: times.joinToString(" - ")
        val range = "${from.format(DASH_DAY)} – ${to.format(DASH_DAY)}"
        return if (shift.isEmpty()) range else "$shift ($range)"
    }

    /** Labels that repeat get ` (1)`, ` (2)` and so on, as in the Flutter pickers. */
    fun uniqueLabels(choices: List<ScheduleChoice>): List<ScheduleChoice> {
        val counts = choices.groupingBy { it.label }.eachCount()
        val seen = mutableMapOf<String, Int>()
        return choices.map { choice ->
            if ((counts[choice.label] ?: 0) <= 1) return@map choice
            val next = (seen[choice.label] ?: 0) + 1
            seen[choice.label] = next
            choice.copy(label = "${choice.label} ($next)")
        }
    }

    private val DASH_DAY: DateTimeFormatter = DateTimeFormatter.ofPattern("dd-MM-yyyy")
}

/** A row of one of the schedule screens' pickers: an id and the words shown for it. */
data class ScheduleChoice(val id: String, val label: String)

/**
 * A person a schedule can be for: an employee, or a site supervisor with their sites.
 *
 * @property siteIds the employee's site, or the supervisor's sites in their order.
 */
data class SchedulePerson(val id: String, val label: String, val siteIds: List<String>, val isActive: Boolean) {

    companion object {
        fun of(employee: EmployeeOption): SchedulePerson? {
            val id = employee.id?.takeIf { it.isNotBlank() } ?: return null
            return SchedulePerson(id, employee.label, listOfNotNull(employee.siteId?.takeIf { it.isNotBlank() }), employee.isActive == 1)
        }

        fun of(supervisor: SiteSupervisor): SchedulePerson? {
            val id = supervisor.id?.takeIf { it.isNotBlank() } ?: return null
            val name = supervisor.name?.trim().orEmpty()
            val email = supervisor.email?.trim().orEmpty()
            val label = when {
                name.isNotEmpty() && email.isNotEmpty() -> "$name ($email)"
                name.isNotEmpty() -> name
                else -> email
            }
            return SchedulePerson(id, label, supervisor.sites.mapNotNull { it.id?.takeIf(String::isNotBlank) }, supervisor.isActiveSupervisor)
        }
    }
}

/** The people of one kind a schedule screen offers. */
fun Map<Workforce, List<SchedulePerson>>.people(workforce: Workforce): List<SchedulePerson> = this[workforce].orEmpty()

/** Schedules changed on a form or by a change of period. */
class ScheduleChanges : ChangeLog()
