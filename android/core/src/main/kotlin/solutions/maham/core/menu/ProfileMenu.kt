package solutions.maham.core.menu

import solutions.maham.core.delivery.DeliveryTypeRights
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access

/**
 * Every line the profile menu can show. Which of them an account sees, and in which order, is
 * decided by [ProfileMenu]; the app gives each one its label, icon and destination.
 *
 * Lines that share a label but lead to different places are separate entries, for example the
 * three "Employee" lines under complaints, account delete requests and the main list.
 */
enum class ProfileMenuItem {
    DASHBOARD,
    EMPLOYEE_TYPE,
    EMPLOYEE,
    SITE,
    SITE_SUPERVISORS,
    SHIFTING,
    INSTRUCTION,

    /** Group of the company: [SCHEDULING_LIST] and [AVAILABILITY]. */
    SCHEDULING,
    SCHEDULING_LIST,
    AVAILABILITY,

    /** Group of the company: [LEAVE_POLICY] and [LEAVE]. */
    LEAVE_MANAGEMENT,
    LEAVE_POLICY,
    LEAVE,
    PAYROLL,
    PENALTIES,
    PENALTY_OPTIONS,

    /** Group of the company: [ASSETS] and [ASSET_CATEGORIES]. */
    ASSETS_GROUP,
    ASSETS,
    ASSET_CATEGORIES,
    INCIDENT_REPORTS,

    /** Group of the company: [DELIVERIES] and [DELIVERY_TYPES]. */
    DELIVERIES_GROUP,
    DELIVERIES,
    DELIVERY_TYPES,

    /** The single delivery line of a site supervisor and a guard. */
    DELIVERY,
    VISITOR,

    /** Group of the company and the site supervisor. */
    ATTENDANCE_GROUP,

    /** The site supervisor's own attendance. */
    MY_ATTENDANCE,

    /** The attendance of the employees for the company; a guard's own attendance. */
    ATTENDANCE,

    /** The same list as [ATTENDANCE] under the name a site supervisor sees. */
    EMPLOYEE_ATTENDANCE,
    ATTENDANCE_APPROVAL,
    MANUAL_ENTRY,
    SELFIE_REQUEST,
    PEER_VERIFICATION,

    /** Group of the company and the site supervisor: [TASK_LIST] and [TASK_PENALTIES]. */
    TASK,
    TASK_LIST,
    TASK_PENALTIES,

    /** Group of the company and the site supervisor. */
    COMPLAINT_GROUP,

    /** A guard's own complaints. */
    COMPLAINT,

    /** Company: complaints made by employees. */
    COMPLAINT_EMPLOYEE,

    /** Company: complaints made by site managements. */
    COMPLAINT_SITE_MANAGEMENT,

    /** Company: complaints made by site supervisors. */
    COMPLAINT_SITE_SUPERVISOR,

    /** Site supervisor: the complaints the supervisor made. */
    COMPLAINT_OWN,

    /** Site supervisor: the complaints of the employees assigned to the supervisor. */
    COMPLAINT_ASSIGNED_EMPLOYEES,

    /**
     * The guard's and the site supervisor's support tickets, under the complaints, so that the
     * two ways to ask for help sit together. Settings keeps its own line.
     */
    SUPPORT,
    SOS,
    SOS_ALERTS,
    NOTES,

    /** A guard's notes; the same screen as [NOTES] under another name. */
    MARK_OR_NOTE,
    PROFILE_UPDATE_REQUESTS,

    /** A group for the company, a plain line for the site supervisor. */
    ACCOUNT_DELETE_REQUESTS,
    ACCOUNT_DELETE_EMPLOYEE,
    ACCOUNT_DELETE_SITE_MANAGEMENT,
    ACCOUNT_DELETE_SITE_SUPERVISOR,
    ACCOUNT_DELETE_COMPANY_ROLE,

    /** Group of the company: [CREATE_NEWS] and [MY_NEWS]. */
    NEWS,
    CREATE_NEWS,
    MY_NEWS,

    /** Group of the company: [CREATE_ANNOUNCEMENT] and [MY_ANNOUNCEMENTS]. */
    ANNOUNCEMENT,
    CREATE_ANNOUNCEMENT,
    MY_ANNOUNCEMENTS,
    CHAT,
    PAYSLIPS,
    ROLE_PERMISSION,
    DELETE_ACCOUNT,
    LOGOUT,
}

typealias ProfileMenuEntry = MenuEntry<ProfileMenuItem>

/**
 * The profile menu of each account type: which lines, in which order, with which badges.
 *
 * The order of each list is the Flutter one. A company role sees the company's list without
 * the lines its role has no permission for; the company itself, a site supervisor and a guard
 * are never checked against permissions.
 */
object ProfileMenu {

