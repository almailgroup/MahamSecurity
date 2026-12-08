import Foundation
import Observation
import MahamCore

/// A guard's or a site supervisor's own leaves: the pending list under "Apply leave" and
/// "Leave balances" (Flutter `SecurityLeaveScreen`), or every leave on the history tab
/// (Flutter `LeaveHistoryBloc`), each with View info and Cancel.
@MainActor
@Observable
public final class OwnLeaveListModel {
    public enum Kind: Sendable, Hashable {
        /// Pending leaves only.
        case pending
        /// Every leave, whatever its status.
        case history
    }

    public let kind: Kind
    public let list: PagedList<LeaveEntry>
    /// The leave whose cancellation is under way.
    public private(set) var busyLeaveID: String?
    /// The days left of each leave type, shown above "Apply leave" on the pending list so
    /// the guard sees them without opening "Leave balances". Empty until they load.
    public private(set) var balanceLines: [OwnLeaveBalanceLine] = []

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let leaves: any LeaveRepository
    @ObservationIgnored private let changes: LeaveChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var seenRevision: Int
    @ObservationIgnored private var hasAskedBalances = false

    public init(
        kind: Kind,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        leaves: any LeaveRepository,
        changes: LeaveChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.kind = kind
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.leaves = leaves
        self.changes = changes
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
        let query = LeaveListQuery(status: kind == .pending ? .pending : nil)
        self.list = PagedList<LeaveEntry> { page, limit in
            let answer = try await leaves.leaves(query, page: page, limit: limit)
            return Page(items: LeaveEntry.entries(answer.records, page: page), total: answer.total)
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    /// Guards and site supervisors only.
    public var canView: Bool {
        session.access.allows(AccessRule.fieldStaff)
    }

    public func start() async {
        guard canView else { return }
        async let balancesRead: Void = loadBalancesOnce()
        await list.loadIfNeeded()
        await balancesRead
    }

    /// A leave applied, edited or cancelled on a screen above makes the list and the
    /// balances load again.
    public func reappeared() async {
        guard canView, changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        async let balancesRead: Void = loadBalances()
        await list.refresh()
        await balancesRead
    }

    private func loadBalancesOnce() async {
        guard !hasAskedBalances else { return }
        await loadBalances()
    }

    // The lines are a summary that "Leave balances" also shows, so a failed read keeps the
    // last lines and says nothing.
    private func loadBalances() async {
        guard kind == .pending, let userID = session.user?.id else { return }
        hasAskedBalances = true
        guard let answer = try? await leaves.balances(personID: userID) else { return }
        balanceLines = answer.balances.enumerated().map { index, balance in
            OwnLeaveBalanceLine(id: balance.leaveTypeID ?? "balance-\(index)", balance: balance)
        }
    }

    public func card(for entry: LeaveEntry) -> OwnLeaveCard {
        OwnLeaveCard(record: entry.record, clock: clock)
    }

    // MARK: Navigation

    /// "View info".
    public func open(_ entry: LeaveEntry) {
        guard let id = entry.record.id else { return }
        navigation.push(.leaveDetails(id: id))
    }

    /// "Apply leave".
    public func apply() {
        guard canView else { return }
        navigation.push(.leaveForm(.applyOwn))
    }

    /// "Leave balances": the balances and the history.
    public func openBalances() {
        guard canView else { return }
        navigation.push(.leaveBalances)
    }

    // MARK: Cancel

    /// Cancels a leave after the user confirmed. The pending list drops it; the history
    /// shows it cancelled.
    public func cancel(_ entry: LeaveEntry) async {
        guard busyLeaveID == nil, card(for: entry).showsCancel, let id = entry.record.id else { return }
        busyLeaveID = id
        defer { busyLeaveID = nil }
        do {
            try await leaves.cancelLeave(id: id)
            switch kind {
            case .pending:
                list.remove(id: entry.id)
            case .history:
                var updated = entry
                updated.record = LeaveRules.applying(.cancelled, to: entry.record, by: session.accountType)
                list.update(updated)
            }
            changes.recordChange()
            seenRevision = changes.revision
            messages.showSuccess(.key(.leaveCancelledSuccessfully))
        } catch {
            LeaveErrors.report(error, to: messages)
        }
    }
}

/// One leave type above "Apply leave": its name and the days left, in the words of the
/// leave type field ("Available: 12 days").
public struct OwnLeaveBalanceLine: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: String
    /// Days as Dart prints a number: `12`, `2.5`.
    public let days: String

    init(id: String, balance: LeaveBalance) {
        self.id = id
        title = balance.leaveName ?? ""
        days = LeaveText.days(balance.remainingDays ?? 0)
    }
}

/// One leave type on the balance tab.
public struct LeaveBalanceRow: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: String
    /// One decimal: `2.0`.
    public let consumed: String
    public let available: String
    public let annualQuota: String
    /// What is still available of the quota, from 0 to 1, for the ring of the detail.
    public let availableShare: Double

    init(id: String, balance: LeaveBalance) {
        self.id = id
        title = balance.leaveName ?? ""
        let taken = balance.takenDays ?? 0
        let quota = balance.allocatedDays ?? 0
        consumed = LeaveText.balance(taken)
        available = LeaveText.balance(balance.remainingDays)
        annualQuota = LeaveText.balance(quota)
        // Rounded to the shown figures, as the Flutter ring reads its labels.
        let shownTaken = Double(consumed) ?? 0
        let shownQuota = Double(annualQuota) ?? 0
        availableShare = shownQuota > 0 ? min(max((shownQuota - shownTaken) / shownQuota, 0), 1) : 1
    }
}

/// The balance tab of "Leave balance & history" (Flutter `LeaveBalanceBloc`): one row per
/// leave type of the user's policy.
@MainActor
@Observable
public final class LeaveBalancesModel {
    public private(set) var phase: LoadPhase = .idle
    public private(set) var rows: [LeaveBalanceRow] = []

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let leaves: any LeaveRepository

    public init(session: SessionStore, navigation: NavigationState, leaves: any LeaveRepository) {
        self.session = session
        self.navigation = navigation
        self.leaves = leaves
    }

    public var canView: Bool {
        session.access.allows(AccessRule.fieldStaff)
    }

    public func start() async {
        guard canView, phase == .idle else { return }
        await reload()
    }

    public func reload() async {
        guard canView, let userID = session.user?.id else { return }
        phase = .loading
        do {
            let answer = try await leaves.balances(personID: userID)
            rows = answer.balances.enumerated().map { index, balance in
                LeaveBalanceRow(id: balance.leaveTypeID ?? "balance-\(index)", balance: balance)
            }
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                phase = .idle
                return
            }
            phase = .failed(((error as? APIError) ?? .transport(String(describing: type(of: error)))).summary)
        }
    }

    /// "Apply leave" of a balance's detail.
    public func apply() {
        guard canView else { return }
        navigation.push(.leaveForm(.applyOwn))
    }
}
