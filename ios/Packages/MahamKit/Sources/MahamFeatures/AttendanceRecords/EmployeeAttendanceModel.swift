import Foundation
import Observation
import MahamCore

/// What a day's card shows, worked out once per row.
public struct AttendanceDayCard: Sendable, Hashable {
    public let personName: String?
    public let profileImagePath: String?
    public let siteName: String?
    /// `Dec, 01, 2026`
    public let dateText: String?
    /// Named only for an absence, a leave, a holiday and a week off.
    public let status: AttendanceDayStatus?
    public let effectiveHours: String
    public let grossHours: String
    public let action: AttendanceDayAction?
    public let backlog: AttendanceApprovalBacklog
    public let selfieReminderCount: Int
    public let pendingManualEntryCount: Int
    public let hasPunches: Bool

    public init(day: DailyAttendance, clock: CompanyClock) {
        personName = AttendanceDayReader.capitalized(day.person?.name)
        profileImagePath = day.person?.profileImage
        let site = day.site?.name?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        siteName = site.isEmpty ? nil : site
        dateText = day.date.map { clock.text($0, pattern: "MMM, dd, yyyy") }
        let shown = AttendanceDayReader.shownStatus(of: day)
        status = shown?.isNamedOnCard == true ? shown : nil
        effectiveHours = AttendanceDayReader.paddedHours(minutes: day.effectiveMinutes)
        grossHours = AttendanceDayReader.paddedHours(minutes: day.grossMinutes)
        action = AttendanceDayReader.cardAction(of: day)
        backlog = AttendanceDayReader.backlog(of: day)
        selfieReminderCount = day.selfieReminders.count
        pendingManualEntryCount = day.pendingManualEntries.count
        hasPunches = !day.periods.isEmpty
    }
}

/// The attendance of the people a manager looks after: a paged list of days with filters
/// by site, employee, status and date range, for the owner, company staff and site
/// supervisors.
@MainActor
@Observable
public final class EmployeeAttendanceModel {
    /// One day in the list.
    public struct Entry: Sendable, Hashable, Identifiable {
        public let id: String
        public let day: DailyAttendance
    }

    public let list: PagedList<Entry>
    public private(set) var workforce: Workforce = .employees
    public private(set) var filters: AttendanceFilters
    public private(set) var sites: [SiteOption] = []
    public private(set) var employees: [EmployeeOption] = []
    public private(set) var isExporting = false
    /// Set when an export has been saved; the screen offers it in the share sheet.
    public var exportedFile: ExportedFile?

    /// The site the list was opened for (from a site's own screen). It cannot be changed
    /// in the filter and does not count as one.
    public let initialSite: SiteOption?
    /// Opened from a figure of the Home "Today" card: the list starts on today and that
    /// status.
    public let todayStatus: AttendanceListFilter?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let attendances: any AttendanceRepository
    @ObservationIgnored private let directory: any DirectoryRepository
    @ObservationIgnored private let changes: AttendanceChangeLog
    @ObservationIgnored private let files: any ExportFileStore
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: Criteria
    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private var seenRevision: Int

    /// What the list's fetch reads. The fetch runs off the main actor's isolation rules,
    /// so the current filters are kept in a box it may read.
    private final class Criteria: @unchecked Sendable {
        private let lock = NSLock()
        private var query: AttendanceListQuery

        init(_ query: AttendanceListQuery) {
            self.query = query
        }

