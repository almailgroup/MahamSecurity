import Foundation
import Observation
import MahamCore

/// The badge of a month card (Flutter `MonthStatusCard`): the server's state of a past
/// month, "Current" for this month and "Upcoming" for a later one.
public enum PayrollMonthBadge: Sendable, Hashable {
    case completed
    case partial
    case noEmployees
    case pending
    case current
    case upcoming
    /// A state the app does not know; the card shows no word.
    case unknown

    public var title: LKey? {
        switch self {
        case .completed: return .statusCompleted
        case .partial: return .statusPartial
        case .noEmployees: return .statusNoEmployees
        case .pending: return .statusPending
        case .current: return .statusCurrent
        case .upcoming: return .statusUpcoming
        case .unknown: return nil
        }
    }

    init(_ state: PayrollMonthState?) {
        switch state {
        case .completed: self = .completed
        case .partial: self = .partial
        case .noEmployees: self = .noEmployees
        case .pending: self = .pending
        case nil: self = .unknown
        }
    }
}

/// One month of the dashboard's month strip.
public struct PayrollMonthCard: Sendable, Hashable, Identifiable {
    public let month: Int
    public let year: Int
    public let badge: PayrollMonthBadge
    public let isSelected: Bool
    /// A month that has not begun cannot be chosen.
    public let isSelectable: Bool

    public var id: String { "\(year)-\(month)" }
}

/// The tiles under the month strip, in the Flutter dashboard's order.
public enum PayrollDashboardTile: String, Sendable, Hashable, CaseIterable, Identifiable {
    case leaveSummary
    case bankDetails
    case bonuses
    case penalties

    public var id: String { rawValue }

    public var title: LKey {
        switch self {
        case .leaveSummary: return .leaveSummary
        case .bankDetails: return .bankDetailsNextLineTitle
        case .bonuses: return .bonusAndPenaltyDeductions
        case .penalties: return .penaltyList
        }
    }
}

/// One figure of the month's totals.
public struct PayrollTotal: Sendable, Hashable, Identifiable {
    public let title: LKey
    public let value: String

    public var id: LKey { title }
}

/// "Manage Payslips" (Flutter `ManagePayslipsScreen`): a year, its months with how far
/// their payroll got, and for the chosen month the way to process and review it, its leave,
/// bank details, bonuses and penalties, and its totals. For one workforce: the employees
/// or the site supervisors.
@MainActor
@Observable
public final class ManagePayslipsModel {
    public let workforce: Workforce
    public private(set) var phase: LoadPhase = .idle
    public private(set) var selectedYear: Int
    public private(set) var selectedMonth: Int
    public private(set) var statuses: [PayrollMonthStatus] = []
    public private(set) var summary: PayrollDashboardSummary?
    public private(set) var isLoadingSummary = false

    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private var seenRevision: Int
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let payroll: any PayrollRepository
    @ObservationIgnored private let changes: PayrollChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(
        workforce: Workforce,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        payroll: any PayrollRepository,
        changes: PayrollChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.workforce = workforce
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.payroll = payroll
        self.changes = changes
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
        let clock = session.companyClock(now: timekeeper.now)
        let now = clock.monthAndYear(of: clock.now())
        selectedMonth = now.month
        selectedYear = now.year
    }

    public var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    public var canUse: Bool { session.access.allows(PayrollRules.manage) }

    private var now: (month: Int, year: Int) { clock.monthAndYear(of: clock.now()) }

    /// The company's own account was created in this month; nothing before it is shown.
    private var startMonth: (month: Int, year: Int)? {
        session.user?.createdAt.map { clock.monthAndYear(of: $0) }
    }

    // MARK: Loading

    public func start() async {
        guard canUse, !hasStarted else { return }
        hasStarted = true
        await load()
    }

    /// Call when the screen comes back to the front: the month loads again after payslips
    /// were released or salaries changed above it.
    public func reappeared() async {
        guard canUse, hasStarted, changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        await refresh()
    }

    /// Reads the year's months and the chosen month's totals.
    public func load() async {
        guard canUse else { return }
        phase = .loading
        await refresh()
    }

    public func refresh() async {
        guard canUse else { return }
        async let months: Void = loadStatuses()
        async let totals: Void = loadSummary()
        _ = await (months, totals)
    }

