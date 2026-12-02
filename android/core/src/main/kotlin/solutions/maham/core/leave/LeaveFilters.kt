package solutions.maham.core.leave

import java.time.LocalDate

/**
 * The filter of the leave lists: the overall state, the kind of leave and the days. Days go to
 * the server as `yyyy-MM-dd` on the company's clock.
 */
data class LeaveListFilter(
    val status: LeaveStatus? = null,
    val category: LeaveCategory? = null,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
) {
    val isApplied: Boolean
        get() = status != null || category != null || fromDate != null || toDate != null

    fun withFromDate(date: LocalDate?): LeaveListFilter =
        copy(fromDate = date, toDate = toDate?.takeUnless { date != null && it.isBefore(date) })

    fun withToDate(date: LocalDate?): LeaveListFilter =
        copy(toDate = date, fromDate = fromDate?.takeUnless { date != null && it.isAfter(date) })

    companion object {
        /** The filter reaches this far ahead of today. */
        const val YEARS_AHEAD = 5L
    }
}

/** Which list of leave is asked for. */
enum class LeaveListScope {
    /** The company's and its roles' list of everyone's leave (`leave/leave-list`). */
    COMPANY,

    /** A site supervisor's list of the employees on their sites (`leave/get-site-leave-list`). */
    SITE,

    /** The caller's own leave, a guard's or a site supervisor's (`leave/leave-list`). */
    OWN,
}

/**
 * Everything a leave list is asked for with.
 *
 * @property workforce whose leave, on the company's tabs; a site supervisor's list is always the
 *   employees'.
 * @property siteId the site the list was opened for, from a site's details.
 */
data class LeaveListQuery(
    val scope: LeaveListScope,
    val workforce: LeaveWorkforce? = null,
    val search: String? = null,
    val filter: LeaveListFilter = LeaveListFilter(),
    val siteId: String? = null,
)
