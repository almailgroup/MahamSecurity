import Foundation
import Observation
import MahamCore

/// One day in a person's own attendance list.
public struct OwnAttendanceRow: Sendable, Hashable, Identifiable {
    /// What the row shows after the date.
    public enum Detail: Sendable, Hashable {
        /// A day off or missed: only its name, across the row.
        case status(String)
        /// The hours worked, the map when there is a punch, and the time log.
        case worked(hours: String, hasPunches: Bool)
    }

    public let id: String
    public let day: DailyAttendance
    /// `Dec 1, Tue`
    public let dateText: String
    /// The row's tint. A present or scheduled day has none.
    public let tintHex: ColorHex?
    /// The status named beside the date: a week off, or a leave on a day that still has
    /// punches.
    public let sideLabel: String?
    public let detail: Detail
}

/// The punches of one day, for the "Time Logs" dialog.
public struct AttendanceTimeLog: Sendable, Hashable, Identifiable {
    public struct Entry: Sendable, Hashable, Identifiable {
        public let id: Int
        /// `09:05:12 AM`; empty when the visit has no check-in.
        public let checkIn: String
        /// Nil while the check-out is missing.
        public let checkOut: String?
        public let isAutoCheckedOut: Bool
    }

    public let id: String
    /// The translated name of a morning, afternoon or evening shift.
    public let shiftName: LKey?
    /// `Dec 1`
    public let dateText: String
    public let startTime: String
    public let endTime: String
    public let entries: [Entry]
}

/// A person's own attendance: the last thirty days or one of the six months before this
/// one, day by day. Guards and site supervisors have it.
@MainActor
@Observable
public final class OwnAttendanceModel {
    /// A choice in the strip above the list.
    public struct Span: Sendable, Hashable, Identifiable {
        /// 0 is the last thirty days; 1 to 6 count months back from the current one.
        public let id: Int
        /// The month's short name. Nil for the thirty days, which have a translated title.
        public let monthName: String?
    }

    public private(set) var phase: LoadPhase = .idle
    public private(set) var days: [DailyAttendance] = []
    public private(set) var selectedSpan = 0

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let attendances: any AttendanceRepository
    @ObservationIgnored private let timekeeper: Timekeeper
    /// Raised by every load; an answer carrying an older value is for a span the user has
    /// left.
    @ObservationIgnored private var generation = 0

    public static let monthsBack = 6

