import Foundation
import MahamCore

/// The filters of the visitor list: a site, an employee and a range of days.
public struct VisitorFilters: Sendable, Hashable {
    public var site: SiteOption?
    public var employee: EmployeeOption?
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?

    public init(site: SiteOption? = nil, employee: EmployeeOption? = nil, fromDate: String? = nil, toDate: String? = nil) {
        self.site = site
        self.employee = employee
        self.fromDate = fromDate
        self.toDate = toDate
    }
}

/// The visitor filter sheet while the user is still choosing (Flutter
/// `FilterVisitorDialog`). Nothing reaches the list until "Apply".
public struct VisitorFilterDraft: Sendable {
    public let sites: [SiteOption]
    public let employees: [EmployeeOption]
    /// The owner and company staff choose a site, unless the list was opened for one.
    public let showsSiteFilter: Bool
    /// A guard's own list filters by days only.
    public let showsEmployeeFilter: Bool

    public private(set) var site: SiteOption?
    public private(set) var employee: EmployeeOption?
    public var dates: DateRangeDraft

    /// The days offered run from five years back to today.
    public init(
        applied: VisitorFilters,
        sites: [SiteOption],
        employees: [EmployeeOption],
        showsSiteFilter: Bool,
        showsEmployeeFilter: Bool,
        canClear: Bool,
        clock: CompanyClock
    ) {
        self.sites = sites
        self.employees = employees
        self.showsSiteFilter = showsSiteFilter
        self.showsEmployeeFilter = showsEmployeeFilter
        site = applied.site
        employee = applied.employee
        let now = clock.now()
        let earliest = clock.calendar.date(byAdding: .year, value: -5, to: now) ?? now
        dates = DateRangeDraft(
            fromDay: applied.fromDate,
            toDay: applied.toDate,
            earliestDate: earliest,
            latestDate: now,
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
        guard showsSiteFilter else { return }
        self.site = site
        if let site, let employee, employee.siteID != site.id {
            self.employee = nil
        }
    }

    /// Choosing an employee also chooses their site, where sites can be chosen.
    public mutating func selectEmployee(_ employee: EmployeeOption?) {
        guard showsEmployeeFilter else { return }
        self.employee = employee
        guard let employee, showsSiteFilter, let own = sites.first(where: { $0.id == employee.siteID }) else { return }
        site = own
    }

    /// What "Apply" hands to the list. A site the sheet does not show stays as it was.
    public var selection: VisitorFilters {
        VisitorFilters(
            site: site,
            employee: showsEmployeeFilter ? employee : nil,
            fromDate: dates.fromDay,
            toDate: dates.toDay
        )
    }
}
