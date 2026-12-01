import Foundation
import Observation
import MahamCore

/// The availability section of a company's dashboard: who is free now and whose schedule
/// ends within a week, for employees or for site supervisors.
@MainActor
@Observable
public final class EmployeeAvailabilityOverview {
    /// How many people each list asks the server for, and how many it shows before
    /// "View more".
    public static let fetchLimit = 5
    public static let visibleLimit = 4

    public private(set) var workforce: Workforce = .employees
    public private(set) var isLoading = false
    /// People without a schedule.
    public private(set) var free: [EmployeeAvailability] = []
    /// People whose schedule ends within seven days.
    public private(set) var freeingSoon: [EmployeeAvailability] = []

    @ObservationIgnored private let scheduling: any SchedulingRepository
    /// Counts requests, so that the answer for an earlier choice of workforce is dropped.
    @ObservationIgnored private var requestID = 0

    public init(scheduling: any SchedulingRepository) {
        self.scheduling = scheduling
    }

    /// Shown in place of the section while the first answer is on its way.
    public var showsPlaceholder: Bool {
        isLoading && free.isEmpty && freeingSoon.isEmpty
    }

    /// Fetches both lists. A failure keeps what is shown and tells the user nothing, as in
    /// the Flutter app.
    public func fetch(workforce chosen: Workforce? = nil) async {
        let workforce = chosen ?? self.workforce
        if isLoading, workforce == self.workforce { return }

        requestID += 1
        let request = requestID
        if workforce != self.workforce {
            free = []
            freeingSoon = []
        }
        self.workforce = workforce
        isLoading = true

        let scheduling = scheduling
        async let freeNow = scheduling.employeeAvailability(
            daysLeft: "free", workforce: workforce, page: 1, limit: Self.fetchLimit
        )
        async let soon = scheduling.employeeAvailability(
            daysLeft: "7", workforce: workforce, page: 1, limit: Self.fetchLimit
        )
        let answer = try? await (freeNow, soon)
        guard request == requestID else { return }
        if let answer {
            free = answer.0
            freeingSoon = answer.1
        }
        isLoading = false
    }

    func reset() {
        requestID += 1
        workforce = .employees
        isLoading = false
        free = []
        freeingSoon = []
    }

    // MARK: Text

    public var freeTitle: LKey {
        workforce == .siteSupervisors ? .freeSiteSupervisors : .freeEmployees
    }

    public var freeingSoonTitle: LKey {
        workforce == .siteSupervisors ? .supervisorWillBeFree : .employeeWillBeFree
    }

    public var emptyText: LKey {
        workforce == .siteSupervisors ? .noSiteSupervisorsMatchAvailability : .noEmployeesFound
    }

    /// The full list the "View more" button opens.
    public var listRoute: Route {
        workforce == .siteSupervisors ? .siteSupervisorAvailability : .employeeAvailability
    }

    /// The letter in a person's circle.
    public static func initial(of person: EmployeeAvailability) -> String {
        guard let first = person.name?.first else { return "G" }
        return String(first).uppercased()
    }

    /// The badge beside a person: free, or how many days their schedule still runs.
    public static func status(of person: EmployeeAvailability) -> AvailabilityStatus {
        if person.isFree { return .label(.freeEmployee) }
        switch person.daysLeft ?? 0 {
        case 0: return .label(.endsToday)
        case 1: return .label(.day1)
        case 2: return .label(.day2)
        case 3: return .label(.day3)
        case 4: return .label(.day4)
        case 5: return .label(.day5)
        case 6: return .label(.day6)
        case 7: return .label(.day7)
        case let days: return .days(days)
        }
    }

    /// The warning about free days before the person's next schedule, when there are any.
    public static func gapWarning(for person: EmployeeAvailability) -> DisplayText? {
        guard let days = person.gapFreeDays, days > 0 else { return nil }
        return .key(days == 1 ? .freeDayBeforeNextScheduling : .freeDaysBeforeNextScheduling, [String(days)])
    }
}

/// What the badge beside a person in the availability overview says.
public enum AvailabilityStatus: Sendable, Hashable {
    /// A catalog text: "Free", "Ends today", "1 day" up to "7 days".
    case label(LKey)
    /// A number of days the catalog has no text of its own for, shown as the number
    /// followed by the word for "days".
    case days(Int)

    /// Free people are marked in the success colour, everyone else in the pending one.
    public var isFree: Bool { self == .label(.freeEmployee) }
}
