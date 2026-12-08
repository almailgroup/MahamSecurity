import Foundation
import Observation
import MahamCore

/// "Complaint List" (Flutter `ComplaintListScreen` and `ComplaintListBloc`): a guard's own
/// complaints, a site supervisor's own or assigned ones, or the complaints of one kind
/// that the owner and company staff review. Opened for one site, the owner's list keeps
/// to that site's complaints.
///
/// A list opened without a kind shows tabs for the three kinds, each with its own
/// filters; the search applies to every tab.
@MainActor
@Observable
public final class ComplaintListModel {
    public let list: PagedList<Complaint>
    /// What the list was opened for, after the site's own screen is taken into account.
    public let arguments: ComplaintListArguments?
    public let initialSite: SiteOption?
    public private(set) var selectedKind: ComplaintKind
    public private(set) var sites: [SiteOption] = []
    /// The complaint whose deletion is under way.
    public private(set) var busyComplaintID: String?
    public private(set) var isExporting = false
    /// Set when an export has been saved; the screen offers it in the share sheet.
    public var exportedFile: ExportedFile?

    @ObservationIgnored private var filtersByKind: [ComplaintKind: ComplaintFilters]
    /// The plain list starts on the filters used last in this session; a list opened for a
    /// site or from a count starts on what it was opened for.
    @ObservationIgnored private let remembersFilters: Bool
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let complaints: any ComplaintRepository
    @ObservationIgnored private let directory: any DirectoryRepository
    @ObservationIgnored private let counts: PendingCounts
    @ObservationIgnored private let changes: ComplaintChangeLog
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let files: any ExportFileStore
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<ComplaintListQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private var seenRevision: Int
    @ObservationIgnored private var hasStarted = false
    /// Observed copy of the current tab's filters, for the filter button's mark.
    public private(set) var filters: ComplaintFilters

    public init(
        arguments: ComplaintListArguments?,
        initialSite: SiteOption? = nil,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        complaints: any ComplaintRepository,
        directory: any DirectoryRepository,
        counts: PendingCounts,
        changes: ComplaintChangeLog,
        configuration: AppConfiguration?,
        files: any ExportFileStore = TemporaryExportFileStore(),
        timekeeper: Timekeeper = .system
    ) {
        let accountType = session.accountType
        let isCompanySide = accountType == .company || accountType == .companyRole
        // The site's own screen opens the owner's site management complaints of that site.
        let resolved = arguments ?? (initialSite != nil && isCompanySide
            ? ComplaintListArguments(subject: .siteManagement, creator: .siteManagement)
            : nil)
        self.arguments = resolved
        self.initialSite = initialSite
        let kind = resolved?.subject ?? (accountType == .siteSupervisor ? .siteSupervisor : .siteManagement)
        self.selectedKind = kind
        var byKind: [ComplaintKind: ComplaintFilters] = [:]
        for each in ComplaintKind.allCases {
            byKind[each] = ComplaintFilters(site: each == .siteManagement ? initialSite : nil)
        }
        let remembersFilters = resolved == nil && initialSite == nil
        self.remembersFilters = remembersFilters
        if remembersFilters, let remembered = session.filterMemory.recall([ComplaintKind: ComplaintFilters].self, in: ComplaintListModel.self) {
            byKind = remembered
        }
        if resolved?.opensOnPending == true {
            byKind[kind] = ComplaintFilters(status: .pending, site: kind == .siteManagement ? initialSite : nil)
        }
        self.filtersByKind = byKind
        let current = byKind[kind] ?? ComplaintFilters()
        self.filters = current
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.complaints = complaints
        self.directory = directory
        self.counts = counts
        self.changes = changes
        self.configuration = configuration
        self.files = files
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
        let criteria = SharedValue(ComplaintListQuery())
        self.criteria = criteria
        // The Flutter list trims and lower-cases the search before it sends it.
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        }
        self.list = PagedList<Complaint> { page, limit in
            let answer = try await complaints.complaints(criteria.current, page: page, limit: limit)
            return Page(items: answer.complaints, total: answer.total)
        }
        criteria.current = query(search: "")
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    private var accountType: AccountType { session.accountType }

