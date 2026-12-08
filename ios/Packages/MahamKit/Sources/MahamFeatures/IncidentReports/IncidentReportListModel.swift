import Foundation
import Observation
import MahamCore

/// "Incident Report List" (Flutter `IncidentReportListScreen` and its bloc): a guard's own
/// reports, which they write, change and delete; a site supervisor's tabs of their own
/// reports and their employees' reports; or the owner's and company staff's tabs of the
/// three kinds of report, which they answer and assign. Opened for one site, the list
/// keeps to that site.
@MainActor
@Observable
public final class IncidentReportListModel {
    public let list: PagedList<IncidentReport>
    public let initialSite: SiteOption?
    /// Opened from a count: the list starts on the pending reports.
    public let opensOnPending: Bool
    public private(set) var selectedTab: IncidentReportTab
    public private(set) var filters: IncidentReportFilters
    public private(set) var sites: [SiteOption] = []
    public private(set) var employees: [EmployeeOption] = []
    /// The report whose deletion is under way.
    public private(set) var busyReportID: String?
    public private(set) var isExporting = false
    /// Set when an export has been saved; the screen offers it in the share sheet.
    public var exportedFile: ExportedFile?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let reports: any IncidentReportRepository
    @ObservationIgnored private let directory: any DirectoryRepository
    @ObservationIgnored private let counts: PendingCounts
    @ObservationIgnored private let changes: IncidentReportChangeLog
    @ObservationIgnored private let files: any ExportFileStore
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<IncidentReportQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private var seenRevision: Int
    @ObservationIgnored private var hasStarted = false

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        reports: any IncidentReportRepository,
        directory: any DirectoryRepository,
        counts: PendingCounts,
        changes: IncidentReportChangeLog,
        initialSite: SiteOption? = nil,
        opensOnPending: Bool = false,
        files: any ExportFileStore = TemporaryExportFileStore(),
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.reports = reports
        self.directory = directory
        self.counts = counts
        self.changes = changes
        self.initialSite = initialSite
        self.opensOnPending = opensOnPending
        self.files = files
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
        self.selectedTab = session.accountType == .siteSupervisor ? .siteSupervisor : .siteManagement
        // A list opened for one site starts on that site, one opened from a count on the
        // pending reports; the general list on the filters used last in this session.
        if opensOnPending {
            self.filters = IncidentReportFilters(status: .pending, site: initialSite)
        } else if initialSite == nil {
            self.filters = session.filterMemory.recall(IncidentReportFilters.self, in: IncidentReportListModel.self)
                ?? IncidentReportFilters()
        } else {
            self.filters = IncidentReportFilters(site: initialSite)
        }
        let criteria = SharedValue(IncidentReportQuery())
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep)
        self.list = PagedList<IncidentReport> { page, limit in
            let answer = try await reports.reports(criteria.current, page: page, limit: limit)
            return Page(items: answer.reports, total: answer.total)
        }
        criteria.current = query(search: "")
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    private var accountType: AccountType { session.accountType }

    private var isGuard: Bool { accountType == .guard }

    private var isSiteSupervisor: Bool { accountType == .siteSupervisor }

    private var isCompanySide: Bool { accountType == .company || accountType == .companyRole }

    // MARK: Who sees what

    /// A staff member needs `incident_report_list`.
    public var canView: Bool {
        session.access.allows(.key(.incidentReportList))
    }

    /// The owner, company staff and site supervisors read the kinds of report in tabs.
    public var showsTabs: Bool { accountType.showsIncidentReportTypeTabs }

    public var tabs: [IncidentReportTab] {
        isSiteSupervisor ? [.siteSupervisor, .employee] : [.siteManagement, .siteSupervisor, .employee]
    }

    public var isEmployeeTab: Bool { selectedTab == .employee }

    public var showsSearchAndFilter: Bool { isCompanySide || isSiteSupervisor }

    public var showsSiteFilter: Bool {
        accountType.showsSiteFilterInLists && !isEmployeeTab && initialSite == nil
    }

    public var showsEmployeeFilter: Bool { isEmployeeTab }

    /// The owner and site supervisors export; company staff do not, as in the Flutter app.
    public var canExport: Bool {
        (accountType == .company || isSiteSupervisor) && canView && !list.items.isEmpty
    }

    /// A guard, and a site supervisor on their own reports.
    public var canAdd: Bool {
        isGuard || (isSiteSupervisor && selectedTab == .siteSupervisor)
    }

    private var canAnswer: Bool {
        accountType == .company || isSiteSupervisor
            || (accountType == .companyRole && session.access.permissions.contains(.incidentReportAddEditResponse))
    }

    private var canAssign: Bool {
        accountType == .company || (accountType == .companyRole && session.access.permissions.contains(.incidentReportAssign))
    }

    private var canViewHistory: Bool {
        accountType == .company || (accountType == .companyRole && session.access.permissions.contains(.incidentReportHistory))
    }

    public var isFilterApplied: Bool {
        !searchField.applied.isEmpty || filters.status != nil || filters.employee != nil
            || filters.fromDate != nil || filters.toDate != nil
            || (filters.site != nil && filters.site?.id != initialSite?.id)
    }

    public var emptyMessage: LKey {
        if isCompanySide { return .incidentReportsWillBeDisplayedOnceTheyAreGeneratedBy }
        if isSiteSupervisor && isEmployeeTab { return .incidentReportsEmptyViewDesc }
        return .noIncidentReportsFoundDesc
    }

    public func badge(for tab: IncidentReportTab) -> Int? {
        guard let summary = counts.summary else { return nil }
        switch tab {
        case .siteManagement: return summary[.pendingSiteManagementIncidentReports]
        case .siteSupervisor: return summary[.pendingSiteSupervisorIncidentReports]
        case .employee: return summary[.pendingGuardIncidentReports]
        }
    }

    // MARK: Loading

    /// The list, the tabs' badges and the choices of the filter.
    public func start() async {
        guard canView, !hasStarted else { return }
        hasStarted = true
        async let badges: Void = refreshBadges()
        async let options: Void = loadOptions()
        await list.loadIfNeeded()
        await badges
        await options
    }

    private func refreshBadges() async {
        guard showsTabs else { return }
        await counts.refresh()
    }

    private func loadOptions() async {
        // A missing list leaves the filter's choice empty, as in the Flutter sheet.
        if isCompanySide, let found = try? await directory.sites() {
            sites = found
        }
        if isCompanySide || isSiteSupervisor, let found = try? await directory.employees() {
            employees = found
        }
    }

    /// Call when the screen comes back to the front: a report written, changed or
    /// deleted above makes the list and the badges load again.
    public func reappeared() async {
        guard canView, changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        async let badges: Void = counts.refresh()
        await list.refresh()
        await badges
    }

    public func search(_ text: String) async {
        guard canView, showsSearchAndFilter, let query = await searchField.settle(text) else { return }
        criteria.current.search = query.isEmpty ? nil : query
        await list.reload()
    }

    /// The status the list is narrowed to, said above the list with its "Clear". A guard's
    /// own list has no status filter.
    public var statusFilterTitle: LKey? {
        showsSearchAndFilter ? filters.status?.title : nil
    }

    private func reload() async {
        if initialSite == nil, !opensOnPending {
            // The list reopens on its first tab, where no employee is chosen.
            var kept = filters
            kept.employee = nil
            session.filterMemory.remember(kept, in: IncidentReportListModel.self, unfiltered: IncidentReportFilters())
        }
        criteria.current = query(search: searchField.applied)
        await list.reload()
    }

    func query(search: String) -> IncidentReportQuery {
        guard isCompanySide || isSiteSupervisor else {
            // A guard's own reports, narrowed only to the site the list was opened for.
            return IncidentReportQuery(siteID: initialSite != nil ? filters.site?.id : nil)
        }
        return IncidentReportQuery(
            reportType: selectedTab.reportType,
            search: search.isEmpty ? nil : search,
            status: filters.status,
            siteID: !isEmployeeTab || initialSite != nil ? filters.site?.id : nil,
            employeeID: isEmployeeTab ? filters.employee?.id : nil,
            fromDate: filters.fromDate,
            toDate: filters.toDate
        )
    }

    // MARK: Tabs

    /// Moving to the employees' tab drops the site, unless the list was opened for one;
    /// moving away drops the employee.
    public func selectTab(_ tab: IncidentReportTab) async {
        guard showsTabs, tabs.contains(tab), tab != selectedTab else { return }
        selectedTab = tab
        if tab == .employee {
            if initialSite == nil {
                filters.site = nil
            }
        } else {
            filters.employee = nil
        }
        await reload()
    }

    // MARK: Filters

    public func makeFilterDraft() -> IncidentReportFilterDraft {
        IncidentReportFilterDraft(
            applied: filters,
            sites: sites,
            employees: employees,
            showsSiteFilter: showsSiteFilter,
            showsEmployeeFilter: showsEmployeeFilter,
            canClear: isFilterApplied,
            clock: clock
        )
    }

    public func apply(_ draft: IncidentReportFilterDraft) async {
        filters = draft.selection
        await reload()
    }

    /// "Clear" empties the search and the filters, and goes back to the site the list
    /// was opened for. The screen empties its search field.
    public func clearFilters() async {
        filters = IncidentReportFilters(site: initialSite)
        searchField.reset()
        await reload()
    }

    // MARK: Rows

    public func card(for report: IncidentReport, languageCode: String) -> IncidentReportCard {
        let user = session.user
        let isSiteUser = isSiteSupervisor
        let isSiteReportList = selectedTab != .employee
        let showsOwnActions = isGuard || (isSiteSupervisor && selectedTab == .siteSupervisor)
        let showsOnlyCompanyStatus = isCompanySide && selectedTab == .siteManagement

        let mayAnswerWhenAssigned = isSiteUser || !report.isAlreadyAssigned
            || report.isAssigned(toUser: user?.id, role: user?.roleID)
        let mayManageAnswer = !report.isCompanyResponseClosed
            && !(isSiteUser && report.hasCompanyTakenAction)
            && !(isSiteUser ? report.isSiteResponseClosed : report.isCompanyResponseClosed)
            && mayAnswerWhenAssigned
        let showsRespond = canAnswer && mayManageAnswer && !(isSiteUser && isSiteReportList)
        let showsAssign = canAssign && !isSiteUser && !report.isAlreadyAssigned && !report.isCompanyResponseClosed
        let showsHistory = canViewHistory || (isSiteUser && isEmployeeTab)
        let respond = IncidentCardAction.respond(isUpdate: isSiteUser ? report.hasLatestSiteResponse : report.hasLatestCompanyResponse)

        let rows: [[IncidentCardAction]]
        if showsOwnActions {
            rows = [[.viewDetails, .edit, .delete]]
        } else if showsRespond && showsAssign && showsHistory {
            rows = [[.viewDetails, respond], [.assign, .history]]
        } else {
            var row: [IncidentCardAction] = [.viewDetails]
            if showsRespond { row.append(respond) }
            if showsAssign { row.append(.assign) }
            if showsHistory { row.append(.history) }
            rows = [row]
        }

        let company = IncidentStatusTile(id: "company", title: .companyStatus, status: report.resolvedCompanyStatus)
        var tiles: [IncidentStatusTile] = []
        if !showsOnlyCompanyStatus {
            if report.showsSiteStatus {
                tiles.append(IncidentStatusTile(id: "site", title: .siteStatus, status: report.resolvedSiteStatus))
            }
            tiles.append(company)
        }
        return IncidentReportCard(
            id: report.id,
            subject: report.subject ?? "-",
            companyChip: showsOnlyCompanyStatus ? company : nil,
            statusTiles: tiles,
            typeName: IncidentText.typeName(report.incidentType, languageCode: languageCode),
            siteName: isSiteUser ? IncidentText.filled(report.site?.name) : nil,
            assignedTo: report.assigneeText,
            summary: report.description ?? "-",
            incidentDateText: report.incidentDate.map { IncidentText.moment($0, clock: clock) },
            createdText: IncidentText.moment(report.createdAt, clock: clock),
            attachmentCount: report.documents.count,
            actionRows: rows
        )
    }

    public func open(_ report: IncidentReport) {
        navigation.push(.incidentReport(report))
    }

    public func add() {
        guard canAdd else { return }
        navigation.push(.incidentReportForm(nil))
    }

    public func edit(_ report: IncidentReport) {
        guard canAdd else { return }
        navigation.push(.incidentReportForm(report))
    }

    /// The answer or assignment sheet's answer: the list and the badges load again.
    public func sheetSaved() async {
        changes.recordChange()
        await reappeared()
    }

    /// Deletes a report after the user confirmed.
    public func delete(_ report: IncidentReport) async {
        guard canAdd, busyReportID == nil else { return }
        busyReportID = report.id
        defer { busyReportID = nil }
        do {
            try await reports.deleteReport(id: report.id)
            list.remove(id: report.id)
            messages.showSuccess(.key(.incidentReportDeletedSuccessfully))
            await counts.refresh()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    // MARK: Export

    /// Downloads the filtered list as a file and hands it to the share sheet. The export
    /// always names the tab's kind.
    public func export(_ format: AttendanceExportFormat) async {
        guard canExport, !isExporting else { return }
        isExporting = true
        defer { isExporting = false }
        var exported = criteria.current
        exported.reportType = selectedTab.reportType
        do {
            let data = try await reports.exportReports(exported, format: format)
            let url = try files.save(data, named: TaskExport.fileName("incident-report-list", format: format, clock: clock))
            exportedFile = ExportedFile(url: url)
            messages.showSuccess(.key(.fileDownloadedSuccessfully))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