    /**
     * @param summary the waiting counts; null until they have loaded, which shows no badges.
     * @param chatUnread the number of unread chat messages.
     */
    fun entries(access: Access, summary: DashboardSummary?, chatUnread: Int = 0): List<ProfileMenuEntry> {
        val counts = summary ?: DashboardSummary()
        return when (access.accountType) {
            AccountType.COMPANY, AccountType.COMPANY_ROLE -> company(access, counts, chatUnread)
            AccountType.SITE_SUPERVISOR -> siteSupervisor(counts, chatUnread)
            AccountType.GUARD -> guard(counts, chatUnread)
            else -> emptyList()
        }
    }

    /** The "User Profile" button of the header; a company role needs `company_profile_view`. */
    fun showsUserProfileButton(access: Access): Boolean = access.allows(Permission.COMPANY_PROFILE_VIEW)

    private fun company(access: Access, counts: DashboardSummary, chatUnread: Int): List<ProfileMenuEntry> {
        val isCompany = access.accountType == AccountType.COMPANY
        return listOfNotNull(
            row(ProfileMenuItem.DASHBOARD),
            row(ProfileMenuItem.EMPLOYEE_TYPE).onlyIf(access.allows(Permission.EMPLOYEE_TYPE_LIST)),
            row(ProfileMenuItem.EMPLOYEE).onlyIf(access.allows(Permission.EMPLOYEE_LIST)),
            row(ProfileMenuItem.SITE).onlyIf(access.allows(Permission.SITE_LIST)),
            row(ProfileMenuItem.SITE_SUPERVISORS).onlyIf(access.allows(Permission.SITE_SUPERVISOR_LIST)),
            row(ProfileMenuItem.SHIFTING).onlyIf(access.allows(Permission.SHIFTING_LIST)),
            row(ProfileMenuItem.INSTRUCTION).onlyIf(access.allows(Permission.INSTRUCTION_LIST)),
            group(
                ProfileMenuItem.SCHEDULING,
                row(ProfileMenuItem.SCHEDULING_LIST).onlyIf(access.allows(Permission.SCHEDULING_LIST)),
                row(ProfileMenuItem.AVAILABILITY).onlyIf(access.allows(Permission.EMPLOYEE_AVAILABILITY_LIST)),
            ),
            group(
                ProfileMenuItem.LEAVE_MANAGEMENT,
                row(ProfileMenuItem.LEAVE_POLICY).onlyIf(access.allows(Permission.LEAVE_POLICY_LIST)),
                row(ProfileMenuItem.LEAVE, counts.pendingLeaveRequestsCount).onlyIf(access.allows(Permission.LEAVE_LIST)),
                // The count belongs to the leave list; a role that cannot open it does not see it.
                badge = if (access.allows(Permission.LEAVE_LIST)) counts.pendingLeaveRequestsCount else 0,
            ),
            row(ProfileMenuItem.PAYROLL).onlyIf(access.allows(Permission.PAYROLL_SETTING_LIST)),
            row(ProfileMenuItem.PENALTIES, counts.pendingPenaltiesMenuCount).onlyIf(access.allows(Permission.PENALTY_LIST)),
            row(ProfileMenuItem.PENALTY_OPTIONS).onlyIf(access.allows(Permission.PENALTY_OPTION_LIST)),
            group(
                ProfileMenuItem.ASSETS_GROUP,
                row(ProfileMenuItem.ASSETS).onlyIf(access.allows(Permission.ASSET_LIST)),
                row(ProfileMenuItem.ASSET_CATEGORIES).onlyIf(access.allows(Permission.ASSET_CATEGORY_LIST)),
            ),
            row(ProfileMenuItem.INCIDENT_REPORTS, counts.pendingIncidentReportsMenuCount)
                .onlyIf(access.allows(Permission.INCIDENT_REPORT_LIST)),
            group(
                ProfileMenuItem.DELIVERIES_GROUP,
                row(ProfileMenuItem.DELIVERIES).onlyIf(access.allows(Permission.DELIVERY_LIST)),
                row(ProfileMenuItem.DELIVERY_TYPES).onlyIf(access.allows(DeliveryTypeRights.VIEW)),
            ),
            row(ProfileMenuItem.VISITOR).onlyIf(access.allows(Permission.VISITOR_LIST)),
            group(
                ProfileMenuItem.ATTENDANCE_GROUP,
                row(ProfileMenuItem.ATTENDANCE).onlyIf(access.allows(Permission.ATTENDANCE_LIST)),
                row(ProfileMenuItem.ATTENDANCE_APPROVAL, counts.pendingApprovalsCount)
                    .onlyIf(access.allows(Permission.ATTENDANCE_APPROVAL_LIST)),
                row(ProfileMenuItem.MANUAL_ENTRY, counts.pendingManualEntriesCount)
                    .onlyIf(access.allows(Permission.MANUAL_ENTRY_LIST)),
                badge = counts.pendingAttendanceMenuCount,
            ),
            row(ProfileMenuItem.SELFIE_REQUEST, counts.pendingMissedSelfieActions.orZero())
                .onlyIf(access.allows(Permission.MISSED_SELFIE_LIST)),
            row(ProfileMenuItem.PEER_VERIFICATION).onlyIf(access.allows(Permission.PEER_VERIFICATION_LIST)),
            group(
                ProfileMenuItem.TASK,
                row(ProfileMenuItem.TASK_LIST),
                row(ProfileMenuItem.TASK_PENALTIES).onlyIf(access.allows(Permission.PENALTY_LIST)),
                badge = counts.pendingTasksMenuCount,
            ).onlyIf(access.allows(Permission.TASK_MAIN_LIST)),
            group(
                ProfileMenuItem.COMPLAINT_GROUP,
                row(ProfileMenuItem.COMPLAINT_EMPLOYEE, counts.pendingEmployeeComplaints.orZero()),
                row(ProfileMenuItem.COMPLAINT_SITE_MANAGEMENT, counts.pendingSiteManagementComplaintsCount),
                row(ProfileMenuItem.COMPLAINT_SITE_SUPERVISOR, counts.pendingSiteSupervisorComplaintsCount),
                badge = counts.pendingComplaintsMenuCount,
            ).onlyIf(access.allows(Permission.COMPLAINT_LIST)),
            row(ProfileMenuItem.SOS_ALERTS).onlyIf(access.allows(Permission.SOS_LIST)),
            row(ProfileMenuItem.NOTES).onlyIf(
                access.allowsAny(
                    Permission.EMPLOYEE_LIST_NOTES,
                    Permission.ADD_NOTES,
                    Permission.EDIT_NOTES,
                    Permission.DELETE_NOTES,
                ),
            ),
            row(ProfileMenuItem.PROFILE_UPDATE_REQUESTS, counts.pendingProfileRequests.orZero())
                .onlyIf(access.allows(Permission.PROFILE_UPDATE_REQUEST_LIST)),
            group(
                ProfileMenuItem.ACCOUNT_DELETE_REQUESTS,
                row(ProfileMenuItem.ACCOUNT_DELETE_EMPLOYEE, counts.pendingAccountDeleteRequestsEmployee.orZero()),
                row(
                    ProfileMenuItem.ACCOUNT_DELETE_SITE_MANAGEMENT,
                    counts.pendingAccountDeleteRequestsSiteManagement.orZero(),
                ),
                row(
                    ProfileMenuItem.ACCOUNT_DELETE_SITE_SUPERVISOR,
                    counts.pendingAccountDeleteRequestsSiteSupervisor.orZero(),
                ),
                // Requests of company roles are for the company itself to decide.
                row(ProfileMenuItem.ACCOUNT_DELETE_COMPANY_ROLE, counts.pendingAccountDeleteRequestsCompanyRole.orZero())
                    .onlyIf(isCompany),
                badge = counts.pendingAccountDeleteRequestsMenuCount(includeCompanyRole = isCompany),
            ).onlyIf(access.allows(Permission.ACCOUNT_DELETE_REQUEST_LIST)),
            group(
                ProfileMenuItem.NEWS,
                row(ProfileMenuItem.CREATE_NEWS).onlyIf(access.allows(Permission.NEWS_CREATE_LIST)),
                row(ProfileMenuItem.MY_NEWS),
            ),
            group(
                ProfileMenuItem.ANNOUNCEMENT,
                row(ProfileMenuItem.CREATE_ANNOUNCEMENT).onlyIf(access.allows(Permission.ANNOUNCEMENT_CREATE_LIST)),
                row(ProfileMenuItem.MY_ANNOUNCEMENTS),
            ),
            row(ProfileMenuItem.CHAT, chatUnread),
            row(ProfileMenuItem.ROLE_PERMISSION)
                .onlyIf(access.allowsAny(Permission.SUPERVISOR_ROLE_LIST, Permission.SUPERVISOR_LIST)),
            row(ProfileMenuItem.DELETE_ACCOUNT),
            row(ProfileMenuItem.LOGOUT),
        )
    }

