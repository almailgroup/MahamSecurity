import Foundation
import MahamCore

/// The time as the company sees it: every date and time the app shows, and every calendar
/// day it asks the server for, is in the company's attendance time zone and not in the
/// device's.
public struct CompanyClock: Sendable {
    public let timeZone: TimeZone
    public let now: @Sendable () -> Date

    /// - Parameter timeZoneName: the profile's attendance time zone. Empty or missing
    ///   means the device's own zone; a name the system does not know means Kuwait, as in
    ///   the Flutter app.
    public init(timeZoneName: String?, now: @escaping @Sendable () -> Date = { Date() }) {
        self.timeZone = Self.timeZone(named: timeZoneName)
        self.now = now
    }

    public static func timeZone(named name: String?) -> TimeZone {
        guard let name = name?.trimmingCharacters(in: .whitespacesAndNewlines), !name.isEmpty else {
            return .current
        }
        // The old name is still stored on some companies.
        let identifier = name == "Asia/Calcutta" ? "Asia/Kolkata" : name
        return TimeZone(identifier: identifier) ?? TimeZone(identifier: "Asia/Kuwait") ?? .current
    }

    public var calendar: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = timeZone
        return calendar
    }

    // MARK: Calendar days

    /// A calendar day the way the server's date filters take it: `yyyy-MM-dd`.
    public func dayText(_ date: Date) -> String {
        let parts = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
    }

    public var today: String { dayText(now()) }

    public var yesterday: String {
        dayText(calendar.date(byAdding: .day, value: -1, to: now()) ?? now())
    }

    /// Whole calendar days from a moment until now: 0 for today, 1 for yesterday.
    public func daysSince(_ date: Date) -> Int {
        let from = calendar.startOfDay(for: date)
        let to = calendar.startOfDay(for: now())
        return calendar.dateComponents([.day], from: from, to: to).day ?? 0
    }

    // MARK: Text

    /// A moment written with a date pattern in the company's zone. Month and day names
    /// come from the language; digits are always Western, as the server's own texts are.
    public func text(_ date: Date, pattern: String, languageCode: String = "en") -> String {
        let formatter = DateFormatter()
        formatter.calendar = calendar
        formatter.timeZone = timeZone
        formatter.locale = Self.locale(for: languageCode)
        formatter.dateFormat = pattern
        return formatter.string(from: date)
    }

    private static func locale(for languageCode: String) -> Locale {
        let code = languageCode.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard !code.isEmpty, code != "en" else { return Locale(identifier: "en_US_POSIX") }
        return Locale(identifier: "\(code)@numbers=latn")
    }

    /// How long ago something happened, counted in whole minutes as the Flutter app does.
    public func age(of date: Date) -> RelativeAge {
        let minutes = Int((now().timeIntervalSince1970 / 60).rounded(.down))
            - Int((date.timeIntervalSince1970 / 60).rounded(.down))
        if minutes < 1 { return .justNow }
        if minutes < 60 { return .minutes(minutes) }
        if minutes < 60 * 24 { return .hours(minutes / 60) }
        let days = minutes / (60 * 24)
        if days < 30 { return .days(days) }
        return .date(text(date, pattern: "dd MMM yyyy"))
    }

    // MARK: Shift times and durations

    /// `HH:mm` as a twelve-hour time, for example `09:30 PM`. Text that is not a time of
    /// day is returned as it is.
    public static func twelveHour(_ time: String) -> String {
        let parts = time.split(separator: ":", omittingEmptySubsequences: false)
        guard parts.count >= 2,
              let hour = Int(parts[0].trimmingCharacters(in: .whitespaces)),
              let minute = Int(parts[1].trimmingCharacters(in: .whitespaces)),
              (0...23).contains(hour), (0...59).contains(minute)
        else { return time }
        let shown = hour % 12 == 0 ? 12 : hour % 12
        return String(format: "%02d:%02d %@", shown, minute, hour < 12 ? "AM" : "PM")
    }

    /// A length of time as `HH:mm:ss`. The hours are not capped at a day.
    public static func durationText(seconds: Int) -> String {
        let total = max(0, seconds)
        return String(format: "%02d:%02d:%02d", total / 3600, (total / 60) % 60, total % 60)
    }
}

/// How long ago something happened.
public enum RelativeAge: Sendable, Hashable {
    case justNow
    case minutes(Int)
    case hours(Int)
    case days(Int)
    /// Thirty days or more: the date itself.
    case date(String)

    /// The short forms (`5m`, `2h`, `3d`) are the Flutter app's and are the same in every
    /// language.
    public var displayText: DisplayText {
        switch self {
        case .justNow: return .key(.justNow)
        case .minutes(let count): return .verbatim("\(count)m")
        case .hours(let count): return .verbatim("\(count)h")
        case .days(let count): return .verbatim("\(count)d")
        case .date(let text): return .verbatim(text)
        }
    }
}

public extension SessionStore {
    /// The clock of the signed-in user's company.
    func companyClock(now: @escaping @Sendable () -> Date = { Date() }) -> CompanyClock {
        CompanyClock(
            timeZoneName: user?.attendanceTimezone ?? user?.companyDetails?.attendanceTimezone,
            now: now
        )
    }
}
