package solutions.maham.core.attendance

import java.time.LocalDate
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DailyAttendanceStatus
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.SiteOption

/**
 * The statuses the employees' attendance list can be narrowed to. Two of them are sent as a
 * status of the day, two as the timing of the check-in.
 */
enum class AttendanceStatusFilter(val status: Int? = null, val checkInTiming: String? = null) {
    ALL,
    ON_TIME(checkInTiming = "onTime"),
    LATE(checkInTiming = "late"),
    ABSENT(status = DailyAttendanceStatus.ABSENT.value),
    LEAVE(status = DailyAttendanceStatus.LEAVE.value),
}

/** Whose attendance the list shows. A company switches between the two; a site supervisor sees employees only. */
enum class AttendanceWorkforce(val accountType: AccountType) {
    EMPLOYEES(AccountType.GUARD),
    SITE_SUPERVISORS(AccountType.SITE_SUPERVISOR),
}

/**
 * What the employees' attendance list is narrowed to. The same value is the draft a filter
 * sheet edits; its functions keep the choices consistent with each other.
 */
data class AttendanceFilter(
    val site: SiteOption? = null,
    val employee: EmployeeOption? = null,
    val status: AttendanceStatusFilter = AttendanceStatusFilter.ALL,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
) {

    /**
     * Whether the list is narrowed by the user.
     *
     * @param fixedSiteId the site the list was opened for, which does not count as a choice.
     */
    fun isApplied(fixedSiteId: String? = null): Boolean =
        fromDate != null ||
            toDate != null ||
            (site != null && site.id != fixedSiteId) ||
            employee != null ||
            status != AttendanceStatusFilter.ALL

    /** The employees on offer: all of them, or those of the chosen site. */
    fun employeesOf(all: List<EmployeeOption>): List<EmployeeOption> =
        if (site == null) all else all.filter { it.siteId == site.id }

    /** Choosing a site drops an employee who does not belong to it. */
    fun withSite(site: SiteOption?): AttendanceFilter =
        copy(site = site, employee = employee?.takeIf { site == null || it.siteId == site.id })

    /**
     * Choosing an employee also chooses the employee's site, when the site can be chosen at
     * all ([sites] is what the sheet offers; empty when it offers none).
     */
    fun withEmployee(employee: EmployeeOption?, sites: List<SiteOption>): AttendanceFilter {
        val ownSite = employee?.siteId?.let { siteId -> sites.firstOrNull { it.id == siteId } }
        return copy(employee = employee, site = ownSite ?: site)
    }

    /** A start after the end clears the end. */
    fun withFromDate(date: LocalDate?): AttendanceFilter =
        copy(fromDate = date, toDate = toDate?.takeUnless { date != null && it.isBefore(date) })

    /** An end before the start clears the start. */
    fun withToDate(date: LocalDate?): AttendanceFilter =
        copy(toDate = date, fromDate = fromDate?.takeUnless { date != null && it.isAfter(date) })
}
