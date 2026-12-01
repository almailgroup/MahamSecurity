import Foundation
import MahamCore

public extension NotificationKind {
    /// The kind's own name, shown as the title or the message of a notification that has
    /// nothing more specific to say.
    var label: LKey {
        switch self {
        case .sosNotification: return .sosNotification
        case .taskSchedule: return .taskScheduled
        case .taskStatusUpdate: return .taskStatusUpdate
        case .leaveApplied: return .leaveApplied
        case .approveLeave: return .approveLeave
        case .rejectLeave: return .rejectLeave
        case .schedulingCreated: return .schedulingCreated
        case .complain: return .complaintAdded
        case .complainStatusUpdate: return .complainStatusUpdate
        case .createSupportTicket: return .supportTicket
        case .supportTicketChat: return .supportTicketChat
        case .supportTicketClose: return .supportTicketClose
        case .leaveAppliedOnBehalf: return .leaveAppliedOnBehalf
        case .complainEscalated: return .complainEscalated
        case .attendanceAlert: return .attendanceAlert
        case .complainReply: return .complainReply
        case .complainReplyAndStatusUpdate: return .complaintReplyAndStatusUpdate
        case .sosRespond: return .sosRespondTitle
        case .profileUpdateRequested: return .profileUpdateRequested
        case .profileUpdateApproved: return .profileUpdateApproved
        case .profileUpdateRejected: return .profileUpdateRejected
        case .profileUpdateEscalated: return .profileUpdateEscalated
        case .attendanceApprovalRequest: return .attendanceApprovalRequest
        case .attendanceApprovalGranted: return .attendanceApprovalGranted
        case .incidentReportSiteResponse: return .incidentReportSiteResponse
        case .taskReminder: return .taskReminder
        case .supportTicketAssigned: return .supportTicketAssigned
        case .supportTicketEscalated: return .supportTicketEscalated
        case .supportTicketReminder: return .supportTicketReminderLabel
        case .manualEntryRequest: return .manualEntryRequest
        case .manualEntryApproved: return .manualEntryApproved
        case .manualEntryRejected: return .manualEntryRejected
        case .incidentReportCreated: return .incidentReportCreated
        case .incidentReportCompanyResponse: return .incidentReportCompanyResponse
        case .leavePendingReminder: return .leavePendingReminder
        case .leaveEscalated: return .leaveRequestEscalated
        case .penaltyIssued: return .penaltyIssued
        case .penaltyRevoked: return .penaltyRequestRevoked
        case .accountDeleteRequest: return .accountDeleteRequest
        case .accountDeleteApproved: return .accountDeleteApproved
        case .accountDeleteRejected: return .accountDeleteRejected
        case .accountDeleteEscalated: return .accountDeleteRequestEscalated
        case .complainAssigned: return .complainAssigned
        case .complainReminder: return .complainReminder
        case .attendanceApprovalRejected: return .attendanceApprovalRejected
        case .attendanceApprovalEscalated: return .attendanceApprovalEscalated
        case .penaltyApproved, .penaltyRejected: return .penalties
        case .taskApproved, .taskRescheduled: return .taskDetails
        case .announcementCreated: return .newAnnouncement
        case .sendNotification: return .sendNotification
        case .policyPosted: return .policy
        case .documentExpiryReminder: return .documentExpiryReminder
        case .documentExpiredReminder: return .documentExpiredReminder
        case .incidentReportAssigned: return .incidentReportAssigned
        case .incidentReminder: return .incidentReminder
        case .incidentAutoUnassigned: return .incidentAutoUnassigned
        case .peerVerificationAssigned: return .peerVerificationAssigned
        case .peerVerificationVerified: return .peerVerificationVerified
        case .peerVerificationFailed: return .peerVerificationFailed
        case .selfieReminderWarning: return .selfieReminderWarningNotification
        case .selfieReminderNeedsReview: return .selfieReminderNeedsReviewNotification
        case .selfieReminderEscalated: return .selfieReminderEscalatedNotification
        case .cancelLeave: return .leaveCancelled
        case .deliverySubmitted: return .deliveryNotificationSubmitted
        case .deliveryExpected: return .deliveryNotificationExpected
        case .deliveryAccepted: return .deliveryNotificationAccepted
        case .deliveryReminder: return .deliveryNotificationReminder
        case .deliveryReceived: return .deliveryNotificationReceived
        case .deliveryApproved: return .deliveryNotificationApproved
        case .deliveryCompleted: return .deliveryNotificationClosed
        case .deliveryAssigned: return .deliveryNotificationAssigned
        case .chatMessage: return .chat
        case .localDownload: return .localDownload
        }
    }
}