    private var isGuard: Bool { accountType == .guard }

    private var isSiteSupervisor: Bool { accountType == .siteSupervisor }

    // MARK: Who sees what

    /// A staff member needs `complaint_list`.
    public var canView: Bool {
        session.access.allows(.key(.complaintList))
    }

    /// A staff member needs `complaint_view_details` to open a complaint.
    public var canOpenDetails: Bool {
        session.access.allows(.key(.complaintViewDetails))
    }

    /// The three kinds as tabs, for a list opened without a kind.
    public var showsKindTabs: Bool {
        accountType.showsComplaintTypeTabs && arguments == nil
    }

    /// The order of the tabs.
    public let kindTabs: [ComplaintKind] = [.siteManagement, .siteSupervisor, .employee]

    /// A site supervisor's own complaints: the list they raise complaints from.
    public var isOwnSupervisorList: Bool {
        guard isSiteSupervisor else { return false }
        if let arguments { return arguments.scope == .own }
        return selectedKind == .siteSupervisor
    }

    /// A guard, and a site supervisor on their own complaints.
    public var canAdd: Bool { isGuard || isOwnSupervisorList }

    /// The owner and company staff filter the site management complaints by site, unless
    /// the list was opened for one.
    public var showsSiteFilter: Bool {
        accountType.showsSiteFilterInLists && !isGuard && selectedKind == .siteManagement && initialSite == nil
    }

    /// The server exports for the owner, company staff and site supervisors.
    public var canExport: Bool {
        [.company, .companyRole, .siteSupervisor].contains(accountType) && canView && !list.items.isEmpty
    }

    public var isFilterApplied: Bool {
        !searchField.applied.isEmpty || filters.status != nil || filters.fromDate != nil || filters.toDate != nil
            || (filters.site != nil && filters.site?.id != initialSite?.id)
    }

    /// The badge of a tab: what waits for review in that kind.
    public func badge(for kind: ComplaintKind) -> Int? {
        guard let summary = counts.summary else { return nil }
        switch kind {
        case .siteManagement: return summary.pendingSiteManagementComplaintsCount
        case .siteSupervisor: return summary.pendingSiteSupervisorComplaintsCount
        case .employee: return summary[.pendingEmployeeComplaints]
        }
    }

    // MARK: Loading

    /// The list, the badges and, for the owner and company staff, the sites of the filter.
    public func start() async {
        guard canView, !hasStarted else { return }
        hasStarted = true
        async let badges: Void = counts.refresh()
        async let options: Void = loadSites()
        await list.loadIfNeeded()
        await badges
        await options
    }

    private func loadSites() async {
        guard accountType.showsSiteFilterInLists else { return }
        // A missing list leaves the filter's choice empty, as in the Flutter sheet.
        if let found = try? await directory.sites() {
            sites = found
        }
    }

