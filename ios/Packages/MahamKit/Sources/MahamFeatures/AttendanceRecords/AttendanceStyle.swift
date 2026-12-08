import Foundation
import MahamCore

/// A colour as the Flutter app defines it: `0xRRGGBB`.
public typealias ColorHex = UInt32

public extension AttendanceDayStatus {
    /// The Flutter app writes these six words in English in every language; they are kept
    /// letter for letter.
    var label: String {
        switch self {
        case .present: return "Present"
        case .absent: return "Absent"
        case .leave: return "Leave"
        case .holiday: return "Holiday"
        case .weekOff: return "W-OFF"
        case .scheduled: return "Schedule"
        }
    }

    var colorHex: ColorHex {
        switch self {
        case .present: return 0x4CAF50
        case .absent: return 0xF1023B
        case .leave: return 0x9486BE
        case .holiday: return 0x9DB339
        case .weekOff: return 0xC2BAC8
        case .scheduled: return 0x876A14
        }
    }

    /// The statuses a day's card and row name. A present or a merely scheduled day shows
    /// its hours instead.
    var isNamedOnCard: Bool {
        switch self {
        case .absent, .leave, .holiday, .weekOff: return true
        case .present, .scheduled: return false
        }
    }
}

public extension AttendanceApprovalStatus {
    var label: LKey {
        switch self {
        case .pending: return .pending
        case .approved: return .approved
        case .rejected: return .rejected
        case .escalated: return .escalated
        }
    }

    var colorHex: ColorHex {
        switch self {
        case .pending: return 0xF5AF19
        case .approved: return 0x00AA73
        case .rejected: return 0xF1023B
        case .escalated: return 0x3B82F6
        }
    }
}

/// The colours the attendance screens use besides the status colours.
public enum AttendanceTint {
    /// Manual entries, selfie reminders and "half day".
    public static let warning: ColorHex = 0xEF6C00
    /// An approval the site has given and the company has not.
    public static let awaitingCompany: ColorHex = 0x1E3A8A
}

/// How grave the action taken on a day is.
public enum AttendanceActionTone: Sendable, Hashable {
    /// Absent, or a penalty: the design system's error colour.
    case danger
    /// Half a day: `AttendanceTint.warning`.
    case warning
}

/// The named shifts, which have translations. A shift with any other name shows no name.
public enum NamedShift {
    public static func title(for name: String?) -> LKey? {
        switch name?.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "morning": return .morning
        case "afternoon": return .afternoon
        case "evening": return .evening
        default: return nil
        }
    }
}
