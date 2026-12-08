import Foundation
import Observation
import MahamCore

/// "Penalties" (Flutter `CompanyAttendanceHubScreen` with its embedded
/// `PenaltyListScreen`): the owner, company staff and site supervisors read the
/// penalties of employees and of site supervisors in two tabs with the number that waits
/// in each; a guard reads their own. Reviewers approve and reject a pending penalty and
/// revoke an approved one; everyone but a guard raises penalties and exports the list.
@MainActor
@Observable
public final class PenaltyListModel {
    public let list: PagedList<Penalty>
    public private(set) var workforce: Workforce = .employees
    public private(set) var filters = PenaltyFilters()
    /// The company side's waiting counts by tab, once they were read.
    public private(set) var fetchedCounts: [Workforce: Int]?
    /// The penalty whose decision is under way.
    public private(set) var busyID: String?
    public private(set) var isExporting = false
    /// Set when an export has been saved; the screen offers it in the share sheet.
    public var exportedFile: ExportedFile?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let penalties: any PenaltyRepository
    @ObservationIgnored private let counts: PendingCounts
    @ObservationIgnored private let changes: PenaltyChangeLog
    @ObservationIgnored private let files: any ExportFileStore
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<PenaltyQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private var seenRevision: Int
    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private var countGeneration = 0

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        penalties: any PenaltyRepository,
        counts: PendingCounts,
        changes: PenaltyChangeLog,
        files: any ExportFileStore = TemporaryExportFileStore(),
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.penalties = penalties
        self.counts = counts
        self.changes = changes
        self.files = files
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
        let showsTabs = Self.showsTabs(for: session.accountType)
        let criteria = SharedValue(PenaltyQuery(workforce: showsTabs ? .employees : nil))
        let remembered = session.filterMemory.recall(PenaltyFilters.self, in: PenaltyListModel.self) ?? PenaltyFilters()
        Self.copy(remembered, into: criteria)
        self.filters = remembered
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep)
        self.list = PagedList<Penalty> { page, limit in
            let answer = try await penalties.penalties(criteria.current, page: page, limit: limit)
            return Page(items: answer.penalties, total: answer.total)
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    private var accountType: AccountType { session.accountType }

    private var isCompanySide: Bool { accountType == .company || accountType == .companyRole }

    private static func showsTabs(for accountType: AccountType) -> Bool {
        [.company, .companyRole, .siteSupervisor, .siteManagement].contains(accountType)
    }

    // MARK: Who sees what

    public var canView: Bool { session.access.allows(PenaltyRules.list) }

    /// Opening a penalty: staff need `penalty_view`.
    public var canOpen: Bool { session.access.allows(PenaltyRules.view) }

    public var canReview: Bool { session.access.allows(PenaltyRules.review) }

    /// The tabs of employees and site supervisors; a guard has none.
    public var showsTabs: Bool { Self.showsTabs(for: accountType) }

    /// Everyone but a guard; a site supervisor raises penalties against employees only.
    public var canAdd: Bool {
        guard canView, session.access.allows(PenaltyRules.add) else { return false }
        return !(accountType == .siteSupervisor && workforce == .siteSupervisors)
    }

    /// A guard has no export, and an empty list nothing to export.
    public var canExport: Bool {
        canView && accountType != .guard && !list.items.isEmpty
    }

    public var isFilterApplied: Bool { filters.isApplied }

    private var showsSiteFilters: Bool { session.access.allows(PenaltyRules.siteFilter) }

    /// The tab's waiting count: read for the owner and staff, from the dashboard summary
    /// for a site supervisor.
    public func badge(for workforce: Workforce) -> Int? {
        if isCompanySide, let fetchedCounts {
            return fetchedCounts[workforce]
        }
        guard let summary = counts.summary else { return nil }
        return workforce == .siteSupervisors ? summary[.pendingPenaltiesSiteSupervisors] : summary[.pendingPenalties]
    }

    // MARK: Loading

    public func start() async {
        guard canView, !hasStarted else { return }
        hasStarted = true
        async let badges: Void = refreshBadges()
        await list.loadIfNeeded()
        await badges
    }

    /// The owner's and staff's counts are two calls, one per tab; a failed one counts 0.
    private func refreshBadges() async {
        guard showsTabs else { return }
        guard isCompanySide else {
            await counts.refresh()
            return
        }
        countGeneration += 1
        let mine = countGeneration
        async let employees = pendingCount(.employees)
        async let supervisors = pendingCount(.siteSupervisors)
        let found: [Workforce: Int] = [.employees: await employees, .siteSupervisors: await supervisors]
        guard mine == countGeneration else { return }
        fetchedCounts = found
    }

    private func pendingCount(_ workforce: Workforce) async -> Int {
        (try? await penalties.pendingCount(workforce: workforce)) ?? 0
    }

    /// Call when the screen comes back to the front: a penalty decided on its own screen
    /// changes its row here.
    public func reappeared() async {
        guard canView, changes.revision != seenRevision else { return }
        let changed = changes.changes(after: seenRevision)
        seenRevision = changes.revision
        for penalty in changed {
            replace(penalty)
        }
        await refreshBadges()
    }

    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        criteria.current.search = query.isEmpty ? nil : query
        await list.reload()
    }

    // MARK: Tabs

    /// Moving to the site supervisors' tab drops the site supervisor filter.
    public func selectWorkforce(_ workforce: Workforce) async {
        guard showsTabs, workforce != self.workforce else { return }
        self.workforce = workforce
        if workforce == .siteSupervisors {
            filters.siteSupervisor = nil
            criteria.current.siteSupervisorID = nil
        }
        criteria.current.workforce = workforce
        await list.reload()
    }

    // MARK: Filters

    public func makeFilterDraft() -> PenaltyFilterDraft {
        PenaltyFilterDraft(
            applied: filters,
            showsSiteFilters: showsSiteFilters,
            showsSiteSupervisorFilter: workforce != .siteSupervisors,
            canClear: isFilterApplied,
            clock: clock
        )
    }

    public func apply(_ draft: PenaltyFilterDraft) async {
        await setFilters(draft.selection)
    }

    public func clearFilters() async {
        await setFilters(PenaltyFilters())
    }

    private func setFilters(_ filters: PenaltyFilters) async {
        self.filters = filters
        session.filterMemory.remember(filters, in: PenaltyListModel.self, unfiltered: PenaltyFilters())
        Self.copy(filters, into: criteria)
        await list.reload()
    }

    private static func copy(_ filters: PenaltyFilters, into criteria: SharedValue<PenaltyQuery>) {
        criteria.current.status = filters.status
        criteria.current.fromDate = filters.fromDate
        criteria.current.toDate = filters.toDate
        criteria.current.siteID = filters.site?.id
        criteria.current.siteSupervisorID = filters.siteSupervisor?.id
    }

    // MARK: Rows

    public func card(for penalty: Penalty, languageCode: String) -> PenaltyCard {
        PenaltyCard(penalty: penalty, canReview: canReview, languageCode: languageCode, clock: clock)
    }

    public func open(_ penalty: Penalty) {
        guard canOpen else { return }
        navigation.push(.penalty(penalty))
    }

    /// The workforce a new penalty starts on: the tab the user is on.
    public var addWorkforce: Workforce {
        showsTabs ? workforce : .employees
    }

    /// A penalty was raised on the sheet: the list and the badges load again.
    public func added() async {
        async let badges: Void = refreshBadges()
        await list.refresh()
        await badges
    }

    public func approve(_ penalty: Penalty, amount: Double) async {
        guard canReview, penalty.isPending else { return }
        await decide(penalty) { steps in await steps.approve(penalty.id, amount: amount) }
    }

    public func reject(_ penalty: Penalty, reason: String) async {
        guard canReview, penalty.isPending else { return }
        await decide(penalty) { steps in await steps.reject(penalty.id, reason: reason) }
    }

    /// The revoke of an approved penalty, with the attendance choice when the penalty
    /// decides its day.
    public func makeRevokeModel(for penalty: Penalty) -> PenaltyRevokeModel {
        PenaltyRevokeModel(penalty: penalty, penalties: penalties, messages: messages)
    }

    /// After the revoke sheet: the penalty is read again.
    public func revoked(_ penalty: Penalty) async {
        await decide(penalty) { steps in await steps.reread(penalty.id) }
    }

    private func decide(_ penalty: Penalty, step: (PenaltyReviewSteps) async -> Penalty?) async {
        guard busyID == nil else { return }
        busyID = penalty.id
        defer { busyID = nil }
        let steps = PenaltyReviewSteps(penalties: penalties, messages: messages, counts: counts)
        guard let updated = await step(steps) else { return }
        replace(updated)
        await refreshBadges()
    }

    /// Shows a decided penalty in its row, or takes it out of a list filtered to another
    /// status.
    private func replace(_ penalty: Penalty) {
        if let status = filters.status, status.rawValue != (penalty.status ?? PenaltyStatus.pending.rawValue) {
            list.remove(id: penalty.id)
        } else {
            list.update(penalty)
        }
    }

    // MARK: Export

    /// Downloads the filtered list as a file and hands it to the share sheet.
    public func export(_ format: AttendanceExportFormat) async {
        guard canExport, !isExporting else { return }
        isExporting = true
        defer { isExporting = false }
        do {
            let data = try await penalties.exportPenalties(criteria.current, format: format)
            let url = try files.save(data, named: TaskExport.fileName("penalties-list", format: format, clock: clock))
            exportedFile = ExportedFile(url: url)
            messages.showSuccess(.key(.fileDownloadedSuccessfully))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
