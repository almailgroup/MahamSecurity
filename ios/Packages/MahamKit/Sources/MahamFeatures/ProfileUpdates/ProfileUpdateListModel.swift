import Foundation
import Observation
import MahamCore

/// One request in the list.
public struct ProfileUpdateEntry: Sendable, Hashable, Identifiable {
    public let id: String
    public var request: ProfileUpdateRequest

    public init(id: String, request: ProfileUpdateRequest) {
        self.id = id
        self.request = request
    }
}

/// The filters of the request list: the company's step, the site's step, a site and a range
/// of days.
public struct ProfileUpdateFilters: Sendable, Hashable {
    public var companyStatus: Int?
    public var siteStatus: Int?
    public var site: SiteOption?
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?

    public init(companyStatus: Int? = nil, siteStatus: Int? = nil, site: SiteOption? = nil, fromDate: String? = nil, toDate: String? = nil) {
        self.companyStatus = companyStatus
        self.siteStatus = siteStatus
        self.site = site
        self.fromDate = fromDate
        self.toDate = toDate
    }

    public var isApplied: Bool {
        companyStatus != nil || siteStatus != nil || site != nil || fromDate != nil || toDate != nil
    }

    /// The requests that wait for the viewer's own step: the site's for a site supervisor,
    /// the company's for everyone else.
    public static func pending(for viewer: AccountType) -> ProfileUpdateFilters {
        viewer == .siteSupervisor
            ? ProfileUpdateFilters(siteStatus: ProfileUpdateRequest.pendingStatus)
            : ProfileUpdateFilters(companyStatus: ProfileUpdateRequest.pendingStatus)
    }
}

/// The filter sheet while the user is still choosing (Flutter `showRequestsFilterDialog`).
/// Nothing reaches the list until "Apply".
public struct ProfileUpdateFilterDraft: Sendable {
    /// The company's step: pending, approved or rejected.
    public static let companyStatuses: [Int] = [
        ProfileUpdateRequest.pendingStatus, ProfileUpdateRequest.approvedStatus, ProfileUpdateRequest.rejectedStatus,
    ]
    /// The site's step: the company only sees requests the site approved or escalated.
    public static let siteStatuses: [Int] = [ProfileUpdateRequest.approvedStatus, ProfileUpdateRequest.escalatedStatus]

    public let sites: [SiteOption]
    /// The owner and company staff can choose a site.
    public let showsSiteFilter: Bool

    public var companyStatus: Int?
    public var siteStatus: Int?
    public private(set) var site: SiteOption?
    public var dates: DateRangeDraft

    /// The days offered run from the first of January five years back to today.
    public init(applied: ProfileUpdateFilters, sites: [SiteOption], showsSiteFilter: Bool, canClear: Bool, clock: CompanyClock) {
        self.sites = sites
        self.showsSiteFilter = showsSiteFilter
        companyStatus = applied.companyStatus
        siteStatus = applied.siteStatus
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

    public static func companyTitle(_ status: Int) -> LKey {
        ProfileUpdateStepStatus.company(status).title
    }

    public static func siteTitle(_ status: Int) -> LKey {
        ProfileUpdateStepStatus.site(status).title
    }

    /// What "Apply" hands to the list.
    public var selection: ProfileUpdateFilters {
        ProfileUpdateFilters(
            companyStatus: companyStatus,
            siteStatus: siteStatus,
            site: site,
            fromDate: dates.fromDay,
            toDate: dates.toDay
        )
    }
}

/// "Profile Update Requests": the employees' requests to change their profile that the
/// signed-in user reviews. The company sees the ones its site supervisors passed on; a
/// site supervisor the ones of their sites.
@MainActor
@Observable
public final class ProfileUpdateListModel {
    public let list: PagedList<ProfileUpdateEntry>
    public private(set) var filters = ProfileUpdateFilters()
    public private(set) var sites: [SiteOption] = []

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let directory: any DirectoryRepository
    @ObservationIgnored private let changes: ProfileUpdateChangeLog
    /// Opened from a count: the general list's remembered filters are left alone.
    @ObservationIgnored private let opensOnPending: Bool
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<ProfileUpdateQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private var seenRevision: Int
    @ObservationIgnored private var hasStarted = false

