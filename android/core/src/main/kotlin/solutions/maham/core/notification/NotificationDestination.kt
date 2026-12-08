package solutions.maham.core.notification

import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AppNotification
import solutions.maham.core.model.NotificationType
import solutions.maham.core.push.PushPayload

/**
 * Where tapping a notification leads. This file is the one place that decides it; the app
 * turns each destination into the route of the screen that shows it.
 */
sealed interface NotificationDestination {

    /** Tapping only marks the notification as read. */
    data object None : NotificationDestination

    /** The Home tab, with every screen above it closed. Only a push leads there. */
    data object Home : NotificationDestination

    data class SosAlertDetails(val sosId: String) : NotificationDestination

    /** The tasks assigned to the user. */
    data object AssignedTasks : NotificationDestination

    data class TaskDetails(val taskId: String) : NotificationDestination

    /** The tasks the user manages. */
    data object TaskList : NotificationDestination

    data class LeaveDetails(val leaveId: String) : NotificationDestination

    data object LeaveList : NotificationDestination

    /** The user's own shifts. */
    data object MyShifts : NotificationDestination

    data object ScheduleList : NotificationDestination

    /** @property userType the account type of who opened the ticket; null means the viewer's own. */
    data class SupportTicketConversation(
        val ticketId: String?,
        val subject: String?,
        val status: Int?,
        val userType: Int?,
    ) : NotificationDestination

    /** The user's own tickets. */
    data object MySupportTickets : NotificationDestination

    /** The tickets opened by accounts of [userType], as the company lists them. */
    data class SupportTicketsOf(val userType: Int?) : NotificationDestination

    data class ComplaintDetails(val complaintId: String) : NotificationDestination

    data object Complaints : NotificationDestination

    /** @property isWarning the reminder is the last one before the missed selfie counts against the user. */
    data class SelfieVerification(
        val attendanceId: String? = null,
        val selfieReminderId: String? = null,
        val isWarning: Boolean = false,
    ) : NotificationDestination

    data object MissedSelfieActions : NotificationDestination

    /** @property requestId empty when the notification names no request. */
    data class ProfileUpdateRequestDetails(val requestId: String) : NotificationDestination

    data object EditProfile : NotificationDestination

    data object AttendanceApproval : NotificationDestination

    data object ManualEntry : NotificationDestination

    data class IncidentReportDetails(val reportId: String) : NotificationDestination

    data object IncidentReports : NotificationDestination

    data object AccountDeleteRequests : NotificationDestination

    data object ManageAnnouncements : NotificationDestination

    data object MyAnnouncements : NotificationDestination

    data object ManagePolicies : NotificationDestination

    data object MyPolicies : NotificationDestination

    data object Penalties : NotificationDestination

    /** The user's own attendance details, opened on the penalties. */
    data object MyAttendancePenalties : NotificationDestination

    data object PeerVerifications : NotificationDestination

    data class DeliveryDetails(val deliveryId: String) : NotificationDestination

    data object Deliveries : NotificationDestination

    /**
     * The chat; with [commonId] that conversation, as a chat push names it. [senderId] is the
     * other person of a one-to-one conversation.
     */
    data class Chat(val commonId: String? = null, val senderId: String? = null) : NotificationDestination

    data class EmployeeDetails(val employeeId: String) : NotificationDestination

