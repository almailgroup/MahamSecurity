import Foundation
import Observation
import MahamCore

/// The four tabs of "Employee Availability".
public enum AvailabilityTab: Sendable, Hashable, CaseIterable, Identifiable {
    case employees
    case siteSupervisors
    case sitesWithoutEmployee
    case sitesWithoutSupervisor

    public var id: Self { self }

    public var title: LKey {
        switch self {
        case .employees: return .employees
        case .siteSupervisors: return .siteSupervisors
        case .sitesWithoutEmployee: return .sitesWithoutGuard
        case .sitesWithoutSupervisor: return .sitesWithoutSupervisor
        }
    }

    /// The people a tab lists; nil for the site tabs.
    public var workforce: Workforce? {
        switch self {
        case .employees: return .employees
        case .siteSupervisors: return .siteSupervisors
        case .sitesWithoutEmployee, .sitesWithoutSupervisor: return nil
        }
    }
}

/// The availability filter: everyone, the free, or those whose schedule ends in so many
/// days.
public enum AvailabilityWindow: Sendable, Hashable, CaseIterable, Identifiable {
    case all
    case free
    case day1, day2, day3, day4, day5, day6, day7

    public var id: Self { self }

    public var title: LKey {
        switch self {
        case .all: return .all
        case .free: return .freeEmployee
        case .day1: return .day1
        case .day2: return .day2
        case .day3: return .day3
        case .day4: return .day4
        case .day5: return .day5
        case .day6: return .day6
        case .day7: return .day7
        }
    }

    /// The server's `daysLeft`.
    var daysLeft: String? {
        switch self {
        case .all: return nil
        case .free: return "free"
        case .day1: return "1"
        case .day2: return "2"
        case .day3: return "3"
        case .day4: return "4"
        case .day5: return "5"
        case .day6: return "6"
        case .day7: return "7"
        }
    }

    /// The badge of a schedule that ends in this many days.
    nonisolated static func title(daysLeft: Int) -> LKey? {
        switch daysLeft {
        case 1: return .day1
        case 2: return .day2
        case 3: return .day3
        case 4: return .day4
        case 5: return .day5
        case 6: return .day6
        case 7: return .day7
        default: return nil
        }
    }
}

/// One person of the availability list, with an id the list can keep apart.
public struct AvailabilityRow: Sendable, Hashable, Identifiable {
    public let id: String
    public let person: EmployeeAvailability
}

/// What one person's card shows.
public struct AvailabilityCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    public let isFree: Bool
    /// "Free", "1 Day", "Ends today" or "12 Days".
    public let badge: ComposedText
    /// The free days before the person's next schedule.
    public let gapNote: DisplayText?
    public let siteName: String?
    /// `From: Dec 01, 2026  •  To: Dec 31, 2026`.
    public let period: ComposedText?
}

/// "Employee Availability" (Flutter `EmployeeAvailabilityView`): who is free or soon free,
/// employees and site supervisors apart, and the active sites that lack an employee today
/// or an active site supervisor.
@MainActor
@Observable
public final class EmployeeAvailabilityModel {
    public private(set) var tab: AvailabilityTab
    public let people: PagedList<AvailabilityRow>
    public let sitesWithoutEmployee: PagedList<UnstaffedSite>
    public let sitesWithoutSupervisor: PagedList<UnstaffedSite>
    public private(set) var window: AvailabilityWindow = .all

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<Criteria>
    @ObservationIgnored private let employeeSiteSearch: SharedValue<String?>
    @ObservationIgnored private let supervisorSiteSearch: SharedValue<String?>
    @ObservationIgnored private let searchField: ListSearch

    struct Criteria: Sendable {
        var search: String?
        var window: AvailabilityWindow = .all
        var workforce: Workforce
    }