    /// Call when the screen comes back to the front: a complaint raised, changed,
    /// approved or answered above makes the list and the badges load again.
    public func reappeared() async {
        guard canView, changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        async let badges: Void = counts.refresh()
        await list.refresh()
        await badges
    }

    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        criteria.current.search = query.isEmpty ? nil : query
        await list.reload()
    }

    private func reload() async {
        criteria.current = query(search: searchField.applied)
        await list.reload()
    }

    /// The kind sent to the server: none for a guard, whose list is their own; the tab's
    /// or the list's kind for the company side and site supervisors.
    var requestKind: ComplaintKind? {
        switch accountType {
        case .guard: return nil
        case .company, .companyRole, .siteSupervisor: return selectedKind
        default: return .employee
        }
    }

    func query(search: String) -> ComplaintListQuery {
        let kind = requestKind
        let filters = filtersByKind[selectedKind] ?? ComplaintFilters()
        return ComplaintListQuery(
            search: search.isEmpty ? nil : search,
            status: filters.status,
            siteID: siteID(for: kind, filters: filters),
            kind: kind,
            creatorUserType: creatorUserType(for: kind),
            listScope: arguments?.scope?.rawValue,
            fromDate: filters.fromDate,
            toDate: filters.toDate
        )
    }

    /// Whose complaints the company side reads (Flutter `_creatorUserType`).
    private func creatorUserType(for kind: ComplaintKind?) -> Int? {
        if let creator = arguments?.creator?.serverValue { return creator }
        if arguments?.scope != nil { return nil }
        switch kind {
        case .siteSupervisor: return AccountType.siteSupervisor.serverValue
        case .siteManagement: return AccountType.siteManagement.serverValue
        default: return nil
        }
    }

    /// Site supervisors' complaints are not narrowed by site; employees' only on a site's
    /// own list (Flutter `_requestSiteId`).
    private func siteID(for kind: ComplaintKind?, filters: ComplaintFilters) -> String? {
        if kind == .siteSupervisor { return nil }
        if kind == .employee && initialSite == nil { return nil }
        return filters.site?.id
    }

    // MARK: Tabs

    public func selectKind(_ kind: ComplaintKind) async {
        guard showsKindTabs, kind != selectedKind else { return }
        selectedKind = kind
        filters = filtersByKind[kind] ?? ComplaintFilters()
        await reload()
    }

    // MARK: Filters

    public func makeFilterDraft() -> ComplaintFilterDraft {
        ComplaintFilterDraft(
            applied: filters,
            sites: sites,
            showsSiteFilter: showsSiteFilter,
            canClear: isFilterApplied,
            clock: clock
        )
    }

    public func apply(_ draft: ComplaintFilterDraft) async {
        setFilters(draft.selection)
        await reload()
    }

    /// "Clear" empties the search and the tab's filters, and goes back to the site the
    /// list was opened for. The screen empties its search field.
    public func clearFilters() async {
        setFilters(ComplaintFilters(site: initialSite))
        searchField.reset()
        await reload()
    }

    /// The status the tab is narrowed to, said above the list with its "Clear".
    public var statusFilterTitle: LKey? { filters.status?.title }

    private func setFilters(_ new: ComplaintFilters) {
        filters = new
        filtersByKind[selectedKind] = new
        guard remembersFilters else { return }
        var unfiltered: [ComplaintKind: ComplaintFilters] = [:]
        for each in ComplaintKind.allCases {
            unfiltered[each] = ComplaintFilters()
        }
        session.filterMemory.remember(filtersByKind, in: ComplaintListModel.self, unfiltered: unfiltered)
    }

    // MARK: Rows

    public func card(for complaint: Complaint) -> ComplaintCard {
        let ownPending = complaint.isPendingReview && canAdd
        return ComplaintText.card(
            complaint,
            access: session.access,
            isDetail: false,
            showsEdit: ownPending,
            showsDelete: ownPending,
            opensDetails: canOpenDetails,
            clock: clock,
            configuration: configuration
        )
    }

    public func open(_ complaint: Complaint) {
        guard canOpenDetails else { return }
        navigation.push(.complaint(complaint))
    }

    public func add() {
        guard canAdd else { return }
        navigation.push(.complaintForm(nil))
    }

    public func edit(_ complaint: Complaint) {
        guard card(for: complaint).showsEdit else { return }
        navigation.push(.complaintForm(complaint))
    }

    public func reply(to complaint: Complaint) {
        guard ComplaintRules.canReply(complaint, access: session.access) else { return }
        navigation.push(.complaintReply(complaint))
    }

    /// The list's approval of an escalated complaint gives it a new assignee.
    public func approvalIsReassignment(_ complaint: Complaint) -> Bool {
        complaint.reviewStatus == .escalated
    }

    /// The approval sheet's answer: the list and the badges load again.
    public func approved() async {
        changes.recordChange()
        await reappeared()
    }

    /// Deletes a complaint after the user confirmed.
    public func delete(_ complaint: Complaint) async {
        guard card(for: complaint).showsDelete, busyComplaintID == nil else { return }
        busyComplaintID = complaint.id
        defer { busyComplaintID = nil }
        do {
            try await complaints.deleteComplaint(id: complaint.id)
            list.remove(id: complaint.id)
            messages.showSuccess(.key(.complainDeletedSuccessfully))
            await counts.refresh()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    // MARK: Export

    /// Downloads the filtered list as a file and hands it to the share sheet.
    public func export(_ format: AttendanceExportFormat) async {
        guard canExport, !isExporting else { return }
        isExporting = true
        defer { isExporting = false }
        do {
            let data = try await complaints.exportComplaints(criteria.current, format: format)
            let url = try files.save(data, named: TaskExport.fileName("complaints", format: format, clock: clock))
            exportedFile = ExportedFile(url: url)
            messages.showSuccess(.key(.fileDownloadedSuccessfully))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}

/// One kind of complaint to open, as the owner's and the site supervisor's complaint
/// screen lists them (Flutter `_CompanyComplaintCategoriesView`,
/// `_SiteSupervisorComplaintCategoriesView`).
public struct ComplaintCategory: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: LKey
    public let badge: Int?
    public let arguments: ComplaintListArguments
}

/// The complaint screen the menus and notifications open (`/home/profile/complaint`): a
/// guard's own list, or for the owner, company staff and site supervisors the kinds of
/// complaint to choose from.
@MainActor
@Observable
public final class ComplaintCategoriesModel {
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let counts: PendingCounts

    public init(session: SessionStore, navigation: NavigationState, counts: PendingCounts) {
        self.session = session
        self.navigation = navigation
        self.counts = counts
    }

    /// A guard has one list; everyone else chooses a kind first.
    public var showsCategories: Bool {
        [.company, .companyRole, .siteSupervisor].contains(session.accountType)
    }

    /// A staff member needs `complaint_list`.
    public var canView: Bool {
        session.access.allows(.key(.complaintList))
    }

    /// A kind with complaints waiting opens on them, as its count promises.
    public var categories: [ComplaintCategory] {
        kinds.map { (category: ComplaintCategory) -> ComplaintCategory in
            ComplaintCategory(
                id: category.id,
                title: category.title,
                badge: category.badge,
                arguments: category.arguments.onPending(when: category.badge)
            )
        }
    }

    private var kinds: [ComplaintCategory] {
        let summary = counts.summary
        switch session.accountType {
        case .company, .companyRole:
            return [
                ComplaintCategory(
                    id: "employee",
                    title: .employee,
                    badge: summary?[.pendingEmployeeComplaints],
                    arguments: ComplaintListArguments(subject: .employee)
                ),
                ComplaintCategory(
                    id: "siteManagement",
                    title: .sitesManagement,
                    badge: summary?.pendingSiteManagementComplaintsCount,
                    arguments: ComplaintListArguments(subject: .siteManagement, creator: .siteManagement)
                ),
                ComplaintCategory(
                    id: "siteSupervisor",
                    title: .siteSupervisor,
                    badge: summary?.pendingSiteSupervisorComplaintsCount,
                    arguments: ComplaintListArguments(subject: .siteSupervisor, creator: .siteSupervisor)
                ),
            ]
        case .siteSupervisor:
            return [
                ComplaintCategory(
                    id: "siteSupervisor",
                    title: .siteSupervisor,
                    badge: nil,
                    arguments: ComplaintListArguments(subject: .siteSupervisor, scope: .own)
                ),
                ComplaintCategory(
                    id: "employee",
                    title: .employee,
                    badge: summary?[.pendingEmployeeComplaints],
                    arguments: ComplaintListArguments(subject: .employee, scope: .assigned)
                ),
            ]
        default:
            return []
        }
    }

    /// The badges are read again whenever the screen appears.
    public func appeared() async {
        guard showsCategories, canView else { return }
        await counts.refresh()
    }

    public func open(_ category: ComplaintCategory) {
        navigation.push(.complaintList(category.arguments))
    }
}
