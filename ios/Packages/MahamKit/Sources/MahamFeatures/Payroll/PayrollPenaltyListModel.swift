import Foundation
import Observation
import MahamCore

/// The tabs of a payroll month's penalty list, in the Flutter screen's order.
public enum PayrollPenaltyTab: String, Sendable, Hashable, CaseIterable, Identifiable {
    case penalties
    /// Penalties for missed selfies, which only employees are asked for.
    case selfie
    case tasks
    case approvals
    case manualEntries

    public var id: String { rawValue }

    public var title: LKey {
        switch self {
        case .penalties: return .penalties
        case .selfie: return .selfiePenalties
        case .tasks: return .taskPenalties
        case .approvals: return .payrollAttendanceApprovals
        case .manualEntries: return .payrollManualAttendanceEntry
        }
    }
}

/// What waits for the company in one workforce's tabs: pending penalties, open selfie
/// requests, and requests at the company's step. Decided rows stay listed so they can be
/// revoked, but they are not counted.
public struct PayrollPenaltyCounts: Sendable, Hashable {
    public var penalties: Int
    public var selfie: Int
    public var approvals: Int
    public var manualEntries: Int

    public init(penalties: Int = 0, selfie: Int = 0, approvals: Int = 0, manualEntries: Int = 0) {
        self.penalties = penalties
        self.selfie = selfie
        self.approvals = approvals
        self.manualEntries = manualEntries
    }

    /// The workforce tab's badge.
    public var total: Int { penalties + selfie + approvals + manualEntries }

    /// Nil for the task penalties, whose tab has no count.
    public func count(for tab: PayrollPenaltyTab) -> Int? {
        switch tab {
        case .penalties: return penalties
        case .selfie: return selfie
        case .tasks: return nil
        case .approvals: return approvals
        case .manualEntries: return manualEntries
        }
    }
}

/// The rules of a payroll month's penalty list (Flutter `PayrollPenaltyListScreen` and
/// `PenaltyTabCountLoader`): each tab is one of the company's lists, locked to the month,
/// to what can still change the month's salaries, and to the chosen workforce.
public enum PayrollPenaltyRules {
    /// Pending penalties to decide and approved ones that can still be revoked.
    static let penaltyStatuses: [PenaltyStatus] = [.pending, .approved]
    /// A missed selfie's penalty is approved when it is raised; it can only be revoked.
    static let selfieStatuses: [PenaltyStatus] = [.approved]
    static let approvalStatuses: [AttendanceApprovalStatus] = [.pending, .rejected]
    static let manualStatuses: [ManualEntryStatus] = [.pending, .applied]
    /// The approval and manual entry tabs load this many rows in one page and keep the
    /// ones that matter here, as the Flutter screen does: the server cannot filter on
    /// whether a decision still settles its day.
    public static let reviewLimit = 500

    /// The selfie tab is offered for employees only.
    public static func tabs(for workforce: Workforce) -> [PayrollPenaltyTab] {
        PayrollPenaltyTab.allCases.filter { $0 != .selfie || workforce == .employees }
    }

    /// The tab to show after the workforce changed: the same one, or the penalties when
    /// the new workforce has no selfie tab.
    public static func tab(_ tab: PayrollPenaltyTab, for workforce: Workforce) -> PayrollPenaltyTab {
        tabs(for: workforce).contains(tab) ? tab : .penalties
    }

    /// A penalty stays in a tab while its status is one the tab lists.
    static func keeps(_ penalty: Penalty, in statuses: [PenaltyStatus]) -> Bool {
        let status = penalty.status ?? PenaltyStatus.pending.rawValue
        return statuses.contains { $0.rawValue == status }
    }

    /// A request still at the company's step, or a rejection that settles its day and
    /// can be revoked.
    static func isReviewRow(_ approval: AttendanceApproval) -> Bool {
        AttendanceApprovalRules.isPending(approval.companyStatus) || AttendanceApprovalRules.mayRevokeDayFinal(approval)
    }

    /// A pending request, or an applied one that settles its day and can be revoked.
    static func isReviewRow(_ request: ManualEntryRequest) -> Bool {
        ManualEntryRules.isPending(request) || ManualEntryRules.mayRevokeDayFinal(request)
    }
}

