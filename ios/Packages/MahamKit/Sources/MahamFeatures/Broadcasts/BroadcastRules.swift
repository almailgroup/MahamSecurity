import Foundation
import Observation
import MahamCore

/// Who may read and send the company's notifications from Settings. The keys are the
/// Flutter app's (`send_notification_list_view.dart`) and the server's
/// (`sendNotificationRoutes.ts`).
public enum BroadcastRules {
    public static let notificationList = AccessRule.company(.key(.companySendNotificationList))
    /// Sending a new notification and resending one.
    public static let notificationAdd = AccessRule.company(.all([.companySendNotificationList, .companySendNotificationAdd]))

    /// The date under each notification, in the company's zone.
    public static let sentAtPattern = "dd MMM yyyy, hh:mm a"
}

public extension BroadcastTarget {
    /// The name of the audience in the "Visible To" menu and on a card.
    var title: LKey {
        switch self {
        case .company: return .companyLabel
        case .siteManagement: return .sitesManagement
        case .siteSupervisor: return .siteSupervisor
        case .employee: return .employee
        }
    }
}

/// One choice in the form's people and role pickers.
public struct BroadcastChoice: Sendable, Hashable, Identifiable {
    public let id: String
    public let label: String

    public init(id: String, label: String) {
        self.id = id
        self.label = label
    }

    /// A site or an employee shows its email address, else its name (Flutter `labelOf`).
    nonisolated static func emailFirst(_ option: BroadcastOption) -> BroadcastChoice {
        let email = option.email ?? ""
        return BroadcastChoice(id: option.id, label: email.isEmpty ? (option.name ?? "-") : email)
    }

    nonisolated static func nameOnly(_ option: BroadcastOption) -> BroadcastChoice {
        BroadcastChoice(id: option.id, label: option.name ?? "-")
    }
}

/// The ticks inside a picker sheet before "Apply" (Flutter `_MultiSelectDialog`).
public struct BroadcastPickerState: Sendable, Hashable {
    public let allIDs: [String]
    public private(set) var chosen: [String]

    public init(allIDs: [String], chosen: [String]) {
        self.allIDs = allIDs
        self.chosen = chosen
    }

    /// "Select All" is ticked when as many are chosen as there are choices.
    public var isAllChosen: Bool { !allIDs.isEmpty && chosen.count == allIDs.count }

    public func isChosen(_ id: String) -> Bool { chosen.contains(id) }

    public mutating func toggle(_ id: String) {
        if let index = chosen.firstIndex(of: id) {
            chosen.remove(at: index)
        } else {
            chosen.append(id)
        }
    }

    public mutating func toggleAll() {
        chosen = isAllChosen ? [] : allIDs
    }
}

/// One sent notification as its card shows it.
public struct SentNotificationCard: Sendable, Hashable, Identifiable {
    public let id: String
    /// Its place in the list, `#1`.
    public let number: String
    /// In the app's language, else a dash.
    public let title: String
    public let targetTitle: LKey
    /// In the app's language, else a dash.
    public let description: String
    public let sentAt: String
    public let canResend: Bool
}

/// What "View Notification" shows.
public struct SentNotificationDetails: Sendable, Hashable {
    /// The tabs of the dialog, in the Flutter app's order.
    public nonisolated static let languages: [AppLanguage] = [.english, .hindi, .arabic, .urdu]

    public let notification: SentNotification
    public let targetTitle: LKey
    /// The heading of the chosen groups: "Roles", "Employee", or the audience.
    public let groupTitle: LKey
    /// The chosen roles or people, or nil when none is named.
    public let groupNames: String?
    public let recipientCount: Int
    /// The people reached, by name.
    public let recipientNames: String
    public let sentAt: String

    /// "3 recipient(s): Ali, Sara", given the localized count.
    public func recipientsText(countText: String) -> String {
        recipientNames.isEmpty ? countText : countText + ": " + recipientNames
    }

    public func title(in language: AppLanguage) -> String {
        let text = notification.title(languageCode: language.code)
        return text.isEmpty ? BroadcastText.dash : text
    }

    public func description(in language: AppLanguage) -> String {
        let text = notification.description(languageCode: language.code)
        return text.isEmpty ? BroadcastText.dash : text
    }
}

enum BroadcastText {
    static let dash = "-"
}

/// Counts sends, so that the list loads again when the form closes after one.
@MainActor
@Observable
public final class BroadcastChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}
