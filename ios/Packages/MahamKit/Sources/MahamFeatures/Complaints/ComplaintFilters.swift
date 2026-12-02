import Foundation
import MahamCore

/// The filters of the complaint list: a status, a site and a range of days.
public struct ComplaintFilters: Sendable, Hashable {
    public var status: ComplaintStatus?
    public var site: SiteOption?
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?

    public init(status: ComplaintStatus? = nil, site: SiteOption? = nil, fromDate: String? = nil, toDate: String? = nil) {
        self.status = status
        self.site = site
        self.fromDate = fromDate
        self.toDate = toDate
    }
}

/// The complaint filter sheet while the user is still choosing (Flutter
/// `filterComplainDialog`). Nothing reaches the list until "Apply".
public struct ComplaintFilterDraft: Sendable {
    public let sites: [SiteOption]
    /// The owner and company staff choose a site on the site management list, unless the
    /// list was opened for one.
    public let showsSiteFilter: Bool
    public let statusChoices: [ComplaintStatus] = ComplaintStatus.allCases

    public var status: ComplaintStatus?
    public private(set) var site: SiteOption?
    public var dates: DateRangeDraft

    /// The days offered run from the first of January five years back to today.
    public init(applied: ComplaintFilters, sites: [SiteOption], showsSiteFilter: Bool, canClear: Bool, clock: CompanyClock) {
        self.sites = sites
        self.showsSiteFilter = showsSiteFilter
        status = applied.status
        site = applied.site
        dates = DateRangeDraft(
            fromDay: applied.fromDate,
            toDay: applied.toDate,
            earliestDate: FilterDays.firstOfYear(yearsBack: 5, clock: clock),
            latestDate: clock.now(),
            canClear: canClear,
            clock: clock
        )
    }

    public mutating func selectSite(_ site: SiteOption?) {
        guard showsSiteFilter else { return }
        self.site = site
    }

    /// What "Apply" hands to the list. A site the sheet does not show stays as it was.
    public var selection: ComplaintFilters {
        ComplaintFilters(status: status, site: site, fromDate: dates.fromDay, toDate: dates.toDay)
    }
}

/// The first day a filter's date fields offer.
enum FilterDays {
    /// The first of January of the year that lies `yearsBack` before this one, as Dart's
    /// `DateTime(now.year - n)` gives it.
    static func firstOfYear(yearsBack: Int, clock: CompanyClock) -> Date {
        let now = clock.now()
        let year = clock.calendar.component(.year, from: now) - yearsBack
        return clock.calendar.date(from: DateComponents(year: year, month: 1, day: 1)) ?? now
    }
}
