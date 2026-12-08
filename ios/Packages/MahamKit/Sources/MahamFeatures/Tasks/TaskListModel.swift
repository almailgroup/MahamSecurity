import Foundation
import Observation
import MahamCore

/// The task list ("Task List"), for the owner, company staff and site supervisors: a paged
/// list of tasks to search and filter, where tasks are added, edited and deleted, each as
/// the account type and the role's permissions allow, and exported.
///
/// The owner and company staff switch between employees' and site supervisors' tasks. A
/// site supervisor sees employees' tasks here; their own days are the "Site" tab, drawn
/// with `AssignedTasksModel`.
@MainActor
@Observable
public final class TaskListModel {
    public let list: PagedList<TaskEntry>
    public private(set) var workforce: Workforce = .employees
    public private(set) var filters: TaskFilters
    public private(set) var sites: [SiteOption] = []
    public private(set) var employees: [EmployeeOption] = []
    /// The task whose deletion is under way.
    public private(set) var busyTaskID: String?
    public private(set) var isExporting = false
    /// Set when an export has been saved; the screen offers it in the share sheet.
    public var exportedFile: ExportedFile?

    /// The site the list was opened for, from a site's own screen. It cannot be changed in
    /// the filter and does not count as one.
    public let initialSite: SiteOption?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let tasks: any TaskRepository
    @ObservationIgnored private let directory: any DirectoryRepository
    @ObservationIgnored private let changes: TaskChangeLog
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let files: any ExportFileStore
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<TaskListQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private var seenRevision: Int

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        tasks: any TaskRepository,
        directory: any DirectoryRepository,
        changes: TaskChangeLog,
        configuration: AppConfiguration? = nil,
        initialSite: SiteOption? = nil,
        files: any ExportFileStore = TemporaryExportFileStore(),
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.tasks = tasks
        self.directory = directory
        self.changes = changes
        self.configuration = configuration
        self.initialSite = initialSite
        self.files = files
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
        // A list opened for one site keeps to it; the general list starts on the filters
        // used last in this session.
        let filters = initialSite == nil
            ? session.filterMemory.recall(TaskFilters.self, in: TaskListModel.self) ?? TaskFilters()
            : TaskFilters()
        self.filters = filters
        let criteria = SharedValue(Self.query(filters: filters, workforce: .employees, search: "", initialSite: initialSite))
        self.criteria = criteria
        // The Flutter list lower-cases the search before it sends it.
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        }
        self.list = PagedList<TaskEntry> { page, limit in
            let answer = try await tasks.tasks(criteria.current, page: page, limit: limit)
            let entries = answer.tasks.enumerated().map { index, task in
                TaskEntry(id: task.id ?? "page-\(page)-\(index)", task: task)
            }
            return Page(items: entries, total: answer.total)
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    // MARK: Who sees what

    public var canView: Bool { TaskAccess.canViewList(session.access) }
    public var canAdd: Bool { TaskAccess.canAdd(session.access) }

    /// The owner and company staff switch between employees and site supervisors.
    public var showsWorkforceTabs: Bool {
        session.accountType == .company || session.accountType == .companyRole
    }

    /// A site supervisor's task list has a second tab with their own days.
    public var showsOwnDaysTab: Bool { session.accountType == .siteSupervisor }

    public var showsSiteFilter: Bool {
        initialSite == nil && showsWorkforceTabs
    }

    public var showsEmployeeFilter: Bool { workforce == .employees }

    public var isFilterApplied: Bool {
        filters.kind != nil || filters.employee != nil || filters.activity != nil || filters.pendingApprovalOnly
            || filters.fromDate != nil || filters.toDate != nil || filters.site != nil
    }

    /// The export is offered once the list has rows.
    public var canExport: Bool { canView && !list.items.isEmpty }

    // MARK: Loading

    /// The first load: the list, then the choices of the filter. Without the permission
    /// nothing is asked for.
    public func start() async {
        guard canView, !hasStarted else { return }
        hasStarted = true
        async let options: Void = loadOptions()
        await list.loadIfNeeded()
        await options
    }

    private func loadOptions() async {
        if showsSiteFilter, let found = try? await directory.sites() {
            sites = found
        }
        // A missing list leaves the filter's choice empty, as in the Flutter sheet.
        if let found = try? await directory.employees() {
            employees = found
        }
    }

    /// Call when the screen comes back to the front: a task saved on the form makes the
    /// list load again.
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

    private func reload() async {
        if initialSite == nil {
            // The list reopens on the employees' tab, so a site supervisor chosen on the
            // other tab is not kept.
            var kept = filters
            if workforce != .employees { kept.employee = nil }
            session.filterMemory.remember(kept, in: TaskListModel.self, unfiltered: TaskFilters())
        }
        criteria.current = Self.query(
            filters: filters,
            workforce: workforce,
            search: searchField.applied,
            initialSite: initialSite
        )
        await list.reload()
    }

    static func query(filters: TaskFilters, workforce: Workforce, search: String, initialSite: SiteOption?) -> TaskListQuery {
        TaskListQuery(
            search: search.isEmpty ? nil : search,
            employeeID: filters.employee?.id,
            siteID: filters.site?.id ?? initialSite?.id,
            fromDate: filters.fromDate,
            toDate: filters.toDate,
            kind: filters.kind,
            workforce: workforce,
            activity: filters.activity,
            pendingApprovalOnly: filters.pendingApprovalOnly
        )
    }

    // MARK: Workforce and filters

    /// Switching between employees and site supervisors drops the chosen employee.
    public func selectWorkforce(_ workforce: Workforce) async {
        guard showsWorkforceTabs, workforce != self.workforce else { return }
        self.workforce = workforce
        filters.employee = nil
        await reload()
    }

    public func makeFilterDraft() -> TaskFilterDraft {
        TaskFilterDraft(
            applied: filters,
            sites: sites,
            employees: employees,
            showsSiteFilter: showsSiteFilter,
            showsEmployeeFilter: showsEmployeeFilter,
            canClear: isFilterApplied,
            accountCreatedAt: session.user?.createdAt,
            clock: clock
        )
    }

    public func apply(_ draft: TaskFilterDraft) async {
        filters = draft.selection
        await reload()
    }

    public func clearFilters() async {
        filters = TaskFilters()
        await reload()
    }

    // MARK: Rows

    public func card(for entry: TaskEntry) -> TaskCard {
        TaskCard(
            task: entry.task,
            userID: session.user?.id,
            access: session.access,
            clock: clock,
            configuration: configuration
        )
    }

    /// The information button: the task's days.
    public func openDays(_ entry: TaskEntry) {
        guard TaskAccess.canOpenDays(session.access), let id = entry.task.id else { return }
        navigation.push(.taskDetails(id: id))
    }

    // MARK: Actions

    public func add() {
        guard canAdd else { return }
        navigation.push(.taskForm(.add(workforce)))
    }

    public func edit(_ entry: TaskEntry) {
        guard card(for: entry).showsEdit else { return }
        navigation.push(.taskForm(.edit(entry.task)))
    }

    /// Deletes a task, with all its days, after the user confirmed.
    public func delete(_ entry: TaskEntry) async {
        guard card(for: entry).showsDelete, busyTaskID == nil, let id = entry.task.id else { return }
        busyTaskID = id
        defer { busyTaskID = nil }
        do {
            try await tasks.deleteTask(id: id)
            list.remove(id: entry.id)
            messages.showSuccess(.key(.taskDeletedSuccessfully))
        } catch {
            report(error)
        }
    }

    // MARK: Export

    /// Downloads the filtered list as a file and hands it to the share sheet.
    public func export(_ format: AttendanceExportFormat) async {
        guard canExport, !isExporting else { return }
        isExporting = true
        defer { isExporting = false }
        do {
            let data = try await tasks.exportTasks(criteria.current, format: format)
            let url = try files.save(data, named: TaskExport.fileName("task-summary", format: format, clock: clock))
            exportedFile = ExportedFile(url: url)
            messages.showSuccess(.key(.fileDownloadedSuccessfully))
        } catch {
            report(error)
        }
    }

    private func report(_ error: any Error) {
        TaskErrors.report(error, to: messages)
    }
}

/// Names of exported task files: `task-summary-20261201093000.xlsx`.
enum TaskExport {
    static func fileName(_ prefix: String, format: AttendanceExportFormat, clock: CompanyClock) -> String {
        "\(prefix)-\(clock.text(clock.now(), pattern: "yyyyMMddHHmmss")).\(format.fileExtension)"
    }
}

enum TaskErrors {
    /// Shows a failed request; a cancellation is not news.
    @MainActor
    static func report(_ error: any Error, to messages: MessageCenter) {
        if error is CancellationError { return }
        messages.showError((error as? APIError) ?? .transport(String(describing: type(of: error))))
    }
}
