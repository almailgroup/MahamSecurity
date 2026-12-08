package solutions.maham.feature.profile

import androidx.annotation.DrawableRes
import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import solutions.maham.R
import solutions.maham.core.menu.ProfileMenuItem
import solutions.maham.core.model.AccountType
import solutions.maham.navigation.AccountDeleteRequestsRoute
import solutions.maham.navigation.AssetCategoriesRoute
import solutions.maham.navigation.AssetsRoute
import solutions.maham.navigation.AttendanceApprovalRoute
import solutions.maham.navigation.AttendanceRoute
import solutions.maham.navigation.ChatRoute
import solutions.maham.navigation.CompanyPayrollRoute
import solutions.maham.navigation.ComplaintListRoute
import solutions.maham.navigation.ComplaintRoute
import solutions.maham.navigation.DeliveryRoute
import solutions.maham.navigation.DeliveryTypesRoute
import solutions.maham.navigation.EmployeeAvailabilityRoute
import solutions.maham.navigation.EmployeeListRoute
import solutions.maham.navigation.EmployeeNotesRoute
import solutions.maham.navigation.EmployeeTypeListRoute
import solutions.maham.navigation.IncidentReportsRoute
import solutions.maham.navigation.InstructionListRoute
import solutions.maham.navigation.LeaveListRoute
import solutions.maham.navigation.LeavePolicyRoute
import solutions.maham.navigation.ManageAnnouncementsRoute
import solutions.maham.navigation.ManageNewsRoute
import solutions.maham.navigation.ManualEntryRoute
import solutions.maham.navigation.MissedSelfieActionsRoute
import solutions.maham.navigation.MyAnnouncementsRoute
import solutions.maham.navigation.MyAttendanceRoute
import solutions.maham.navigation.MyNewsRoute
import solutions.maham.navigation.PayslipsRoute
import solutions.maham.navigation.PeerVerificationsRoute
import solutions.maham.navigation.PenaltiesRoute
import solutions.maham.navigation.PenaltyOptionsRoute
import solutions.maham.navigation.ProfileUpdateRequestsRoute
import solutions.maham.navigation.RolePermissionRoute
import solutions.maham.navigation.ScheduleListRoute
import solutions.maham.navigation.ShiftingListRoute
import solutions.maham.navigation.SiteListRoute
import solutions.maham.navigation.SiteSupervisorListRoute
import solutions.maham.navigation.SosAlertHistoryRoute
import solutions.maham.navigation.SosRoute
import solutions.maham.navigation.SupportTicketsRoute
import solutions.maham.navigation.TaskListRoute
import solutions.maham.navigation.TaskPenaltiesRoute
import solutions.maham.navigation.VisitorLogRoute

/** What a tap on a line of the profile menu does. */
sealed interface ProfileMenuAction {

    /** Opens the screen of [route]; the shared "not available" screen until it is built. */
    data class Open(val route: Any) : ProfileMenuAction

    /**
     * "Dashboard": leaves the menu for the Home tab. In the Flutter app the menu is only ever
     * opened from Home, so its "pop" lands there; here the tab is named, wherever the menu was
     * opened from.
     */
    data object OpenDashboard : ProfileMenuAction

    data object AskToSignOut : ProfileMenuAction

    data object AskToDeleteAccount : ProfileMenuAction

    /** The line is a group; it opens in place. */
    data object None : ProfileMenuAction
}

// The `complainType` values of the complaint list.
private const val COMPLAINTS_OF_EMPLOYEES = 1
private const val COMPLAINTS_OF_SITE_MANAGEMENT = 2
private const val COMPLAINTS_OF_SITE_SUPERVISORS = 3

// The `listScope` values a site supervisor's menu passes.
private const val SCOPE_OWN = "own"
private const val SCOPE_ASSIGNED = "assigned"

internal val ProfileMenuItem.action: ProfileMenuAction
    get() = action(pending = false)

/** The manual entry list's `status` for a request that waits. */
private const val MANUAL_ENTRY_PENDING = 1

