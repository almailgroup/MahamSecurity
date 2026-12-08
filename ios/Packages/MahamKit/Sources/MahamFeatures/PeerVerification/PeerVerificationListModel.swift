import Foundation
import Observation
import MahamCore

/// The filters of the reviewers' list: the status, the site and a range of days.
public struct PeerVerificationFilters: Sendable, Hashable {
    public var status: PeerVerificationStatus?
    public var siteID: String?
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?

    public init(status: PeerVerificationStatus? = nil, siteID: String? = nil, fromDate: String? = nil, toDate: String? = nil) {
        self.status = status
        self.siteID = siteID
        self.fromDate = fromDate
        self.toDate = toDate
    }

    public var isApplied: Bool {
        status != nil || !(siteID ?? "").isEmpty || fromDate != nil || toDate != nil
    }
}

/// The filter sheet while the user is still choosing. Nothing reaches the list until
/// "Apply".
public struct PeerVerificationFilterDraft: Sendable {
    public var status: PeerVerificationStatus?
    public var siteID: String?
    public var dates: DateRangeDraft
    public let sites: [SiteOption]
    public let showsSiteFilter: Bool

    /// Days run from the start of the year before last up to today, as in the Flutter sheet.
    init(applied: PeerVerificationFilters, sites: [SiteOption], showsSiteFilter: Bool, clock: CompanyClock) {
        status = applied.status
        siteID = applied.siteID
        self.sites = sites
        self.showsSiteFilter = showsSiteFilter
        let now = clock.now()
        let year = clock.calendar.component(.year, from: now) - 2
        let earliest = clock.calendar.date(from: DateComponents(year: year, month: 1, day: 1)) ?? now
        dates = DateRangeDraft(
            fromDay: applied.fromDate,
            toDay: applied.toDate,
            earliestDate: earliest,
            latestDate: now,
            canClear: applied.isApplied,
            clock: clock
        )
    }

    public var selection: PeerVerificationFilters {
        PeerVerificationFilters(
            status: status,
            siteID: showsSiteFilter ? siteID : nil,
            fromDate: dates.fromDay,
            toDate: dates.toDay
        )
    }

    public static let statuses: [PeerVerificationStatus] = PeerVerificationStatus.filterChoices
}

/// "Peer Verification" for the owner, staff and site supervisors (Flutter
/// `PeerVerificationListScreen`): the checks of the company or of the supervisor's sites, to
/// search and filter; a check opens in full, and a new one can be assigned.
@MainActor
@Observable
public final class PeerVerificationListModel {
    public let list: PagedList<PeerVerification>
    public private(set) var filters = PeerVerificationFilters()
    /// The sites of the filter, for the owner and staff.
    public private(set) var sites: [SiteOption] = []

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let peers: any PeerVerificationRepository
    @ObservationIgnored private let changes: PeerVerificationChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<PeerVerificationQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private var seenRevision: Int
    @ObservationIgnored private var hasLoadedSites = false

    public init(
        session: SessionStore,
        navigation: NavigationState,
        peers: any PeerVerificationRepository,
        changes: PeerVerificationChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.peers = peers
        self.changes = changes
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
        let remembered = session.filterMemory.recall(PeerVerificationFilters.self, in: PeerVerificationListModel.self)
            ?? PeerVerificationFilters()
        let criteria = SharedValue(PeerVerificationQuery(
            status: remembered.status,
            siteID: remembered.siteID,
            fromDate: remembered.fromDate,
            toDate: remembered.toDate
        ))
        self.filters = remembered
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep)
        self.list = PagedList<PeerVerification> { page, limit in
            let answer = try await peers.peerVerifications(criteria.current, page: page, limit: limit)
            return Page(items: answer.records, total: answer.total)
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    public var canView: Bool { session.access.allows(PeerVerificationRules.list) }

    public var canAssign: Bool { session.access.allows(PeerVerificationRules.assign) }

    public var showsSiteFilter: Bool { PeerVerificationRules.showsSiteFilter(session.accountType) }

    public var isFilterApplied: Bool { filters.isApplied }

    // MARK: Loading

    /// A staff member's permissions are fetched again first, as the Flutter screen does.
    public func start() async {
        if session.accountType == .companyRole {
            await session.refreshPermissions()
        }
        guard canView else { return }
        async let sites: Void = loadSitesIfNeeded()
        async let rows: Void = list.loadIfNeeded()
        _ = await (sites, rows)
    }

    /// Call when the screen comes back to the front: a check closed or assigned above it
    /// makes the list load again.
    public func reappeared() async {
        guard canView, changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        await list.refresh()
    }

    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        criteria.current.search = query.isEmpty ? nil : query
        await list.reload()
    }

