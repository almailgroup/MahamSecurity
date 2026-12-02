import Foundation
import MahamCore

/// How a notification that arrives while the app is open is shown. Like the Flutter app,
/// the app does not let the system show the server's message in the foreground; it posts
/// its own copy, which is how an emergency gets the alarm sound even when the server did
/// not ask for it.
public enum ForegroundAlert: Sendable, Hashable {
    /// Nothing is shown: the message has no title.
    case none
    /// Shown with the default sound.
    case general(title: String, body: String?)
    /// Shown with the alarm sound, and allowed to set the app's badge.
    case emergency(title: String, body: String?)

    /// The alarm, a resource of the app bundle. The server names the same file in the APNs
    /// part of an SOS, so the system plays it while the app is not open.
    public static let emergencySoundFileName = "emergency_alert.caf"
}

/// What a push notification carries.
///
/// The server sends the notification record as the message's data, flattened and with every
/// value as text: `_id`, `notificationType`, `userType`, `senderType`, `sosId`, `leaveId`,
/// `taskId`, `ticketId` and so on. A chat message carries `commonId` and `senderId` instead
/// of a record. The members the system and Firebase add (`aps`, `gcm.…`, `google.…`) are
/// in `values` too and are simply never read.
public struct PushPayload: Sendable, Hashable {
    public var values: [String: String]
    /// The alert's title, nil when it has none.
    public var title: String?
    public var body: String?

    public init(values: [String: String], title: String? = nil, body: String? = nil) {
        self.values = values
        self.title = Self.nonEmpty(title)
        self.body = Self.nonEmpty(body)
    }

    /// Reads the `userInfo` of a system notification. Members whose key is not text, and
    /// values that are neither text nor a number, such as the `aps` dictionary, are left out.
    public init(userInfo: [AnyHashable: Any], title: String?, body: String?) {
        var values: [String: String] = [:]
        for (key, value) in userInfo {
            guard let name = key.base as? String else { continue }
            if let text = value as? String {
                values[name] = text
            } else if let number = value as? Int {
                values[name] = String(number)
            } else if let number = value as? Double {
                values[name] = String(number)
            }
        }
        self.init(values: values, title: title, body: body)
    }

    /// A member with something in it, trimmed.
    public func text(_ key: String) -> String? {
        Self.nonEmpty(values[key])
    }

    /// The server's `notificationType`, kept as sent so that an unknown one can be told apart.
    public var kindValue: Int? {
        text("notificationType").flatMap { Int($0) }
    }

    public var kind: NotificationKind? {
        kindValue.flatMap(NotificationKind.init(rawValue:))
    }

    /// The stored notification a tap marks as read. The Flutter app reads `notificationId`,
    /// which the server never sends, so its mark-read never runs; the document's own `_id`
    /// is what names it. Android reads it the same way.
    public var notificationID: String? {
        text("notificationId") ?? text("_id")
    }

    /// The Flutter app's test for an emergency: an SOS, the emergency channel or sound in
    /// the data, or "SOS" in the title. The last makes the reply to an SOS ring the alarm too.
    public var isEmergency: Bool {
        if kind == .sosNotification { return true }
        if values["channel_id"] == Self.emergencyChannel { return true }
        if values["sound"] == Self.emergencySound { return true }
        return title?.contains("SOS") ?? false
    }

    public var foregroundAlert: ForegroundAlert {
        guard let title else { return .none }
        return isEmergency ? .emergency(title: title, body: body) : .general(title: title, body: body)
    }

    /// The notification as the list would hold it, with what a tap needs, so that a tapped
    /// push goes where the same notification goes from the list (`NotificationRouter`).
    public var notification: AppNotification {
        let kind = kind
        let senderValue = text("senderType").flatMap { Int($0) }
        var notification = AppNotification(
            id: text("_id") ?? "",
            kindValue: kindValue,
            message: text("message"),
            senderType: senderValue.map { AccountType(serverValue: $0) }
        )
        notification.sosID = text("sosId")
        notification.employeeID = text("guardId")
        notification.attendanceID = text("attendanceId")
        notification.selfieReminderID = text("selfieReminderId")
        notification.deliveryID = text("deliveryId")
        notification.profileRequestID = text("profileRequestId")
        notification.announcementID = text("announcementId")
        notification.policyID = text("policyId")
        notification.penaltyID = text("penaltyId")
        notification.leave = text("leaveId").map { AppNotification.Leave(id: $0) }
        notification.scheduledTask = text("taskId").map { AppNotification.ScheduledTask(taskID: $0) }
        notification.complaint = (text("complainId") ?? text("complaintId"))
            .map { AppNotification.SubjectReference(id: $0) }
        notification.incidentReport = text("incidentReportId").map { AppNotification.SubjectReference(id: $0) }
        if kind == .chatMessage {
            notification.chatCommonID = text("commonId")
            notification.chatSenderID = text("senderId")
        }
        if let kind, Self.ticketKinds.contains(kind) {
            notification.supportTicket = supportTicket(kind: kind, senderValue: senderValue)
        }
        return notification
    }

    /// The Flutter app reads the ticket's members for these kinds only.
    static let ticketKinds: Set<NotificationKind> = [
        .supportTicketChat, .createSupportTicket, .supportTicketClose, .supportTicketAssigned,
        .supportTicketEscalated, .supportTicketReminder,
    ]

    /// A conversation is opened for the recipient, whose account type the router fills in
    /// when the ticket names none. Without a ticket id, a reminder about a guard's or a
    /// site supervisor's ticket opens the list of that requester type.
    private func supportTicket(kind: NotificationKind, senderValue: Int?) -> AppNotification.SupportTicket {
        let ticketID = text("ticketId")
        var requesterType: Int?
        if kind == .supportTicketReminder, ticketID == nil, let senderValue,
           senderValue == AccountType.guard.serverValue || senderValue == AccountType.siteSupervisor.serverValue {
            requesterType = senderValue
        }
        return AppNotification.SupportTicket(
            ticketID: ticketID,
            subject: text("subject"),
            status: text("status").flatMap { Int($0) },
            requesterType: requesterType
        )
    }

    static let emergencyChannel = "emergency_channel"
    static let emergencySound = "emergency_alert"

    private static func nonEmpty(_ value: String?) -> String? {
        guard let trimmed = value?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else {
            return nil
        }
        return trimmed
    }
}
