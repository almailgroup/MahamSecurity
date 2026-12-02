import Foundation
import MahamCore

/// The filters of the task list.
public struct TaskFilters: Sendable, Hashable {
    public var kind: TaskKind?
    public var site: SiteOption?
    public var employee: EmployeeOption?
    public var activity: TaskActivity?
    /// Only tasks with a completed day that waits for approval.
    public var pendingApprovalOnly: Bool
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?

    public init(
        kind: TaskKind? = nil,
        site: SiteOption? = nil,
        employee: EmployeeOption? = nil,
        activity: TaskActivity? = nil,
        pendingApprovalOnly: Bool = false,
        fromDate: String? = nil,
        toDate: String? = nil
    ) {
        self.kind = kind
        self.site = site
        self.employee = employee
        self.activity = activity
        self.pendingApprovalOnly = pendingApprovalOnly
        self.fromDate = fromDate
        self.toDate = toDate
    }
}

/// The task list's filter sheet while the user is still choosing. Nothing reaches the list
/// until "Apply".
public struct TaskFilterDraft: Sendable {
    public let sites: [SiteOption]
    public let employees: [EmployeeOption]
    /// The owner and company staff filter by site, unless the list was opened for one.
    public let showsSiteFilter: Bool
    /// Hidden while the list shows site supervisors' tasks.
    public let showsEmployeeFilter: Bool

    public var kind: TaskKind?
    public private(set) var site: SiteOption?
    public private(set) var employee: EmployeeOption?
    public var activity: TaskActivity?
    public var pendingApprovalOnly: Bool
    public var dates: DateRangeDraft

    public init(
        applied: TaskFilters,
        sites: [SiteOption],
        employees: [EmployeeOption],
        showsSiteFilter: Bool,
        showsEmployeeFilter: Bool,
        canClear: Bool,
        accountCreatedAt: Date?,
        clock: CompanyClock
    ) {
        self.sites = sites
        self.employees = employees
        self.showsSiteFilter = showsSiteFilter
        self.showsEmployeeFilter = showsEmployeeFilter
        kind = applied.kind
        site = applied.site
        employee = applied.employee
        activity = applied.activity
        pendingApprovalOnly = applied.pendingApprovalOnly
        let now = clock.now()
        // The first day is the account's creation; the last one five years ahead, as the
        // Flutter sheet allows.
        let latest = clock.calendar.date(byAdding: .year, value: 5, to: now) ?? now
        dates = DateRangeDraft(
            fromDay: applied.fromDate,
            toDay: applied.toDate,
            earliestDate: min(accountCreatedAt ?? now, now),
            latestDate: latest,
            canClear: canClear,
            clock: clock
        )
    }

    /// The employees on offer: those of the chosen site, or everyone.
    public var employeeChoices: [EmployeeOption] {
        guard let site else { return employees }
        return employees.filter { $0.siteID == site.id }
    }

    /// Choosing a site drops an employee who does not belong to it.
    public mutating func selectSite(_ site: SiteOption?) {
        self.site = site
        if let site, let employee, employee.siteID != site.id {
            self.employee = nil
        }
    }

    /// Choosing an employee also chooses their site, where sites can be chosen.
    public mutating func selectEmployee(_ employee: EmployeeOption?) {
        self.employee = employee
        guard let employee, showsSiteFilter, let own = sites.first(where: { $0.id == employee.siteID }) else { return }
        site = own
    }

    /// What "Apply" hands to the list.
    public var selection: TaskFilters {
        TaskFilters(
            kind: kind,
            site: showsSiteFilter ? site : nil,
            employee: showsEmployeeFilter ? employee : nil,
            activity: activity,
            pendingApprovalOnly: pendingApprovalOnly,
            fromDate: dates.fromDay,
            toDate: dates.toDay
        )
    }
}

/// The filters of a site supervisor's own task days ("Site" on the task list).
public struct AssignedTaskFilters: Sendable, Hashable {
    public var kind: TaskKind?
    public var status: TaskDayStatus?
    public var pendingApprovalOnly: Bool
    public var fromDate: String?
    public var toDate: String?

