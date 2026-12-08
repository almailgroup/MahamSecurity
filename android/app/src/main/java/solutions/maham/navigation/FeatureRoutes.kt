package solutions.maham.navigation

import kotlinx.serialization.Serializable

/*
 * The destinations that the profile menu and the settings menu lead to. They are declared in
 * one place because several features link to the same screen (the menus, the dashboard cards,
 * a push notification) before, and after, the feature that owns the screen exists.
 *
 * To build one of these screens, register it in the feature that owns it:
 *
 *     app.signedInScreens { screen<EmployeeListRoute> { EmployeeListScreen(...) } }
 *
 * Until then `navigator.open(EmployeeListRoute)` shows the shared "not available in this
 * version yet" screen. Each route names the Flutter path it replaces.
 */

/** `/home/profile/edit-profile` */
@Serializable data object EditProfileRoute

/** `/home/profile/create-guard-type-list-view` */
@Serializable data object EmployeeTypeListRoute

/** `/home/profile/guard-list` */
@Serializable data object EmployeeListRoute

/** `/home/profile/create-site-list` */
@Serializable data object SiteListRoute

/** `/home/profile/site-supervisor-list` */
@Serializable data object SiteSupervisorListRoute

/** `/home/profile/shifting-list` */
@Serializable data object ShiftingListRoute

/** `/home/profile/instruction` */
@Serializable data object InstructionListRoute

/** `/home/profile/schedule-list` */
@Serializable data object ScheduleListRoute

/**
 * `/home/profile/employee-availability`.
 *
 * @property siteSupervisors true to open on the site supervisors (the Flutter query
 *   `workforce=siteSupervisor`), false on the employees.
 */
@Serializable
data class EmployeeAvailabilityRoute(val siteSupervisors: Boolean = false)

/** `/home/profile/leave-policy` */
@Serializable data object LeavePolicyRoute

/**
 * `/home/profile/leave`: the leave screen of the signed-in account.
 *
 * @property siteId opens the company's list for one site, as the site's detail screen does.
 * @property pending opens the list on what waits, as a count ("Leave 3") does.
 */
@Serializable
data class LeaveListRoute(val siteId: String? = null, val pending: Boolean = false)

/** `/home/profile/company-payroll` */
@Serializable data object CompanyPayrollRoute

/** `/home/profile/attendance-hub`: the menu calls it "Penalties". */
@Serializable data object PenaltiesRoute

/** `/home/profile/penalty-options` */
@Serializable data object PenaltyOptionsRoute

/** `/home/profile/assets` */
@Serializable data object AssetsRoute

/** `/home/profile/asset-categories` */
@Serializable data object AssetCategoriesRoute

/**
 * `/home/profile/incident-reports`: the incident reports of the signed-in account.
 *
 * @property siteId opens the list for one site, as the site's detail screen does. The site then
 *   cannot be changed in the filter.
 * @property pending opens the list on what waits, as a count does.
 */
@Serializable
data class IncidentReportsRoute(val siteId: String? = null, val pending: Boolean = false)

/** `/home/profile/delivery` */
@Serializable data object DeliveryRoute

/** `/home/profile/delivery/types` */
@Serializable data object DeliveryTypesRoute

/**
 * `/home/profile/visitor-log`: a guard's own visitors, or the visitors of the caller's sites.
 *
 * @property siteId opens the log for one site, as the site's detail screen does. The site then
 *   cannot be changed in the filter.
 */
@Serializable
data class VisitorLogRoute(val siteId: String? = null)

/**
 * `/home/profile/attendance`: the attendance of the employees; for a guard the own attendance.
 *
 * @property siteId opens the list for one site, as the site's detail screen does. The site
 *   then cannot be changed in the filter.
 * @property todayStatus opens the list on today and this status (the name of an
 *   `AttendanceStatusFilter`), as a figure of the Home "Today" row does.
 */
