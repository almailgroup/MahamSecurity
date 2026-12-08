package solutions.maham.core.scheduling

import solutions.maham.core.model.AccountType
import solutions.maham.core.model.EmployeeAvailability
import solutions.maham.core.model.Permission
import solutions.maham.core.repository.Workforce
import solutions.maham.core.session.AccessRule

/** The four tabs of "Employee Availability"; [workforce] is null for the two site tabs. */
enum class AvailabilityTab(val workforce: Workforce?) {
    EMPLOYEES(Workforce.EMPLOYEES),
    SITE_SUPERVISORS(Workforce.SITE_SUPERVISORS),
    SITES_WITHOUT_EMPLOYEE(null),
    SITES_WITHOUT_SUPERVISOR(null),
}

/**
 * The availability filter: everyone, the free, or those whose schedule ends in so many days.
 * [daysLeft] is the server's value.
 */
enum class AvailabilityWindow(val daysLeft: String?) {
    ALL(null),
    FREE("free"),
    DAY1("1"),
    DAY2("2"),
    DAY3("3"),
    DAY4("4"),
    DAY5("5"),
    DAY6("6"),
    DAY7("7"),
}

/** What the badge of a person's card says. */
sealed interface AvailabilityBadge {
    data object Free : AvailabilityBadge

    data object EndsToday : AvailabilityBadge

    /** One of the seven windows of the filter ("1 Day" to "7 Days"). */
    data class Window(val window: AvailabilityWindow) : AvailabilityBadge

    /** More days than the filter offers: "12 days". */
    data class Days(val count: Int) : AvailabilityBadge
}

/** Who may open "Employee Availability", and how a person's card reads. */
object AvailabilityRules {

    /**
     * The Flutter screen asks a company role for `employee_availability_list`; the server answers
     * it only with `scheduling_list`. Both are needed for the screen to work.
     */
    val LIST = AccessRule(
        setOf(AccountType.COMPANY, AccountType.COMPANY_ROLE),
        listOf(Permission.EMPLOYEE_AVAILABILITY_LIST, Permission.SCHEDULING_LIST),
    )

    fun badge(person: EmployeeAvailability): AvailabilityBadge {
        if (person.isFree) return AvailabilityBadge.Free
        val days = person.daysLeft ?: 0
        val window = AvailabilityWindow.entries.firstOrNull { it.daysLeft == days.toString() }
        return when {
            window != null -> AvailabilityBadge.Window(window)
            days == 0 -> AvailabilityBadge.EndsToday
            else -> AvailabilityBadge.Days(days)
        }
    }

    /** The free days before the person's next schedule, when there are any. */
    fun gapDays(person: EmployeeAvailability): Int? = person.gapFreeDays?.takeIf { it > 0 }
}
