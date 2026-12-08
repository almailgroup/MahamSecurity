import Foundation
import Observation
import MahamCore

/// The filters of the approval list: the request type, the two steps, and the days the
/// requests were raised on.
public struct AttendanceApprovalFilters: Sendable, Hashable {
    public var type: AttendanceApprovalType?
    public var siteStatus: AttendanceApprovalStatus?
    public var companyStatus: AttendanceApprovalStatus?
    public var fromDate: String?
    public var toDate: String?

    public init(
        type: AttendanceApprovalType? = nil,
        siteStatus: AttendanceApprovalStatus? = nil,
        companyStatus: AttendanceApprovalStatus? = nil,
        fromDate: String? = nil,
        toDate: String? = nil
    ) {
        self.type = type
        self.siteStatus = siteStatus
        self.companyStatus = companyStatus
        self.fromDate = fromDate
        self.toDate = toDate
    }

    public var isApplied: Bool {
        type != nil || siteStatus != nil || companyStatus != nil || fromDate != nil || toDate != nil
    }
}

/// The approval filter sheet while the user is still choosing.
public struct AttendanceApprovalFilterDraft: Sendable {
    public var type: AttendanceApprovalType?
    public var siteStatus: AttendanceApprovalStatus?
    public var companyStatus: AttendanceApprovalStatus?
    public var dates: DateRangeDraft
    public let siteStatusChoices: [AttendanceApprovalStatus]
    public let companyStatusChoices: [AttendanceApprovalStatus]

    /// Days run from the start of the year before last up to today.
    init(applied: AttendanceApprovalFilters, isSiteSide: Bool, clock: CompanyClock) {
        type = applied.type
        siteStatus = applied.siteStatus
        companyStatus = applied.companyStatus
        siteStatusChoices = AttendanceApprovalRules.siteStatusChoices(isSiteSide: isSiteSide)
        companyStatusChoices = AttendanceApprovalRules.companyStatusChoices
        dates = DateRangeDraft.recentYears(
            fromDay: applied.fromDate,
            toDay: applied.toDate,
            canClear: applied.isApplied,
            clock: clock
        )
    }

    public var selection: AttendanceApprovalFilters {
        AttendanceApprovalFilters(
            type: type,
            siteStatus: siteStatus.flatMap { siteStatusChoices.contains($0) ? $0 : nil },
            companyStatus: companyStatus,
            fromDate: dates.fromDay,
            toDate: dates.toDay
        )
    }
}

extension DateRangeDraft {
    /// From the first of January of the year before last up to today, as the request
    /// filters allow.
    static func recentYears(fromDay: String?, toDay: String?, canClear: Bool, clock: CompanyClock) -> DateRangeDraft {
        let now = clock.now()
        let year = clock.calendar.component(.year, from: now) - 2
        let earliest = clock.calendar.date(from: DateComponents(year: year, month: 1, day: 1)) ?? now
        return DateRangeDraft(
            fromDay: fromDay,
            toDay: toDay,
            earliestDate: earliest,
            latestDate: now,
            canClear: canClear,
            clock: clock
        )
    }
}

/// "Attendance Approval" (Flutter `AttendanceApprovalListScreen`): late check-in and early
/// check-out requests, for employees and for site supervisors, to search and filter. A
/// reviewer approves or rejects a request whose turn it is; the company revokes the
/// rejection that decides a day.
@MainActor
@Observable
public final class AttendanceApprovalListModel {
    public let list: PagedList<AttendanceApproval>
    public private(set) var workforce: Workforce = .employees
    public private(set) var filters = AttendanceApprovalFilters()

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let approvals: any AttendanceApprovalRepository
    @ObservationIgnored private let changes: ApprovalChangeLog
    @ObservationIgnored private let counts: PendingCounts
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<AttendanceApprovalQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private var seenRevision: Int

