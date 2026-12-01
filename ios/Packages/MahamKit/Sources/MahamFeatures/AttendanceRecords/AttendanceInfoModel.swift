import Foundation
import Observation
import MahamCore

/// One visit on the "Attendance Info" screen.
public struct AttendanceInfoVisit: Sendable, Hashable, Identifiable {
    public let id: Int
    public let period: AttendancePeriod
    /// `09:05:12 AM`; empty when the visit has no check-in.
    public let checkIn: String
    public let checkInAddress: String
    /// Nil while the person has not checked out.
    public let checkOut: String?
    public let checkOutAddress: String
}

/// "Attendance Info": one day of the user's own attendance, opened from Home's attendance
/// card, with every punch and where it was made.
@MainActor
@Observable
public final class AttendanceInfoModel {
    public private(set) var phase: LoadPhase = .idle
    public private(set) var day: DailyAttendance?

    @ObservationIgnored private let attendanceID: String?
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let attendances: any AttendanceRepository
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(
        attendanceID: String?,
        session: SessionStore,
        navigation: NavigationState,
        attendances: any AttendanceRepository,
        timekeeper: Timekeeper = .system
    ) {
        self.attendanceID = attendanceID
        self.session = session
        self.navigation = navigation
        self.attendances = attendances
        self.timekeeper = timekeeper
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    public func loadIfNeeded() async {
        guard phase == .idle else { return }
        await load()
    }

    public func load() async {
        // Opened without a day (from a penalty notification): there is nothing to ask the
        // server for, and the screen offers the way on to the whole list.
        guard let attendanceID, !attendanceID.isEmpty else {
            day = nil
            phase = .loaded
            return
        }
        phase = .loading
        do {
            day = try await attendances.attendanceDay(id: attendanceID)
            phase = .loaded
        } catch {
            let failure = (error as? APIError) ?? .transport(String(describing: type(of: error)))
            phase = failure == .cancelled ? .idle : .failed(failure.summary)
        }
    }

    /// A day without a single punch reads "no attendance data".
    public var isEmpty: Bool {
        phase == .loaded && (day?.periods.isEmpty ?? true)
    }

    /// The whole of the user's own attendance.
    public func openHistory() {
        navigation.push(.ownAttendance)
    }

    // MARK: Text

    /// `1 Dec Tuesday`
    public func dateText(languageCode: String) -> String {
        let clock = clock
        return clock.text(day?.date ?? clock.now(), pattern: "d MMM EEEE", languageCode: languageCode)
    }

    /// The shift's hours; nil when the day has no shift with a start time.
    public var shiftHours: (name: LKey?, start: String, end: String)? {
        guard let shift = day?.shift, let start = shift.startTime, !start.isEmpty else { return nil }
        return (
            NamedShift.title(for: shift.name),
            CompanyClock.twelveHour(start),
            CompanyClock.twelveHour(shift.endTime ?? "")
        )
    }

    /// When the day's first visit began; empty when it has no check-in.
    public func clockIn(languageCode: String) -> String {
        guard let date = day?.periods.first?.checkIn else { return "" }
        return clock.text(date, pattern: "hh:mm a", languageCode: languageCode)
    }

    /// When the day's last visit ended; nil while it has not.
    public func clockOut(languageCode: String) -> String? {
        guard let date = day?.periods.last?.checkOut else { return nil }
        return clock.text(date, pattern: "hh:mm a", languageCode: languageCode)
    }

    /// The visits in the server's order.
    public func visits(languageCode: String) -> [AttendanceInfoVisit] {
        let clock = clock
        let pattern = "hh:mm:ss a"
        return (day?.periods ?? []).enumerated().map { index, period in
            AttendanceInfoVisit(
                id: index,
                period: period,
                checkIn: period.checkIn.map { clock.text($0, pattern: pattern, languageCode: languageCode) } ?? "",
                checkInAddress: period.checkInPlace?.address?.fullAddress ?? "",
                checkOut: period.checkOut.map { clock.text($0, pattern: pattern, languageCode: languageCode) },
                checkOutAddress: period.checkOutPlace?.address?.fullAddress ?? ""
            )
        }
    }

    /// The map of one punch, when its position is known.
    public func map(for visit: AttendanceInfoVisit, side: PunchSide) -> AttendanceMapRequest? {
        let place = side == .checkIn ? visit.period.checkInPlace : visit.period.checkOutPlace
        guard place?.point != nil else { return nil }
        return AttendanceMapRequest(period: visit.period, side: side, clock: clock)
    }
}