/// Writes the title and the message of a notification in the user's language.
///
/// The server stores what happened, not a sentence: the list entry is put together here
/// from the joined records, the way the Flutter list does. A few kinds carry a ready-made
/// message from the server, which is shown as it is.
@MainActor
public struct NotificationText {
    /// Looks a catalog text up in the language the app is showing.
    public typealias Localize = @MainActor (LKey, [String]) -> String

    private let viewerID: String?
    private let viewerType: AccountType
    private let languageCode: String
    private let clock: CompanyClock
    private let localize: Localize

    public init(
        viewerID: String?,
        viewerType: AccountType,
        languageCode: String,
        clock: CompanyClock,
        localize: @escaping Localize
    ) {
        self.viewerID = viewerID
        self.viewerType = viewerType
        self.languageCode = languageCode
        self.clock = clock
        self.localize = localize
    }

    // MARK: Title

    public func title(of notification: AppNotification) -> String {
        guard let kind = notification.kind else { return "" }
        switch kind {
        case .sosNotification: return text(.sosAlertTriggered)
        case .taskSchedule: return text(.taskScheduled)
        case .taskStatusUpdate: return text(.taskStatusUpdated)
        case .leaveApplied: return text(.leaveApplied)
        case .approveLeave: return text(.leaveApproved)
        case .rejectLeave: return text(.leaveRejected)
        case .cancelLeave: return text(.leaveCancelled)
        case .schedulingCreated: return text(.schedulingCreated)
        case .complain: return text(.complaintAdded)
        case .complainStatusUpdate: return text(.complainStatusUpdate)
        case .createSupportTicket: return text(.support)
        case .supportTicketChat: return text(.supportTicketChat)
        case .supportTicketClose: return text(.supportTicketClosed)
        case .leaveAppliedOnBehalf: return text(isOwnLeave(notification) ? .leaveAssigned : .leaveAppliedOnBehalf)
        case .complainEscalated: return text(.complaintEscalated)
        case .attendanceAlert: return text(.attendanceAlert)
        case .complainReply: return text(.newReplyOnComplaint)
        case .complainReplyAndStatusUpdate: return text(.complaintRepliedStatusUpdated)
        case .sosRespond: return text(.sosRespondTitle)
        case .profileUpdateRequested: return text(.profileUpdateRequested)
        case .profileUpdateApproved: return text(.profileUpdateApproved)
        case .profileUpdateRejected: return text(.profileUpdateRejected)
        case .profileUpdateEscalated: return text(.profileUpdateEscalated)
        case .attendanceApprovalRequest: return text(.lateCheckInApproval)
        case .attendanceApprovalEscalated:
            return text(notification.attendanceApprovalType == 2 ? .earlyCheckOutEscalated : .lateCheckInEscalated)
        case .attendanceApprovalGranted: return text(.lateCheckInApproved)
        case .incidentReportSiteResponse: return text(.incidentReportSiteResponseUpdated)
        case .incidentReportCreated: return text(.newIncidentReportCreated)
        case .incidentReportCompanyResponse: return text(.incidentReportResponseUpdated)
        case .leavePendingReminder: return text(.pendingLeaveReminder)
        case .taskApproved, .taskRescheduled:
            return notification.scheduledTask?.title ?? text(kind.label)
        case .sendNotification:
            return broadcast(notification, \.title) ?? text(kind.label)
        default:
            // Every other kind is titled with its own name.
            return text(kind.label)
        }
    }

    // MARK: Message

