import Foundation
import MahamCore

/// The filters of the incident report list: the company status, a site, an employee and
/// a range of days.
public struct IncidentReportFilters: Sendable, Hashable {
    public var status: IncidentAction?
    public var site: SiteOption?
    public var employee: EmployeeOption?
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?

    public init(
        status: IncidentAction? = nil,
        site: SiteOption? = nil,
        employee: EmployeeOption? = nil,
        fromDate: String? = nil,
        toDate: String? = nil
    ) {
        self.status = status
        self.site = site
        self.employee = employee
        self.fromDate = fromDate
        self.toDate = toDate
    }
}

/// The incident report filter sheet while the user is still choosing (Flutter
/// `filterIncidentReportDialog`). Nothing reaches the list until "Apply".
public struct IncidentReportFilterDraft: Sendable {
    public let sites: [SiteOption]
    /// Only employees with a name and an email are offered, as in the Flutter sheet.
    public let employees: [EmployeeOption]
    public let showsSiteFilter: Bool
    public let showsEmployeeFilter: Bool
    public let statusChoices: [IncidentAction] = IncidentAction.allCases

    public var status: IncidentAction?
    public private(set) var site: SiteOption?
    public private(set) var employee: EmployeeOption?
    public var dates: DateRangeDraft

    /// The days offered run from the first of January two years back to today.
    public init(
        applied: IncidentReportFilters,
        sites: [SiteOption],
        employees: [EmployeeOption],
        showsSiteFilter: Bool,
        showsEmployeeFilter: Bool,
        canClear: Bool,
        clock: CompanyClock
    ) {
        self.sites = sites
        self.employees = employees.filter { employee in
            IncidentText.filled(employee.name) != nil && IncidentText.filled(employee.email) != nil
        }
        self.showsSiteFilter = showsSiteFilter
        self.showsEmployeeFilter = showsEmployeeFilter
        status = applied.status
        site = applied.site
        employee = applied.employee
        dates = DateRangeDraft(
            fromDay: applied.fromDate,
            toDay: applied.toDate,
            earliestDate: FilterDays.firstOfYear(yearsBack: 2, clock: clock),
            latestDate: clock.now(),
            canClear: canClear,
            clock: clock
        )
    }

    public mutating func selectSite(_ site: SiteOption?) {
        guard showsSiteFilter else { return }
        self.site = site
    }

    public mutating func selectEmployee(_ employee: EmployeeOption?) {
        guard showsEmployeeFilter else { return }
        self.employee = employee
    }

    /// What "Apply" hands to the list. A site or an employee the sheet does not show stays
    /// as it was.
    public var selection: IncidentReportFilters {
        IncidentReportFilters(status: status, site: site, employee: employee, fromDate: dates.fromDay, toDate: dates.toDay)
    }
}
