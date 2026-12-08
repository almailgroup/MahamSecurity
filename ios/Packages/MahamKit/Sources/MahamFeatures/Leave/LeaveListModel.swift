import Foundation
import Observation
import MahamCore

/// The leave list of the owner and company staff ("Leave list"), and a site supervisor's
/// "Employee Leave" tab (Flutter `CompanyLeaveScreen`): a paged list to search and filter,
/// where leaves are applied on behalf, edited, approved, rejected, cancelled and exported,
/// each as the account type and the role's permissions allow.
///
/// The owner and staff switch between employees' and site supervisors' leaves. A site
/// supervisor sees the employees of their sites, and decides the site step.
@MainActor
@Observable
public final class LeaveListModel {
    public let list: PagedList<LeaveEntry>
    public private(set) var workforce: Workforce = .employees
    public private(set) var filters = LeaveFilters()
    /// The leave whose decision or cancellation is under way.
    public private(set) var busyLeaveID: String?
    public private(set) var isExporting = false
    /// Set when an export has been saved; the screen offers it in the share sheet.
    public var exportedFile: ExportedFile?

    /// The site the list was opened for, from a site's own screen.
    public let initialSite: SiteOption?
    /// Opened from a count ("Leave 3"): the list starts on the pending leaves.
    public let opensOnPending: Bool

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let leaves: any LeaveRepository
    @ObservationIgnored private let counts: PendingCounts
    @ObservationIgnored private let changes: LeaveChangeLog
    @ObservationIgnored private let files: any ExportFileStore
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<LeaveListQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private var seenRevision: Int

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        leaves: any LeaveRepository,
        counts: PendingCounts,
        changes: LeaveChangeLog,
        initialSite: SiteOption? = nil,
        opensOnPending: Bool = false,
        files: any ExportFileStore = TemporaryExportFileStore(),
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.leaves = leaves
        self.counts = counts
        self.changes = changes
        self.initialSite = initialSite
        self.opensOnPending = opensOnPending
        self.files = files
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
        let isSiteSupervisor = session.accountType == .siteSupervisor
        // A list opened for one site starts on that site, one opened from a count on what
        // waits; the general list on the filters used last in this session.
        let initialFilters: LeaveFilters
        if opensOnPending {
            initialFilters = LeaveFilters(status: .pending)
        } else if initialSite == nil {
            initialFilters = session.filterMemory.recall(LeaveFilters.self, in: LeaveListModel.self) ?? LeaveFilters()
        } else {
            initialFilters = LeaveFilters()
        }
        self.filters = initialFilters
        let criteria = SharedValue(Self.query(
            filters: initialFilters,
            workforce: .employees,
            search: "",
            initialSite: initialSite,
            isSiteSupervisor: isSiteSupervisor
        ))
        self.criteria = criteria
        // The Flutter list trims and lower-cases the search before it sends it.
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        }
        self.list = PagedList<LeaveEntry> { page, limit in
            let query = criteria.current
            let answer = isSiteSupervisor
                ? try await leaves.siteLeaves(query, page: page, limit: limit)
                : try await leaves.leaves(query, page: page, limit: limit)
            return Page(items: LeaveEntry.entries(answer.records, page: page), total: answer.total)
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    private var viewer: LeaveViewer { LeaveViewer(session: session) }

    // MARK: Who sees what

    /// A staff member needs `leave_list`.
    public var canView: Bool {
        session.access.allows(AccessRule.managers(.key(.leaveList)))
    }

    /// Applying on behalf: a staff member needs `leave_add` and `leave_list`.
    public var canAdd: Bool {
        canView && session.access.allows(.all([.leaveAdd, .leaveList]))
    }

    /// The owner and staff switch between employees and site supervisors.
    public var showsWorkforceTabs: Bool { viewer.isCompanySide }

    public var isFilterApplied: Bool { filters.isApplied }

    /// The export is offered once the list has rows.
    public var canExport: Bool { canView && !list.items.isEmpty }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    /// Call when the screen comes back to the front: a leave applied, edited or decided
    /// on a screen above makes the list load again.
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

    private func reload() async {
        criteria.current = Self.query(
            filters: filters,
            workforce: workforce,
            search: searchField.applied,
            initialSite: initialSite,
            isSiteSupervisor: session.accountType == .siteSupervisor
        )
        await list.reload()
    }

    /// A site supervisor's list holds employees only; the company's list follows its tab.
    static func query(
        filters: LeaveFilters,
        workforce: Workforce,
        search: String,
        initialSite: SiteOption?,
        isSiteSupervisor: Bool
    ) -> LeaveListQuery {
        LeaveListQuery(
            search: search.isEmpty ? nil : search,
            status: filters.status,
            category: filters.category,
            fromDate: filters.fromDate,
            toDate: filters.toDate,
            siteID: isSiteSupervisor ? nil : initialSite?.id,
            workforce: isSiteSupervisor ? .employees : workforce
        )
    }

    // MARK: Workforce and filters

    public func selectWorkforce(_ workforce: Workforce) async {
        guard showsWorkforceTabs, workforce != self.workforce else { return }
        self.workforce = workforce
        await reload()
    }

    public func makeFilterDraft() -> LeaveFilterDraft {
        LeaveFilterDraft(applied: filters, accountCreatedAt: session.user?.createdAt, clock: clock)
    }

    public func apply(_ draft: LeaveFilterDraft) async {
        filters = draft.selection
        rememberFilters()
        await reload()
    }

    /// "Clear" keeps the search that is on screen.
    public func clearFilters() async {
        filters = LeaveFilters()
        rememberFilters()
        await reload()
    }

    /// The status the list is narrowed to, said above the list with its "Clear".
    public var statusFilterTitle: LKey? { filters.status?.title }

    private func rememberFilters() {
        // A list opened for a site or from a count leaves the general list's filters alone.
        guard initialSite == nil, !opensOnPending else { return }
        session.filterMemory.remember(filters, in: LeaveListModel.self, unfiltered: LeaveFilters())
    }

    // MARK: Rows

    public func card(for entry: LeaveEntry) -> LeaveCard {
        LeaveCard(
            record: entry.record,
            viewer: viewer,
            subjectIsSiteSupervisor: showsWorkforceTabs && workforce == .siteSupervisors,
            clock: clock
        )
    }

    public func open(_ entry: LeaveEntry) {
        guard card(for: entry).canOpen, let id = entry.record.id else { return }
        navigation.push(.leaveDetails(id: id))
    }

    // MARK: Apply and edit

    /// Applying on behalf of the open tab's workforce; a site supervisor applies for an
    /// employee.
    public func add() {
        guard canAdd else { return }
        let subject: Workforce = showsWorkforceTabs ? workforce : .employees
        navigation.push(.leaveForm(.applyOnBehalf(subject)))
    }

    public func edit(_ entry: LeaveEntry) {
        guard card(for: entry).showsEdit else { return }
        let subject: Workforce = showsWorkforceTabs ? workforce : .employees
        navigation.push(.leaveForm(.edit(entry.record, workforce: subject)))
    }

    // MARK: Decisions

    public func approve(_ entry: LeaveEntry) async {
        await decide(entry, decision: .approved, reason: nil)
    }

    public func reject(_ entry: LeaveEntry, reason: String) async {
        await decide(entry, decision: .rejected, reason: reason)
    }

    /// The last reasons this person rejected with, which the reject sheet offers as
    /// one-tap choices.
    public var recentReasons: [String] { session.recentReasons.all }

    /// Cancels an approved leave after the user confirmed.
    public func cancel(_ entry: LeaveEntry) async {
        guard card(for: entry).showsCancel else { return }
        await decide(entry, decision: .cancelled, reason: nil)
    }

    private func decide(_ entry: LeaveEntry, decision: LeaveDecision, reason: String?) async {
        guard busyLeaveID == nil, let id = entry.record.id else { return }
        if decision != .cancelled, !card(for: entry).showsDecision { return }
        busyLeaveID = id
        defer { busyLeaveID = nil }
        do {
            switch decision {
            case .approved: try await leaves.decideLeave(id: id, approve: true, rejectionReason: nil)
            case .rejected: try await leaves.decideLeave(id: id, approve: false, rejectionReason: reason)
            case .cancelled: try await leaves.cancelLeave(id: id)
            }
            var updated = entry
            updated.record = LeaveRules.applying(decision, to: entry.record, by: session.accountType)
            list.update(updated)
            if decision == .rejected, let reason {
                session.recentReasons.remember(reason)
            }
            messages.showSuccess(.key(Self.successText(decision)))
            await counts.refresh()
        } catch {
            LeaveErrors.report(error, to: messages)
        }
    }

    static func successText(_ decision: LeaveDecision) -> LKey {
        switch decision {
        case .approved: return .leaveApprovedSuccessfully
        case .rejected: return .leaveRejectedSuccessfully
        case .cancelled: return .leaveCancelledSuccessfully
        }
    }

    // MARK: Export

    /// Downloads the filtered list as a file and hands it to the share sheet.
    public func export(_ format: AttendanceExportFormat) async {
        guard canExport, !isExporting else { return }
        isExporting = true
        defer { isExporting = false }
        do {
            let data = try await leaves.exportLeaves(criteria.current, format: format)
            let url = try files.save(data, named: TaskExport.fileName("leave-list", format: format, clock: clock))
            exportedFile = ExportedFile(url: url)
            messages.showSuccess(.key(.fileDownloadedSuccessfully))
        } catch {
            LeaveErrors.report(error, to: messages)
        }
    }
}
