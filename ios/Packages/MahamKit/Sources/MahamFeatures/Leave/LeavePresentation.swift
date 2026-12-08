import Foundation
import Observation
import MahamCore

/// The Flutter app's leave colours (`LeaveRequestStatus.color` and the status theme).
public enum LeaveColors {
    public static let pending: ColorHex = 0xF5AF19
    public static let approved: ColorHex = 0x00AA73
    /// Cancelled leaves, and an escalated site step.
    public static let cancelled: ColorHex = 0xFF6B00
    public static let grey: ColorHex = 0x9E9E9E
    public static let paid: ColorHex = 0x4CAF50
    public static let compOff: ColorHex = 0xFF9800
    public static let floater: ColorHex = 0x9C27B0
}

public extension LeaveStatus {
    /// A status that already happened reads in the past tense; "Approve" is only a button.
    var title: LKey {
        switch self {
        case .pending: return .pending
        case .approved: return .approved
        case .rejected: return .rejected
        case .cancelled: return .cancelled
        }
    }

    var tint: TaskTint {
        switch self {
        case .pending: return .hex(LeaveColors.pending)
        case .approved: return .hex(LeaveColors.approved)
        case .rejected: return .danger
        case .cancelled: return .hex(LeaveColors.cancelled)
        }
    }

    /// The choices of the status filter after "All".
    static let filterChoices: [LeaveStatus] = [.pending, .approved, .rejected, .cancelled]
}

public extension LeaveStepStatus {
    var title: LKey {
        switch self {
        case .pending: return .pending
        case .approved: return .approved
        case .rejected: return .rejected
        case .escalated: return .escalated
        }
    }

    var tint: TaskTint {
        switch self {
        case .pending: return .hex(LeaveColors.pending)
        case .approved: return .hex(LeaveColors.approved)
        case .rejected: return .danger
        case .escalated: return .hex(LeaveColors.cancelled)
        }
    }
}

public extension LeaveCategory {
    var title: LKey {
        switch self {
        case .paid: return .paidLeave
        case .unpaid: return .unpaidLeave
        case .compOff: return .compOff
        case .floater: return .floaterLeave
        }
    }
}

public extension LeaveDuration {
    var title: LKey {
        switch self {
        case .firstHalf: return .firstHalf
        case .secondHalf: return .secondHalf
        case .fullDay: return .fullDay
        }
    }

    /// The order of the custom duration choices.
    static let choiceOrder: [LeaveDuration] = [.fullDay, .firstHalf, .secondHalf]
}

/// A leave as a row of a list.
public struct LeaveEntry: Sendable, Hashable, Identifiable {
    public let id: String
    public var record: LeaveRecord

    public init(id: String, record: LeaveRecord) {
        self.id = id
        self.record = record
    }

    static func entries(_ records: [LeaveRecord], page: Int) -> [LeaveEntry] {
        records.enumerated().map { index, record in
            LeaveEntry(id: record.id ?? "page-\(page)-\(index)", record: record)
        }
    }
}

/// Which leave screen the menu's "Leave" opens for an account type (Flutter `LeaveView`).
public enum LeaveScreenKind: Sendable, Hashable {
    /// The company's leaves, with apply on behalf: the owner and company staff.
    case company
    /// The user's own leave: a guard.
    case own
    /// The leaves of the employees at the user's sites, and the user's own: a site
    /// supervisor.
    case siteSupervisor

    public init?(for accountType: AccountType) {
        switch accountType {
        case .company, .companyRole: self = .company
        case .guard: self = .own
        case .siteSupervisor: self = .siteSupervisor
        default: return nil
        }
    }

    /// The owner and staff see "Leave list"; the others "Leave".
    public var title: LKey {
        self == .company ? .leaveList : .leave
    }
}

/// How numbers and dates read on the leave screens.
enum LeaveText {
    /// A number of days as Dart prints a number: `2`, `2.5`.
    static func days(_ value: Double?) -> String {
        TaskText.amount(value)
    }

    /// A balance figure with one decimal, as the balance tiles show it: `2.0`.
    static func balance(_ value: Double?) -> String {
        String(format: "%.1f", value ?? 0)
    }

    static func trimmed(_ text: String?) -> String? {
        guard let text = text?.trimmingCharacters(in: .whitespacesAndNewlines), !text.isEmpty else { return nil }
        return text
    }

    /// The first and last day of a leave, or one day when they are the same.
    static func range(of record: LeaveRecord, pattern: String, clock: CompanyClock) -> String {
        let dates = record.days.compactMap(\.date)
        guard let first = record.days.first?.date ?? dates.first else { return "-" }
        let last = record.days.last?.date ?? first
        let start = clock.text(first, pattern: pattern)
        let end = clock.text(last, pattern: pattern)
        return start == end ? start : "\(start) - \(end)"
    }

    /// The leave type's name, or its category when the leave has none (unpaid when even
    /// that is missing), as the Flutter cards fall back.
    static func typeName(of record: LeaveRecord) -> DisplayText {
        if let name = trimmed(record.leaveName) { return .verbatim(name) }
        return .key((record.category ?? .unpaid).title)
    }
}

/// Tells the leave screens that a leave changed on a screen above them: applied, edited,
/// decided or cancelled. The lists and the details load again when they come back.
@MainActor
@Observable
public final class LeaveChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}

/// The account type, user and permissions the leave rules look at.
public struct LeaveViewer: Sendable, Hashable {
    public let accountType: AccountType
    public let userID: String?
    public let access: AccessControl

    public init(accountType: AccountType, userID: String?, access: AccessControl) {
        self.accountType = accountType
        self.userID = userID
        self.access = access
    }

    @MainActor
    init(session: SessionStore) {
        self.init(accountType: session.accountType, userID: session.user?.id, access: session.access)
    }

    var isCompanySide: Bool { accountType == .company || accountType == .companyRole }
}
