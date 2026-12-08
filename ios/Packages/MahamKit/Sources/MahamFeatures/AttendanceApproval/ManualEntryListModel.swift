import Foundation
import Observation
import MahamCore

/// What the manual entry list opens with. The day of a person opens it on that person's
/// pending requests (Flutter `extra: {initialSearch, status: 1}`).
public struct ManualEntryListArguments: Sendable, Hashable {
    public let search: String?
    public let status: ManualEntryStatus?
    /// The tab: the person's own kind of account.
    public let workforce: Workforce?

    public init(search: String? = nil, status: ManualEntryStatus? = nil, workforce: Workforce? = nil) {
        self.search = search
        self.status = status
        self.workforce = workforce
    }
}

/// The filters of the manual entry list: the status and the days the requests are for.
public struct ManualEntryFilters: Sendable, Hashable {
    public var status: ManualEntryStatus?
    public var fromDate: String?
    public var toDate: String?

    public init(status: ManualEntryStatus? = nil, fromDate: String? = nil, toDate: String? = nil) {
        self.status = status
        self.fromDate = fromDate
        self.toDate = toDate
    }

    public var isApplied: Bool { status != nil || fromDate != nil || toDate != nil }
}

/// The manual entry filter sheet while the user is still choosing.
public struct ManualEntryFilterDraft: Sendable {
    public var status: ManualEntryStatus?
    public var dates: DateRangeDraft
    public let statusChoices: [ManualEntryStatus]

    init(applied: ManualEntryFilters, clock: CompanyClock) {
        status = applied.status
        statusChoices = ManualEntryRules.statusChoices
        dates = DateRangeDraft.recentYears(
            fromDay: applied.fromDate,
            toDay: applied.toDate,
            canClear: applied.isApplied,
            clock: clock
        )
    }

    public var selection: ManualEntryFilters {
        ManualEntryFilters(status: status, fromDate: dates.fromDay, toDate: dates.toDay)
    }
}

/// "Manual entry" (Flutter `ManualEntryListScreen`): manual attendance requests for
/// employees and for site supervisors, to search and filter. The company approves or
/// rejects a pending request, a site supervisor withdraws one, and the company revokes the
/// request that decides a day.
@MainActor
@Observable
public final class ManualEntryListModel {
    public let list: PagedList<ManualEntryRequest>
    public private(set) var workforce: Workforce
    public private(set) var filters: ManualEntryFilters
    /// The text the search field starts with.
    public let initialSearch: String
    public private(set) var isCancelling = false

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let approvals: any AttendanceApprovalRepository
    @ObservationIgnored private let changes: AttendanceRequestChanges
    @ObservationIgnored private let counts: PendingCounts
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<ManualEntryQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private var seenRevision: Int
    /// A list opened on a request or a status starts there; the plain list starts on the
    /// filters used last in this session.
    @ObservationIgnored private let remembersFilters: Bool

