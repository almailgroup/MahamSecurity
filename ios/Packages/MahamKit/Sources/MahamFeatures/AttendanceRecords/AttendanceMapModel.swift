import Foundation
import Observation
import MahamCore

/// One punch on the attendance map: a check-in or a check-out with its time and place.
public struct AttendanceMapStop: Sendable, Hashable, Identifiable {
    public let id: String
    public let side: PunchSide
    /// `09:05 AM`, in the company's time zone.
    public let time: String
    /// Nil when the punch carries no place at all; the map then shows no card for it.
    public let address: String?
    public let point: GeoPoint?

    public var title: LKey { side == .checkIn ? .checkIn : .checkOut }

    /// "latitude, longitude", as the card under the map's title writes them.
    public var coordinatesText: String? {
        point.map { "\($0.latitude), \($0.longitude)" }
    }
}

/// What the attendance map is opened with: whose punches, and which.
public struct AttendanceMapRequest: Sendable, Hashable, Identifiable {
    public let id = UUID()
    public let personName: String?
    public let stops: [AttendanceMapStop]

    /// Every punch of a day that has a time, in the order they happened.
    public init(day: DailyAttendance, personName: String?, clock: CompanyClock) {
        self.personName = personName
        var stops: [AttendanceMapStop] = []
        for (index, period) in AttendanceDayReader.sortedPeriods(of: day).enumerated() {
            if let stop = Self.stop(of: period, side: .checkIn, index: index, clock: clock) {
                stops.append(stop)
            }
            if let stop = Self.stop(of: period, side: .checkOut, index: index, clock: clock) {
                stops.append(stop)
            }
        }
        self.stops = stops
    }

    /// One punch alone, for the place button beside it.
    public init(period: AttendancePeriod, side: PunchSide, clock: CompanyClock) {
        personName = nil
        stops = Self.stop(of: period, side: side, index: 0, clock: clock).map { [$0] } ?? []
    }

    private static func stop(
        of period: AttendancePeriod,
        side: PunchSide,
        index: Int,
        clock: CompanyClock
    ) -> AttendanceMapStop? {
        let date = side == .checkIn ? period.checkIn : period.checkOut
        guard let date else { return nil }
        let place = side == .checkIn ? period.checkInPlace : period.checkOutPlace
        return AttendanceMapStop(
            id: "\(index)-\(side == .checkIn ? "in" : "out")",
            side: side,
            time: clock.text(date, pattern: "hh:mm a"),
            address: place.map { $0.address?.fullAddress ?? "-" },
            point: place?.point
        )
    }

    public static func == (lhs: AttendanceMapRequest, rhs: AttendanceMapRequest) -> Bool { lhs.id == rhs.id }

    public func hash(into hasher: inout Hasher) {
        hasher.combine(id)
    }
}

/// The attendance map: the punches of a day along the bottom, the chosen one on the map.
@MainActor
@Observable
public final class AttendanceMapModel {
    public let personName: String?
    public let stops: [AttendanceMapStop]
    public private(set) var selectedID: String?

    public init(request: AttendanceMapRequest) {
        personName = request.personName
        stops = request.stops
        selectedID = request.stops.first?.id
    }

    public var selected: AttendanceMapStop? {
        stops.first { $0.id == selectedID }
    }

    /// The strip of punches is only worth showing when there is something to choose.
    public var showsStops: Bool { stops.count > 1 }

    public func select(_ stop: AttendanceMapStop) {
        selectedID = stop.id
    }

    public func isSelected(_ stop: AttendanceMapStop) -> Bool {
        stop.id == selectedID
    }
}