/**
 * What a tap on the line does. [pending] is true when the line shows a count: a list line then
 * opens on what waits, with a "Pending" filter that Clear removes.
 */
internal fun ProfileMenuItem.action(pending: Boolean): ProfileMenuAction = when (this) {
    ProfileMenuItem.DASHBOARD -> ProfileMenuAction.OpenDashboard
    ProfileMenuItem.LOGOUT -> ProfileMenuAction.AskToSignOut
    ProfileMenuItem.DELETE_ACCOUNT -> ProfileMenuAction.AskToDeleteAccount

    ProfileMenuItem.SCHEDULING,
    ProfileMenuItem.LEAVE_MANAGEMENT,
    ProfileMenuItem.ASSETS_GROUP,
    ProfileMenuItem.DELIVERIES_GROUP,
    ProfileMenuItem.ATTENDANCE_GROUP,
    ProfileMenuItem.TASK,
    ProfileMenuItem.COMPLAINT_GROUP,
    ProfileMenuItem.NEWS,
    ProfileMenuItem.ANNOUNCEMENT,
    -> ProfileMenuAction.None

    ProfileMenuItem.EMPLOYEE_TYPE -> open(EmployeeTypeListRoute)
    ProfileMenuItem.EMPLOYEE -> open(EmployeeListRoute)
    ProfileMenuItem.SITE -> open(SiteListRoute)
    ProfileMenuItem.SITE_SUPERVISORS -> open(SiteSupervisorListRoute)
    ProfileMenuItem.SHIFTING -> open(ShiftingListRoute)
    ProfileMenuItem.INSTRUCTION -> open(InstructionListRoute)
    ProfileMenuItem.SCHEDULING_LIST -> open(ScheduleListRoute)
    ProfileMenuItem.AVAILABILITY -> open(EmployeeAvailabilityRoute())
    ProfileMenuItem.LEAVE_POLICY -> open(LeavePolicyRoute)
    ProfileMenuItem.LEAVE -> open(LeaveListRoute(pending = pending))
    ProfileMenuItem.PAYROLL -> open(CompanyPayrollRoute)
    ProfileMenuItem.PENALTIES -> open(PenaltiesRoute)
    ProfileMenuItem.PENALTY_OPTIONS -> open(PenaltyOptionsRoute)
    ProfileMenuItem.ASSETS -> open(AssetsRoute)
    ProfileMenuItem.ASSET_CATEGORIES -> open(AssetCategoriesRoute)
    ProfileMenuItem.INCIDENT_REPORTS -> open(IncidentReportsRoute(pending = pending))
    ProfileMenuItem.DELIVERIES, ProfileMenuItem.DELIVERY -> open(DeliveryRoute)
    ProfileMenuItem.DELIVERY_TYPES -> open(DeliveryTypesRoute)
    ProfileMenuItem.VISITOR -> open(VisitorLogRoute())
    ProfileMenuItem.MY_ATTENDANCE -> open(MyAttendanceRoute)
    ProfileMenuItem.ATTENDANCE, ProfileMenuItem.EMPLOYEE_ATTENDANCE -> open(AttendanceRoute())
    ProfileMenuItem.ATTENDANCE_APPROVAL -> open(AttendanceApprovalRoute(pending))
    ProfileMenuItem.MANUAL_ENTRY -> open(ManualEntryRoute(status = MANUAL_ENTRY_PENDING.takeIf { pending }))
    ProfileMenuItem.SELFIE_REQUEST -> open(MissedSelfieActionsRoute(pending))
    ProfileMenuItem.PEER_VERIFICATION -> open(PeerVerificationsRoute)
    ProfileMenuItem.TASK_LIST -> open(TaskListRoute())
    ProfileMenuItem.TASK_PENALTIES -> open(TaskPenaltiesRoute)
    ProfileMenuItem.COMPLAINT -> open(ComplaintRoute())
    ProfileMenuItem.COMPLAINT_EMPLOYEE ->
        open(ComplaintListRoute(complainType = COMPLAINTS_OF_EMPLOYEES, pending = pending))
    ProfileMenuItem.COMPLAINT_SITE_MANAGEMENT -> open(
        ComplaintListRoute(
            complainType = COMPLAINTS_OF_SITE_MANAGEMENT,
            creatorUserType = AccountType.SITE_MANAGEMENT.value,
            pending = pending,
        ),
    )
    ProfileMenuItem.COMPLAINT_SITE_SUPERVISOR -> open(
        ComplaintListRoute(
            complainType = COMPLAINTS_OF_SITE_SUPERVISORS,
            creatorUserType = AccountType.SITE_SUPERVISOR.value,
            pending = pending,
        ),
    )
    ProfileMenuItem.COMPLAINT_OWN ->
        open(ComplaintListRoute(complainType = COMPLAINTS_OF_SITE_SUPERVISORS, listScope = SCOPE_OWN))
    ProfileMenuItem.COMPLAINT_ASSIGNED_EMPLOYEES ->
        open(ComplaintListRoute(complainType = COMPLAINTS_OF_EMPLOYEES, listScope = SCOPE_ASSIGNED, pending = pending))
    ProfileMenuItem.SUPPORT -> open(SupportTicketsRoute)
    ProfileMenuItem.SOS -> open(SosRoute)
    ProfileMenuItem.SOS_ALERTS -> open(SosAlertHistoryRoute)
    ProfileMenuItem.NOTES, ProfileMenuItem.MARK_OR_NOTE -> open(EmployeeNotesRoute())
    ProfileMenuItem.PROFILE_UPDATE_REQUESTS -> open(ProfileUpdateRequestsRoute(pending))
    // A plain line only for the site supervisor; for the company it is a group and never tapped through.
    ProfileMenuItem.ACCOUNT_DELETE_REQUESTS -> open(AccountDeleteRequestsRoute())
    ProfileMenuItem.ACCOUNT_DELETE_EMPLOYEE -> open(AccountDeleteRequestsRoute(AccountType.GUARD.value))
    ProfileMenuItem.ACCOUNT_DELETE_SITE_MANAGEMENT ->
        open(AccountDeleteRequestsRoute(AccountType.SITE_MANAGEMENT.value))
    ProfileMenuItem.ACCOUNT_DELETE_SITE_SUPERVISOR ->
        open(AccountDeleteRequestsRoute(AccountType.SITE_SUPERVISOR.value))
    ProfileMenuItem.ACCOUNT_DELETE_COMPANY_ROLE -> open(AccountDeleteRequestsRoute(AccountType.COMPANY_ROLE.value))
    ProfileMenuItem.CREATE_NEWS -> open(ManageNewsRoute)
    ProfileMenuItem.MY_NEWS -> open(MyNewsRoute)
    ProfileMenuItem.CREATE_ANNOUNCEMENT -> open(ManageAnnouncementsRoute)
    ProfileMenuItem.MY_ANNOUNCEMENTS -> open(MyAnnouncementsRoute)
    ProfileMenuItem.CHAT -> open(ChatRoute())
    ProfileMenuItem.PAYSLIPS -> open(PayslipsRoute)
    ProfileMenuItem.ROLE_PERMISSION -> open(RolePermissionRoute)
}

