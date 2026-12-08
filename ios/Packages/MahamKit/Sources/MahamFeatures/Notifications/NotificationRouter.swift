import Foundation
import MahamCore

/// What tapping a notification does.
public enum NotificationAction: Sendable, Hashable {
    /// Shows a screen on top of the notification list.
    case push(Route)
    /// Leaves the list and shows a screen directly on top of a destination.
    case open(Route, in: MainDestination)
    /// The notification only informs.
    case none
}

/// THE ONE PLACE that says where each kind of notification leads, for each account type.
/// A step that builds a feature gives the routes named here their screens; a new kind of
/// notification gets its case here.
public enum NotificationRouter {
    public static func action(for notification: AppNotification, viewer: AccountType) -> NotificationAction {
        guard let kind = notification.kind else { return .none }
        let isCompany = viewer == .company || viewer == .companyRole
        let isFieldStaff = viewer == .guard || viewer == .siteSupervisor
        let managesSite = isCompany || viewer == .siteSupervisor

        switch kind {
        case .sosNotification, .sosRespond:
            guard let id = text(notification.sosID) else { return .none }
            return .push(.sosAlertDetails(id: id))

        case .taskSchedule, .taskStatusUpdate, .taskReminder, .taskApproved, .taskRescheduled:
            return .push(taskRoute(for: notification, kind: kind, viewer: viewer))

        case .leaveApplied, .approveLeave, .rejectLeave, .cancelLeave, .leaveAppliedOnBehalf,
             .leavePendingReminder, .leaveEscalated:
            guard let id = text(notification.leave?.id) else { return .push(.leaves) }
            return .push(.leaveDetails(id: id))

        case .schedulingCreated:
            return .push(isFieldStaff ? .ownShifts : .schedules)

        case .createSupportTicket, .supportTicketClose, .supportTicketAssigned, .supportTicketEscalated,
             .supportTicketReminder:
            if let ticket = notification.supportTicket, text(ticket.ticketID) != nil {
                return .push(.supportTicketConversation(ticketArguments(ticket, viewer: viewer)))
            }
            if isFieldStaff { return .push(.supportTickets) }
            return .push(.supportTicketList(SupportTicketListArguments(filterUserType: notification.supportTicket?.requesterType)))

        case .supportTicketChat:
            return .push(.supportTicketConversation(ticketArguments(notification.supportTicket, viewer: viewer)))

        case .complain, .complainEscalated, .complainReply, .complainStatusUpdate,
             .complainReplyAndStatusUpdate, .complainAssigned, .complainReminder:
            guard let id = text(notification.complaint?.id) else { return .push(.complaints) }
            return .push(.complaintDetails(id: id))

        case .attendanceAlert, .selfieReminderWarning:
            // The selfie is a guard's or a site supervisor's to send; the server refuses
            // it from anyone else.
            guard isFieldStaff else { return .none }
            let attendanceID = text(notification.attendanceID)
            let reminderID = text(notification.selfieReminderID)
            guard attendanceID != nil || reminderID != nil else { return .push(.selfieVerification(nil)) }
            return .push(.selfieVerification(SelfieVerificationArguments(
                attendanceID: attendanceID,
                selfieReminderID: reminderID,
                isWarning: kind == .selfieReminderWarning
            )))

        case .selfieReminderNeedsReview, .selfieReminderEscalated:
            return managesSite ? .push(.missedSelfieActions) : .none

        case .profileUpdateRequested, .profileUpdateEscalated:
            return .push(.profileUpdateRequestDetails(requestID: notification.profileRequestID ?? ""))

        case .profileUpdateApproved:
            if viewer == .guard { return .push(.editProfile) }
            return .push(.profileUpdateRequestDetails(requestID: notification.profileRequestID ?? ""))

        case .profileUpdateRejected:
            guard let id = text(notification.profileRequestID) else { return .push(.editProfile) }
            return .push(.profileUpdateRequestDetails(requestID: id))

        case .attendanceApprovalRequest, .attendanceApprovalEscalated:
            return managesSite ? .push(.attendanceApproval) : .none

        case .manualEntryRequest:
            return isCompany ? .push(.manualEntries) : .none

        case .incidentReportCreated, .incidentReportCompanyResponse, .incidentReportSiteResponse,
             .incidentReportAssigned, .incidentReminder, .incidentAutoUnassigned:
            guard let id = text(notification.incidentReport?.id) else { return .push(.incidentReports) }
            return .push(.incidentReportDetails(id: id))

        case .accountDeleteRequest, .accountDeleteEscalated:
            return .push(.accountDeleteRequests(requester: nil))

        case .announcementCreated:
            return .push(isCompany ? .manageAnnouncements : .myAnnouncements)

        case .policyPosted:
            return .push(isCompany ? .managePolicies : .myPolicy)

        case .penaltyIssued, .penaltyApproved, .penaltyRejected, .penaltyRevoked:
            // A guard lands on their own penalties: the list admits a guard, and an
            // attendance screen without a day has nothing to show.
            return managesSite || viewer == .guard ? .push(.penalties) : .none

        case .peerVerificationAssigned, .peerVerificationVerified, .peerVerificationFailed:
            return .push(.peerVerifications)

        case .deliverySubmitted, .deliveryExpected, .deliveryAccepted, .deliveryReminder, .deliveryReceived,
             .deliveryApproved, .deliveryCompleted, .deliveryAssigned:
            guard let id = text(notification.deliveryID) else { return .push(.deliveries) }
            return .push(.deliveryDetails(id: id))

        case .chatMessage:
            // A push names its conversation; the notification list opens the inbox.
            if let commonID = text(notification.chatCommonID) {
                return .open(.chatConversation(ChatOpenArguments(commonID: commonID, senderID: text(notification.chatSenderID))), in: .home)
            }
            return .open(.chat, in: .home)

        case .documentExpiryReminder, .documentExpiredReminder:
            // The owner and a site supervisor are told about an employee's document; a
            // Company role, like a guard, is taken to their own profile, as in Flutter.
            if viewer == .company || viewer == .siteSupervisor {
                guard let id = text(notification.employeeID) else { return .none }
                return .push(.employeeDetails(id: id))
            }
            return .push(.editProfile)

        case .attendanceApprovalGranted, .attendanceApprovalRejected, .manualEntryApproved,
             .manualEntryRejected, .accountDeleteApproved, .accountDeleteRejected, .sendNotification,
             .localDownload:
            return .none
        }
    }

    private static func taskRoute(for notification: AppNotification, kind: NotificationKind, viewer: AccountType) -> Route {
        let managedTask: Route = text(notification.scheduledTask?.taskID).map { .taskDetails(id: $0) } ?? .taskList
        switch viewer {
        case .guard:
            return .assignedTasks
        case .siteSupervisor:
            // A site supervisor hears about an employee's task only when they created it
            // and the employee updated it; every other task notification is about a task
            // assigned to the supervisor.
            let isEmployeeTask = kind == .taskStatusUpdate && notification.senderType == .guard
            return isEmployeeTask ? managedTask : .assignedTasks
        default:
            return managedTask
        }
    }

    private static func ticketArguments(
        _ ticket: AppNotification.SupportTicket?,
        viewer: AccountType
    ) -> SupportTicketArguments {
        SupportTicketArguments(
            ticketID: text(ticket?.ticketID),
            subject: ticket?.subject,
            status: ticket?.status,
            requesterType: ticket?.requesterType ?? viewer.serverValue
        )
    }

    /// An id or text with something in it.
    private static func text(_ value: String?) -> String? {
        guard let trimmed = value?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else {
            return nil
        }
        return trimmed
    }
}
