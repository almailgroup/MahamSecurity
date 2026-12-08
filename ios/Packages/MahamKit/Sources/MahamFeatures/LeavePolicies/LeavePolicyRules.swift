import Foundation
import Observation
import MahamCore

/// Who may read and change the company's leave policies. The server reads them with
/// `leave_policy_list` and changes them with `leave_policy_list` and `leave_policy_upsert`.
public enum LeavePolicyRules {
    public static let view = AccessRule.company(.key(.leavePolicyList))
    public static let manage = AccessRule.company(.all([.leavePolicyList, .leavePolicyUpsert]))
}

public extension LeaveYearType {
    var title: LKey {
        switch self {
        case .calendar: return .calendarYear
        case .financial: return .financialYear
        case .anniversary: return .anniversaryYear
        }
    }

    /// The message when the company already has a policy of this year for the audience.
    var alreadyExistsMessage: LKey {
        switch self {
        case .calendar: return .calendarPolicyAlreadyExists
        case .financial: return .financialPolicyAlreadyExists
        case .anniversary: return .anniversaryPolicyAlreadyExists
        }
    }
}

public extension LeavePolicyAudience {
    /// "Employee", "Site" or "Both", as "Applies To" reads.
    var title: LKey {
        switch self {
        case .employee: return .employee
        case .site: return .site
        case .both: return .both
        }
    }
}

/// Days of a leave policy as the Flutter screens write them.
enum LeavePolicyText {
    /// The financial year's first day: `01/04/2026`, read as the server stored it.
    static func startDate(_ date: Date?) -> String? {
        guard let date else { return nil }
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone(identifier: "UTC")
        formatter.dateFormat = "dd/MM/yyyy"
        return formatter.string(from: date)
    }
}

/// Counts saved policies and leave types, so that the list loads again afterwards.
@MainActor
@Observable
public final class LeavePolicyChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}
