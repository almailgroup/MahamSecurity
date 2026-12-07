import Foundation
import Observation
import MahamCore

/// Who may do what with schedules. The server checks the same keys (`schedulingRouter`):
/// every call needs `scheduling_list`; adding needs `scheduling_add`; changing, changing a
/// period and cancelling need `scheduling_update`; deleting needs `scheduling_delete`. A
/// site supervisor sees the employees' schedules at their sites and changes nothing.
public enum ScheduleRules {
    public static let list = AccessRule.managers(.key(.schedulingList))
    /// The add button needs the list key as well, as in the Flutter list.
    public static let add = AccessRule.company(.all([.schedulingList, .schedulingAdd]))
    /// The form itself (Flutter `PermissionGuard`).
    public static let addForm = AccessRule.company(.key(.schedulingAdd))
    public static let update = AccessRule.company(.key(.schedulingUpdate))
    public static let delete = AccessRule.company(.key(.schedulingDelete))

    /// The form's dates reach this far, as the Flutter date pickers do.
    public nonisolated static let latestDay = "2100-01-01"

    /// The first day a schedule's period can still be changed from: today, or tomorrow once
    /// today's shift has started, and never before the schedule itself starts (Flutter
    /// `changePeriodMinYmd`). Days are `yyyy-MM-dd` in the company's time zone.
    /// - Parameter now: the time of day in the company's time zone.
    public nonisolated static func earliestChangeDay(
        today: String,
        tomorrow: String,
        scheduleFrom: String?,
        shiftStart: String?,
        now: ShiftTime
    ) -> String {
        var earliest = today
        if let scheduleFrom, scheduleFrom <= today {
            // A schedule without a start time counts as started.
            let start = ShiftTime(text: shiftStart)
            if start.map({ now >= $0 }) ?? true {
                earliest = tomorrow
            }
        }
        if let scheduleFrom, scheduleFrom > earliest {
            earliest = scheduleFrom
        }
        return earliest
    }
}

/// Tells the schedule list that schedules changed on a screen above it.
@MainActor
@Observable
public final class ScheduleChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}

/// What the schedule form is opened for.
public enum ScheduleFormArguments: Sendable, Hashable {
    case add
    case edit(CompanySchedule)

    public var isEditing: Bool {
        if case .edit = self { return true }
        return false
    }
}

/// The two kinds of people a schedule is for, as the forms name them.
public extension Workforce {
    var personTitle: LKey {
        self == .siteSupervisors ? .siteSupervisor : .employee
    }

    var tabTitle: LKey {
        self == .siteSupervisors ? .siteSupervisors : .employees
    }

    var personHint: LKey {
        self == .siteSupervisors ? .selectSiteSupervisor : .selectEmployee
    }
}

/// A person a schedule can be for: an employee, or a site supervisor with their sites.
public struct SchedulePerson: Sendable, Hashable, Identifiable {
    public let id: String
    public let label: String
    /// The employee's site, or the supervisor's sites in their order.
    public let siteIDs: [String]
    public let isActive: Bool

    public init(id: String, label: String, siteIDs: [String], isActive: Bool) {
        self.id = id
        self.label = label
        self.siteIDs = siteIDs
        self.isActive = isActive
    }

    init(employee: EmployeeOption) {
        self.init(
            id: employee.id,
            label: employee.label,
            siteIDs: employee.siteID.map { [$0] } ?? [],
            isActive: employee.isActiveEmployee
        )
    }

    init(supervisor: SiteSupervisor) {
        self.init(
            id: supervisor.id,
            label: SiteSupervisorOption(id: supervisor.id, name: supervisor.name, email: supervisor.email).label,
            siteIDs: supervisor.sites.map(\.id),
            isActive: supervisor.isActiveStatus
        )
    }
}

/// A row of one of the schedule screens' pickers: an id and the words shown for it.
public struct ScheduleChoice: Sendable, Hashable, Identifiable {
    public let id: String
    public let label: String
}

/// The lists the schedule screens choose from, read once by each screen.
struct ScheduleDirectory {
    var sites: [EmployeeSiteOption] = []
    var employees: [SchedulePerson] = []
    var supervisors: [SchedulePerson] = []

    var activeSites: [EmployeeSiteOption] { sites.filter(\.isActiveSite) }

    func people(_ workforce: Workforce) -> [SchedulePerson] {
        workforce == .siteSupervisors ? supervisors : employees
    }

    func siteLabel(_ id: String?) -> String? {
        guard let id else { return nil }
        return EmployeeText.filled(sites.first { $0.id == id }?.label)
    }

    /// Reads the three lists side by side. The supervisors are the active ones with their
    /// sites (page 0 asks for the whole list).
    static func load(
        employees: any EmployeeRepository,
        directory: any DirectoryRepository,
        supervisors: any SiteSupervisorRepository,
        includesSupervisors: Bool
    ) async throws -> ScheduleDirectory {
        async let sites = employees.sites()
        async let people = directory.employees()
        var result = ScheduleDirectory()
        if includesSupervisors {
            let page = try await supervisors.supervisors(SiteSupervisorQuery(activeStatus: 1), page: 0, limit: 10)
            result.supervisors = page.supervisors.map(SchedulePerson.init(supervisor:))
        }
        result.sites = try await sites
        result.employees = try await people.map { SchedulePerson(employee: $0) }
        return result
    }
}

/// The day of a moment as the company's calendar has it, and back.
enum ScheduleDay {
    static func text(_ date: Date?, clock: CompanyClock) -> String? {
        date.map(clock.dayText)
    }

    static func date(_ day: String?, clock: CompanyClock) -> Date? {
        guard let day else { return nil }
        return DateRangeDraft.date(fromDay: day, clock: clock)
    }

    static func tomorrow(clock: CompanyClock) -> String {
        let now = clock.now()
        return clock.dayText(clock.calendar.date(byAdding: .day, value: 1, to: now) ?? now)
    }

    /// The time of day now, in the company's zone.
    static func timeNow(clock: CompanyClock) -> ShiftTime {
        let parts = clock.calendar.dateComponents([.hour, .minute], from: clock.now())
        return ShiftTime(hour: parts.hour ?? 0, minute: parts.minute ?? 0) ?? ShiftTime(pickerDate: clock.now())
    }
}