@Serializable
data class AttendanceRoute(val siteId: String? = null, val todayStatus: String? = null)

/**
 * `/home/profile/attendance/view-attendance-info`: one day of an employee or a site supervisor.
 *
 * @property attendanceId the day record.
 */
@Serializable
data class AttendanceDayRoute(val attendanceId: String)

/**
 * `.../view-attendance-info/create-manual-attendance`: a manual entry for a day.
 *
 * @property attendanceId the day record the entry belongs to.
 * @property editsRecords true when it was opened from a check-in of the day to change it,
 *   false when it was opened to add to the day.
 * @property recordId the check-in that was tapped to change it; the day's last one when null.
 */
@Serializable
data class ManualAttendanceRoute(val attendanceId: String, val editsRecords: Boolean, val recordId: String? = null)

/**
 * Answering a late check-in or an early check-out from the day's screen, as a screen of its
 * own that closes once the answer was taken.
 *
 * @property approve true for approve, false for reject.
 */
@Serializable
data class AttendanceApprovalDecisionRoute(val approvalRequestId: String, val approve: Boolean)

/** `/home/profile/my-attendance`: the site supervisor's own attendance. */
@Serializable data object MyAttendanceRoute

/**
 * `/home/profile/attendance-approval`
 *
 * @property pending opens the list on the requests that wait for the viewer's step, as a count does.
 */
@Serializable
data class AttendanceApprovalRoute(val pending: Boolean = false)

/**
 * `/home/profile/manual-entry`
 *
 * @property initialSearch the name the list is searched for on opening; [status] the status
 *   it is filtered to (1 is pending). Both are set when a day's screen opens the list to
 *   review the requests of one person.
 * @property accountType the person's account type, whose tab opens: 8 site supervisors, else
 *   employees.
 */
@Serializable
data class ManualEntryRoute(val initialSearch: String? = null, val status: Int? = null, val accountType: Int? = null)

/**
 * `/home/profile/missed-selfie-actions`
 *
 * @property pending opens the list on the missed selfies that wait for an action, as a count does.
 */
@Serializable
data class MissedSelfieActionsRoute(val pending: Boolean = false)

/** `/home/profile/peer-verifications` */
@Serializable data object PeerVerificationsRoute

/**
 * The form that starts a peer verification (the Flutter `AssignPeerVerificationScreen`, which
 * has no path of its own). The employee list opens it for one employee.
 *
 * @property guardId the employee to be checked, fixed in the form; null to pick a site and an
 *   employee.
 * @property guardName shown in place of the employee picker while [guardId] is set.
 * @property reassignId a failed check to assign again to new colleagues; its employee is fixed.
 */
@Serializable
data class AssignPeerVerificationRoute(
    val guardId: String? = null,
    val guardName: String? = null,
    val reassignId: String? = null,
)

/**
 * `/home/profile/task-list`: the tasks the user manages.
 *
 * @property siteId opens the list for one site, as the site's detail screen does. The site then
 *   cannot be changed in the filter.
 */
@Serializable
data class TaskListRoute(val siteId: String? = null)

/** `/home/profile/task-penalties` */
@Serializable data object TaskPenaltiesRoute

/**
 * `/home/profile/complaint`: a guard's own complaints; for the company, its roles and a site
 * supervisor the menu of their complaint lists.
 *
 * @property siteId opens the company's list of one site's Site Management complaints, as the
 *   site's detail screen does.
 */
@Serializable
data class ComplaintRoute(val siteId: String? = null)

/**
 * `/home/profile/complaint/list` with the Flutter `ComplaintListArgument`.
 *
 * @property complainType 1 employee, 2 site management, 3 site supervisor.
 * @property creatorUserType the account type of who made the complaints; set by the company's menu.
 * @property listScope `own` or `assigned`; set by the site supervisor's menu.
 * @property pending opens the list on the complaints that wait, as a count does.
 */
