import Foundation
import Observation
import MahamCore

/// The colours of the delivery screens, as the Flutter app (and the web badge) paints them.
public enum DeliveryColors {
    public static let waiting: ColorHex = 0xEAB308
    public static let received: ColorHex = 0xEA580C
    public static let approved: ColorHex = 0x6366F1
    public static let completed: ColorHex = 0x15803D
    public static let green: ColorHex = 0x16A34A
    public static let blue: ColorHex = 0x3B82F6
    public static let orange: ColorHex = 0xEA580C
    public static let yellow: ColorHex = 0xEAB308
    public static let grey: ColorHex = 0x71717A
}

public extension DeliveryStatus {
    var title: LKey {
        switch self {
        case .waitingForGuard: return .deliveryStatusWaiting
        case .expected: return .deliveryStatusExpected
        case .received: return .deliveryStatusReceived
        case .approved: return .deliveryStatusApproved
        case .completed: return .deliveryStatusClosed
        }
    }

    /// An expected delivery wears the accent colour.
    var tint: TaskTint {
        switch self {
        case .waitingForGuard: return .hex(DeliveryColors.waiting)
        case .expected: return .brand
        case .received: return .hex(DeliveryColors.received)
        case .approved: return .hex(DeliveryColors.approved)
        case .completed: return .hex(DeliveryColors.completed)
        }
    }
}

public extension DeliveryAction {
    var title: LKey {
        switch self {
        case .created: return .deliveryActionCreated
        case .accepted: return .deliveryActionAccepted
        case .reminded: return .deliveryActionReminded
        case .received: return .deliveryActionReceived
        case .approved: return .deliveryActionApproved
        case .completed: return .deliveryActionClosed
        case .assigned: return .deliveryActionAssigned
        }
    }

    var tint: TaskTint {
        switch self {
        case .created, .completed: return .hex(DeliveryColors.green)
        case .accepted, .received, .approved: return .hex(DeliveryColors.blue)
        case .assigned: return .hex(DeliveryColors.orange)
        case .reminded: return .hex(DeliveryColors.yellow)
        }
    }
}

public extension Delivery {
    /// The status's name; a number the app does not know reads "Delivery".
    var statusTitle: LKey { stage?.title ?? .deliveryTitle }

    var statusTint: TaskTint { stage?.tint ?? .brand }

    var originTitle: LKey { isWalkIn ? .deliveryWalkIn : .deliveryExpectedOrigin }
}

/// Lets the delivery list know that a delivery changed on a screen above it.
@MainActor
@Observable
public final class DeliveryChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}

/// How the delivery screens write dates.
enum DeliveryText {
    /// `02-12-2026 14:30` in the company's time, with the language's month names.
    static func when(_ date: Date?, clock: CompanyClock, languageCode: String) -> String? {
        date.map { clock.text($0, pattern: "dd-MM-yyyy HH:mm", languageCode: languageCode) }
    }

    /// `02 Dec 2026, 02:30 PM` for a step of the history.
    static func historyWhen(_ date: Date?, clock: CompanyClock, languageCode: String) -> String? {
        date.map { clock.text($0, pattern: "dd MMM yyyy, hh:mm a", languageCode: languageCode) }
    }

    /// A stored file of a delivery as the viewer opens it.
    static func attachment(_ document: DeliveryDocument, id: String, configuration: AppConfiguration?) -> TaskAttachment {
        TaskAttachment.make(
            id: id,
            reference: document.fileURL,
            name: document.name,
            thumbnail: nil,
            configuration: configuration
        )
    }
}

/// What a delivery's card on the list shows.
public struct DeliveryCard: Sendable, Hashable, Identifiable {
    public let id: String
    /// The type's name in the user's language; nil reads "Delivery".
    public let typeTitle: String?
    public let statusTitle: LKey
    public let statusTint: TaskTint
    public let originTitle: LKey
    public let comment: String?
    /// The expected time, or else the creation time.
    public let when: String?
    public let siteName: String?
    public let guardName: String?
    public let canOpen: Bool

    init(delivery: Delivery, clock: CompanyClock, languageCode: String, canOpen: Bool) {
        id = delivery.id
        let title = delivery.type?.title(for: languageCode) ?? ""
        typeTitle = title.isEmpty ? nil : title
        statusTitle = delivery.statusTitle
        statusTint = delivery.statusTint
        originTitle = delivery.originTitle
        let comment = delivery.comment.trimmingCharacters(in: .whitespacesAndNewlines)
        self.comment = comment.isEmpty ? nil : delivery.comment
        when = DeliveryText.when(delivery.expectedAt ?? delivery.createdAt, clock: clock, languageCode: languageCode)
        siteName = delivery.site?.displayName
        guardName = delivery.assignedGuard?.displayName
        self.canOpen = canOpen
    }
}