    public init(
        kind: TaskKind? = nil,
        status: TaskDayStatus? = nil,
        pendingApprovalOnly: Bool = false,
        fromDate: String? = nil,
        toDate: String? = nil
    ) {
        self.kind = kind
        self.status = status
        self.pendingApprovalOnly = pendingApprovalOnly
        self.fromDate = fromDate
        self.toDate = toDate
    }

    public var isApplied: Bool {
        kind != nil || status != nil || pendingApprovalOnly || fromDate != nil || toDate != nil
    }

    var query: AssignedTaskQuery {
        AssignedTaskQuery(
            kind: kind,
            status: status,
            pendingApprovalOnly: pendingApprovalOnly,
            fromDate: fromDate,
            toDate: toDate
        )
    }

    /// The status choices after "All".
    public static let statuses: [TaskDayStatus] = [.pending, .inProgress, .completed, .canceled, .rescheduled]
}

/// The site supervisor's own-days filter sheet while the user is still choosing.
public struct AssignedTaskFilterDraft: Sendable {
    public var kind: TaskKind?
    public var status: TaskDayStatus?
    public var pendingApprovalOnly: Bool
    public var dates: DateRangeDraft

    public init(applied: AssignedTaskFilters, accountCreatedAt: Date?, clock: CompanyClock) {
        kind = applied.kind
        status = applied.status
        pendingApprovalOnly = applied.pendingApprovalOnly
        let now = clock.now()
        dates = DateRangeDraft(
            fromDay: applied.fromDate,
            toDay: applied.toDate,
            earliestDate: min(accountCreatedAt ?? now, now),
            latestDate: now,
            canClear: applied.isApplied,
            clock: clock
        )
    }

    public var selection: AssignedTaskFilters {
        AssignedTaskFilters(
            kind: kind,
            status: status,
            pendingApprovalOnly: pendingApprovalOnly,
            fromDate: dates.fromDay,
            toDate: dates.toDay
        )
    }
}

/// The filters of one task's day list.
public struct TaskDayFilters: Sendable, Hashable {
    public var status: TaskDayStatusFilter?
    public var approval: TaskApproval?
    public var fromDate: String?
    public var toDate: String?

    public init(
        status: TaskDayStatusFilter? = nil,
        approval: TaskApproval? = nil,
        fromDate: String? = nil,
        toDate: String? = nil
    ) {
        self.status = status
        self.approval = approval
        self.fromDate = fromDate
        self.toDate = toDate
    }

    public var isApplied: Bool {
        status != nil || approval != nil || fromDate != nil || toDate != nil
    }

    /// The status choices after "All", "Incomplete" last.
    public static let statuses: [TaskDayStatusFilter] = [
        .status(.pending), .status(.inProgress), .status(.completed), .status(.canceled), .status(.rescheduled),
        .incomplete,
    ]

    public static let approvals: [TaskApproval] = [.pending, .approved]
}

public extension TaskDayStatusFilter {
    var title: LKey {
        switch self {
        case .status(let status): return status.title
        case .incomplete: return .incomplete
        }
    }
}

/// One task's day-list filter sheet while the user is still choosing.
public struct TaskDayFilterDraft: Sendable {
    public var status: TaskDayStatusFilter?
    public var approval: TaskApproval?
    public var dates: DateRangeDraft

    public init(applied: TaskDayFilters, clock: CompanyClock) {
        status = applied.status
        approval = applied.approval
        let now = clock.now()
        // The Flutter sheet starts its calendar in the year 2000.
        let earliest = clock.calendar.date(from: DateComponents(year: 2000, month: 1, day: 1)) ?? now
        dates = DateRangeDraft(
            fromDay: applied.fromDate,
            toDay: applied.toDate,
            earliestDate: earliest,
            latestDate: now,
            canClear: applied.isApplied,
            clock: clock
        )
    }

    public var selection: TaskDayFilters {
        TaskDayFilters(status: status, approval: approval, fromDate: dates.fromDay, toDate: dates.toDay)
    }
}
