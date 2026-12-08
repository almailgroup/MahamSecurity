package solutions.maham.core.home

import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access

/** A card of the "Main Features" grid on the dashboard. */
enum class HomeShortcut {
    SITE,
    SITE_SUPERVISORS,
    EMPLOYEES,
    SHIFTING,
    SCHEDULING,
    TASKS,
    TASK_PENALTIES,
    PENALTIES,
    LEAVE,
    VISITORS,
    DELIVERY,
    DELIVERY_TYPES,
}

/**
 * A button of the guard's home screen, in the order of daily use. The tasks are the Tasks tab,
 * so they have no button; [MORE] opens the profile menu, where every line stays.
 */
enum class GuardShortcut {
    LEAVE,
    PAYSLIPS,
    NEWS,
    VISITOR_LOG,
    DELIVERY,
    INCIDENT_REPORT,
    CHAT,
    ASSETS,
    MORE,
}

/**
 * Who sees what on the home screen. The rules are the ones of the Flutter home view: a company
 * role loses the cards whose list permission it lacks, the company and the site supervisor are
 * never checked against keys.
 */
object HomeDashboard {

    private val COMPANY_SHORTCUTS: List<Pair<HomeShortcut, Permission>> = listOf(
        HomeShortcut.SITE to Permission.SITE_LIST,
        HomeShortcut.SITE_SUPERVISORS to Permission.SITE_SUPERVISOR_LIST,
        HomeShortcut.EMPLOYEES to Permission.EMPLOYEE_LIST,
        HomeShortcut.SHIFTING to Permission.SHIFTING_LIST,
        HomeShortcut.SCHEDULING to Permission.SCHEDULING_LIST,
        HomeShortcut.TASKS to Permission.TASK_MAIN_LIST,
        HomeShortcut.PENALTIES to Permission.PENALTY_LIST,
        HomeShortcut.LEAVE to Permission.LEAVE_LIST,
        HomeShortcut.DELIVERY to Permission.DELIVERY_LIST,
        HomeShortcut.DELIVERY_TYPES to Permission.DELIVERY_TYPE_LIST,
    )

    private val SITE_SUPERVISOR_SHORTCUTS = listOf(
        HomeShortcut.TASKS,
        HomeShortcut.TASK_PENALTIES,
        HomeShortcut.LEAVE,
        HomeShortcut.VISITORS,
        HomeShortcut.DELIVERY,
        HomeShortcut.SHIFTING,
        HomeShortcut.SCHEDULING,
    )

    val GUARD_SHORTCUTS: List<GuardShortcut> = GuardShortcut.entries

    /** The account types whose home is the dashboard with counts; a guard has its own. */
    fun hasDashboard(type: AccountType?): Boolean =
        type == AccountType.COMPANY || type == AccountType.COMPANY_ROLE || type == AccountType.SITE_SUPERVISOR

    /** The account types that check in and out, and so see the attendance card and the SOS button. */
    fun checksIn(type: AccountType?): Boolean = type == AccountType.GUARD || type == AccountType.SITE_SUPERVISOR

    /** False only for a company role without the dashboard permission, which sees the denied view. */
    fun maySeeDashboard(access: Access): Boolean = access.allows(Permission.COMPANY_DASHBOARD)

    fun shortcuts(access: Access): List<HomeShortcut> = when (access.accountType) {
        AccountType.COMPANY, AccountType.COMPANY_ROLE ->
            COMPANY_SHORTCUTS.filter { (_, permission) -> access.allows(permission) }.map { it.first }
        AccountType.SITE_SUPERVISOR -> SITE_SUPERVISOR_SHORTCUTS
        else -> emptyList()
    }

    /** The availability overview is for the company, and for a role that may list availability. */
    fun showsAvailability(access: Access): Boolean =
        (access.accountType == AccountType.COMPANY || access.accountType == AccountType.COMPANY_ROLE) &&
            access.allows(Permission.EMPLOYEE_AVAILABILITY_LIST)

    /** A company sees the site counts; a site supervisor does not. */
    fun showsSiteCounts(type: AccountType?): Boolean = type == AccountType.COMPANY || type == AccountType.COMPANY_ROLE

    /**
     * Whose SOS alerts the home screen lists: a guard sees those of site supervisors and site
     * management only, everybody else sees all.
     */
    fun sosSenderTypes(type: AccountType?): Set<AccountType>? =
        if (type == AccountType.GUARD) setOf(AccountType.SITE_SUPERVISOR, AccountType.SITE_MANAGEMENT) else null
}