    public init(
        session: SessionStore,
        navigation: NavigationState,
        approvals: any AttendanceApprovalRepository,
        changes: ApprovalChangeLog,
        counts: PendingCounts,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.approvals = approvals
        self.changes = changes
        self.counts = counts
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
        let accountType = session.accountType
        let criteria = SharedValue(AttendanceApprovalQuery(
            workforce: AttendanceApprovalRules.showsWorkforceTabs(accountType) ? .employees : nil,
            isSiteSide: AttendanceApprovalRules.isSiteSide(accountType)
        ))
        let remembered = session.filterMemory.recall(AttendanceApprovalFilters.self, in: AttendanceApprovalListModel.self)
        if let remembered {
            Self.copy(remembered, into: criteria)
        }
        self.filters = remembered ?? AttendanceApprovalFilters()
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep)
        self.list = PagedList<AttendanceApproval> { page, limit in
            let answer = try await approvals.approvals(criteria.current, page: page, limit: limit)
            return Page(items: answer.approvals, total: answer.total)
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    public var canView: Bool { session.access.allows(AttendanceApprovalRules.list) }

    public var showsWorkforceTabs: Bool { AttendanceApprovalRules.showsWorkforceTabs(session.accountType) }

    public var isFilterApplied: Bool { filters.isApplied }

    private var mayAnswer: Bool { session.access.allows(AttendanceApprovalRules.answer) }

    private var mayRevoke: Bool { session.access.allows(AttendanceApprovalRules.revoke) }

    /// The requests that wait in a tab, from the dashboard's counts.
    public func pendingCount(_ workforce: Workforce) -> Int? {
        counts.summary?[workforce == .siteSupervisors ? .pendingApprovalsSiteSupervisors : .pendingApprovals]
    }

    // MARK: Loading

    /// The first rows, and the tabs' counts, which a list opened from a notification
    /// does not have yet.
    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
        await counts.refresh()
    }

    /// A request answered or revoked on a screen above makes the list load again.
    public func reappeared() async {
        guard canView, changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        await list.refresh()
    }

    /// After an approve, a reject or a revoke on the list itself.
    public func changed() async {
        seenRevision = changes.revision
        await list.refresh()
    }

    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        criteria.current.search = query.isEmpty ? nil : query
        await list.reload()
    }

    public func select(_ workforce: Workforce) async {
        guard showsWorkforceTabs, workforce != self.workforce else { return }
        self.workforce = workforce
        criteria.current.workforce = workforce
        await list.reload()
    }

    // MARK: Filters

    public func makeFilterDraft() -> AttendanceApprovalFilterDraft {
        AttendanceApprovalFilterDraft(
            applied: filters,
            isSiteSide: AttendanceApprovalRules.isSiteSide(session.accountType),
            clock: clock
        )
    }

    public func apply(_ draft: AttendanceApprovalFilterDraft) async {
        filters = draft.selection
        await reloadWithFilters()
    }

    public func clearFilters() async {
        filters = AttendanceApprovalFilters()
        await reloadWithFilters()
    }

    private func reloadWithFilters() async {
        session.filterMemory.remember(filters, in: AttendanceApprovalListModel.self, unfiltered: AttendanceApprovalFilters())
        Self.copy(filters, into: criteria)
        await list.reload()
    }

    private static func copy(_ filters: AttendanceApprovalFilters, into criteria: SharedValue<AttendanceApprovalQuery>) {
        criteria.current.type = filters.type
        criteria.current.siteStatus = filters.siteStatus
        criteria.current.companyStatus = filters.companyStatus
        criteria.current.fromDate = filters.fromDate
        criteria.current.toDate = filters.toDate
    }

    // MARK: Rows

    public func card(for approval: AttendanceApproval, languageCode: String) -> AttendanceApprovalCard {
        AttendanceRequestPresenter.card(
            approval,
            isDetails: false,
            canAnswer: mayAnswer && AttendanceApprovalRules.isOpen(approval, for: session.accountType),
            canRevoke: mayRevoke && AttendanceApprovalRules.mayRevokeDayFinal(approval),
            clock: clock,
            languageCode: languageCode
        )
    }

    public func open(_ approval: AttendanceApproval) {
        navigation.push(.attendanceApprovalDetails(approval))
    }
}
