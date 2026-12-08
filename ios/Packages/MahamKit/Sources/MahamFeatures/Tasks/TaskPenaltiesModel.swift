import Foundation
import Observation
import MahamCore

/// A task penalty decision as a row of the list.
public struct TaskPenaltyEntry: Sendable, Hashable, Identifiable {
    public let id: String
    public var record: TaskPenaltyRecord
}

/// The filters of the task penalties: the decision and the days it was taken.
public struct TaskPenaltyFilters: Sendable, Hashable {
    public var decision: TaskPenaltyDecision?
    public var fromDate: String?
    public var toDate: String?

    public init(decision: TaskPenaltyDecision? = nil, fromDate: String? = nil, toDate: String? = nil) {
        self.decision = decision
        self.fromDate = fromDate
        self.toDate = toDate
    }

    public var isApplied: Bool { decision != nil || fromDate != nil || toDate != nil }

    public static let decisions: [TaskPenaltyDecision] = [.applied, .waived, .revoked]
}

/// The task penalty filter sheet while the user is still choosing.
public struct TaskPenaltyFilterDraft: Sendable {
    public var decision: TaskPenaltyDecision?
    public var dates: DateRangeDraft

    public init(applied: TaskPenaltyFilters, clock: CompanyClock) {
        decision = applied.decision
        let now = clock.now()
        // The Flutter sheet goes back to the start of the year before last.
        let year = clock.calendar.component(.year, from: now) - 2
        let earliest = clock.calendar.date(from: DateComponents(year: year, month: 1, day: 1)) ?? now
        dates = DateRangeDraft(
            fromDay: applied.fromDate,
            toDay: applied.toDate,
            earliestDate: earliest,
            latestDate: now,
            canClear: applied.isApplied,
            clock: clock
        )
    }

    public var selection: TaskPenaltyFilters {
        TaskPenaltyFilters(decision: decision, fromDate: dates.fromDay, toDate: dates.toDay)
    }
}

public extension TaskPenaltyDecision {
    var title: LKey {
        switch self {
        case .applied: return .penaltyApplied
        case .waived: return .penaltySkipped
        case .revoked: return .penaltyStatusRevoked
        }
    }
}

/// What one decision's card shows.
public struct TaskPenaltyCard: Sendable, Hashable {
    public let personName: String
    public let taskTitle: String
    public let decisionTitle: LKey
    public let decisionTint: TaskTint
    public let amountText: String
    public let decidedBy: String
    public let comments: String?
    /// The day of the task: `01 Dec 2026`.
    public let taskDayText: String
    /// `01 Dec 2026, 09:30 AM`; nil when the moment is not known.
    public let decidedAtText: String?
    public let canRevoke: Bool

    init(record: TaskPenaltyRecord, canRevoke: Bool, clock: CompanyClock) {
        personName = Self.text(record.personName)
        taskTitle = Self.text(record.taskTitle)
        switch record.decision.flatMap(TaskPenaltyDecision.init(rawValue:)) {
        case .applied?:
            decisionTitle = .penaltyApplied
            decisionTint = .danger
        case .waived?:
            decisionTitle = .penaltySkipped
            decisionTint = .hex(TaskColors.blue)
        case .revoked?:
            decisionTitle = .penaltyStatusRevoked
            decisionTint = .hex(TaskColors.yellow)
        case nil:
            decisionTitle = .penaltyStatusPending
            decisionTint = .brand
        }
        amountText = TaskText.amount(record.amount)
        decidedBy = Self.text(record.decidedByName)
        let note = record.comments?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        comments = note.isEmpty ? nil : record.comments
        taskDayText = record.startDate.map { clock.text($0, pattern: "dd MMM yyyy") } ?? "\u{2014}"
        decidedAtText = record.decidedAt.map { TaskText.moment($0, clock: clock) }
        self.canRevoke = canRevoke && record.decision == TaskPenaltyDecision.applied.rawValue
    }

    private static func text(_ value: String?) -> String {
        let trimmed = value?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return trimmed.isEmpty ? "\u{2014}" : trimmed
    }
}

/// The reason of a revoke while it is typed (Flutter `showRevokePenaltyDialog` without the
/// attendance choice).
public struct TaskPenaltyRevokeDraft: Sendable, Hashable {
    /// The sheet's one field.
    public enum Field: Hashable, Sendable {
        case reason
    }

    public var reason: String = ""
    /// The reason's message shows from the first tap on "Revoke".
    public private(set) var check = FormCheck<Field>()

    public init() {}

    /// Required, with at least one Latin letter, as the server checks.
    public var reasonError: DisplayText? {
        check.shows(RevokeReasonRule.failure(of: reason))
    }