    public init(
        session: SessionStore,
        attendances: any AttendanceRepository,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.attendances = attendances
        self.timekeeper = timekeeper
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    public var personName: String? { session.user?.name }

    // MARK: Spans

    public func spans(languageCode: String) -> [Span] {
        let clock = clock
        var spans: [Span] = [Span(id: 0, monthName: nil)]
        for back in 1...Self.monthsBack {
            guard let month = Self.firstDay(monthsBack: back, clock: clock) else { continue }
            let name = clock.text(month, pattern: "MMM", languageCode: languageCode).uppercased()
            spans.append(Span(id: back, monthName: name))
        }
        return spans
    }

    /// The two calendar days a span asks the server for.
    func dateRange(of span: Int) -> (from: String, to: String) {
        let clock = clock
        let now = clock.now()
        guard span > 0, let first = Self.firstDay(monthsBack: span, clock: clock),
              let next = clock.calendar.date(byAdding: .month, value: 1, to: first),
              let last = clock.calendar.date(byAdding: .day, value: -1, to: next)
        else {
            let start = clock.calendar.date(byAdding: .day, value: -30, to: now) ?? now
            return (clock.dayText(start), clock.dayText(now))
        }
        return (clock.dayText(first), clock.dayText(last))
    }

    private static func firstDay(monthsBack: Int, clock: CompanyClock) -> Date? {
        let calendar = clock.calendar
        let parts = calendar.dateComponents([.year, .month], from: clock.now())
        guard let thisMonth = calendar.date(from: parts) else { return nil }
        return calendar.date(byAdding: .month, value: -monthsBack, to: thisMonth)
    }

    // MARK: Loading

    public func loadIfNeeded() async {
        guard phase == .idle else { return }
        await load()
    }

    public func select(_ span: Span) async {
        guard span.id != selectedSpan else { return }
        selectedSpan = span.id
        await load()
    }

    /// Loads the selected span again. Also the retry action.
    public func load() async {
        generation += 1
        let startedIn = generation
        let range = dateRange(of: selectedSpan)
        phase = .loading
        do {
            let answer = try await attendances.dailyAttendance(from: range.from, to: range.to)
            guard startedIn == generation else { return }
            days = answer
            phase = .loaded
        } catch {
            guard startedIn == generation else { return }
            let failure = (error as? APIError) ?? .transport(String(describing: type(of: error)))
            if failure == .cancelled {
                phase = .idle
                return
            }
            days = []
            phase = .failed(failure.summary)
        }
    }

    public var isEmpty: Bool { phase == .loaded && days.isEmpty }

    // MARK: Rows

    public func rows(languageCode: String) -> [OwnAttendanceRow] {
        let clock = clock
        return days.enumerated().map { index, day in
            Self.row(for: day, index: index, clock: clock, languageCode: languageCode)
        }
    }

    static func row(for day: DailyAttendance, index: Int, clock: CompanyClock, languageCode: String) -> OwnAttendanceRow {
        let shown = AttendanceDayReader.shownStatus(of: day)
        let auto = day.autoStatus
        let hasPunches = !day.periods.isEmpty

        let tint: ColorHex?
        switch shown {
        case .scheduled, .present, nil: tint = nil
        case .absent, .leave, .holiday, .weekOff: tint = shown?.colorHex
        }

        let namesStatusBeside = (auto == .leave && hasPunches) || auto == .weekOff
        let detail: OwnAttendanceRow.Detail
        if auto == .holiday || auto == .absent || (auto == .leave && !hasPunches) {
            detail = .status(shown?.label ?? "")
        } else {
            detail = .worked(
                hours: AttendanceDayReader.hours(minutes: day.effectiveMinutes),
                hasPunches: hasPunches
            )
        }

        return OwnAttendanceRow(
            id: day.id ?? "row-\(index)",
            day: day,
            dateText: clock.text(day.date ?? clock.now(), pattern: "MMM d, E", languageCode: languageCode),
            tintHex: tint,
            sideLabel: namesStatusBeside ? shown?.label : nil,
            detail: detail
        )
    }

    // MARK: Dialogs

    public func timeLog(for row: OwnAttendanceRow, languageCode: String) -> AttendanceTimeLog {
        Self.timeLog(for: row.day, id: row.id, clock: clock, languageCode: languageCode)
    }

    static func timeLog(
        for day: DailyAttendance,
        id: String,
        clock: CompanyClock,
        languageCode: String
    ) -> AttendanceTimeLog {
        let entries = AttendanceDayReader.sortedPeriods(of: day).enumerated().map { index, period in
            AttendanceTimeLog.Entry(
                id: index,
                checkIn: period.checkIn.map { clock.text($0, pattern: "hh:mm:ss a") } ?? "",
                checkOut: period.checkOut.map { clock.text($0, pattern: "hh:mm:ss a") },
                isAutoCheckedOut: period.isAutoCheckedOut
            )
        }
        return AttendanceTimeLog(
            id: id,
            shiftName: NamedShift.title(for: day.shift?.name),
            dateText: clock.text(day.date ?? clock.now(), pattern: "MMM d", languageCode: languageCode),
            startTime: CompanyClock.twelveHour(day.shift?.startTime ?? ""),
            endTime: CompanyClock.twelveHour(day.shift?.endTime ?? ""),
            entries: entries
        )
    }

    public func map(for row: OwnAttendanceRow) -> AttendanceMapRequest {
        AttendanceMapRequest(day: row.day, personName: personName, clock: clock)
    }
}