    private fun siteSupervisor(counts: DashboardSummary, chatUnread: Int): List<ProfileMenuEntry> = listOfNotNull(
        row(ProfileMenuItem.EMPLOYEE),
        row(ProfileMenuItem.SHIFTING),
        row(ProfileMenuItem.SCHEDULING_LIST),
        row(ProfileMenuItem.INSTRUCTION),
        row(ProfileMenuItem.LEAVE, counts.pendingLeaveRequestsCount),
        group(
            ProfileMenuItem.ATTENDANCE_GROUP,
            row(ProfileMenuItem.MY_ATTENDANCE),
            row(ProfileMenuItem.EMPLOYEE_ATTENDANCE),
            row(ProfileMenuItem.ATTENDANCE_APPROVAL, counts.pendingApprovalsCount),
            row(ProfileMenuItem.MANUAL_ENTRY, counts.pendingManualEntriesCount),
            badge = counts.pendingAttendanceMenuCount,
        ),
        row(ProfileMenuItem.SELFIE_REQUEST, counts.pendingMissedSelfieActions.orZero()),
        row(ProfileMenuItem.PENALTIES, counts.pendingPenaltiesMenuCount),
        row(ProfileMenuItem.PEER_VERIFICATION),
        row(ProfileMenuItem.ASSETS),
        row(ProfileMenuItem.DELIVERY),
        group(
            ProfileMenuItem.TASK,
            row(ProfileMenuItem.TASK_LIST),
            row(ProfileMenuItem.TASK_PENALTIES),
            badge = counts.pendingTasksMenuCount,
        ),
        row(ProfileMenuItem.VISITOR),
        row(ProfileMenuItem.INCIDENT_REPORTS, counts.pendingSupervisorIncidentReportsCount),
        group(
            ProfileMenuItem.COMPLAINT_GROUP,
            row(ProfileMenuItem.COMPLAINT_OWN),
            row(ProfileMenuItem.COMPLAINT_ASSIGNED_EMPLOYEES, counts.pendingEmployeeComplaints.orZero()),
            badge = counts.pendingComplaintsMenuCount,
        ),
        row(ProfileMenuItem.SUPPORT, counts.pendingSupportTicketsMenuCount),
        row(ProfileMenuItem.SOS),
        row(ProfileMenuItem.SOS_ALERTS),
        row(ProfileMenuItem.NOTES),
        row(ProfileMenuItem.PROFILE_UPDATE_REQUESTS, counts.pendingProfileRequests.orZero()),
        row(ProfileMenuItem.ACCOUNT_DELETE_REQUESTS, counts.pendingAccountDeleteRequests.orZero()),
        row(ProfileMenuItem.MY_NEWS),
        row(ProfileMenuItem.MY_ANNOUNCEMENTS),
        row(ProfileMenuItem.CHAT, chatUnread),
        row(ProfileMenuItem.PAYSLIPS),
        row(ProfileMenuItem.DELETE_ACCOUNT),
        row(ProfileMenuItem.LOGOUT),
    )