    public func message(of notification: AppNotification) -> String {
        guard let kind = notification.kind else { return "" }
        let sender = notification.sender?.name
        let senderName = sender.map(Self.capitalized) ?? text(.someone)
        let serverMessage = notification.message

        switch kind {
        case .sosNotification:
            return text(.sosAlertAddress, [
                sender ?? "",
                notification.siteName ?? "",
                notification.address?.fullAddress ?? text(.unknownLocation),
                clock.text(notification.createdAt ?? clock.now(), pattern: "d MMM yyyy, hh:mm a", languageCode: languageCode),
            ])
        case .taskSchedule:
            let task = notification.scheduledTask
            return text(.assignedTheTask, [
                sender.map(Self.capitalized) ?? "",
                task?.title ?? "",
                task?.details ?? "",
                clock.text(task?.startDate ?? clock.now(), pattern: "dd-MM-yyyy"),
            ])
        case .taskStatusUpdate:
            let task = notification.scheduledTask
            let status = Self.taskStatusName(notification.taskStatus ?? task?.status ?? 1) ?? text(.updated)
            return text(.taskUpdatedByUser, [task?.title ?? "", status, sender ?? ""])
        case .leaveApplied:
            let key: LKey = viewerType == .siteSupervisor ? .leaveRequestSubmitted : .totalDaysLeaveRequestSubmitted
            return text(key, [sender.map(Self.capitalized) ?? "", leaveDays(notification)])
        case .approveLeave:
            return text(.leaveApprovedBy, [notification.leave?.approvedBy?.name ?? ""])
        case .rejectLeave:
            return text(.leaveRejectedBy, [notification.leave?.approvedBy?.name ?? ""])
        case .cancelLeave:
            return text(.leaveCancelledDesc, [senderName])
        case .schedulingCreated:
            return text(.schedulingAssigned, [
                notification.schedulingFrom.map { clock.text($0, pattern: "dd-MM-yyyy") } ?? "",
                notification.schedulingTo.map { clock.text($0, pattern: "dd-MM-yyyy") } ?? "",
            ])
        case .complain:
            return text(.raisedAComplaint, [sender.map(Self.capitalized) ?? "", notification.complaint?.subject ?? ""])
        case .complainStatusUpdate:
            return text(.complaintSubjectHasBeenMarkedAsStatusTextBySenderName, [
                complaintSubject(notification), complaintStatus(notification), senderName,
            ])
        case .createSupportTicket:
            return text(.supportTicketCreated, [sender ?? "", notification.supportTicket?.subject ?? ""])
        case .supportTicketClose:
            return text(.supportTicketHasBeenClosed, [notification.supportTicket?.subject ?? "", sender ?? ""])
        case .leaveAppliedOnBehalf:
            if isOwnLeave(notification) {
                return text(.leaveOnYourBehalf, [sender ?? "", leaveDays(notification)])
            }
            let employee = Self.filled(notification.leave?.employee?.name) ?? text(.employee)
            return text(.leaveAppliedOnBehalfOfEmployee, [sender ?? "", employee, leaveDays(notification)])
        case .complainEscalated:
            return text(.yourComplaintSubjectHasBeenEscalatedToHigherAuthorityBy, [
                complaintSubject(notification), senderName,
            ])
        case .attendanceAlert:
            return Self.filled(serverMessage) == nil ? text(.attendanceWarning) : serverMessage ?? ""
        case .complainReply:
            return text(.senderNameRepliedToYourComplaintSubject, [senderName, complaintSubject(notification)])
        case .complainReplyAndStatusUpdate:
            return text(.senderNameRepliedToYourComplaintSubjectAndMarkedItAs, [
                senderName, complaintSubject(notification), complaintStatus(notification),
            ])
        case .sosRespond:
            return text(.sosRespondMessage, [senderName, notification.sosMessage ?? ""])
        case .profileUpdateRequested:
            return profileUpdateRequested(notification)
        case .profileUpdateApproved:
            return text(.profileUpdateApprovedDesc)
        case .profileUpdateRejected:
            let key: LKey = notification.sender?.accountType == .siteSupervisor
                ? .profileUpdateRejectedBySiteDesc
                : .profileUpdateRejectedByCompanyDesc
            return text(key, [notification.rejectionReason ?? ""])
        case .profileUpdateEscalated:
            return text(.profileUpdateEscalatedDesc, [notification.employeeName ?? ""])
        case .attendanceApprovalRequest:
            return serverMessage ?? text(.isLateCheckInDesc, [senderName])
        case .attendanceApprovalEscalated:
            let name = personNamed(in: notification, fallback: senderName, between: [("for ", " has been escalated")])
            return text(.attendanceApprovalEscalatedDesc, [name])
        case .attendanceApprovalGranted:
            return serverMessage ?? text(.isLateCheckInApprovedDesc, [senderName])
        case .incidentReportSiteResponse:
            return text(.siteRespondedToIncidentReport, [notification.incidentReport?.subject ?? ""])
        case .incidentReportCreated:
            return text(.aNewIncidentReportHasBeenCreated, [notification.incidentReport?.subject ?? ""])
        case .incidentReportCompanyResponse:
            return text(.companyRespondedToIncidentReport, [notification.incidentReport?.subject ?? ""])
        case .supportTicketAssigned:
            return text(.supportTicketAssignedYou, [notification.supportTicket?.subject ?? ""])
        case .supportTicketEscalated:
            return text(.supportTicketEscalatedYou, [notification.supportTicket?.subject ?? ""])
        case .supportTicketReminder:
            return text(.supportTicketReminderNotificationDesc, [notification.supportTicket?.subject ?? ""])
        case .manualEntryRequest:
            return text(.manualEntryRequestDesc, [senderName])
        case .manualEntryApproved:
            return text(.manualEntryApprovedDesc, [senderName])
        case .manualEntryRejected:
            return serverMessage ?? text(.manualEntryRejectedDesc, [senderName])
        case .leavePendingReminder:
            return text(.leavePendingReminderDesc, [senderName, leaveDays(notification)])
        case .leaveEscalated:
            return text(.leaveEscalatedDesc, [escalatedPerson(notification, fallback: senderName)])
        case .accountDeleteRequest:
            return text(.aGuardHasRequestedAccountDeletion)
        case .accountDeleteApproved:
            return text(.yourAccountDeletionRequestHasBeenApproved)
        case .accountDeleteRejected:
            return text(.yourAccountDeletionRequestHasBeenRejected)
        case .accountDeleteEscalated:
            return text(.accountDeleteEscalatedDesc, [escalatedPerson(notification, fallback: senderName)])
        case .complainAssigned:
            return text(.complaintAssignedDesc, [notification.complaint?.subject ?? ""])
        case .complainReminder:
            return text(.complaintReminderNotificationDesc, [notification.complaint?.subject ?? ""])
        case .taskRescheduled:
            return serverMessage ?? text(.taskRescheduledDesc, [senderName])
        case .penaltyApproved, .penaltyRejected, .penaltyIssued:
            return serverMessage ?? text(.penaltyIssuedDesc, [senderName])
        case .penaltyRevoked:
            let employee = escalatedPerson(notification, fallback: senderName)
            if let reason = Self.filled(notification.rejectionReason) {
                return text(.penaltyRevokedWithReasonDesc, [employee, senderName, reason])
            }
            return text(.penaltyRevokedDesc, [employee, senderName])
        case .incidentReportAssigned:
            return serverMessage ?? text(.incidentReportAssignedDesc)
        case .incidentReminder:
            return serverMessage ?? text(.incidentReminderDesc)
        case .incidentAutoUnassigned:
            return serverMessage ?? text(.incidentAutoUnassignedDesc)
        case .sendNotification:
            return broadcast(notification, \.body) ?? serverMessage ?? ""
        case .supportTicketChat, .taskReminder, .attendanceApprovalRejected, .taskApproved, .announcementCreated,
             .policyPosted, .documentExpiryReminder, .documentExpiredReminder:
            return serverMessage ?? ""
        case .deliverySubmitted, .deliveryExpected, .deliveryAccepted, .deliveryReminder, .deliveryReceived,
             .deliveryApproved, .deliveryCompleted, .deliveryAssigned, .selfieReminderWarning,
             .selfieReminderNeedsReview, .selfieReminderEscalated:
            return serverMessage ?? text(kind.label)
        case .peerVerificationAssigned, .peerVerificationVerified, .peerVerificationFailed, .chatMessage,
             .localDownload:
            return text(kind.label)
        }
    }

