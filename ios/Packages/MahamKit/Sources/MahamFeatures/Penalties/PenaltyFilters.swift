import Foundation
import MahamCore

/// The filters of the penalty list (Flutter `showPenaltyFilterDialog`): the status, the
/// days, and for the company side a site and a site supervisor.
public struct PenaltyFilters: Sendable, Hashable {
    public var status: PenaltyStatus?
    public var fromDate: String?
    public var toDate: String?
    public var site: SiteOption?
    public var siteSupervisor: PenaltyPerson?

    public init(
        status: PenaltyStatus? = nil,
        fromDate: String? = nil,
        toDate: String? = nil,
        site: SiteOption? = nil,
        siteSupervisor: PenaltyPerson? = nil
    ) {
        self.status = status
        self.fromDate = fromDate
        self.toDate = toDate
        self.site = site
        self.siteSupervisor = siteSupervisor
    }

    public var isApplied: Bool {
        status != nil || fromDate != nil || toDate != nil || site != nil || siteSupervisor != nil
    }

    /// "All" first, then the four statuses.
    public static let statuses: [PenaltyStatus] = [.pending, .approved, .rejected, .revoked]
}

/// The penalty filter sheet while the user is still choosing.
public struct PenaltyFilterDraft: Sendable {
    public var status: PenaltyStatus?
    public var dates: DateRangeDraft
    public private(set) var site: SiteOption?
    public private(set) var siteSupervisor: PenaltyPerson?
    public let showsSiteFilters: Bool
    public let showsSiteSupervisorFilter: Bool

    public init(applied: PenaltyFilters, showsSiteFilters: Bool, showsSiteSupervisorFilter: Bool, canClear: Bool, clock: CompanyClock) {
        status = applied.status
        site = applied.site
        siteSupervisor = showsSiteSupervisorFilter ? applied.siteSupervisor : nil
        self.showsSiteFilters = showsSiteFilters
        self.showsSiteSupervisorFilter = showsSiteFilters && showsSiteSupervisorFilter
        let now = clock.now()
        // The Flutter sheet goes back to the start of the year before last.
        let year = clock.calendar.component(.year, from: now) - 2
        let earliest = clock.calendar.date(from: DateComponents(year: year, month: 1, day: 1)) ?? now
        dates = DateRangeDraft(
            fromDay: applied.fromDate,
            toDay: applied.toDate,
            earliestDate: earliest,
            latestDate: now,
            canClear: canClear,
            clock: clock
        )
    }

    /// A new site drops a site supervisor chosen for another one.
    public mutating func selectSite(_ site: SiteOption?) {
        if site?.id != self.site?.id {
            siteSupervisor = nil
        }
        self.site = site
    }

    public mutating func selectSiteSupervisor(_ person: PenaltyPerson?) {
        siteSupervisor = person
    }

    public var selection: PenaltyFilters {
        PenaltyFilters(
            status: status,
            fromDate: dates.fromDay,
            toDate: dates.toDay,
            site: showsSiteFilters ? site : nil,
            siteSupervisor: showsSiteSupervisorFilter ? siteSupervisor : nil
        )
    }
}

public extension PenaltyStatus {
    var title: LKey { PenaltyText.status(rawValue).title }
}

/// The site shown in a field: its name, or its name with its email when it has none.
public extension SiteOption {
    var shortLabel: String {
        PenaltyText.filled(name) ?? label
    }
}
