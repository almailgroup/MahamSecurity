import Foundation
import MahamCore

/// Why a day of a leave range is not a working day (Flutter `leaveNonWorkingLabel`).
public enum LeaveNonWorkingReason: Sendable, Hashable {
    case weekOff
    /// A holiday, with its title when it has one.
    case holiday(String?)
    case weekOffAndHoliday(String?)
}

/// A run of days a leave range does not work on, shown as one notice.
public struct LeaveNonWorkingSpan: Sendable, Hashable {
    public let start: Date
    public let end: Date
    public let reason: LeaveNonWorkingReason
    /// `01-12-2026`.
    public let startText: String
    /// Nil for a one-day span.
    public let endText: String?
}

/// One line of the custom durations: a working day to choose a duration for, or a notice
/// for days off (Flutter `buildLeaveRangeEntries`).
public enum LeaveRangeEntry: Sendable, Hashable, Identifiable {
    case workingDay(Date, text: String)
    case nonWorking(LeaveNonWorkingSpan)

    public var id: Date {
        switch self {
        case .workingDay(let day, _): return day
        case .nonWorking(let span): return span.start
        }
    }
}

/// Days of the requested range that are not covered by a schedule of the employee at the
/// site supervisor's sites.
public struct LeaveScheduleConflict: Sendable, Hashable {
    public let days: [Date]
    /// The employee has no active schedule there at all.
    public let noActiveSchedule: Bool
}

/// The calendar arithmetic of the leave form, in the company's calendar
/// (`apply_leave/widgets/widgets.dart`). Days are the start of a calendar day.
struct LeavePlanner {
    let clock: CompanyClock
    /// 0 Sunday to 6 Saturday.
    let weekOffDays: [Int]
    let holidays: [Holiday]

    var calendar: Calendar { clock.calendar }

    func day(_ date: Date) -> Date {
        calendar.startOfDay(for: date)
    }

    /// 0 Sunday to 6 Saturday, as the server numbers week offs.
    func weekday(of day: Date) -> Int {
        calendar.component(.weekday, from: day) - 1
    }

    func isWeekOff(_ day: Date) -> Bool {
        !weekOffDays.isEmpty && weekOffDays.contains(weekday(of: day))
    }

    /// Every day from `start` through `end`; empty when they are in the wrong order.
    func days(from start: Date, through end: Date) -> [Date] {
        var current = day(start)
        let last = day(end)
        var result: [Date] = []
        while current <= last {
            result.append(current)
            guard let next = calendar.date(byAdding: .day, value: 1, to: current) else { break }
            current = next
        }
        return result
    }

    /// The days of the range that are not week offs. Holidays stay in: the form shows
    /// them, and the server leaves them out when it saves.
    func workingDays(from start: Date, through end: Date) -> [Date] {
        days(from: start, through: end).filter { !isWeekOff($0) }
    }

    /// The range has days, and every one is a week off.
    func hasOnlyWeekOffs(from start: Date, through end: Date) -> Bool {
        guard !weekOffDays.isEmpty else { return false }
        let all = days(from: start, through: end)
        return !all.isEmpty && all.allSatisfy(isWeekOff)
    }

    func reason(for day: Date) -> LeaveNonWorkingReason? {
        let key = clock.dayText(day)
        let holiday = holidays.first { (holiday: Holiday) in
            holiday.date.map { clock.dayText($0) } == key
        }
        let title = LeaveText.trimmed(holiday?.title)
        let weekOff = isWeekOff(day)
        switch (holiday != nil, weekOff) {
        case (true, true): return .weekOffAndHoliday(title)
        case (true, false): return .holiday(title)
        case (false, true): return .weekOff
        case (false, false): return nil
        }
    }