    public init(
        session: SessionStore,
        navigation: NavigationState,
        requests: any ProfileUpdateRepository,
        directory: any DirectoryRepository,
        changes: ProfileUpdateChangeLog,
        opensOnPending: Bool = false,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.directory = directory
        self.changes = changes
        self.opensOnPending = opensOnPending
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
        let criteria = SharedValue(ProfileUpdateQuery())
        // Opened from a count, the list shows the requests that wait for the viewer's step.
        let remembered = opensOnPending
            ? ProfileUpdateFilters.pending(for: session.accountType)
            : session.filterMemory.recall(ProfileUpdateFilters.self, in: ProfileUpdateListModel.self) ?? ProfileUpdateFilters()
        Self.copy(remembered, into: criteria)
        self.filters = remembered
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep)
        self.list = PagedList<ProfileUpdateEntry> { page, limit in
            let answer = try await requests.requests(criteria.current, page: page, limit: limit)
            let entries = answer.requests.enumerated().map { index, request in
                ProfileUpdateEntry(id: request.id ?? "page-\(page)-\(index)", request: request)
            }
            return Page(items: entries, total: answer.total)
        }
    }

    public var canView: Bool { ProfileUpdateAccess.canView(session.access) }

    /// The owner and company staff can filter by site.
    public var showsSiteFilter: Bool {
        session.accountType == .company || session.accountType == .companyRole
    }

    public var isFilterApplied: Bool { filters.isApplied }

    // MARK: Loading

    /// The first load, and for the company the sites of the filter.
    public func start() async {
        guard canView, !hasStarted else { return }
        hasStarted = true
        async let loaded: Void = list.loadIfNeeded()
        if showsSiteFilter {
            // Without the sites the filter offers none, as in the Flutter sheet.
            sites = (try? await directory.sites()) ?? []
        }
        await loaded
    }

    /// Call when the screen comes back to the front: an answered request reloads the list.
    public func reappeared() async {
        guard canView, changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        await list.refresh()
    }

    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        criteria.current.search = query
        await list.reload()
    }

    public func filterDraft() -> ProfileUpdateFilterDraft {
        ProfileUpdateFilterDraft(
            applied: filters,
            sites: sites,
            showsSiteFilter: showsSiteFilter,
            canClear: filters.isApplied,
            clock: session.companyClock(now: timekeeper.now)
        )
    }

    public func apply(_ filters: ProfileUpdateFilters) async {
        self.filters = filters
        if !opensOnPending {
            session.filterMemory.remember(filters, in: ProfileUpdateListModel.self, unfiltered: ProfileUpdateFilters())
        }
        Self.copy(filters, into: criteria)
        await list.reload()
    }

    private static func copy(_ filters: ProfileUpdateFilters, into criteria: SharedValue<ProfileUpdateQuery>) {
        criteria.current.companyStatus = filters.companyStatus
        criteria.current.siteStatus = filters.siteStatus
        criteria.current.siteID = filters.site?.id
        criteria.current.fromDate = filters.fromDate
        criteria.current.toDate = filters.toDate
    }

    public func clearFilters() async {
        await apply(ProfileUpdateFilters())
    }

    /// The viewer's step status the list is narrowed to, said above the list with its "Clear".
    public var statusFilterTitle: LKey? {
        if session.accountType == .siteSupervisor {
            return filters.siteStatus.map(ProfileUpdateFilterDraft.siteTitle)
        }
        return filters.companyStatus.map(ProfileUpdateFilterDraft.companyTitle)
    }

    // MARK: Rows

    public func card(for entry: ProfileUpdateEntry) -> ProfileUpdateCard {
        ProfileUpdateCard(request: entry.request)
    }

    public func open(_ entry: ProfileUpdateEntry) {
        navigation.push(.profileUpdateRequest(entry.request))
    }
}
