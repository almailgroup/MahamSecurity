import Foundation
import Observation
import MahamCore

/// "Visitor" (Flutter `VisitorLogView`): a guard's own visitor log, where visitors are
/// registered, scanned, changed and deleted; or the log the owner, company staff and site
/// supervisors read, filter, export and (as their role allows) delete from.
///
/// Opened from a site's own screen, the list keeps to that site.
@MainActor
@Observable
public final class VisitorListModel {
    public let list: PagedList<Visitor>
    public let initialSite: SiteOption?
    public private(set) var filters: VisitorFilters
    public private(set) var sites: [SiteOption] = []
    public private(set) var employees: [EmployeeOption] = []
    /// The visitor whose deletion is under way.
    public private(set) var busyVisitorID: String?
    /// The visitor whose one-tap check-out is under way.
    public private(set) var checkingOutVisitorID: String?
    /// True while "Add" looks up the guard's running schedule.
    public private(set) var isCheckingSchedule = false
    public private(set) var isExporting = false
    /// Set when an export has been saved; the screen offers it in the share sheet.
    public var exportedFile: ExportedFile?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let visitors: any VisitorRepository
    @ObservationIgnored private let scheduling: any SchedulingRepository
    @ObservationIgnored private let directory: any DirectoryRepository
    @ObservationIgnored private let changes: VisitorChangeLog
    @ObservationIgnored private let isCheckedIn: @MainActor () -> Bool
    @ObservationIgnored private let files: any ExportFileStore
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<VisitorQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private var seenRevision: Int
    @ObservationIgnored private var hasStarted = false

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        visitors: any VisitorRepository,
        scheduling: any SchedulingRepository,
        directory: any DirectoryRepository,
        changes: VisitorChangeLog,
        isCheckedIn: @escaping @MainActor () -> Bool,
        initialSite: SiteOption? = nil,
        files: any ExportFileStore = TemporaryExportFileStore(),
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.visitors = visitors
        self.scheduling = scheduling
        self.directory = directory
        self.changes = changes
        self.isCheckedIn = isCheckedIn
        self.initialSite = initialSite
        self.files = files
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
        // A list opened for one site starts on that site; the general list on the filters
        // used last in this session.
        let filters = initialSite == nil
            ? session.filterMemory.recall(VisitorFilters.self, in: VisitorListModel.self) ?? VisitorFilters()
            : VisitorFilters(site: initialSite)
        self.filters = filters
        let criteria = SharedValue(Self.query(filters: filters, search: ""))
        self.criteria = criteria
        // The Flutter list trims and lower-cases the search before it sends it.
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        }
        self.list = PagedList<Visitor> { page, limit in
            let answer = try await visitors.visitors(criteria.current, page: page, limit: limit)
            return Page(items: answer.visitors, total: answer.total)
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    // MARK: Who sees what

    /// A guard's own log, with registering and scanning; every other account reads.
    public var isGuardLog: Bool { session.accountType == .guard }

    /// A guard always; the owner and site supervisors always; a staff member needs
    /// `visitor_list`.
    public var canView: Bool {
        isGuardLog || session.access.allows(AccessRule.managers(.key(.visitorList)))
    }

    public var canAdd: Bool { isGuardLog }

    public var canScan: Bool { isGuardLog }

    /// The owner and company staff filter by site, unless the list was opened for one.
    public var showsSiteFilter: Bool {
        !isGuardLog && initialSite == nil && session.accountType.showsSiteFilterInLists
    }

    public var showsEmployeeFilter: Bool { !isGuardLog }

    /// Only the readers' list has the export, once it has rows.
    public var canExport: Bool { !isGuardLog && canView && !list.items.isEmpty }

    /// Only a guard changes a visitor.
    public var showsEdit: Bool { isGuardLog }

    /// A guard and the owner delete; a staff member needs `visitor_delete`; a site
    /// supervisor does not.
    public var showsDelete: Bool {
        switch session.accountType {
        case .guard, .company: return true
        case .companyRole: return session.access.allows(.key(.visitorDelete))
        default: return false
        }
    }

    /// Under the empty title. A guard's empty log offers "Add Visitor" itself, so it needs
    /// no words about a button.
    public var emptyMessage: LKey? {
        isGuardLog ? nil : .showVisitorListDesc
    }

    public var isFilterApplied: Bool {
        filters.fromDate != nil || filters.toDate != nil || filters.employee != nil
            || (filters.site != nil && filters.site?.id != initialSite?.id)
    }

    // MARK: Loading

    /// The list, and for the readers the choices of the filter.
    public func start() async {
        guard canView, !hasStarted else { return }
        hasStarted = true
        async let options: Void = loadOptions()
        await list.loadIfNeeded()
        await options
    }

    private func loadOptions() async {
        guard !isGuardLog else { return }
        // A missing list leaves the filter's choice empty, as in the Flutter sheet.
        if showsSiteFilter, let found = try? await directory.sites() {
            sites = found
        }
        if let found = try? await directory.employees() {
            employees = found
        }
    }

    /// Call when the screen comes back to the front: a visitor registered, changed or
    /// scanned above makes the list load again.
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
        criteria.current = Self.query(filters: filters, search: searchField.applied)
        await list.reload()
    }

    static func query(filters: VisitorFilters, search: String) -> VisitorQuery {
        VisitorQuery(
            search: search.isEmpty ? nil : search,
            siteID: filters.site?.id,
            employeeID: filters.employee?.id,
            fromDate: filters.fromDate,
            toDate: filters.toDate
        )
    }

    // MARK: Filters

    public func makeFilterDraft() -> VisitorFilterDraft {
        VisitorFilterDraft(
            applied: filters,
            sites: sites,
            employees: employees,
            showsSiteFilter: showsSiteFilter,
            showsEmployeeFilter: showsEmployeeFilter,
            canClear: isFilterApplied,
            clock: clock
        )
    }

    public func apply(_ draft: VisitorFilterDraft) async {
        filters = draft.selection
        rememberFilters()
        await reload()
    }

    /// "Clear" goes back to the site the list was opened for and keeps the search.
    public func clearFilters() async {
        filters = VisitorFilters(site: initialSite)
        rememberFilters()
        await reload()
    }

    private func rememberFilters() {
        guard initialSite == nil else { return }
        session.filterMemory.remember(filters, in: VisitorListModel.self, unfiltered: VisitorFilters())
    }

    // MARK: Rows

    public func card(for visitor: Visitor) -> VisitorCard {
        VisitorCard(visitor: visitor, clock: clock, showsEdit: showsEdit, showsDelete: showsDelete)
    }

    public func open(_ visitor: Visitor) {
        navigation.push(.visitorDetails(visitor))
    }

    public func edit(_ visitor: Visitor) {
        guard showsEdit else { return }
        navigation.push(.visitorForm(.edit(visitor, fromDetails: false)))
    }

    /// "Check-out" on a visitor still inside: saved at once with the time now, with the
    /// visitor's stored civil ID or passport. The card then shows the check-out; other
    /// screens load again. A visitor whose identity cannot go as stored opens its form
    /// instead, with the check-out filled in.
    public func checkOut(_ visitor: Visitor) async {
        guard showsEdit, visitor.isCheckedIn, checkingOutVisitorID == nil, busyVisitorID == nil else { return }
        checkingOutVisitorID = visitor.id
        defer { checkingOutVisitorID = nil }
        guard let updated = await VisitorCheckOut.save(
            visitor,
            fromDetails: false,
            now: timekeeper.now(),
            clock: clock,
            visitors: visitors,
            navigation: navigation,
            messages: messages,
            changes: changes
        ) else { return }
        list.update(updated)
        seenRevision = changes.revision
    }

    /// Deletes a visitor after the user confirmed.
    public func delete(_ visitor: Visitor) async {
        guard showsDelete, busyVisitorID == nil, checkingOutVisitorID == nil else { return }
        busyVisitorID = visitor.id
        defer { busyVisitorID = nil }
        do {
            try await visitors.deleteVisitor(id: visitor.id)
            list.remove(id: visitor.id)
            messages.showSuccess(.key(.visitorDeletedSuccessfully))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    // MARK: Registering and scanning

    /// A guard registers a visitor at the site of the schedule they are checked in on.
    /// Without a check-in, or without a schedule, the guard is told which is missing.
    public func add() async {
        guard canAdd, !isCheckingSchedule else { return }
        isCheckingSchedule = true
        defer { isCheckingSchedule = false }
        let schedule: RunningSchedule?
        do {
            schedule = try await scheduling.runningSchedule()
        } catch {
            TaskErrors.report(error, to: messages)
            return
        }
        guard isCheckedIn() else {
            messages.show(.key(.youMustCheckInFirstBeforeYouCanAddA), kind: .error)
            return
        }
        guard let siteID = VisitorText.filled(schedule?.site?.id) else {
            messages.show(.key(.pleaseScheduleYourAssignmentBeforeAddingAVisitor), kind: .error)
            return
        }
        navigation.push(.visitorForm(.add(siteID: siteID)))
    }

    public func scan() {
        guard canScan else { return }
        navigation.push(.visitorScan)
    }

    // MARK: Export

    /// Downloads the filtered list as a file and hands it to the share sheet.
    public func export(_ format: AttendanceExportFormat) async {
        guard canExport, !isExporting else { return }
        isExporting = true
        defer { isExporting = false }
        do {
            let data = try await visitors.exportVisitors(criteria.current, format: format)
            let url = try files.save(data, named: TaskExport.fileName("visitor-report", format: format, clock: clock))
            exportedFile = ExportedFile(url: url)
            messages.showSuccess(.key(.fileDownloadedSuccessfully))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