private fun open(route: Any): ProfileMenuAction = ProfileMenuAction.Open(route)

@Composable
internal fun ProfileMenuItem.label(): String = when (this) {
    // The Flutter menu builds this one from two words.
    ProfileMenuItem.EMPLOYEE_ATTENDANCE -> stringResource(R.string.employee) + " " + stringResource(R.string.attendance)
    else -> stringResource(labelRes)
}

private val ProfileMenuItem.labelRes: Int
    get() = when (this) {
        ProfileMenuItem.DASHBOARD -> R.string.dashboard_title
        ProfileMenuItem.EMPLOYEE_TYPE -> R.string.employee_type
        ProfileMenuItem.EMPLOYEE,
        ProfileMenuItem.COMPLAINT_EMPLOYEE,
        ProfileMenuItem.COMPLAINT_ASSIGNED_EMPLOYEES,
        ProfileMenuItem.ACCOUNT_DELETE_EMPLOYEE,
        ProfileMenuItem.EMPLOYEE_ATTENDANCE,
        -> R.string.employee
        ProfileMenuItem.SITE -> R.string.site
        ProfileMenuItem.SITE_SUPERVISORS -> R.string.site_supervisor_list
        ProfileMenuItem.SHIFTING -> R.string.shifting
        ProfileMenuItem.INSTRUCTION -> R.string.instruction
        ProfileMenuItem.SCHEDULING -> R.string.scheduling_title
        ProfileMenuItem.SCHEDULING_LIST -> R.string.scheduling_list_title
        ProfileMenuItem.AVAILABILITY -> R.string.employee_availability
        ProfileMenuItem.LEAVE_MANAGEMENT -> R.string.leave_management_title
        ProfileMenuItem.LEAVE_POLICY -> R.string.leave_policy
        ProfileMenuItem.LEAVE -> R.string.leave
        ProfileMenuItem.PAYROLL -> R.string.payroll
        ProfileMenuItem.PENALTIES -> R.string.penalties
        ProfileMenuItem.PENALTY_OPTIONS -> R.string.penalty_options
        ProfileMenuItem.ASSETS_GROUP, ProfileMenuItem.ASSETS -> R.string.assets
        ProfileMenuItem.ASSET_CATEGORIES -> R.string.asset_categories
        ProfileMenuItem.INCIDENT_REPORTS -> R.string.incident_reports
        ProfileMenuItem.DELIVERIES_GROUP, ProfileMenuItem.DELIVERIES -> R.string.delivery_menu
        ProfileMenuItem.DELIVERY_TYPES -> R.string.delivery_types
        ProfileMenuItem.DELIVERY -> R.string.delivery_title
        ProfileMenuItem.VISITOR -> R.string.visitor_log
        ProfileMenuItem.ATTENDANCE_GROUP, ProfileMenuItem.MY_ATTENDANCE, ProfileMenuItem.ATTENDANCE -> R.string.attendance
        ProfileMenuItem.ATTENDANCE_APPROVAL -> R.string.attendance_approval
        ProfileMenuItem.MANUAL_ENTRY -> R.string.attendance_approval_manual_entry
        ProfileMenuItem.SELFIE_REQUEST -> R.string.missed_selfie_actions
        ProfileMenuItem.PEER_VERIFICATION -> R.string.peer_verification
        ProfileMenuItem.TASK -> R.string.task
        ProfileMenuItem.TASK_LIST -> R.string.task_list
        ProfileMenuItem.TASK_PENALTIES -> R.string.task_penalties
        // One word for one thing on both apps: "Complaints", not "Complain".
        ProfileMenuItem.COMPLAINT_GROUP, ProfileMenuItem.COMPLAINT -> R.string.complaints
        ProfileMenuItem.COMPLAINT_SITE_MANAGEMENT, ProfileMenuItem.ACCOUNT_DELETE_SITE_MANAGEMENT -> R.string.sites_management
        ProfileMenuItem.COMPLAINT_SITE_SUPERVISOR,
        ProfileMenuItem.COMPLAINT_OWN,
        ProfileMenuItem.ACCOUNT_DELETE_SITE_SUPERVISOR,
        -> R.string.site_supervisor
        ProfileMenuItem.SUPPORT -> R.string.support
        ProfileMenuItem.SOS -> R.string.sos
        ProfileMenuItem.SOS_ALERTS -> R.string.sos_alerts_title
        ProfileMenuItem.NOTES -> R.string.notes
        // A guard's notes are named as everybody else's.
        ProfileMenuItem.MARK_OR_NOTE -> R.string.notes
        ProfileMenuItem.PROFILE_UPDATE_REQUESTS -> R.string.profile_update_requests
        ProfileMenuItem.ACCOUNT_DELETE_REQUESTS -> R.string.account_delete_request
        ProfileMenuItem.ACCOUNT_DELETE_COMPANY_ROLE -> R.string.company_role
        ProfileMenuItem.NEWS -> R.string.news_title
        ProfileMenuItem.CREATE_NEWS -> R.string.create_news
        ProfileMenuItem.MY_NEWS -> R.string.my_news
        ProfileMenuItem.ANNOUNCEMENT -> R.string.announcement
        ProfileMenuItem.CREATE_ANNOUNCEMENT -> R.string.create_announcement
        ProfileMenuItem.MY_ANNOUNCEMENTS -> R.string.my_announcements
        ProfileMenuItem.CHAT -> R.string.chat
        ProfileMenuItem.PAYSLIPS -> R.string.payslips
        ProfileMenuItem.ROLE_PERMISSION -> R.string.role_permission
        ProfileMenuItem.DELETE_ACCOUNT -> R.string.deactive_account
        ProfileMenuItem.LOGOUT -> R.string.logout
    }

