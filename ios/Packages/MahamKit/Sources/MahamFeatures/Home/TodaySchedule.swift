import Foundation
import MahamCore

/// What the "Today Schedule" card on Home shows.
public enum TodaySchedule: Sendable, Equatable {
    case loading
    /// The assignments could not be fetched because there is no connection.
    case offline
    /// Nothing is scheduled for today.
    case empty
    /// The assignments to list. `details` is the one the info button opens.
    case assignments([Entry], details: AssignedShift?)

    public struct Entry: Sendable, Equatable, Identifiable {
        public let id: Int
        /// The shift's name followed by "Shift", or the card's own title when the
        /// assignment names no shift.
        public let title: DisplayText
        /// The shift's hours, or the schedule's dates when the shift is not known.
        public let time: String
        public let siteName: String
        public let address: String
        /// "View on map", when the site's position is known.
        public let mapURL: URL?
    }

    /// A guard's card: every assignment of today.
    static func all(shifts: [AssignedShift]?, isLoading: Bool, failure: APIError?) -> TodaySchedule {
        guard let shifts else {
            if isLoading { return .loading }
            return failure == .noConnection ? .offline : .empty
        }
        guard !shifts.isEmpty else { return .empty }
        let entries = shifts.enumerated().map { index, shift in
            entry(
                index,
                shift: shift.shift,
                siteName: shift.site?.name,
                address: shift.site?.address?.fullAddress,
                position: shift.site?.location
            )
        }
        return .assignments(entries, details: shifts.first)
    }

    /// A site supervisor's card: only the schedule that is running now, with the hours of
    /// today's assignment that belongs to it.
    static func running(
        _ running: RunningSchedule?,
        shifts: [AssignedShift]?,
        isLoading: Bool,
        clock: CompanyClock
    ) -> TodaySchedule {
        guard let running, let runningID = running.id, !runningID.isEmpty else {
            return isLoading ? .loading : .empty
        }
        let match = assignment(of: running, in: shifts ?? [])
        let period: String? = match?.shift == nil ? periodText(of: running, clock: clock) : nil
        let entry = entry(
            0,
            shift: match?.shift,
            siteName: match?.site?.name ?? running.site?.name,
            address: match?.site?.address?.fullAddress ?? running.site?.address?.fullAddress,
            position: match?.site?.location ?? running.site?.location,
            time: period
        )
        return .assignments([entry], details: match)
    }

    /// Today's assignment that is the running schedule: the one with its id, else the only
    /// one at its site, else the only one at its site with the same period.
    static func assignment(of running: RunningSchedule, in shifts: [AssignedShift]) -> AssignedShift? {
        guard !shifts.isEmpty else { return nil }
        if let id = running.id, !id.isEmpty, let sameID = shifts.first(where: { $0.id == id }) {
            return sameID
        }
        guard let siteID = running.site?.id, !siteID.isEmpty else { return nil }
        let atSite = shifts.filter { $0.siteID == siteID || $0.site?.id == siteID }
        if atSite.count == 1 { return atSite[0] }
        let samePeriod = atSite.filter { shift in
            let sameStart = running.fromDate == nil || shift.fromDate == running.fromDate
            let sameEnd = running.toDate == nil || shift.toDate == running.toDate
            return sameStart && sameEnd
        }
        return samePeriod.count == 1 ? samePeriod[0] : nil
    }

    private static func periodText(of running: RunningSchedule, clock: CompanyClock) -> String? {
        let parts = [running.fromDate, running.toDate].compactMap { $0.map(clock.dayText) }
        return parts.isEmpty ? nil : parts.joined(separator: " - ")
    }

    private static func entry(
        _ id: Int,
        shift: ShiftTiming?,
        siteName: String?,
        address: String?,
        position: GeoPoint?,
        time: String? = nil
    ) -> Entry {
        let name = shift?.name?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        // "Shift" and "to" are English in the Flutter app in every language.
        let hours = "\(CompanyClock.twelveHour(shift?.startTime ?? "")) to \(CompanyClock.twelveHour(shift?.endTime ?? ""))"
        return Entry(
            id: id,
            title: name.isEmpty ? .key(.todaySchedule) : .verbatim("\(name) Shift"),
            time: time ?? hours,
            siteName: siteName ?? "",
            address: address ?? "",
            mapURL: ContactLinks.map(at: position, label: address)
        )
    }
}