    public init(
        initialTab: AvailabilityTab = .employees,
        session: SessionStore,
        schedules: any ScheduleRepository,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.timekeeper = timekeeper
        tab = initialTab
        // The window chosen last in this session.
        let rememberedWindow = session.filterMemory.recall(AvailabilityWindow.self, in: EmployeeAvailabilityModel.self) ?? .all
        let criteria = SharedValue(Criteria(window: rememberedWindow, workforce: initialTab.workforce ?? .employees))
        self.window = rememberedWindow
        self.criteria = criteria
        let employeeSiteSearch = SharedValue<String?>(nil)
        let supervisorSiteSearch = SharedValue<String?>(nil)
        self.employeeSiteSearch = employeeSiteSearch
        self.supervisorSiteSearch = supervisorSiteSearch
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines)
        }
        people = PagedList<AvailabilityRow> { page, limit in
            let current = criteria.current
            let answer = try await schedules.availability(
                search: current.search,
                daysLeft: current.window.daysLeft,
                workforce: current.workforce,
                page: page,
                limit: limit
            )
            let rows = answer.people.enumerated().map { index, person in
                AvailabilityRow(id: EmployeeText.filled(person.personID) ?? "row-\(page)-\(index)", person: person)
            }
            return Page(items: rows, total: answer.total)
        }
        sitesWithoutEmployee = PagedList<UnstaffedSite> { page, limit in
            let answer = try await schedules.sitesWithoutEmployee(search: employeeSiteSearch.current, page: page, limit: limit)
            return Page(items: answer.sites, total: answer.total)
        }
        sitesWithoutSupervisor = PagedList<UnstaffedSite> { page, limit in
            let answer = try await schedules.sitesWithoutSupervisor(search: supervisorSiteSearch.current, page: page, limit: limit)
            return Page(items: answer.sites, total: answer.total)
        }
    }

    // MARK: Who sees what

    public var canView: Bool { session.access.allows(AvailabilityRules.list) }

    public var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    public var isFilterApplied: Bool { window != .all }

    /// The availability filter belongs to the people tabs.
    public var showsFilter: Bool { tab.workforce != nil }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await currentList()
    }

    private func currentList() async {
        switch tab {
        case .employees, .siteSupervisors: await people.loadIfNeeded()
        case .sitesWithoutEmployee: await sitesWithoutEmployee.loadIfNeeded()
        case .sitesWithoutSupervisor: await sitesWithoutSupervisor.loadIfNeeded()
        }
    }

    public func refresh() async {
        guard canView else { return }
        switch tab {
        case .employees, .siteSupervisors: await people.refresh()
        case .sitesWithoutEmployee: await sitesWithoutEmployee.refresh()
        case .sitesWithoutSupervisor: await sitesWithoutSupervisor.refresh()
        }
    }

    /// Another tab starts without a search or a filter, as in the Flutter screen.
    public func selectTab(_ tab: AvailabilityTab) async {
        guard canView, tab != self.tab else { return }
        self.tab = tab
        searchField.reset()
        if let workforce = tab.workforce {
            window = .all
            criteria.current = Criteria(workforce: workforce)
            await people.reload()
        } else if tab == .sitesWithoutEmployee {
            employeeSiteSearch.current = nil
            await sitesWithoutEmployee.reload()
        } else {
            supervisorSiteSearch.current = nil
            await sitesWithoutSupervisor.reload()
        }
    }

    /// Call with every change of the search text of the current tab.
    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        let search = query.isEmpty ? nil : query
        switch tab {
        case .employees, .siteSupervisors:
            guard criteria.current.search != search else { return }
            criteria.current.search = search
            await people.reload()
        case .sitesWithoutEmployee:
            guard employeeSiteSearch.current != search else { return }
            employeeSiteSearch.current = search
            await sitesWithoutEmployee.reload()
        case .sitesWithoutSupervisor:
            guard supervisorSiteSearch.current != search else { return }
            supervisorSiteSearch.current = search
            await sitesWithoutSupervisor.reload()
        }
    }

    public func applyWindow(_ window: AvailabilityWindow) async {
        guard canView, showsFilter else { return }
        self.window = window
        session.filterMemory.remember(window, in: EmployeeAvailabilityModel.self, unfiltered: .all)
        criteria.current.window = window
        await people.reload()
    }

    // MARK: Texts

    public var emptyTitle: LKey {
        switch tab {
        case .employees: return .noEmployeesMatchTheAvailabilityCriteria
        case .siteSupervisors: return .noSiteSupervisorsMatchAvailability
        case .sitesWithoutEmployee: return .sitesWithoutGuardEmpty
        case .sitesWithoutSupervisor: return .sitesWithoutSupervisorEmpty
        }
    }

    /// The site tabs say what failed in words of their own.
    public var failureTitle: LKey? {
        switch tab {
        case .employees, .siteSupervisors: return nil
        case .sitesWithoutEmployee: return .sitesWithoutGuardError
        case .sitesWithoutSupervisor: return .sitesWithoutSupervisorError
        }
    }

    /// What a site of a site tab lacks.
    public var siteBadge: LKey {
        tab == .sitesWithoutSupervisor ? .noSupervisor : .noGuard
    }

    public func card(for row: AvailabilityRow, languageCode: String) -> AvailabilityCard {
        let person = row.person
        let isFree = person.status?.lowercased() == "free"
        let badge: ComposedText
        if isFree {
            badge = .key(.freeEmployee)
        } else if let days = person.daysLeft, let key = AvailabilityWindow.title(daysLeft: days) {
            badge = .key(key)
        } else if (person.daysLeft ?? 0) == 0 {
            badge = .key(.endsToday)
        } else {
            badge = .joined([.verbatim("\(person.daysLeft ?? 0) "), .key(.days)])
        }
        var gapNote: DisplayText?
        if let gap = person.gapFreeDays, gap > 0 {
            gapNote = .key(gap == 1 ? .freeDayBeforeNextScheduling : .freeDaysBeforeNextScheduling, [String(gap)])
        }
        var period: ComposedText?
        if !isFree, let from = person.scheduleFrom, let to = person.scheduleTo {
            let clock = clock
            let pattern = "MMM dd, yyyy"
            period = .joined([
                .key(.from),
                .verbatim(": \(clock.text(from, pattern: pattern, languageCode: languageCode))  •  "),
                .key(.to),
                .verbatim(": \(clock.text(to, pattern: pattern, languageCode: languageCode))"),
            ])
        }
        return AvailabilityCard(
            id: row.id,
            name: EmployeeText.filled(person.name) ?? "",
            isFree: isFree,
            badge: badge,
            gapNote: gapNote,
            siteName: isFree ? nil : EmployeeText.filled(person.siteName),
            period: period
        )
    }
}

/// Who may open "Employee Availability".
public enum AvailabilityRules {
    /// The Flutter screen asks a Company Role for `employee_availability_list`; the server
    /// answers it only with `scheduling_list`. Both are needed for the screen to work.
    public static let list = AccessRule.company(.all([.employeeAvailabilityList, .schedulingList]))
}