@Serializable
data class ComplaintListRoute(
    val complainType: Int,
    val creatorUserType: Int? = null,
    val listScope: String? = null,
    val pending: Boolean = false,
)

/**
 * `/home/profile/sos-screen`. The Flutter menu opens it only after the location permission is
 * granted, and for a guard only while checked in; the screen applies both rules itself, so any
 * entry point may open it.
 */
@Serializable data object SosRoute

/** `/home/profile/alert-history` */
@Serializable data object SosAlertHistoryRoute

/**
 * `/home/profile/employee-notes`: "Notes", and "Mark or Note" for a guard.
 *
 * @property siteId opens the notes of one site, as the site's detail screen does.
 */
@Serializable
data class EmployeeNotesRoute(val siteId: String? = null)

/**
 * `/home/profile/profile-update-requests`
 *
 * @property pending opens the list on the requests that wait, as a count does.
 */
@Serializable
data class ProfileUpdateRequestsRoute(val pending: Boolean = false)

/**
 * `/home/profile/account-delete-requests` with the Flutter `AccountDeleteRequestListArgs`.
 *
 * @property requesterUserType the account type whose requests are listed; null for the site
 *   supervisor's menu, which passes no argument.
 */
@Serializable
data class AccountDeleteRequestsRoute(val requesterUserType: Int? = null)

/** `/home/news`: the company's news, with create and edit. */
@Serializable data object ManageNewsRoute

/** `/home/my-news` */
@Serializable data object MyNewsRoute

/** `/home/announcements`: the company's announcements, with create and edit. */
@Serializable data object ManageAnnouncementsRoute

/** `/home/my-announcements` */
@Serializable data object MyAnnouncementsRoute

/**
 * `/home/chat`: the inbox, or with [commonId] that conversation, as a chat push opens it.
 *
 * @property senderId the other person of a one-to-one conversation opened from a push.
 */
@Serializable
data class ChatRoute(val commonId: String? = null, val senderId: String? = null)

/** `/home/profile/payslips` */
@Serializable data object PayslipsRoute

/** `/home/profile/role-permission` */
@Serializable data object RolePermissionRoute

/** `/home/common-setting` */
@Serializable data object CommonSettingRoute

/** `/home/attendance-grace-settings` */
@Serializable data object AttendanceGraceSettingsRoute

/** `/home/company-settings` */
@Serializable data object CompanySettingsRoute

/** `/home/selfie-reminder-settings` */
@Serializable data object SelfieReminderSettingsRoute

/** `/home/holiday-setting` */
@Serializable data object HolidaySettingRoute

/** `/home/send-notifications` */
@Serializable data object SendNotificationsRoute

/** `/home/send-emails` */
@Serializable data object SendEmailsRoute

/** `/home/policy`: the company's policies, with create and edit. */
@Serializable data object ManagePoliciesRoute

/** `/home/my-policy` */
@Serializable data object MyPolicyRoute

/** `/home/my-leave-policy` */
@Serializable data object MyLeavePolicyRoute

/** `/home/ticket-list` */
@Serializable data object SupportTicketsRoute

/** `/home/feedback` */
@Serializable data object FeedbackRoute

/**
 * `/home/legal/add-legal-data`: the editor of one legal page.
 *
 * @property type the value of `LegalDocumentType`.
 */
@Serializable
data class EditLegalDocumentRoute(val type: Int)

/*
 * The destinations the home screen and the notification list lead to, besides the ones above.
 * The Flutter app hands several of these screens a whole record; a route carries the id, and
 * the screen loads what it shows.
 */

/**
 * `/home/qr-scan`: the start of a check-in or a check-out, with the checks and the question
 * that come before the scanner.
 *
 * @property checkOut false to check in, true to check out.
 */
@Serializable
data class AttendanceScanRoute(val checkOut: Boolean)