        var current: AttendanceListQuery {
            get { lock.withLock { query } }
            set { lock.withLock { query = newValue } }
        }
    }

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        attendances: any AttendanceRepository,
        directory: any DirectoryRepository,
        changes: AttendanceChangeLog,
        initialSite: SiteOption? = nil,
        todayStatus: AttendanceListFilter? = nil,
        files: any ExportFileStore = TemporaryExportFileStore(),
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.attendances = attendances
        self.directory = directory
        self.changes = changes
        self.initialSite = initialSite
        self.todayStatus = todayStatus
        self.files = files
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
        // A list opened for one site starts on that site, one opened from a figure of the
        // "Today" card on today and its status; the general list on the filters used last
        // in this session.
        let filters: AttendanceFilters
        if let todayStatus {
            let today = session.companyClock(now: timekeeper.now).today
            filters = AttendanceFilters(site: initialSite, status: todayStatus, fromDate: today, toDate: today)
        } else if initialSite == nil {
            filters = session.filterMemory.recall(AttendanceFilters.self, in: EmployeeAttendanceModel.self) ?? AttendanceFilters()
        } else {
            filters = AttendanceFilters(site: initialSite)
        }
        self.filters = filters
        let criteria = Criteria(Self.query(for: filters, workforce: .employees))
        self.criteria = criteria
        self.list = PagedList<Entry> { page, limit in
            let answer = try await attendances.employeeAttendance(criteria.current, page: page, limit: limit)
            let entries = answer.days.enumerated().map { index, day in
                Entry(id: day.id ?? "page-\(page)-\(index)", day: day)
            }
            return Page(items: entries, total: answer.total)
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    // MARK: Who sees what

    /// The owner and a site supervisor always; a staff member with `attendance_list`.
    public var canView: Bool {
        session.accountType != .companyRole || session.access.allows(.attendanceList)
    }

    /// The owner and company staff switch between employees and site supervisors; a site
    /// supervisor sees employees only.
    public var showsWorkforceTabs: Bool {
        session.accountType == .company || session.accountType == .companyRole
    }

    /// A site supervisor's list is titled "Employee Attendance", to tell it from their
    /// own.
    public var titleParts: [LKey] {
        showsWorkforceTabs ? [.attendance] : [.employee, .attendance]
    }

    public var showsSiteFilter: Bool {
        initialSite == nil && showsWorkforceTabs
    }

    public var isFilterApplied: Bool {
        filters.fromDate != nil || filters.toDate != nil
            || (filters.site != nil && filters.site?.id != initialSite?.id)
            || filters.employee != nil || filters.status != nil
    }

    // MARK: Loading

    /// The first load: the choices of the filter, then the list. Without the permission
    /// nothing is asked for.
    public func start() async {
        guard canView, !hasStarted else { return }
        hasStarted = true
        async let options: Void = loadOptions()
        await list.loadIfNeeded()
        await options
    }

    private func loadOptions() async {
        if showsWorkforceTabs {
            do {
                sites = try await directory.sites()
            } catch {
                report(error)
            }
        }
        do {
            employees = try await directory.employees()
        } catch {
            report(error)
        }
    }

    /// Call when the screen comes back to the front: a day that was changed in its detail
    /// makes the list load again.
    public func reappeared() async {
        guard changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        await list.refresh()
    }

    /// The status the list is narrowed to, said above the list with its "Clear".
    public var statusFilterTitle: LKey? { filters.status?.title }

    private func reload() async {
        if initialSite == nil, todayStatus == nil {
            // The list reopens on the employees' tab, so a site supervisor chosen on the
            // other tab is not kept.
            var kept = filters
            if workforce != .employees { kept.employee = nil }
            session.filterMemory.remember(kept, in: EmployeeAttendanceModel.self, unfiltered: AttendanceFilters())
        }
        criteria.current = Self.query(for: filters, workforce: workforce)
        await list.reload()
    }

    static func query(for filters: AttendanceFilters, workforce: Workforce) -> AttendanceListQuery {
        AttendanceListQuery(
            siteID: filters.site?.id,
            personID: filters.employee?.id,
            fromDate: filters.fromDate,
            toDate: filters.toDate,
            filter: filters.status,
            workforce: workforce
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

    public func makeFilterDraft() -> AttendanceFilterDraft {
        AttendanceFilterDraft(
            applied: filters,
            sites: sites,
            employees: employees,
            showsSiteFilter: showsSiteFilter,
            canClear: isFilterApplied,
            accountCreatedAt: session.user?.createdAt,
            clock: clock
        )
    }

    public func apply(_ draft: AttendanceFilterDraft) async {
        var selection = draft.selection
        // A list opened for one site stays on it.
        if !showsSiteFilter { selection.site = filters.site }
        filters = selection
        await reload()
    }

    public func clearFilters() async {
        filters = AttendanceFilters(site: initialSite)
        await reload()
    }

    // MARK: Rows

    public func card(for entry: Entry) -> AttendanceDayCard {
        AttendanceDayCard(day: entry.day, clock: clock)
    }

    public func open(_ entry: Entry) {
        navigation.push(.attendanceDay(entry.day))
    }

    public func map(for entry: Entry) -> AttendanceMapRequest {
        AttendanceMapRequest(day: entry.day, personName: entry.day.person?.name, clock: clock)
    }

    // MARK: Export

    /// Downloads the filtered list as a file and hands it to the share sheet.
    public func export(_ format: AttendanceExportFormat) async {
        guard canView, !isExporting else { return }
        isExporting = true
        defer { isExporting = false }
        do {
            let query = Self.query(for: filters, workforce: workforce)
            let data = try await attendances.exportEmployeeAttendance(query, format: format)
            let url = try files.save(data, named: exportFileName(format))
            exportedFile = ExportedFile(url: url)
            messages.showSuccess(.key(.fileDownloadedSuccessfully))
        } catch {
            report(error)
        }
    }

    /// `attendance-list-report-20261201093000.xlsx`
    func exportFileName(_ format: AttendanceExportFormat) -> String {
        let clock = clock
        let stamp = clock.text(clock.now(), pattern: "yyyyMMddHHmmss")
        return "attendance-list-report-\(stamp).\(format.fileExtension)"
    }

    private func report(_ error: any Error) {
        if error is CancellationError { return }
        messages.showError((error as? APIError) ?? .transport(String(describing: type(of: error))))
    }
}