/// What the payroll penalty list and its tabs talk to.
@MainActor
public struct PayrollPenaltyServices {
    let session: SessionStore
    let navigation: NavigationState
    let messages: MessageCenter
    let penalties: any PenaltyRepository
    let tasks: any TaskRepository
    let approvals: any AttendanceApprovalRepository
    let selfieRequests: any SelfieRequestRepository
    /// The menu's waiting counts, which a decision changes.
    let counts: PendingCounts
    let penaltyChanges: PenaltyChangeLog
    let approvalChanges: ApprovalChangeLog
    let payrollChanges: PayrollChangeLog
    let timekeeper: Timekeeper

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        penalties: any PenaltyRepository,
        tasks: any TaskRepository,
        approvals: any AttendanceApprovalRepository,
        selfieRequests: any SelfieRequestRepository,
        counts: PendingCounts,
        penaltyChanges: PenaltyChangeLog,
        approvalChanges: ApprovalChangeLog,
        payrollChanges: PayrollChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.penalties = penalties
        self.tasks = tasks
        self.approvals = approvals
        self.selfieRequests = selfieRequests
        self.counts = counts
        self.penaltyChanges = penaltyChanges
        self.approvalChanges = approvalChanges
        self.payrollChanges = payrollChanges
        self.timekeeper = timekeeper
    }

    var clock: CompanyClock { session.companyClock(now: timekeeper.now) }
}

/// What every tab of the payroll penalty list does with the shared choices.
@MainActor
protocol PayrollPenaltyListTab: AnyObject {
    /// Loads the rows unless they were loaded with the current choices.
    func show() async
    /// The workforce tab and the search, applied the next time the tab is shown.
    func narrow(workforce: Workforce, search: String?)
    /// Takes in what changed on a screen above; true when something did.
    func reappeared() async -> Bool
    /// Told after the tab decided or revoked a row, so the counts are read again.
    var onChange: (@MainActor () async -> Void)? { get set }
}

/// "Penalty List" of a payroll month (Flutter `PayrollPenaltyListScreen`): employees'
/// and site supervisors' tabs with what waits in each, and in each workforce the month's
/// penalties, selfie penalties, task penalties, attendance approvals and manual entries
/// that can still change salaries, to decide or revoke before they are released.
@MainActor
@Observable
public final class PayrollPenaltyListModel {
    public let period: PayrollMonth
    public private(set) var workforce: Workforce
    public private(set) var tab: PayrollPenaltyTab = .penalties
    /// Each workforce's counts, once they were read.
    public private(set) var counts: [Workforce: PayrollPenaltyCounts] = [:]

    public let penalties: PayrollPenaltyTabModel
    public let selfie: PayrollPenaltyTabModel
    public let tasks: PayrollTaskPenaltyTabModel
    public let approvals: PayrollApprovalTabModel
    public let manualEntries: PayrollManualEntryTabModel

    @ObservationIgnored private let services: PayrollPenaltyServices
    @ObservationIgnored private let range: (from: String, to: String)?
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private var search: String?
    @ObservationIgnored private var countGeneration = 0

    public init(period: PayrollMonth, services: PayrollPenaltyServices) {
        self.period = period
        self.services = services
        self.workforce = period.workforce
        let range = PayrollLeaveRules.dateRange(of: period, clock: services.clock)
        self.range = range
        self.searchField = ListSearch(sleep: services.timekeeper.sleep)
        let workforce = period.workforce
        penalties = PayrollPenaltyTabModel(
            query: PenaltyQuery(
                statuses: PayrollPenaltyRules.penaltyStatuses,
                fromDate: range?.from,
                toDate: range?.to,
                workforce: workforce
            ),
            services: services
        )
        selfie = PayrollPenaltyTabModel(
            query: PenaltyQuery(
                statuses: PayrollPenaltyRules.selfieStatuses,
                source: .selfie,
                fromDate: range?.from,
                toDate: range?.to,
                workforce: workforce
            ),
            services: services
        )
        tasks = PayrollTaskPenaltyTabModel(
            query: TaskPenaltyQuery(workforce: workforce, decision: .applied, fromDate: range?.from, toDate: range?.to),
            services: services
        )
        approvals = PayrollApprovalTabModel(
            query: AttendanceApprovalQuery(
                workforce: workforce,
                companyStatuses: PayrollPenaltyRules.approvalStatuses,
                fromDate: range?.from,
                toDate: range?.to
            ),
            services: services
        )
        manualEntries = PayrollManualEntryTabModel(
            query: ManualEntryQuery(
                workforce: workforce,
                statuses: PayrollPenaltyRules.manualStatuses,
                fromDate: range?.from,
                toDate: range?.to,
                hasPenalty: true
            ),
            services: services
        )
        for tab in allTabs {
            tab.onChange = { [weak self] in
                await self?.tabChanged()
            }
        }
    }

    private var allTabs: [any PayrollPenaltyListTab] {
        [penalties, selfie, tasks, approvals, manualEntries]
    }

    private var shownTab: any PayrollPenaltyListTab {
        switch tab {
        case .penalties: return penalties
        case .selfie: return selfie
        case .tasks: return tasks
        case .approvals: return approvals
        case .manualEntries: return manualEntries
        }
    }

