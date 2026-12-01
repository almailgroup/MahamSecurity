import Foundation
import MahamCore

/// The filters applied to the employee attendance list.
public struct AttendanceFilters: Sendable, Hashable {
    public var site: SiteOption?
    public var employee: EmployeeOption?
    public var status: AttendanceListFilter?
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?

    public init(
        site: SiteOption? = nil,
        employee: EmployeeOption? = nil,
        status: AttendanceListFilter? = nil,
        fromDate: String? = nil,
        toDate: String? = nil
    ) {
        self.site = site
        self.employee = employee
        self.status = status
        self.fromDate = fromDate
        self.toDate = toDate
    }
}

public extension AttendanceListFilter {
    var title: LKey {
        switch self {
        case .onTime: return .onTimeGuards
        case .late: return .lateCheckins
        case .absent: return .attendanceApprovalAbsent
        case .leave: return .leave
        }
    }
}

/// The filter sheet while the user is still choosing. Nothing reaches the list until
/// "Apply".
public struct AttendanceFilterDraft: Sendable {
    public let sites: [SiteOption]
    public let employees: [EmployeeOption]
    /// A list opened for one site, and a site supervisor's list, offer no site choice.
    public let showsSiteFilter: Bool
    /// "Clear" is offered only while the list is filtered.
    public let canClear: Bool
    public let clock: CompanyClock
    /// The first day that can be chosen: the day the user's account was created.
    public let earliestDate: Date
    public let latestDate: Date

    public private(set) var site: SiteOption?
    public private(set) var employee: EmployeeOption?
    public var status: AttendanceListFilter?
    public private(set) var fromDate: Date?
    public private(set) var toDate: Date?

    public init(
        applied: AttendanceFilters,
        sites: [SiteOption],
        employees: [EmployeeOption],
        showsSiteFilter: Bool,
        canClear: Bool,
        accountCreatedAt: Date?,
        clock: CompanyClock
    ) {
        self.sites = sites
        self.employees = employees
        self.showsSiteFilter = showsSiteFilter
        self.canClear = canClear
        self.clock = clock
        let now = clock.now()
        latestDate = now
        let fallback = clock.calendar.date(byAdding: .year, value: -5, to: now) ?? now
        earliestDate = min(clock.calendar.startOfDay(for: accountCreatedAt ?? fallback), now)
        site = applied.site
        employee = applied.employee
        status = applied.status
        fromDate = applied.fromDate.flatMap { Self.date(fromDay: $0, clock: clock) }
        toDate = applied.toDate.flatMap { Self.date(fromDay: $0, clock: clock) }
    }

    // MARK: Site and employee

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
        guard let employee, showsSiteFilter,
              let own = sites.first(where: { $0.id == employee.siteID }), own != site
        else { return }
        site = own
    }

    // MARK: Dates

    /// "From" cannot be later than "To".
    public var fromRange: ClosedRange<Date> {
        earliestDate...max(earliestDate, toDate ?? latestDate)
    }

    /// "To" cannot be earlier than "From".
    public var toRange: ClosedRange<Date> {
        min(fromDate ?? earliestDate, latestDate)...latestDate
    }

    public mutating func setFromDate(_ date: Date?) {
        fromDate = date.map { clamp($0, to: fromRange) }
    }

    public mutating func setToDate(_ date: Date?) {
        toDate = date.map { clamp($0, to: toRange) }
    }

    private func clamp(_ date: Date, to range: ClosedRange<Date>) -> Date {
        min(max(date, range.lowerBound), range.upperBound)
    }

    /// `01-12-2026`, as the date fields show a day.
    public func displayText(_ date: Date?) -> String? {
        date.map { clock.text($0, pattern: "dd-MM-yyyy") }
    }

    private static func date(fromDay text: String, clock: CompanyClock) -> Date? {
        let parts = text.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return nil }
        return clock.calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
    }

    // MARK: Result

    /// What "Apply" hands to the list.
    public var selection: AttendanceFilters {
        AttendanceFilters(
            site: site,
            employee: employee,
            status: status,
            fromDate: fromDate.map(clock.dayText),
            toDate: toDate.map(clock.dayText)
        )
    }
}