    private func loadStatuses() async {
        do {
            statuses = try await payroll.monthStatuses(year: selectedYear, workforce: workforce)
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                if phase == .loading { phase = .idle }
                hasStarted = false
                return
            }
            phase = .failed(((error as? APIError) ?? .transport(String(describing: type(of: error)))).summary)
        }
    }

    private func loadSummary() async {
        isLoadingSummary = true
        defer { isLoadingSummary = false }
        do {
            summary = try await payroll.dashboardSummary(month: selectedMonth, year: selectedYear, workforce: workforce)
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    // MARK: Year

    /// From the current year back to the year the company's account was created.
    public var years: [Int] {
        let current = now.year
        guard let first = startMonth?.year, first <= current else { return [current] }
        return Array((first...current).reversed())
    }

    /// The current year opens on the current month, any other on January.
    public func selectYear(_ year: Int) async {
        guard canUse, years.contains(year) else { return }
        selectedYear = year
        selectedMonth = year == now.year ? now.month : 1
        statuses = []
        summary = nil
        phase = .loading
        await refresh()
    }

    // MARK: Months

    public var monthCards: [PayrollMonthCard] {
        let now = now
        let start = startMonth
        return statuses
            .filter { status in
                guard let start else { return true }
                let year = status.year ?? selectedYear
                return Self.order(status.month, year) >= Self.order(start.month, start.year)
            }
            .map { status in
                let year = status.year ?? selectedYear
                let position = Self.order(status.month, year)
                let current = Self.order(now.month, now.year)
                let badge: PayrollMonthBadge
                if position == current {
                    badge = .current
                } else if position > current {
                    badge = .upcoming
                } else {
                    badge = PayrollMonthBadge(status.state)
                }
                return PayrollMonthCard(
                    month: status.month,
                    year: year,
                    badge: badge,
                    isSelected: status.month == selectedMonth && year == selectedYear,
                    isSelectable: position <= current
                )
            }
    }

    /// The first and last day of a month, `MMM dd - MMM dd`.
    public func rangeText(of card: PayrollMonthCard, languageCode: String) -> String {
        let clock = clock
        guard let first = clock.firstDay(month: card.month, year: card.year),
              let next = clock.calendar.date(byAdding: .month, value: 1, to: first),
              let last = clock.calendar.date(byAdding: .day, value: -1, to: next)
        else { return "" }
        return clock.text(first, pattern: "MMM dd", languageCode: languageCode) + " - "
            + clock.text(last, pattern: "MMM dd", languageCode: languageCode)
    }

    public func select(_ card: PayrollMonthCard) async {
        guard canUse, card.isSelectable, !card.isSelected else { return }
        selectedMonth = card.month
        selectedYear = card.year
        await loadSummary()
    }

    nonisolated static func order(_ month: Int, _ year: Int) -> Int {
        year * 12 + month
    }

    private var selectedState: PayrollMonthState? {
        statuses.first { $0.month == selectedMonth && ($0.year ?? selectedYear) == selectedYear }?.state
    }

    private var isCurrentMonth: Bool {
        selectedMonth == now.month && selectedYear == now.year
    }

    // MARK: Actions

    public var selectedMonthArguments: PayrollMonth {
        PayrollMonth(month: selectedMonth, year: selectedYear, workforce: workforce)
    }

    /// A month is processed once it is over.
    public var canProcessPayroll: Bool { !isCurrentMonth }

    public var reviewTitle: LKey {
        workforce == .siteSupervisors ? .reviewAllSiteSupervisors : .reviewAllEmployees
    }

    public func processPayroll() {
        guard canUse, canProcessPayroll else { return }
        navigation.push(.processPayroll(selectedMonthArguments))
    }

    public func reviewAll() {
        guard canUse else { return }
        navigation.push(.monthlySalarySummary(selectedMonthArguments))
    }

    /// Bonuses wait until the month is over; a month the server does not know counts as
    /// the current one when it is.
    public func isEnabled(_ tile: PayrollDashboardTile) -> Bool {
        switch tile {
        case .leaveSummary, .bankDetails, .penalties:
            return true
        case .bonuses:
            return !(selectedState == nil && isCurrentMonth)
        }
    }

    public func open(_ tile: PayrollDashboardTile) {
        guard canUse, isEnabled(tile) else { return }
        let month = selectedMonthArguments
        switch tile {
        case .leaveSummary: navigation.push(.payrollLeaveSummary(month))
        case .bankDetails: navigation.push(.payrollBankDetails(month))
        case .bonuses: navigation.push(.payrollBonuses(month))
        case .penalties: navigation.push(.payrollPenalties(month))
        }
    }

    // MARK: Totals

    public var totals: [PayrollTotal] {
        [
            PayrollTotal(title: .totalEmployees, value: summary?.totalPeople.map(String.init) ?? ""),
            PayrollTotal(title: .employeeTonbePaid, value: summary?.peopleToBePaid.map(String.init) ?? ""),
            PayrollTotal(title: .bankTransfer, value: "KWD " + PayrollAmountText.rounded(summary?.totalBankTransfer)),
        ]
    }
}
