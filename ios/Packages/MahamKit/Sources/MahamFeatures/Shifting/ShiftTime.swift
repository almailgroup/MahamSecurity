import Foundation
import MahamCore

/// A time of day of a shift, as the server keeps it: `HH:mm` in the company's time zone.
/// It is never a moment, so it never moves with a time zone or a change of clocks.
public struct ShiftTime: Sendable, Hashable, Comparable {
    public let hour: Int
    public let minute: Int

    public init?(hour: Int, minute: Int) {
        guard (0...23).contains(hour), (0...59).contains(minute) else { return nil }
        self.hour = hour
        self.minute = minute
    }

    /// Reads `HH:mm`, also with one digit for the hour and with seconds after the minutes.
    public init?(text: String?) {
        let parts = (text ?? "").trimmingCharacters(in: .whitespaces).split(separator: ":")
        guard parts.count >= 2, let hour = Int(parts[0]), let minute = Int(parts[1].prefix(2)) else { return nil }
        self.init(hour: hour, minute: minute)
    }

    /// `HH:mm`, as the server takes it.
    public var text: String { String(format: "%02d:%02d", hour, minute) }

    /// `08:00 AM`, as the cards show it.
    public var twelveHourText: String { CompanyClock.twelveHour(text) }

    public var minutesFromMidnight: Int { hour * 60 + minute }

    public static func < (lhs: ShiftTime, rhs: ShiftTime) -> Bool {
        lhs.minutesFromMidnight < rhs.minutesFromMidnight
    }

    // MARK: The system's time picker

    /// The picker works on moments. Times are placed on one fixed day in UTC, where no day
    /// is shorter or longer than another.
    public static let pickerTimeZone = TimeZone(identifier: "UTC") ?? TimeZone(secondsFromGMT: 0) ?? .current

    public var pickerDate: Date {
        Date(timeIntervalSince1970: TimeInterval(minutesFromMidnight * 60))
    }

    /// The time of day now in the company's time zone, where an empty time field starts.
    public static func current(in clock: CompanyClock) -> ShiftTime {
        let parts = clock.calendar.dateComponents([.hour, .minute], from: clock.now())
        return ShiftTime(hour: parts.hour ?? 0, minute: parts.minute ?? 0) ?? ShiftTime(pickerDate: clock.now())
    }

    public init(pickerDate: Date) {
        let seconds = Int(pickerDate.timeIntervalSince1970.rounded(.down))
        let minutes = ((seconds / 60) % (24 * 60) + 24 * 60) % (24 * 60)
        hour = minutes / 60
        minute = minutes % 60
    }
}

/// The names a shift is given on the forms (Flutter `DutyType`). The raw value is what the
/// server stores, in English whatever the language.
public enum ShiftName: String, Sendable, Hashable, CaseIterable, Identifiable {
    case morning = "Morning"
    case afternoon = "Afternoon"
    case evening = "Evening"

    public var id: String { rawValue }

    public var title: LKey {
        switch self {
        case .morning: return .morning
        case .afternoon: return .afternoon
        case .evening: return .evening
        }
    }

    public init?(storedName: String?) {
        let name = storedName?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        guard let match = Self.allCases.first(where: { $0.rawValue.caseInsensitiveCompare(name) == .orderedSame }) else {
            return nil
        }
        self = match
    }
}

/// How a shift's hours read on a card: `08:00 AM - 04:30 PM`.
public enum ShiftHoursText {
    public static func range(_ start: String?, _ end: String?, separator: String = " - ") -> String {
        let from = start.map(CompanyClock.twelveHour) ?? ""
        let to = end.map(CompanyClock.twelveHour) ?? ""
        if from.isEmpty && to.isEmpty { return "" }
        return from + separator + to
    }

    /// `Morning (08:00 AM - 04:30 PM)`, as the pickers list a shift.
    public static func label(name: String?, start: String?, end: String?) -> String {
        let name = name?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let hours = range(start, end)
        if hours.isEmpty { return name }
        return name.isEmpty ? hours : "\(name) (\(hours))"
    }
}