    /// Working days one by one; days off with the same reason in a row become one span.
    func entries(from start: Date, through end: Date) -> [LeaveRangeEntry] {
        var entries: [LeaveRangeEntry] = []
        var spanStart: Date?
        var spanEnd: Date?
        var spanReason: LeaveNonWorkingReason?

        func flush() {
            if let spanStart, let spanEnd, let spanReason {
                entries.append(.nonWorking(span(spanStart, spanEnd, spanReason)))
            }
            spanStart = nil
            spanEnd = nil
            spanReason = nil
        }

        for current in days(from: start, through: end) {
            if let reason = reason(for: current) {
                if reason == spanReason, let previous = spanEnd,
                   calendar.date(byAdding: .day, value: 1, to: previous) == current {
                    spanEnd = current
                } else {
                    flush()
                    spanStart = current
                    spanEnd = current
                    spanReason = reason
                }
            } else {
                flush()
                entries.append(.workingDay(current, text: Self.dayText(current, clock: clock)))
            }
        }
        flush()
        return entries
    }

    private func span(_ start: Date, _ end: Date, _ reason: LeaveNonWorkingReason) -> LeaveNonWorkingSpan {
        let startText = Self.dayText(start, clock: clock)
        let endText = Self.dayText(end, clock: clock)
        return LeaveNonWorkingSpan(
            start: start,
            end: end,
            reason: reason,
            startText: startText,
            endText: startText == endText ? nil : endText
        )
    }

    /// `01-12-2026`, as the form writes days.
    static func dayText(_ day: Date, clock: CompanyClock) -> String {
        clock.text(day, pattern: "dd-MM-yyyy")
    }

    // MARK: Rules

    /// The days a leave may fall on: from today less five days for one's own leave, or
    /// less one calendar month for a leave on behalf, but never before the person joined;
    /// up to three calendar months ahead.
    func window(onBehalf: Bool, joinDay: Date?) -> ClosedRange<Date> {
        let today = day(clock.now())
        let latest = calendar.date(byAdding: .month, value: 3, to: today) ?? today
        let back = onBehalf
            ? calendar.date(byAdding: .month, value: -1, to: today)
            : calendar.date(byAdding: .day, value: -5, to: today)
        var earliest = back ?? today
        if let joinDay {
            let joined = day(joinDay)
            if joined > earliest {
                earliest = min(joined, latest)
            }
        }
        return earliest...max(earliest, latest)
    }

    /// The advance-notice rule the requested days break, if any: the rule with the most
    /// leave days not above the request, or the smallest one; the first day must be at
    /// least its number of days away.
    func noticeViolation(of type: LeaveTypeOption?, requestedDays: Double, earliestDay: Date?) -> LeaveNoticeRule? {
        guard let type, type.advanceNoticeRequired, requestedDays > 0, let earliestDay else { return nil }
        let rules = type.advanceNoticeDays
            .filter { $0.leaveDays > 0 && $0.applyBeforeDays > 0 }
            .sorted { $0.leaveDays > $1.leaveDays }
        guard let smallest = rules.last else { return nil }
        let matched = rules.first { $0.leaveDays <= requestedDays } ?? smallest
        let today = day(clock.now())
        let daysUntil = calendar.dateComponents([.day], from: today, to: day(earliestDay)).day ?? 0
        return daysUntil >= matched.applyBeforeDays ? nil : matched
    }

    /// The working days of the range outside every active schedule.
    func scheduleConflict(from start: Date, through end: Date, schedules: [LeaveScheduleWindow]) -> LeaveScheduleConflict? {
        let working = workingDays(from: start, through: end)
        guard !working.isEmpty else { return nil }
        let windows: [ClosedRange<Date>] = schedules.compactMap { (schedule: LeaveScheduleWindow) in
            guard schedule.isActive, let from = schedule.fromDate, let to = schedule.toDate else { return nil }
            let first = day(from)
            let last = day(to)
            return last < first ? nil : first...last
        }
        let uncovered = working.filter { (candidate: Date) in
            !windows.contains { $0.contains(candidate) }
        }
        guard !uncovered.isEmpty else { return nil }
        return LeaveScheduleConflict(days: uncovered, noActiveSchedule: windows.isEmpty)
    }
}
