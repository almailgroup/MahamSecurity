import Foundation
import Observation
import MahamCore

/// The rules of a payroll month's leave summary (Flutter `LeaveSummaryView`).
public enum PayrollLeaveRules {
    /// Approve and reject: the owner, and staff with `leave_status_update`, which both of
    /// the server's decision routes require. The Flutter screen looks at the account type
    /// only, so its buttons fail on the server for staff without the key.
    public static let decide = AccessRule.company(.key(.leaveStatusUpdate))
    /// A rejection in a decision on several leaves needs this many characters, as the
    /// server's validator does.
    public static let minimumBulkReasonLength = 2
    /// The status filter: "All", then each status.
    public static let statusChoices: [LeaveStatus?] = [nil, .pending, .approved, .rejected, .cancelled]

    /// The filter's words; nil is "All".
    public static func filterTitle(_ status: LeaveStatus?) -> LKey {
        switch status {
        case nil: return .all
        case .pending?: return .pending
        case .approved?: return .approved
        case .rejected?: return .rejected
        case .cancelled?: return .cancelled
        }
    }

    /// The chip's colour (`LeaveRequestStatus.color`): unlike the leave list, the summary
    /// shows a cancelled leave in grey.
    public static func tint(of status: LeaveStatus) -> TaskTint {
        status == .cancelled ? .hex(LeaveColors.grey) : status.tint
    }

    /// The month's first and last calendar day, `yyyy-MM-dd`, in the company's calendar.
    static func dateRange(of period: PayrollMonth, clock: CompanyClock) -> (from: String, to: String)? {
        let calendar = clock.calendar
        guard let first = clock.firstDay(month: period.month, year: period.year),
              let next = calendar.date(byAdding: .month, value: 1, to: first),
              let last = calendar.date(byAdding: .day, value: -1, to: next)
        else { return nil }
        return (clock.dayText(first), clock.dayText(last))
    }

    /// The leave as the Flutter summary shows it after the company's decision, until the
    /// list loads again: both statuses set, and a rejection's reason as the company's.
    static func applying(approve: Bool, reason: String?, to record: LeaveRecord) -> LeaveRecord {
        var updated = record
        if approve {
            updated.status = .approved
            updated.companyStatus = .approved
        } else {
            updated.status = .rejected
            updated.companyStatus = .rejected
            updated.rejectionReason = reason
            updated.companyRejectionReason = reason
        }
        return updated
    }

    /// A trimmed reason long enough for a decision on several leaves.
    static func bulkReason(_ text: String?) -> String? {
        let trimmed = (text ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.count >= minimumBulkReasonLength ? trimmed : nil
    }
}

/// One day of a leave on a summary row: `March 02, 2026` and its part of the day.
public struct PayrollLeaveDayChip: Sendable, Hashable, Identifiable {
    public let id: Int
    public let date: String
    public let duration: LKey?
}

/// A leave of the month as its row shows it.
public struct PayrollLeaveRow: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    public let email: String?
    public let profileImage: String?
    public let status: LeaveStatus?
    public let statusTint: TaskTint
    /// Paid, unpaid, compensatory off or floater; nil when the server sent none.
    public let category: LKey?
    public let totalDays: String
    /// `March 04, 2026`; nil until the leave was approved.
    public let approvedDate: String?
    /// The company's reason, else the site's, for a row without the decision fields.
    public let rejectionReason: String?
    public let days: [PayrollLeaveDayChip]
    /// A pending leave the viewer may approve or reject: the tick box, the reason field and
    /// the two buttons.
    public let canDecide: Bool
}

/// "Leave Summary" of a payroll month (Flutter `LeaveSummaryView`): the month's leaves of
/// the dashboard's workforce, with a search and a status filter. The owner and staff who
/// may decide leaves approve or reject a pending one with its own buttons, or tick several
/// and decide them together; every rejection needs a reason.
@MainActor
@Observable
public final class PayrollLeaveSummaryModel {
    public let period: PayrollMonth
    public let list: PagedList<LeaveEntry>
    public private(set) var status: LeaveStatus?
    /// The pending leaves ticked for a decision together.
    public private(set) var selectedIDs: Set<String> = []
    /// Rows whose reason is missing or too short for the rejection asked for.
    public private(set) var reasonErrorIDs: Set<String> = []
    /// A decision on its way; the screen blocks input.
    public private(set) var isWorking = false
    private var reasons: [String: String] = [:]

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let leaves: any LeaveRepository
    @ObservationIgnored private let counts: PendingCounts
    @ObservationIgnored private let leaveChanges: LeaveChangeLog
    @ObservationIgnored private let payrollChanges: PayrollChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<LeaveListQuery>
    @ObservationIgnored private let searchField: ListSearch