    public init(
        arguments: ManualEntryListArguments = ManualEntryListArguments(),
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        approvals: any AttendanceApprovalRepository,
        changes: AttendanceRequestChanges,
        counts: PendingCounts,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.approvals = approvals
        self.changes = changes
        self.counts = counts
        self.timekeeper = timekeeper
        self.seenRevision = changes.approvals.revision
        let showsTabs = AttendanceApprovalRules.showsWorkforceTabs(session.accountType)
        let workforce = arguments.workforce ?? .employees
        let search = SelfieRequestText.filled(arguments.search)
        self.workforce = workforce
        self.initialSearch = search ?? ""
        let remembersFilters = arguments == ManualEntryListArguments()
        self.remembersFilters = remembersFilters
        let initialFilters = remembersFilters
            ? session.filterMemory.recall(ManualEntryFilters.self, in: ManualEntryListModel.self) ?? ManualEntryFilters()
            : ManualEntryFilters(status: arguments.status)
        self.filters = initialFilters
        let criteria = SharedValue(ManualEntryQuery(
            workforce: showsTabs ? workforce : nil,
            search: search,
            status: initialFilters.status
        ))
        criteria.current.fromDate = initialFilters.fromDate
        criteria.current.toDate = initialFilters.toDate
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep)
        self.list = PagedList<ManualEntryRequest> { page, limit in
            let answer = try await approvals.manualEntries(criteria.current, page: page, limit: limit)
            return Page(items: answer.requests, total: answer.total)
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    public var canView: Bool { session.access.allows(ManualEntryRules.list) }

    public var showsWorkforceTabs: Bool { AttendanceApprovalRules.showsWorkforceTabs(session.accountType) }

    public var isFilterApplied: Bool { filters.isApplied }

    private var mayAnswer: Bool { session.access.allows(ManualEntryRules.answer) }

    private var mayCancel: Bool { session.access.allows(ManualEntryRules.cancel) }

    private var mayRevoke: Bool { session.access.allows(ManualEntryRules.revoke) }

    public func pendingCount(_ workforce: Workforce) -> Int? {
        counts.summary?[workforce == .siteSupervisors ? .pendingManualEntriesSiteSupervisors : .pendingManualEntries]
    }

    // MARK: Loading

    /// The first rows, and the tabs' counts, which a list opened from a notification
    /// does not have yet.
    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
        await counts.refresh()
    }

    public func reappeared() async {
        guard canView, changes.approvals.revision != seenRevision else { return }
        seenRevision = changes.approvals.revision
        await list.refresh()
    }

    /// After an approve, a reject, a cancel or a revoke on the list itself.
    public func changed() async {
        seenRevision = changes.approvals.revision
        await list.refresh()
    }

    /// The field starts with the opening search, which is already applied.
    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        let search: String? = query.isEmpty ? nil : query
        guard search != criteria.current.search else { return }
        criteria.current.search = search
        await list.reload()
    }

    public func select(_ workforce: Workforce) async {
        guard showsWorkforceTabs, workforce != self.workforce else { return }
        self.workforce = workforce
        criteria.current.workforce = workforce
        await list.reload()
    }

    // MARK: Filters

    public func makeFilterDraft() -> ManualEntryFilterDraft {
        ManualEntryFilterDraft(applied: filters, clock: clock)
    }

    public func apply(_ draft: ManualEntryFilterDraft) async {
        filters = draft.selection
        await reloadWithFilters()
    }

    /// The status the list is narrowed to, said above the list with its "Clear".
    public var statusFilterTitle: LKey? { filters.status?.title }

    public func clearFilters() async {
        filters = ManualEntryFilters()
        await reloadWithFilters()
    }

    private func reloadWithFilters() async {
        if remembersFilters {
            session.filterMemory.remember(filters, in: ManualEntryListModel.self, unfiltered: ManualEntryFilters())
        }
        criteria.current.status = filters.status
        criteria.current.fromDate = filters.fromDate
        criteria.current.toDate = filters.toDate
        await list.reload()
    }

    // MARK: Rows

    public func card(for request: ManualEntryRequest, languageCode: String) -> ManualEntryCard {
        let isPending = ManualEntryRules.isPending(request)
        return AttendanceRequestPresenter.manualCard(
            request,
            showsSite: ManualEntryRules.showsSite(session.accountType),
            isDetails: false,
            canAnswer: isPending && mayAnswer,
            canCancel: isPending && mayCancel,
            canRevoke: mayRevoke && ManualEntryRules.mayRevokeDayFinal(request),
            clock: clock,
            languageCode: languageCode
        )
    }

    public func open(_ request: ManualEntryRequest) {
        navigation.push(.manualEntryDetails(request))
    }

    /// Withdraws a pending request once the user confirmed it.
    public func cancel(_ request: ManualEntryRequest) async {
        guard ManualEntryRules.isPending(request), mayCancel, !isCancelling else { return }
        isCancelling = true
        defer { isCancelling = false }
        do {
            try await approvals.cancelManualEntry(id: request.id)
        } catch {
            TaskErrors.report(error, to: messages)
            return
        }
        messages.showSuccess(.key(.manualEntryCancelledSuccess))
        await changes.record()
        await changed()
    }
}