    public var canUse: Bool { services.session.access.allows(PayrollRules.manage) }

    public var tabs: [PayrollPenaltyTab] { PayrollPenaltyRules.tabs(for: workforce) }

    /// `February 2026`, after the hint.
    public func monthTitle(languageCode: String) -> String {
        services.clock.monthText(month: period.month, year: period.year, pattern: "MMMM yyyy", languageCode: languageCode)
    }

    /// The workforce tab's badge; nil until the counts were read.
    public func count(for workforce: Workforce) -> Int? {
        counts[workforce]?.total
    }

    /// A module tab's badge in the chosen workforce; nil for task penalties and until the
    /// counts were read.
    public func count(for tab: PayrollPenaltyTab) -> Int? {
        counts[workforce]?.count(for: tab)
    }

    // MARK: Loading

    public func start() async {
        guard canUse else { return }
        async let counted: Void = refreshCounts()
        await shownTab.show()
        await counted
    }

    /// Call when the screen comes back to the front: a row decided on its own screen
    /// changes the tabs and the counts.
    public func reappeared() async {
        guard canUse else { return }
        var changed = false
        for tab in allTabs {
            if await tab.reappeared() {
                changed = true
            }
        }
        if changed {
            await tabChanged()
        }
    }

    public func select(_ workforce: Workforce) async {
        guard canUse, workforce != self.workforce else { return }
        self.workforce = workforce
        tab = PayrollPenaltyRules.tab(tab, for: workforce)
        for tab in allTabs {
            tab.narrow(workforce: workforce, search: search)
        }
        await shownTab.show()
    }

    public func select(_ tab: PayrollPenaltyTab) async {
        guard canUse, tabs.contains(tab) else { return }
        self.tab = tab
        await shownTab.show()
    }

    /// One search for every tab: the tab on screen loads at once, the others when shown.
    public func search(_ text: String) async {
        guard canUse, let query = await searchField.settle(text) else { return }
        search = query.isEmpty ? nil : query
        for tab in allTabs {
            tab.narrow(workforce: workforce, search: search)
        }
        await shownTab.show()
    }

    // MARK: Counts

    /// Both workforces' counts at once, each call on its own: a failed one counts 0.
    func refreshCounts() async {
        countGeneration += 1
        let mine = countGeneration
        async let employees = readCounts(of: .employees)
        async let supervisors = readCounts(of: .siteSupervisors)
        let found: [Workforce: PayrollPenaltyCounts] = [.employees: await employees, .siteSupervisors: await supervisors]
        guard mine == countGeneration else { return }
        counts = found
    }

    private func readCounts(of workforce: Workforce) async -> PayrollPenaltyCounts {
        let access = services.session.access
        let penalties = services.penalties
        let approvals = services.approvals
        let selfieRequests = services.selfieRequests
        let from = range?.from
        let to = range?.to
        let showsPenalties = access.allows(PenaltyRules.list)
        let showsSelfie = showsPenalties && PayrollPenaltyRules.tabs(for: workforce).contains(.selfie)
        let showsApprovals = access.allows(AttendanceApprovalRules.list)
        let showsManualEntries = access.allows(ManualEntryRules.list)

        async let pending: Int = Self.count(showsPenalties) {
            let query = PenaltyQuery(statuses: [.pending], source: .standard, fromDate: from, toDate: to, workforce: workforce)
            return try await penalties.penalties(query, page: 1, limit: 1).total
        }
        async let missed: Int = Self.count(showsSelfie) {
            let query = SelfieRequestQuery(listType: .missed, fromDate: from, toDate: to, workforce: workforce)
            return try await selfieRequests.requests(query, page: 1, limit: 1).total
        }
        async let waiting: Int = Self.count(showsApprovals) {
            let query = AttendanceApprovalQuery(workforce: workforce, companyStatus: .pending, fromDate: from, toDate: to)
            return try await approvals.approvals(query, page: 1, limit: 1).total
        }
        async let manual: Int = Self.count(showsManualEntries) {
            let query = ManualEntryQuery(workforce: workforce, status: .pending, fromDate: from, toDate: to, hasPenalty: true)
            return try await approvals.manualEntries(query, page: 1, limit: 1).total
        }
        return PayrollPenaltyCounts(
            penalties: await pending,
            selfie: await missed,
            approvals: await waiting,
            manualEntries: await manual
        )
    }

    /// A count the user may read, or 0.
    private nonisolated static func count(_ allowed: Bool, read: @Sendable () async throws -> Int?) async -> Int {
        guard allowed else { return 0 }
        return ((try? await read()) ?? nil) ?? 0
    }

    /// A row was decided or revoked: the counts change, and so do the month's salaries.
    private func tabChanged() async {
        services.payrollChanges.recordChange()
        await refreshCounts()
    }
}