/** The icon of a top-level line, as the Flutter menu assigns them. Lines inside a group have none. */
@get:DrawableRes
internal val ProfileMenuItem.iconRes: Int?
    get() = when (this) {
        ProfileMenuItem.DASHBOARD -> R.drawable.ic_home
        ProfileMenuItem.EMPLOYEE_TYPE,
        ProfileMenuItem.EMPLOYEE,
        ProfileMenuItem.SITE_SUPERVISORS,
        ProfileMenuItem.SCHEDULING_LIST,
        -> R.drawable.ic_multi_person
        ProfileMenuItem.SITE -> R.drawable.ic_site
        ProfileMenuItem.SHIFTING -> R.drawable.ic_shift
        ProfileMenuItem.INSTRUCTION -> R.drawable.ic_instruction
        ProfileMenuItem.SCHEDULING, ProfileMenuItem.ATTENDANCE_GROUP, ProfileMenuItem.ATTENDANCE -> R.drawable.ic_calendar
        ProfileMenuItem.LEAVE_MANAGEMENT, ProfileMenuItem.LEAVE -> R.drawable.ic_leave
        ProfileMenuItem.PAYROLL,
        ProfileMenuItem.PAYSLIPS,
        ProfileMenuItem.PENALTIES,
        ProfileMenuItem.PENALTY_OPTIONS,
        -> R.drawable.ic_pay
        ProfileMenuItem.ASSETS_GROUP, ProfileMenuItem.ASSETS, ProfileMenuItem.TASK -> R.drawable.ic_task
        ProfileMenuItem.INCIDENT_REPORTS,
        ProfileMenuItem.NOTES,
        ProfileMenuItem.MARK_OR_NOTE,
        ProfileMenuItem.NEWS,
        -> R.drawable.ic_note
        ProfileMenuItem.DELIVERIES_GROUP, ProfileMenuItem.DELIVERY -> R.drawable.ic_upload_document
        ProfileMenuItem.VISITOR -> R.drawable.ic_visitor_log
        ProfileMenuItem.SELFIE_REQUEST, ProfileMenuItem.PEER_VERIFICATION -> R.drawable.ic_camera
        ProfileMenuItem.COMPLAINT_GROUP, ProfileMenuItem.COMPLAINT, ProfileMenuItem.ANNOUNCEMENT -> R.drawable.ic_info
        ProfileMenuItem.SUPPORT -> R.drawable.ic_support
        ProfileMenuItem.SOS -> R.drawable.ic_sos
        ProfileMenuItem.SOS_ALERTS, ProfileMenuItem.MY_NEWS, ProfileMenuItem.MY_ANNOUNCEMENTS -> R.drawable.ic_bell
        ProfileMenuItem.PROFILE_UPDATE_REQUESTS -> R.drawable.ic_profile
        ProfileMenuItem.ACCOUNT_DELETE_REQUESTS, ProfileMenuItem.DELETE_ACCOUNT -> R.drawable.ic_delete_account
        ProfileMenuItem.CHAT -> R.drawable.ic_chat
        ProfileMenuItem.ROLE_PERMISSION -> R.drawable.ic_privacy_policy
        ProfileMenuItem.LOGOUT -> R.drawable.ic_logout
        else -> null
    }
