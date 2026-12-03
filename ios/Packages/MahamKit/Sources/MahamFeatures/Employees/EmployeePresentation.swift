import Foundation
import Observation
import MahamCore

/// Tells the employee list that an employee changed on a screen above it: added, edited,
/// moved to another leave policy, or given a new password.
@MainActor
@Observable
public final class EmployeeChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}

/// What a row of the employee list offers, in the Flutter card's order.
public enum EmployeeAction: String, Sendable, Hashable, CaseIterable, Identifiable {
    case peerVerification
    case selfieReminder
    case documentNotification
    case toggleStatus
    case edit
    case changePassword
    case delete

    public var id: String { rawValue }

    /// The first four sit above the line, the last three below it.
    public var isPrimary: Bool {
        switch self {
        case .peerVerification, .selfieReminder, .documentNotification, .toggleStatus: return true
        case .edit, .changePassword, .delete: return false
        }
    }
}

/// One line of a card under the name: what it says and its symbol.
public struct EmployeeCardLine: Sendable, Hashable {
    public enum Kind: Sendable, Hashable {
        case email
        case phone
        case notes
        case date
        case nationality
        case employeeType
        case site
    }

    public let kind: Kind
    public let text: String
}

/// What one employee's card shows (Flutter `GuardItemView`).
public struct EmployeeCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    public let imagePath: String?
    public let employeeNumber: String?
    public let isActive: Bool
    /// The email address, else the number; the notes; the birthday, else the join date;
    /// and the nationality, else the type, else the site.
    public let lines: [EmployeeCardLine]
    public let actions: [EmployeeAction]
    public let opensDetails: Bool

    public var statusTitle: LKey { isActive ? .active : .inactive }

    /// The switch offers the other status.
    public var toggleTitle: LKey { isActive ? .inActive : .active }

    public var primaryActions: [EmployeeAction] { actions.filter(\.isPrimary) }

    public var secondaryActions: [EmployeeAction] { actions.filter { !$0.isPrimary } }
}

/// The question an action asks before it happens.
public struct EmployeeQuestion: Sendable, Hashable {
    public let title: ComposedText
    public let message: ComposedText
    public let confirmTitle: LKey
    public let isDestructive: Bool
}

/// The days of the week of a week-off list, by name. The server numbers them 0 for Sunday
/// to 6 for Saturday; some records hold 7 for Sunday.
enum EmployeeText {
    static func weekOffKeys(_ days: [Int]) -> [LKey] {
        var seen: Set<Int> = []
        return days.map { $0 == 7 ? 0 : $0 }
            .filter { (0...6).contains($0) && seen.insert($0).inserted }
            .map(TaskWeekday.title(of:))
    }

    static func filled(_ text: String?) -> String? {
        guard let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else { return nil }
        return trimmed
    }

    /// A number without a fraction when it is whole.
    static func number(_ value: Double) -> String {
        if let whole = Int(exactly: value) { return String(whole) }
        return String(value)
    }

    static func genderTitle(_ gender: Gender) -> LKey? {
        switch gender {
        case .male: return .male
        case .female: return .female
        case .other: return .other
        case .unknown: return nil
        }
    }

    /// "City, Country", as the details screen shows where an employee works.
    static func cityAndCountry(_ address: Address?) -> String? {
        guard let city = filled(address?.city) else { return nil }
        return city + ", " + (filled(address?.country) ?? "")
    }
}