/**
 * `/home/attendance-info`: the user's own attendance details.
 *
 * @property attendanceId the day record to open on; null for the latest.
 * @property initialTab the tab to open on; 0 is the one with the penalties.
 */
@Serializable
data class AttendanceInfoRoute(val attendanceId: String? = null, val initialTab: Int? = null)

/** `/home/shift-details` of one of the user's schedules. */
@Serializable
data class ShiftDetailsRoute(val schedulingId: String)

/** `/home/shift-list`: the user's own shifts. */
@Serializable data object MyShiftListRoute

/** `/home/alert-details` of an SOS alert. */
@Serializable
data class SosAlertDetailsRoute(val sosId: String)

/** `/home/assign-task-list`: the tasks assigned to the user. */
@Serializable data object AssignedTaskListRoute

/** `/home/task-list/task-details` */
@Serializable
data class TaskDetailsRoute(val taskId: String)

/** `/home/leave/leave-details` */
@Serializable
data class LeaveDetailsRoute(val leaveId: String)

/**
 * `/home/ticket-list/ticket-conversation`.
 *
 * @property userType the account type of who opened the ticket.
 * @property canSend the viewer may write, as the list worked out; null when it did not, as
 *   from a notification, and the conversation reads the ticket to find out. [canClose] likewise.
 */
@Serializable
data class SupportTicketConversationRoute(
    val ticketId: String? = null,
    val subject: String? = null,
    val status: Int? = null,
    val userType: Int? = null,
    val canSend: Boolean? = null,
    val canClose: Boolean? = null,
)

/**
 * `/home/ticket-list/list`: the tickets opened by accounts of [userType], as the company lists
 * them (the Flutter `SupportTicketListArgument`).
 *
 * @property listScope `own` or `assigned`, the lists of a site supervisor.
 * @property adminTickets the company's own tickets to the platform.
 * @property pending opens the list on the tickets that wait for an answer, as a count does.
 */
@Serializable
data class SupportTicketListRoute(
    val userType: Int? = null,
    val listScope: String? = null,
    val adminTickets: Boolean = false,
    val pending: Boolean = false,
)

/** `/home/complaint/complaint-details` */
@Serializable
data class ComplaintDetailsRoute(val complaintId: String)

/**
 * `/home/selfie-verification`, opened from a reminder.
 *
 * @property isWarning the reminder is the last one before the missed selfie counts against the user.
 */
@Serializable
data class SelfieVerificationRoute(
    val attendanceId: String? = null,
    val selfieReminderId: String? = null,
    val isWarning: Boolean = false,
)

/** `/home/profile-update-request-details`. [requestId] is empty when the notification names none. */
@Serializable
data class ProfileUpdateRequestDetailsRoute(val requestId: String)

/** `/home/incident-reports/incident-report-details` */
@Serializable
data class IncidentReportDetailsRoute(val reportId: String)

/** `/home/delivery/delivery-details` */
@Serializable
data class DeliveryDetailsRoute(val deliveryId: String)

/** `/home/guard-details` of an employee. */
@Serializable
data class EmployeeDetailsRoute(val employeeId: String)

/**
 * The employee list of one site, as the site's details open it (`/home/profile/guard-list`
 * with the site chosen and fixed).
 */
@Serializable
data class SiteEmployeeListRoute(val siteId: String, val siteName: String? = null)

/**
 * The shifts of one site, as the site's details open them (`/home/profile/shifting-list` with
 * the site chosen and fixed).
 */
@Serializable
data class SiteShiftingListRoute(val siteId: String, val siteName: String? = null)

/**
 * The schedules of one site, as the site's details open them (`/home/profile/schedule-list`
 * with the site chosen and fixed).
 */
@Serializable
data class SiteScheduleListRoute(val siteId: String, val siteName: String? = null)

/** `/home/guard-details/payroll-guard-detail`: the payroll history of one employee. */
@Serializable
data class EmployeePayrollHistoryRoute(val employeeId: String)
