import Foundation
import MahamCore

/// Two optional calendar days that bound a list, while the user is still choosing them in a
/// filter sheet. "From" can never be after "To", and neither leaves the allowed range.
/// Nothing reaches the list until the sheet's "Apply".
public struct DateRangeDraft: Sendable {
    public let clock: CompanyClock
    public let earliestDate: Date
    public let latestDate: Date
    /// "Clear" is offered only while the list is filtered.
    public let canClear: Bool

    public private(set) var fromDate: Date?
    public private(set) var toDate: Date?

    /// - Parameters:
    ///   - fromDay: The applied "from" day, `yyyy-MM-dd`.
    ///   - toDay: The applied "to" day, `yyyy-MM-dd`.
    public init(
        fromDay: String?,
        toDay: String?,
        earliestDate: Date,
        latestDate: Date,
        canClear: Bool,
        clock: CompanyClock
    ) {
        self.clock = clock
        self.canClear = canClear
        let earliest = clock.calendar.startOfDay(for: earliestDate)
        self.earliestDate = earliest
        self.latestDate = max(latestDate, earliest)
        fromDate = fromDay.flatMap { Self.date(fromDay: $0, clock: clock) }
        toDate = toDay.flatMap { Self.date(fromDay: $0, clock: clock) }
    }

    /// "From" cannot be later than "To".
    public var fromRange: ClosedRange<Date> {
        earliestDate...max(earliestDate, toDate ?? latestDate)
    }

    /// "To" cannot be earlier than "From".
    public var toRange: ClosedRange<Date> {
        min(fromDate ?? earliestDate, latestDate)...latestDate
    }

    public mutating func setFromDate(_ date: Date?) {
        fromDate = date.map { Self.clamp($0, to: fromRange) }
    }

    public mutating func setToDate(_ date: Date?) {
        toDate = date.map { Self.clamp($0, to: toRange) }
    }

    /// The day a field shows first when the user starts to fill it: today, kept inside the
    /// field's range.
    public func suggestedDate(in range: ClosedRange<Date>) -> Date {
        Self.clamp(clock.now(), to: range)
    }

    /// `yyyy-MM-dd`, as the server's date filters take a day.
    public var fromDay: String? { fromDate.map(clock.dayText) }
    public var toDay: String? { toDate.map(clock.dayText) }

    private static func clamp(_ date: Date, to range: ClosedRange<Date>) -> Date {
        min(max(date, range.lowerBound), range.upperBound)
    }

    static func date(fromDay text: String, clock: CompanyClock) -> Date? {
        let parts = text.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return nil }
        return clock.calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
    }
}