    // MARK: Parts

    private func text(_ key: LKey, _ arguments: [String] = []) -> String {
        localize(key, arguments)
    }

    /// True when the leave of an "applied on behalf" notification is the reader's own.
    private func isOwnLeave(_ notification: AppNotification) -> Bool {
        guard let viewerID, let subject = notification.leave?.employee?.id ?? notification.leave?.userID else {
            return false
        }
        return viewerID == subject
    }

    private func leaveDays(_ notification: AppNotification) -> String {
        Self.daysText(notification.leave?.totalDays ?? 0)
    }

    private func complaintSubject(_ notification: AppNotification) -> String {
        notification.complaint?.subject ?? text(.yourComplaint)
    }

    private func complaintStatus(_ notification: AppNotification) -> String {
        switch notification.complaintStatus {
        case 0: return text(.pending)
        case 1: return text(.inprogress)
        case 2: return text(.resolved)
        default: return text(.escalated)
        }
    }

    private func profileUpdateRequested(_ notification: AppNotification) -> String {
        let senderType = notification.senderType ?? notification.sender?.accountType
        // Without a sender type, a site supervisor can only be reading an employee's
        // request.
        let isEmployeeRequest = senderType == .guard || (senderType == nil && viewerType == .siteSupervisor)
        let named = isEmployeeRequest
            ? notification.sender?.name ?? notification.employeeName
            : notification.employeeName
        let name = Self.filled(named) ?? text(.employee)
        return text(isEmployeeRequest ? .profileUpdateRequestedByEmployeeDesc : .profileUpdateRequestedDesc, [name])
    }