    public init(
        period: PayrollMonth,
        session: SessionStore,
        messages: MessageCenter,
        leaves: any LeaveRepository,
        counts: PendingCounts,
        leaveChanges: LeaveChangeLog,
        payrollChanges: PayrollChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.period = period
        self.session = session
        self.messages = messages
        self.leaves = leaves
        self.counts = counts
        self.leaveChanges = leaveChanges
        self.payrollChanges = payrollChanges
        self.timekeeper = timekeeper
        let range = PayrollLeaveRules.dateRange(of: period, clock: session.companyClock(now: timekeeper.now))
        let criteria = SharedValue(LeaveListQuery(fromDate: range?.from, toDate: range?.to, workforce: period.workforce))
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines)
        }
        self.list = PagedList<LeaveEntry> { page, limit in
            let answer = try await leaves.leaves(criteria.current, page: page, limit: limit)
            return Page(items: LeaveEntry.entries(answer.records, page: page), total: answer.total)
        }
    }

    public var canUse: Bool { session.access.allows(PayrollRules.manage) }

    public var canDecide: Bool { session.access.allows(PayrollLeaveRules.decide) }

    public var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    /// `March 2026`, after "Leave Summary" in the title.
    public func monthTitle(languageCode: String) -> String {
        clock.monthText(month: period.month, year: period.year, pattern: "MMMM yyyy", languageCode: languageCode)
    }

    // MARK: Loading

    public func start() async {
        guard canUse else { return }
        await list.loadIfNeeded()
    }

    public func refresh() async {
        guard canUse else { return }
        await list.refresh()
    }

    public func search(_ text: String) async {
        guard canUse, let query = await searchField.settle(text) else { return }
        criteria.current.search = query.isEmpty ? nil : query
        await list.reload()
    }

    public func selectStatus(_ status: LeaveStatus?) async {
        guard canUse, status != self.status else { return }
        self.status = status
        criteria.current.status = status
        await list.reload()
    }

    // MARK: Rows

    public func row(for entry: LeaveEntry, languageCode: String) -> PayrollLeaveRow {
        let record = entry.record
        let clock = clock
        let decidable = isDecidable(entry)
        let reason = LeaveText.trimmed(record.companyRejectionReason) ?? LeaveText.trimmed(record.rejectionReason)
        return PayrollLeaveRow(
            id: entry.id,
            name: EmployeeText.filled(record.person?.name).map(Self.capitalizedFirst) ?? "",
            email: EmployeeText.filled(record.person?.email),
            profileImage: EmployeeText.filled(record.person?.profileImage),
            status: record.status,
            statusTint: record.status.map(PayrollLeaveRules.tint(of:)) ?? .muted,
            category: record.category?.title,
            totalDays: record.totalDays.map { LeaveText.days($0) } ?? "",
            approvedDate: record.approvedAt.map { clock.text($0, pattern: "MMMM dd, yyyy", languageCode: languageCode) },
            rejectionReason: decidable ? nil : reason,
            days: record.days.enumerated().compactMap { index, day in
                guard let date = day.date else { return nil }
                return PayrollLeaveDayChip(
                    id: index,
                    date: clock.text(date, pattern: "MMMM dd, yyyy", languageCode: languageCode),
                    duration: day.duration?.title
                )
            },
            canDecide: decidable
        )
    }

    private func isDecidable(_ entry: LeaveEntry) -> Bool {
        canDecide && entry.record.status == .pending && entry.record.id != nil
    }

    /// Dart's `capitalize`: the first letter in capitals, the rest as written.
    private static func capitalizedFirst(_ text: String) -> String {
        guard let first = text.first else { return text }
        return first.uppercased() + text.dropFirst()
    }

    // MARK: Reasons

    public func reason(of entry: LeaveEntry) -> String {
        reasons[entry.id] ?? ""
    }

    public func setReason(_ text: String, of entry: LeaveEntry) {
        reasons[entry.id] = text
        reasonErrorIDs.remove(entry.id)
    }

    public func reasonError(of entry: LeaveEntry) -> DisplayText? {
        reasonErrorIDs.contains(entry.id) ? .key(.rejectionReasonEmptyError) : nil
    }

    // MARK: Selection

    private var pendingIDs: [String] {
        list.items.filter(isDecidable).map(\.id)
    }

    /// "Select All" is offered while a pending leave is listed.
    public var canSelectAll: Bool { canDecide && !pendingIDs.isEmpty }

    public var isAllSelected: Bool {
        let ids = pendingIDs
        return !ids.isEmpty && ids.allSatisfy { selectedIDs.contains($0) }
    }

    public func isSelected(_ entry: LeaveEntry) -> Bool { selectedIDs.contains(entry.id) }

    public func toggle(_ entry: LeaveEntry) {
        guard isDecidable(entry) else { return }
        if selectedIDs.contains(entry.id) {
            selectedIDs.remove(entry.id)
            reasonErrorIDs.remove(entry.id)
        } else {
            selectedIDs.insert(entry.id)
        }
    }

    public func toggleAll() {
        let ids = pendingIDs
        if isAllSelected {
            selectedIDs.subtract(ids)
        } else {
            selectedIDs.formUnion(ids)
        }
    }

    /// The ticked leaves that are still listed and pending, in the list's order.
    private var chosenEntries: [LeaveEntry] {
        list.items.filter { isDecidable($0) && selectedIDs.contains($0.id) }
    }

    /// Approve and reject for the ticked leaves are shown once one is ticked.
    public var showsBulkActions: Bool { canDecide && !chosenEntries.isEmpty }

    // MARK: Deciding one leave

    /// A row's approve and reject are off while the row is ticked.
    public func canDecideAlone(_ entry: LeaveEntry) -> Bool {
        isDecidable(entry) && !selectedIDs.contains(entry.id) && !isWorking
    }

    /// Whether "Reject" may ask its question: the reason must not be empty. An empty one
    /// is marked on the row.
    public func prepareReject(_ entry: LeaveEntry) -> Bool {
        guard canDecideAlone(entry) else { return false }
        guard LeaveText.trimmed(reasons[entry.id]) != nil else {
            reasonErrorIDs.insert(entry.id)
            return false
        }
        return true
    }

    public func approve(_ entry: LeaveEntry) async {
        guard canDecideAlone(entry), let id = entry.record.id else { return }
        await run(approve: true) {
            try await leaves.decideLeave(id: id, approve: true, rejectionReason: nil)
            return [(entry, nil)]
        }
    }

    public func reject(_ entry: LeaveEntry) async {
        guard canDecideAlone(entry), let id = entry.record.id, let reason = LeaveText.trimmed(reasons[entry.id]) else { return }
        await run(approve: false) {
            try await leaves.decideLeave(id: id, approve: false, rejectionReason: reason)
            return [(entry, reason)]
        }
    }

    // MARK: Deciding the ticked leaves

    /// Whether the ticked leaves may be decided together after the question. A rejection
    /// needs a reason of two characters or more on each; the rows without one are marked
    /// and the user is told.
    public func prepareBulk(approve: Bool) -> Bool {
        guard canDecide, !isWorking else { return false }
        let chosen = chosenEntries
        guard !chosen.isEmpty else { return false }
        guard !approve else { return true }
        let missing = chosen.filter { PayrollLeaveRules.bulkReason(reasons[$0.id]) == nil }.map(\.id)
        guard missing.isEmpty else {
            reasonErrorIDs = Set(missing)
            messages.show(.key(.rejectionReasonEmptyError), kind: .error)
            return false
        }
        return true
    }

    public func decideSelected(approve: Bool) async {
        guard canDecide else { return }
        let chosen = chosenEntries
        guard !chosen.isEmpty else { return }
        let decided: [(LeaveEntry, String?)] = chosen.map { entry in
            (entry, approve ? nil : PayrollLeaveRules.bulkReason(reasons[entry.id]))
        }
        guard approve || decided.allSatisfy({ $0.1 != nil }), decided.allSatisfy({ $0.0.record.id != nil }) else { return }
        let decisions = decided.compactMap { entry, reason in
            entry.record.id.map { LeaveBulkDecision(leaveID: $0, approve: approve, rejectionReason: reason) }
        }
        await run(approve: approve) {
            try await leaves.bulkDecideLeaves(decisions)
            return decided
        }
    }

    // MARK: Sending

    private func run(approve: Bool, _ send: () async throws -> [(LeaveEntry, String?)]) async {
        guard !isWorking else { return }
        isWorking = true
        defer { isWorking = false }
        do {
            let decided = try await send()
            for (entry, reason) in decided {
                var updated = entry
                updated.record = PayrollLeaveRules.applying(approve: approve, reason: reason, to: entry.record)
                list.update(updated)
                selectedIDs.remove(entry.id)
                reasonErrorIDs.remove(entry.id)
                reasons[entry.id] = nil
            }
            messages.showSuccess(.key(approve ? .leaveApprovedSuccessfully : .leaveRejectedSuccessfully))
            leaveChanges.recordChange()
            payrollChanges.recordChange()
            await counts.refresh()
        } catch {
            LeaveErrors.report(error, to: messages)
        }
    }
}
