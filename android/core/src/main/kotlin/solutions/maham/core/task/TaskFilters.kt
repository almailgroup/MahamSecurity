package solutions.maham.core.task

import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.SiteOption
import solutions.maham.core.time.dayAt

/*
 * The filters of the task screens and the queries they make. Days go to the server as
 * `yyyy-MM-dd` on the company's clock.
 */

/** The search as the task lists send it: trimmed, in lower case, nothing when blank. */
fun taskSearchTerm(typed: CharSequence): String? = typed.toString().trim().lowercase().takeIf { it.isNotEmpty() }

/**
 * The filter of the list of tasks.
 *
 * @property site the site, for the company and its roles; [employee] must then belong to it.
 * @property active the task's on or off state; the server reads it as `status`.
 * @property awaitingApproval only tasks with a completed day that waits for approval.
 */
data class TaskListFilter(
    val type: TaskType? = null,
    val site: SiteOption? = null,
    val employee: EmployeeOption? = null,
    val active: TaskActiveStatus? = null,
    val awaitingApproval: Boolean = false,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
) {
    val isApplied: Boolean
        get() = type != null || site != null || employee != null || active != null || awaitingApproval ||
            fromDate != null || toDate != null

    /** A new site; an employee of another site is taken out. */
    fun withSite(site: SiteOption?): TaskListFilter {
        val keepsEmployee = site == null || employee?.siteId == site.id
        return copy(site = site, employee = if (keepsEmployee) employee else null)
    }

    /** A new employee; where the site can be chosen it follows the employee's site. */
    fun withEmployee(employee: EmployeeOption?, sites: List<SiteOption>): TaskListFilter {
        val site = employee?.siteId?.let { id -> sites.firstOrNull { it.id == id } }
        return copy(employee = employee, site = site ?: this.site)
    }

    /** The employees the filter offers: those of the chosen site, or all. */
    fun employeesOf(all: List<EmployeeOption>): List<EmployeeOption> {
        val siteId = site?.id ?: return all
        return all.filter { it.siteId == siteId }
    }

    fun withFromDate(date: LocalDate?): TaskListFilter =
        copy(fromDate = date, toDate = toDate?.takeUnless { date != null && it.isBefore(date) })

    fun withToDate(date: LocalDate?): TaskListFilter =
        copy(toDate = date, fromDate = fromDate?.takeUnless { date != null && it.isAfter(date) })
}

/** The range of days the filters of the task lists offer. */
object TaskFilter {
    /** The filters reach this far ahead of today. */
    const val YEARS_AHEAD = 5L

    // How far back the filters reach for an account whose creation day is unknown.
    private const val YEARS_WITHOUT_JOIN_DATE = 5L

    /** The first day a filter offers: the day the signed-in account was created. */
    fun earliestDay(accountCreatedAt: Instant?, today: LocalDate, zone: ZoneId): LocalDate =
        accountCreatedAt?.dayAt(zone)?.takeIf { !it.isAfter(today) } ?: today.minusYears(YEARS_WITHOUT_JOIN_DATE)
}

/**
 * Everything the list of tasks is asked for with.
 *
 * @property workforce whose tasks; null sends no `userType`.
 * @property fixedSiteId the site the list was opened for, which the filter cannot change.
 */
data class TaskListQuery(
    val workforce: TaskWorkforce? = null,
    val search: String? = null,
    val filter: TaskListFilter = TaskListFilter(),
    val fixedSiteId: String? = null,
) {
    val siteId: String?
        get() = filter.site?.id ?: fixedSiteId
}

/** The status choices of the filter of a task's days. [INCOMPLETE] is the overdue open days. */
enum class TaskDayStatusFilter(val status: TaskStatus?, val query: String?) {
    ALL(null, null),
    PENDING(TaskStatus.PENDING, "1"),
    IN_PROGRESS(TaskStatus.IN_PROGRESS, "2"),
    COMPLETED(TaskStatus.COMPLETED, "3"),
    CANCELED(TaskStatus.CANCELED, "4"),
    RESCHEDULED(TaskStatus.RESCHEDULED, "5"),
    INCOMPLETE(null, "incomplete"),
}

/** The approval choices of a filter: all, pending, or (on a task's days) approved. */
enum class TaskApprovalFilter(val approval: TaskApproval?) {
    ALL(null),
    PENDING(TaskApproval.PENDING),
    APPROVED(TaskApproval.APPROVED),
}

/** The filter of the days of one task. */
data class TaskDayFilter(
    val status: TaskDayStatusFilter = TaskDayStatusFilter.ALL,
    val approval: TaskApprovalFilter = TaskApprovalFilter.ALL,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
) {
    val isApplied: Boolean
        get() = status != TaskDayStatusFilter.ALL || approval != TaskApprovalFilter.ALL || fromDate != null || toDate != null

    fun withFromDate(date: LocalDate?): TaskDayFilter =
        copy(fromDate = date, toDate = toDate?.takeUnless { date != null && it.isBefore(date) })

    fun withToDate(date: LocalDate?): TaskDayFilter =
        copy(toDate = date, fromDate = fromDate?.takeUnless { date != null && it.isAfter(date) })

    companion object {
        /** The first day the filter offers, as in the Flutter sheet. */
        val EARLIEST: LocalDate = LocalDate.of(2000, 1, 1)
    }
}

/**
 * The filter of the days assigned to the user, which a site supervisor narrows on the "Site"
 * tab of the task list.
 *
 * @property status null for all; the assignee list offers no "Incomplete".
 */
data class AssignedTaskFilter(
    val type: TaskType? = null,
    val status: TaskStatus? = null,
    val awaitingApproval: Boolean = false,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
) {
    val isApplied: Boolean
        get() = type != null || status != null || awaitingApproval || fromDate != null || toDate != null

    fun withFromDate(date: LocalDate?): AssignedTaskFilter =
        copy(fromDate = date, toDate = toDate?.takeUnless { date != null && it.isBefore(date) })

    fun withToDate(date: LocalDate?): AssignedTaskFilter =
        copy(toDate = date, fromDate = fromDate?.takeUnless { date != null && it.isAfter(date) })
}

/** The filter of the task penalties: the decision and the days it was decided on. */
data class TaskPenaltyFilter(
    val decision: TaskPenaltyDecision? = null,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
) {
    val isApplied: Boolean
        get() = decision != null || fromDate != null || toDate != null

    fun withFromDate(date: LocalDate?): TaskPenaltyFilter =
        copy(fromDate = date, toDate = toDate?.takeUnless { date != null && it.isBefore(date) })

    fun withToDate(date: LocalDate?): TaskPenaltyFilter =
        copy(toDate = date, fromDate = fromDate?.takeUnless { date != null && it.isAfter(date) })

    companion object {
        /** The first day the filter offers: the first of January two years back. */
        fun earliestDay(today: LocalDate): LocalDate = LocalDate.of(today.year - 2, 1, 1)
    }
}

/** Everything the list of task penalties is asked for with. */
data class TaskPenaltyQuery(
    val workforce: TaskWorkforce? = null,
    val search: String? = null,
    val filter: TaskPenaltyFilter = TaskPenaltyFilter(),
)