    private func broadcast(
        _ notification: AppNotification,
        _ part: KeyPath<AppNotification.LocalizedContent, String?>
    ) -> String? {
        notification.contents[languageCode]?[keyPath: part] ?? notification.contents["en"]?[keyPath: part]
    }

    private func escalatedPerson(_ notification: AppNotification, fallback: String) -> String {
        personNamed(in: notification, fallback: fallback, between: [
            ("for employee ", " has been escalated"),
            ("for ", " has been escalated"),
            ("for ", " has been revoked"),
        ])
    }

    /// The person an escalation is about: the joined employee when there is one, else the
    /// name inside the server's English message, else the fallback.
    private func personNamed(
        in notification: AppNotification,
        fallback: String,
        between markers: [(String, String)]
    ) -> String {
        for name in [notification.employeeName, notification.leave?.employee?.name] {
            if let name = Self.filled(name) { return name }
        }
        let message = notification.message ?? ""
        for (before, after) in markers {
            if let name = Self.text(in: message, after: before, before: after) { return name }
        }
        return fallback
    }

    // MARK: Text helpers

    /// The words between the first `before` and the nearest `after` that follows it,
    /// whatever their case.
    nonisolated static func text(in message: String, after before: String, before after: String) -> String? {
        guard let start = message.range(of: before, options: .caseInsensitive) else { return nil }
        guard start.upperBound < message.endIndex else { return nil }
        // At least one character belongs to the name.
        let searchFrom = message.index(after: start.upperBound)
        guard let end = message.range(of: after, options: .caseInsensitive, range: searchFrom..<message.endIndex) else {
            return nil
        }
        return filled(String(message[start.upperBound..<end.lowerBound]))
    }

    nonisolated static func filled(_ value: String?) -> String? {
        guard let trimmed = value?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else {
            return nil
        }
        return trimmed
    }

    /// The first letter in upper case, the rest untouched.
    nonisolated static func capitalized(_ name: String) -> String {
        guard name.count > 1, let first = name.first else { return name }
        return String(first).uppercased() + name.dropFirst()
    }

    /// A number of days without a needless fraction: `2`, `2.5`.
    nonisolated static func daysText(_ days: Double) -> String {
        guard days.isFinite else { return "0" }
        return days == days.rounded() ? String(Int(days)) : String(days)
    }

    /// The Flutter app shows the name of its own status value here, in English.
    nonisolated static func taskStatusName(_ status: Int) -> String? {
        switch status {
        case 1: return "pending"
        case 2: return "inProgress"
        case 3: return "completed"
        case 4: return "cancel"
        case 5: return "rescheduled"
        default: return nil
        }
    }
}