    /// The Flutter list keeps an empty site list when it cannot be fetched.
    private func loadSitesIfNeeded() async {
        guard showsSiteFilter, !hasLoadedSites else { return }
        hasLoadedSites = true
        sites = (try? await peers.filterSites()) ?? []
    }

    // MARK: Filters

    public func makeFilterDraft() -> PeerVerificationFilterDraft {
        PeerVerificationFilterDraft(applied: filters, sites: sites, showsSiteFilter: showsSiteFilter, clock: clock)
    }

    public func apply(_ draft: PeerVerificationFilterDraft) async {
        filters = draft.selection
        await reload()
    }

    /// "Clear filters" keeps the search that is on screen.
    public func clearFilters() async {
        filters = PeerVerificationFilters()
        await reload()
    }

    private func reload() async {
        session.filterMemory.remember(filters, in: PeerVerificationListModel.self, unfiltered: PeerVerificationFilters())
        criteria.current = PeerVerificationQuery(
            search: searchField.applied.isEmpty ? nil : searchField.applied,
            status: filters.status,
            siteID: filters.siteID,
            fromDate: filters.fromDate,
            toDate: filters.toDate
        )
        await list.reload()
    }

    // MARK: Rows

    public func card(for record: PeerVerification, languageCode: String) -> PeerVerificationCard {
        PeerVerificationCard(record: record, isAssignedToViewer: false, clock: clock, languageCode: languageCode)
    }

    public func open(_ record: PeerVerification) {
        navigation.push(.peerVerificationDetails(record))
    }

    public func add() {
        guard canAssign else { return }
        navigation.push(.peerVerificationAssign(.new))
    }
}

/// A guard's "Peer Verification" (Flutter `_AssignedPeerVerificationView`): the checks they
/// are asked to answer. A check opens the answer screen.
@MainActor
@Observable
public final class AssignedPeerVerificationsModel {
    public private(set) var phase: LoadPhase = .idle
    public private(set) var records: [PeerVerification] = []

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let peers: any PeerVerificationRepository
    @ObservationIgnored private let changes: PeerVerificationChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var seenRevision: Int

    public init(
        session: SessionStore,
        navigation: NavigationState,
        peers: any PeerVerificationRepository,
        changes: PeerVerificationChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.peers = peers
        self.changes = changes
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    public var isEmpty: Bool { phase == .loaded && records.isEmpty }

    public func loadIfNeeded() async {
        guard phase == .idle else { return }
        await load()
    }

    /// The first load and the retry show the loading state; pull to refresh keeps the rows.
    public func load() async {
        if records.isEmpty { phase = .loading }
        do {
            records = try await peers.assigned()
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                if phase != .loaded { phase = .idle }
                return
            }
            let failure = (error as? APIError) ?? .transport(String(describing: type(of: error)))
            if records.isEmpty {
                phase = .failed(failure.summary)
            }
        }
    }

    /// An answer sent from the screen above makes the list load again.
    public func reappeared() async {
        guard changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        await load()
    }

    public func card(for record: PeerVerification, languageCode: String) -> PeerVerificationCard {
        PeerVerificationCard(record: record, isAssignedToViewer: true, clock: clock, languageCode: languageCode)
    }

    public func open(_ record: PeerVerification) {
        navigation.push(.peerVerificationCapture(record))
    }
}