    companion object {

        /**
         * The destination of [notification] for a viewer of [viewer]. To send a type somewhere
         * else, or to give a new type a destination, change this function and nothing else.
         */
        fun of(notification: AppNotification, viewer: AccountType?): NotificationDestination {
            val isCompany = viewer == AccountType.COMPANY || viewer == AccountType.COMPANY_ROLE
            val isGuard = viewer == AccountType.GUARD
            val isSupervisor = viewer == AccountType.SITE_SUPERVISOR
            val managesPeople = isCompany || isSupervisor

            return when (notification.type) {
                NotificationType.SOS_NOTIFICATION,
                NotificationType.SOS_RESPOND,
                -> notification.sosId.ifPresent(::SosAlertDetails) ?: None

                NotificationType.TASK_SCHEDULE,
                NotificationType.TASK_STATUS_UPDATE,
                NotificationType.TASK_REMINDER,
                NotificationType.TASK_APPROVED,
                NotificationType.TASK_RESCHEDULED,
                -> taskDestination(notification, isGuard, isSupervisor)

                NotificationType.LEAVE_APPLIED,
                NotificationType.APPROVE_LEAVE,
                NotificationType.REJECT_LEAVE,
                NotificationType.CANCEL_LEAVE,
                NotificationType.LEAVE_APPLIED_ON_BEHALF,
                NotificationType.LEAVE_PENDING_REMINDER,
                NotificationType.LEAVE_ESCALATED,
                -> notification.leaves?.id.ifPresent(::LeaveDetails) ?: LeaveList

                NotificationType.SCHEDULING_CREATED -> if (isGuard || isSupervisor) MyShifts else ScheduleList

                NotificationType.CREATE_SUPPORT_TICKET,
                NotificationType.SUPPORT_TICKET_CLOSE,
                NotificationType.SUPPORT_TICKET_ASSIGNED,
                NotificationType.SUPPORT_TICKET_ESCALATED,
                NotificationType.SUPPORT_TICKET_REMINDER,
                -> {
                    val ticket = notification.supportTicketDetails
                    when {
                        !ticket?.ticketId.isNullOrEmpty() -> conversation(notification, viewer)
                        isGuard || isSupervisor -> MySupportTickets
                        else -> SupportTicketsOf(ticket?.userType)
                    }
                }

                NotificationType.SUPPORT_TICKET_CHAT -> conversation(notification, viewer)

                NotificationType.COMPLAIN,
                NotificationType.COMPLAIN_ESCALATED,
                NotificationType.COMPLAIN_REPLY,
                NotificationType.COMPLAIN_STATUS_UPDATE,
                NotificationType.COMPLAIN_REPLY_AND_STATUS_UPDATE,
                NotificationType.COMPLAIN_ASSIGNED,
                NotificationType.COMPLAIN_REMINDER,
                -> notification.complains?.id.ifPresent(::ComplaintDetails) ?: Complaints

                NotificationType.ATTENDANCE_ALERT,
                NotificationType.SELFIE_REMINDER_WARNING,
                -> {
                    val attendanceId = notification.attendanceId
                    val reminderId = notification.selfieReminderId
                    // The selfie is a guard's or a site supervisor's to send; the server refuses
                    // it from anyone else.
                    if (!isGuard && !isSupervisor) {
                        None
                    } else if (attendanceId.isNullOrEmpty() && reminderId.isNullOrEmpty()) {
                        SelfieVerification()
                    } else {
                        SelfieVerification(
                            attendanceId = attendanceId,
                            selfieReminderId = reminderId,
                            isWarning = notification.type == NotificationType.SELFIE_REMINDER_WARNING,
                        )
                    }
                }

                NotificationType.SELFIE_REMINDER_NEEDS_REVIEW,
                NotificationType.SELFIE_REMINDER_ESCALATED,
                -> if (managesPeople) MissedSelfieActions else None

                NotificationType.PROFILE_UPDATE_REQUESTED,
                NotificationType.PROFILE_UPDATE_ESCALATED,
                -> ProfileUpdateRequestDetails(notification.profileRequestId.orEmpty())

                NotificationType.PROFILE_UPDATE_APPROVED ->
                    if (isGuard) EditProfile else ProfileUpdateRequestDetails(notification.profileRequestId.orEmpty())

                NotificationType.PROFILE_UPDATE_REJECTED ->
                    notification.profileRequestId.ifPresent(::ProfileUpdateRequestDetails) ?: EditProfile

                NotificationType.ATTENDANCE_APPROVAL_REQUEST,
                NotificationType.ATTENDANCE_APPROVAL_ESCALATED,
                -> if (managesPeople) AttendanceApproval else None

                NotificationType.MANUAL_ENTRY_REQUEST -> if (isCompany) ManualEntry else None

                NotificationType.INCIDENT_REPORT_CREATED,
                NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE,
                NotificationType.INCIDENT_REPORT_SITE_RESPONSE,
                NotificationType.INCIDENT_REPORT_ASSIGNED,
                NotificationType.INCIDENT_REMINDER,
                NotificationType.INCIDENT_AUTO_UNASSIGNED,
                -> notification.incidentReportDetails?.id.ifPresent(::IncidentReportDetails) ?: IncidentReports

                NotificationType.ACCOUNT_DELETE_REQUEST,
                NotificationType.ACCOUNT_DELETE_ESCALATED,
                -> AccountDeleteRequests

                NotificationType.ANNOUNCEMENT_CREATED -> if (isCompany) ManageAnnouncements else MyAnnouncements

                NotificationType.POLICY_POSTED -> if (isCompany) ManagePolicies else MyPolicies

                NotificationType.PENALTY_ISSUED,
                NotificationType.PENALTY_APPROVED,
                NotificationType.PENALTY_REJECTED,
                NotificationType.PENALTY_REVOKED,
                -> when {
                    managesPeople -> Penalties
                    isGuard -> MyAttendancePenalties
                    else -> None
                }

                NotificationType.PEER_VERIFICATION_ASSIGNED,
                NotificationType.PEER_VERIFICATION_VERIFIED,
                NotificationType.PEER_VERIFICATION_FAILED,
                -> PeerVerifications

                NotificationType.DELIVERY_SUBMITTED,
                NotificationType.DELIVERY_EXPECTED,
                NotificationType.DELIVERY_ACCEPTED,
                NotificationType.DELIVERY_REMINDER,
                NotificationType.DELIVERY_RECEIVED,
                NotificationType.DELIVERY_APPROVED,
                NotificationType.DELIVERY_COMPLETED,
                NotificationType.DELIVERY_ASSIGNED,
                -> notification.deliveryId?.trim().ifPresent(::DeliveryDetails) ?: Deliveries

                // The list opens the inbox; only a push names the conversation.
                NotificationType.CHAT_MESSAGE -> Chat()

                NotificationType.DOCUMENT_EXPIRY_REMINDER,
                NotificationType.DOCUMENT_EXPIRED_REMINDER,
                -> when {
                    // A company role is sent to its own profile, as in the Flutter app.
                    viewer == AccountType.COMPANY || isSupervisor ->
                        notification.guardId.ifPresent(::EmployeeDetails) ?: None
                    else -> EditProfile
                }

                NotificationType.ATTENDANCE_APPROVAL_GRANTED,
                NotificationType.ATTENDANCE_APPROVAL_REJECTED,
                NotificationType.MANUAL_ENTRY_APPROVED,
                NotificationType.MANUAL_ENTRY_REJECTED,
                NotificationType.ACCOUNT_DELETE_APPROVED,
                NotificationType.ACCOUNT_DELETE_REJECTED,
                NotificationType.SEND_NOTIFICATION,
                NotificationType.LOCAL_DOWNLOAD,
                null,
                -> None
            }
        }

        /**
         * The destination of a tapped push notification for a viewer of [viewer]. A push leads
         * where the same notification leads in the list, with the exceptions of the Flutter app's
         * push handler: an SOS alert without an id, and a decision on a guard's late check-in or
         * early check-out, lead a guard to Home; a chat message opens its own conversation.
         */
        fun ofPush(push: PushPayload, viewer: AccountType?): NotificationDestination = when (push.type) {
            NotificationType.SOS_NOTIFICATION,
            NotificationType.SOS_RESPOND,
            -> push.text("sosId").ifPresent(::SosAlertDetails) ?: Home

            NotificationType.ATTENDANCE_APPROVAL_GRANTED,
            NotificationType.ATTENDANCE_APPROVAL_REJECTED,
            -> if (viewer == AccountType.GUARD) Home else None

            NotificationType.CHAT_MESSAGE -> Chat(push.text("commonId"), push.text("senderId"))

            else -> of(push.toNotification(), viewer)
        }

        private fun taskDestination(
            notification: AppNotification,
            isGuard: Boolean,
            isSupervisor: Boolean,
        ): NotificationDestination {
            val managedTask = notification.scheduledTask?.task?.id.ifPresent(::TaskDetails) ?: TaskList
            return when {
                isGuard -> AssignedTasks
                // A site supervisor hears about a task of an employee only when a guard updates
                // one the supervisor created; every other task notification is about an own task.
                isSupervisor -> {
                    val isEmployeeTask = notification.type == NotificationType.TASK_STATUS_UPDATE &&
                        notification.senderType == AccountType.GUARD.value
                    if (isEmployeeTask) managedTask else AssignedTasks
                }
                else -> managedTask
            }
        }

        private fun conversation(notification: AppNotification, viewer: AccountType?): NotificationDestination {
            val ticket = notification.supportTicketDetails
            return SupportTicketConversation(
                ticketId = ticket?.ticketId,
                subject = ticket?.subject,
                status = ticket?.status,
                userType = ticket?.userType ?: viewer?.value,
            )
        }

        private inline fun <T> String?.ifPresent(build: (String) -> T): T? =
            if (isNullOrEmpty()) null else build(this)
    }
}
