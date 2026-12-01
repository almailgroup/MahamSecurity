#if DEBUG
import Foundation

/// The sample data's sense of time: Kuwait's clock and calendar, and the three shifts of
/// the sample company. Every date in the sample data is placed relative to `now`, so the
/// screens look current whenever they are taken.
public struct DemoCalendar: Sendable {
    public static let timeZoneIdentifier = "Asia/Kuwait"

    public let now: Date
    public let calendar: Calendar

    public init(now: Date) {
        self.now = now
        var calendar = Calendar(identifier: .gregorian)
        // Kuwait has no daylight saving time, so the fixed offset is the same zone.
        calendar.timeZone = TimeZone(identifier: Self.timeZoneIdentifier)
            ?? TimeZone(secondsFromGMT: 3 * 3600)
            ?? calendar.timeZone
        self.calendar = calendar
    }

    /// Midnight in Kuwait of the day `offset` days from today; negative is the past.
    public func startOfDay(_ offset: Int) -> Date {
        let today = calendar.startOfDay(for: now)
        return calendar.date(byAdding: .day, value: offset, to: today)
            ?? today.addingTimeInterval(TimeInterval(offset) * 86_400)
    }

    /// A moment `minutes` after the midnight of the day `offset` days from today. Minutes
    /// past the end of the day run on into the next one.
    public func moment(day offset: Int, minutes: Int) -> Date {
        startOfDay(offset).addingTimeInterval(TimeInterval(minutes) * 60)
    }

    /// The calendar day a moment falls on in Kuwait, as an offset from today.
    public func offset(of date: Date) -> Int {
        let from = calendar.startOfDay(for: now)
        let to = calendar.startOfDay(for: date)
        return calendar.dateComponents([.day], from: from, to: to).day ?? 0
    }

    /// `yyyy-MM-dd`, the form of the server's date filters.
    public func dayText(_ offset: Int) -> String {
        let parts = calendar.dateComponents([.year, .month, .day], from: startOfDay(offset))
        return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
    }

    /// The offset from today of a `yyyy-MM-dd` day. Nil for text that is not a day.
    public func offset(ofDay text: String) -> Int? {
        let parts = text.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return nil }
        var components = DateComponents()
        components.year = parts[0]
        components.month = parts[1]
        components.day = parts[2]
        guard let date = calendar.date(from: components) else { return nil }
        return offset(of: date)
    }

    /// The day of the week, 1 for Sunday to 7 for Saturday. Friday, 6, is the weekend in
    /// Kuwait and the sample company's day off.
    public func weekday(ofDay offset: Int) -> Int {
        calendar.component(.weekday, from: startOfDay(offset))
    }

    /// The first day of the month `monthsBack` months before this one, as an offset.
    public func firstDayOfMonth(monthsBack: Int) -> Int {
        let parts = calendar.dateComponents([.year, .month], from: now)
        guard let thisMonth = calendar.date(from: parts),
              let month = calendar.date(byAdding: .month, value: -monthsBack, to: thisMonth)
        else { return 0 }
        return offset(of: month)
    }
}

/// A shift of the sample company: eight hours from a fixed time of day. The names are the
/// three the app translates.
public struct DemoShift: Sendable, Hashable {
    public static let length = 8 * 60

    public let id: String
    public let name: String
    /// Minutes after midnight.
    public let startMinute: Int

    public static let morning = DemoShift(id: "demo-shift-morning", name: "Morning", startMinute: 6 * 60)
    public static let afternoon = DemoShift(id: "demo-shift-afternoon", name: "Afternoon", startMinute: 14 * 60)
    /// Runs past midnight into the next day.
    public static let evening = DemoShift(id: "demo-shift-evening", name: "Evening", startMinute: 22 * 60)

    public static let all: [DemoShift] = [.morning, .afternoon, .evening]

    /// `HH:mm`, as the server sends a shift's hours.
    public var startTime: String { Self.clockText(startMinute) }
    public var endTime: String { Self.clockText(startMinute + Self.length) }

    private static func clockText(_ minutes: Int) -> String {
        let wrapped = minutes % (24 * 60)
        return String(format: "%02d:%02d", wrapped / 60, wrapped % 60)
    }
}

/// One shift on one calendar day.
public struct DemoShiftOccurrence: Sendable, Hashable {
    public let shift: DemoShift
    /// The day the shift starts on, as an offset from today.
    public let day: Int
    public let start: Date
    public let end: Date

    public func contains(_ date: Date) -> Bool {
        start <= date && date < end
    }
}

extension DemoCalendar {
    public func occurrence(of shift: DemoShift, onDay day: Int) -> DemoShiftOccurrence {
        DemoShiftOccurrence(
            shift: shift,
            day: day,
            start: moment(day: day, minutes: shift.startMinute),
            end: moment(day: day, minutes: shift.startMinute + DemoShift.length)
        )
    }

    /// The shift that is running now. The three shifts cover the whole day, so there is
    /// always one; before six in the morning it is the evening shift of yesterday.
    public var currentShift: DemoShiftOccurrence {
        for day in [0, -1] {
            for shift in DemoShift.all {
                let candidate = occurrence(of: shift, onDay: day)
                if candidate.contains(now) { return candidate }
            }
        }
        return occurrence(of: .morning, onDay: 0)
    }

    /// The first shift that starts after now: today's next one, or tomorrow morning's.
    public var nextShift: DemoShiftOccurrence {
        for day in [0, 1] {
            for shift in DemoShift.all {
                let candidate = occurrence(of: shift, onDay: day)
                if candidate.start > now { return candidate }
            }
        }
        return occurrence(of: .morning, onDay: 1)
    }
}
#endif