    /// Marks the form as submitted; the trimmed reason when it may be sent.
    public mutating func validate() -> String? {
        guard check.attempt(FormCheck.failing((.reason, RevokeReasonRule.failure(of: reason) != nil))) else { return nil }
        return reason.trimmingCharacters(in: .whitespacesAndNewlines)
    }
}

/// What the revoke sheet is opened with.
public struct TaskPenaltyRevokeRequest: Sendable, Hashable, Identifiable {
    public let id: String

    // The app target creates these, and a struct's automatic initializer is internal.
    public init(id: String) {
        self.id = id
    }
}

/// "Task Penalties": the decisions about days that were not done, for the owner, company
/// staff with `penalty_list` and site supervisors, with employees' and site supervisors'
/// tabs, a search and a filter. The owner and staff with `penalty_review` revoke an
/// applied penalty; a row opens the task's days (Flutter `TaskPenaltyListScreen`).
@MainActor
@Observable
public final class TaskPenaltiesModel {
    public let list: PagedList<TaskPenaltyEntry>
    public private(set) var workforce: Workforce = .employees
    public private(set) var filters = TaskPenaltyFilters()
    public private(set) var busyID: String?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let tasks: any TaskRepository
    @ObservationIgnored private let counts: PendingCounts?
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<TaskPenaltyQuery>
    @ObservationIgnored private let searchField: ListSearch

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        tasks: any TaskRepository,
        counts: PendingCounts?,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.tasks = tasks
        self.counts = counts
        self.timekeeper = timekeeper
        let criteria = SharedValue(TaskPenaltyQuery())
        let remembered = session.filterMemory.recall(TaskPenaltyFilters.self, in: TaskPenaltiesModel.self) ?? TaskPenaltyFilters()
        criteria.current.decision = remembered.decision
        criteria.current.fromDate = remembered.fromDate
        criteria.current.toDate = remembered.toDate
        self.filters = remembered
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep)
        self.list = PagedList<TaskPenaltyEntry> { page, limit in
            let answer = try await tasks.taskPenalties(criteria.current, page: page, limit: limit)
            let entries = answer.records.map { TaskPenaltyEntry(id: $0.id, record: $0) }
            return Page(items: entries, total: answer.total)
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    public var canView: Bool {
        session.access.allows(AccessRule.managers(.key(.penaltyList)))
    }

    /// The owner, and staff who may review penalties.
    public var canRevoke: Bool {
        session.access.allows(AccessRule.company(.key(.penaltyReview)))
    }

    public var isFilterApplied: Bool { filters.isApplied }

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        criteria.current.search = query.isEmpty ? nil : query
        await list.reload()
    }

    public func selectWorkforce(_ workforce: Workforce) async {
        guard workforce != self.workforce else { return }
        self.workforce = workforce
        criteria.current.workforce = workforce
        await list.reload()
    }

    public func makeFilterDraft() -> TaskPenaltyFilterDraft {
        TaskPenaltyFilterDraft(applied: filters, clock: clock)
    }

    public func apply(_ draft: TaskPenaltyFilterDraft) async {
        await setFilters(draft.selection)
    }

    public func clearFilters() async {
        await setFilters(TaskPenaltyFilters())
    }

    private func setFilters(_ filters: TaskPenaltyFilters) async {
        self.filters = filters
        session.filterMemory.remember(filters, in: TaskPenaltiesModel.self, unfiltered: TaskPenaltyFilters())
        criteria.current.decision = filters.decision
        criteria.current.fromDate = filters.fromDate
        criteria.current.toDate = filters.toDate
        await list.reload()
    }

    public func card(for entry: TaskPenaltyEntry) -> TaskPenaltyCard {
        TaskPenaltyCard(record: entry.record, canRevoke: canRevoke, clock: clock)
    }

    /// A row opens the days of its task.
    public func open(_ entry: TaskPenaltyEntry) {
        guard let taskID = entry.record.taskID, !taskID.isEmpty else { return }
        navigation.push(.taskDetails(id: taskID))
    }

    /// Takes an applied penalty back. The row then reads "Revoked", or leaves a list
    /// filtered to another decision.
    public func revoke(_ entry: TaskPenaltyEntry, reason: String) async {
        guard card(for: entry).canRevoke, busyID == nil else { return }
        busyID = entry.id
        defer { busyID = nil }
        do {
            try await tasks.revokeTaskPenalty(dayID: entry.id, reason: reason)
            var record = entry.record
            record.decision = TaskPenaltyDecision.revoked.rawValue
            record.comments = reason
            record.decidedAt = clock.now()
            if let decision = filters.decision, decision != .revoked {
                list.remove(id: entry.id)
            } else {
                list.update(TaskPenaltyEntry(id: entry.id, record: record))
            }
            messages.showSuccess(.key(.penaltyRevokedSuccessfully))
            await counts?.refresh()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