    // The summary of a guard is empty (the server is not asked), so the counts below are zero;
    // they are wired the same way as for the others so that they follow the model if that changes.
    private fun guard(counts: DashboardSummary, chatUnread: Int): List<ProfileMenuEntry> = listOf(
        row(ProfileMenuItem.ATTENDANCE),
        row(ProfileMenuItem.PEER_VERIFICATION),
        row(ProfileMenuItem.PENALTIES, counts.pendingPenaltiesMenuCount),
        row(ProfileMenuItem.LEAVE, counts.pendingLeaveRequestsCount),
        row(ProfileMenuItem.COMPLAINT, counts.pendingComplaintsMenuCount),
        row(ProfileMenuItem.SUPPORT, counts.pendingSupportTicketsMenuCount),
        row(ProfileMenuItem.INCIDENT_REPORTS, counts.pendingIncidentReportsMenuCount),
        row(ProfileMenuItem.DELIVERY),
        row(ProfileMenuItem.ASSETS),
        row(ProfileMenuItem.VISITOR),
        row(ProfileMenuItem.SOS),
        row(ProfileMenuItem.SOS_ALERTS),
        row(ProfileMenuItem.PAYSLIPS),
        row(ProfileMenuItem.MARK_OR_NOTE),
        row(ProfileMenuItem.MY_NEWS),
        row(ProfileMenuItem.MY_ANNOUNCEMENTS),
        row(ProfileMenuItem.CHAT, chatUnread),
        row(ProfileMenuItem.DELETE_ACCOUNT),
        row(ProfileMenuItem.LOGOUT),
    )

    private fun row(item: ProfileMenuItem, badge: Int = 0): ProfileMenuEntry = MenuEntry(item, badge)

    /** A group with the children the user may see; no group at all when there are none. */
    private fun group(item: ProfileMenuItem, vararg children: ProfileMenuEntry?, badge: Int = 0): ProfileMenuEntry? {
        val visible = children.filterNotNull()
        return if (visible.isEmpty()) null else MenuEntry(item, badge, visible)
    }
}

internal fun <T> MenuEntry<T>?.onlyIf(condition: Boolean): MenuEntry<T>? = if (condition) this else null

internal fun Int?.orZero(): Int = this ?: 0
