package solutions.maham.feature.notifications

import kotlinx.serialization.Serializable
import solutions.maham.core.notification.NotificationDestination
import solutions.maham.navigation.AccountDeleteRequestsRoute
import solutions.maham.navigation.AssignedTaskListRoute
import solutions.maham.navigation.AttendanceApprovalRoute
import solutions.maham.navigation.AttendanceInfoRoute
import solutions.maham.navigation.ChatRoute
import solutions.maham.navigation.ComplaintDetailsRoute
import solutions.maham.navigation.ComplaintRoute
import solutions.maham.navigation.DeliveryDetailsRoute
import solutions.maham.navigation.DeliveryRoute
import solutions.maham.navigation.EditProfileRoute
import solutions.maham.navigation.EmployeeDetailsRoute
import solutions.maham.navigation.IncidentReportDetailsRoute
import solutions.maham.navigation.IncidentReportsRoute
import solutions.maham.navigation.LeaveDetailsRoute
import solutions.maham.navigation.LeaveListRoute
import solutions.maham.navigation.ManageAnnouncementsRoute
import solutions.maham.navigation.ManagePoliciesRoute
import solutions.maham.navigation.ManualEntryRoute
import solutions.maham.navigation.MissedSelfieActionsRoute
import solutions.maham.navigation.MyAnnouncementsRoute
import solutions.maham.navigation.MyPolicyRoute
import solutions.maham.navigation.MyShiftListRoute
import solutions.maham.navigation.PeerVerificationsRoute
import solutions.maham.navigation.PenaltiesRoute
import solutions.maham.navigation.ProfileUpdateRequestDetailsRoute
import solutions.maham.navigation.ScheduleListRoute
import solutions.maham.navigation.SelfieVerificationRoute
import solutions.maham.navigation.SosAlertDetailsRoute
import solutions.maham.navigation.SupportTicketConversationRoute
import solutions.maham.navigation.SupportTicketListRoute
import solutions.maham.navigation.SupportTicketsRoute
import solutions.maham.navigation.TaskDetailsRoute
import solutions.maham.navigation.TaskListRoute

/** The notification list (`/home/notification-screen` in the Flutter app). The bell of Home opens it. */
@Serializable
data object NotificationsRoute

/**
 * The screen of a notification's destination, or null when tapping only marks it as read.
 *
 * Which notification leads where is decided in [NotificationDestination.of]; this function
 * only names the route of each destination. A route whose screen is not built yet opens the
 * shared "not available" screen, so nothing here changes when a feature arrives.
 */
internal fun NotificationDestination.toRoute(): Any? = when (this) {
    NotificationDestination.None -> null
    // The shell itself, not a route; see openFromNotification.
    NotificationDestination.Home -> null
    is NotificationDestination.SosAlertDetails -> SosAlertDetailsRoute(sosId)
    NotificationDestination.AssignedTasks -> AssignedTaskListRoute
    is NotificationDestination.TaskDetails -> TaskDetailsRoute(taskId)
    NotificationDestination.TaskList -> TaskListRoute()
    is NotificationDestination.LeaveDetails -> LeaveDetailsRoute(leaveId)
    NotificationDestination.LeaveList -> LeaveListRoute()
    NotificationDestination.MyShifts -> MyShiftListRoute
    NotificationDestination.ScheduleList -> ScheduleListRoute
    is NotificationDestination.SupportTicketConversation ->
        SupportTicketConversationRoute(ticketId = ticketId, subject = subject, status = status, userType = userType)
    NotificationDestination.MySupportTickets -> SupportTicketsRoute
    is NotificationDestination.SupportTicketsOf -> SupportTicketListRoute(userType)
    is NotificationDestination.ComplaintDetails -> ComplaintDetailsRoute(complaintId)
    NotificationDestination.Complaints -> ComplaintRoute()
    is NotificationDestination.SelfieVerification ->
        SelfieVerificationRoute(attendanceId = attendanceId, selfieReminderId = selfieReminderId, isWarning = isWarning)
    NotificationDestination.MissedSelfieActions -> MissedSelfieActionsRoute
    is NotificationDestination.ProfileUpdateRequestDetails -> ProfileUpdateRequestDetailsRoute(requestId)
    NotificationDestination.EditProfile -> EditProfileRoute
    NotificationDestination.AttendanceApproval -> AttendanceApprovalRoute
    NotificationDestination.ManualEntry -> ManualEntryRoute()
    is NotificationDestination.IncidentReportDetails -> IncidentReportDetailsRoute(reportId)
    NotificationDestination.IncidentReports -> IncidentReportsRoute()
    NotificationDestination.AccountDeleteRequests -> AccountDeleteRequestsRoute()
    NotificationDestination.ManageAnnouncements -> ManageAnnouncementsRoute
    NotificationDestination.MyAnnouncements -> MyAnnouncementsRoute
    NotificationDestination.ManagePolicies -> ManagePoliciesRoute
    NotificationDestination.MyPolicies -> MyPolicyRoute
    NotificationDestination.Penalties -> PenaltiesRoute
    NotificationDestination.MyAttendancePenalties -> AttendanceInfoRoute(initialTab = 0)
    NotificationDestination.PeerVerifications -> PeerVerificationsRoute
    is NotificationDestination.DeliveryDetails -> DeliveryDetailsRoute(deliveryId)
    NotificationDestination.Deliveries -> DeliveryRoute
    is NotificationDestination.Chat -> ChatRoute(commonId = commonId, senderId = senderId)
    is NotificationDestination.EmployeeDetails -> EmployeeDetailsRoute(employeeId)
}
