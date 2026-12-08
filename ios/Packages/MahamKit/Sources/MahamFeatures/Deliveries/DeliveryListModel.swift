import Foundation
import Observation
import MahamCore

/// The filters of the delivery list.
public struct DeliveryFilters: Sendable, Hashable {
    public var status: DeliveryStatus?
    public var typeID: String?
    public var siteID: String?
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?

    public init(status: DeliveryStatus? = nil, typeID: String? = nil, siteID: String? = nil, fromDate: String? = nil, toDate: String? = nil) {
        self.status = status
        self.typeID = typeID
        self.siteID = siteID
        self.fromDate = fromDate
        self.toDate = toDate
    }

    public var isApplied: Bool {
        status != nil || typeID != nil || siteID != nil || fromDate != nil || toDate != nil
    }
}

/// The delivery filter sheet while the user is still choosing (Flutter
/// `DeliveryFilterSheet`). Nothing reaches the list until "Apply".
public struct DeliveryFilterDraft: Sendable {
    public let types: [DeliveryType]
    public let sites: [SiteOption]
    public let showsSiteFilter: Bool
    public let languageCode: String
    public var status: DeliveryStatus?
    public var typeID: String?
    public var siteID: String?
    public var dates: DateRangeDraft

    /// The days offered run from the start of the year five years back to the start of
    /// the year after next, as the Flutter sheet allows.
    public init(
        applied: DeliveryFilters,
        types: [DeliveryType],
        sites: [SiteOption],
        showsSiteFilter: Bool,
        languageCode: String,
        clock: CompanyClock
    ) {
        self.types = types
        self.sites = sites
        self.showsSiteFilter = showsSiteFilter
        self.languageCode = languageCode
        status = applied.status
        typeID = applied.typeID
        siteID = applied.siteID
        let now = clock.now()
        let year = clock.calendar.component(.year, from: now)
        let earliest = clock.calendar.date(from: DateComponents(year: year - 5, month: 1, day: 1)) ?? now
        let latest = clock.calendar.date(from: DateComponents(year: year + 2, month: 1, day: 1)) ?? now
        dates = DateRangeDraft(
            fromDay: applied.fromDate,
            toDay: applied.toDate,
            earliestDate: earliest,
            latestDate: latest,
            canClear: applied.isApplied,
            clock: clock
        )
    }

    public static let statuses: [DeliveryStatus] = DeliveryStatus.allCases

    public func typeTitle(_ id: String) -> String {
        types.first { $0.id == id }?.title(for: languageCode) ?? ""
    }

    public func siteTitle(_ id: String) -> String {
        sites.first { $0.id == id }?.name ?? ""
    }

    public var selection: DeliveryFilters {
        DeliveryFilters(
            status: status,
            typeID: typeID,
            siteID: showsSiteFilter ? siteID : nil,
            fromDate: dates.fromDay,
            toDate: dates.toDay
        )
    }
}

/// "Delivery" (Flutter `DeliveryListScreen`): the deliveries of the sites the user may see,
/// newest first, searched by comment and filtered. A guard reports a parcel that arrived
/// from here; everyone else reads.
@MainActor
@Observable
public final class DeliveryListModel {
    public let list: PagedList<Delivery>
    public private(set) var filters = DeliveryFilters()
    /// True while the filter sheet's choices are fetched.
    public private(set) var isPreparingFilter = false

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let deliveries: any DeliveryRepository
    @ObservationIgnored private let changes: DeliveryChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<DeliveryQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private var seenRevision: Int
    @ObservationIgnored private var hasOpenedDelivery = false

    public init(
        session: SessionStore,
        navigation: NavigationState,
        deliveries: any DeliveryRepository,
        changes: DeliveryChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.deliveries = deliveries
        self.changes = changes
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
        let remembered = session.filterMemory.recall(DeliveryFilters.self, in: DeliveryListModel.self) ?? DeliveryFilters()
        let criteria = SharedValue(DeliveryQuery(
            status: remembered.status,
            typeID: remembered.typeID,
            siteID: remembered.siteID,
            fromDate: remembered.fromDate,
            toDate: remembered.toDate
        ))
        self.filters = remembered
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep)
        self.list = PagedList<Delivery> { page, limit in
            let answer = try await deliveries.deliveries(criteria.current, page: page, limit: limit)
            return Page(items: answer.deliveries, total: answer.total)
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    // MARK: Who sees what

    /// A staff member needs `delivery_list`.
    public var canView: Bool {
        session.access.allows(AccessRule(
            accountTypes: [.company, .companyRole, .siteSupervisor, .guard],
            requirement: .key(.deliveryList)
        ))
    }

    /// A staff member needs `delivery_view` to open a delivery.
    public var canOpenDetails: Bool { canView && session.access.allows(.key(.deliveryView)) }

    /// A guard reports a parcel that has arrived.
    public var canReport: Bool { session.accountType == .guard }

    /// The owner, company staff and site supervisors filter by site.
    public var showsSiteFilter: Bool {
        [.company, .companyRole, .siteSupervisor].contains(session.accountType)
    }

    public var isFilterApplied: Bool { filters.isApplied }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    /// Call when the screen comes back to the front: after a delivery was opened or one
    /// was reported, the list is fetched again with its rows kept on screen.
    public func reappeared() async {
        guard canView else { return }
        guard hasOpenedDelivery || changes.revision != seenRevision else { return }
        hasOpenedDelivery = false
        seenRevision = changes.revision
        await list.refresh()
    }

    /// After a guard reported a parcel on the sheet.
    public func reported() async {
        await list.refresh()
    }

    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        criteria.current.search = query.isEmpty ? nil : query
        await list.reload()
    }

    private func reload() async {
        session.filterMemory.remember(filters, in: DeliveryListModel.self, unfiltered: DeliveryFilters())
        let search = searchField.applied
        criteria.current = DeliveryQuery(
            search: search.isEmpty ? nil : search,
            status: filters.status,
            typeID: filters.typeID,
            siteID: filters.siteID,
            fromDate: filters.fromDate,
            toDate: filters.toDate
        )
        await list.reload()
    }

    // MARK: Filters

    /// The sheet's choices are fetched each time it opens, as in the Flutter app: the
    /// active types and, where sites are chosen, the active sites. A list that cannot be
    /// fetched is offered empty.
    public func makeFilterDraft(languageCode: String) async -> DeliveryFilterDraft {
        isPreparingFilter = true
        defer { isPreparingFilter = false }
        let types = (try? await deliveries.activeDeliveryTypes()) ?? []
        var sites: [SiteOption] = []
        if showsSiteFilter {
            sites = (try? await deliveries.filterSites()) ?? []
        }
        return DeliveryFilterDraft(
            applied: filters,
            types: types,
            sites: sites,
            showsSiteFilter: showsSiteFilter,
            languageCode: languageCode,
            clock: clock
        )
    }

    public func apply(_ draft: DeliveryFilterDraft) async {
        filters = draft.selection
        await reload()
    }

    /// "Clear" keeps the search that is on screen.
    public func clearFilters() async {
        filters = DeliveryFilters()
        await reload()
    }

    // MARK: Rows

    public func card(for delivery: Delivery, languageCode: String) -> DeliveryCard {
        DeliveryCard(delivery: delivery, clock: clock, languageCode: languageCode, canOpen: canOpenDetails)
    }

    public func open(_ delivery: Delivery) {
        guard canOpenDetails else { return }
        hasOpenedDelivery = true
        navigation.push(.delivery(delivery))
    }
}
