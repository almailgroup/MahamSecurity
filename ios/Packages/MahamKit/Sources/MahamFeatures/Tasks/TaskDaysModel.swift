import Foundation
import Observation
import MahamCore

/// What the reschedule sheet of a day is opened with.
public struct TaskRescheduleRequest: Sendable, Identifiable {
    public let id: String
    public let draft: TaskRescheduleDraft
}

/// The reschedule sheet while the user fills it: a reason and a new date (Flutter
/// `showTaskRescheduleDialog`).
public struct TaskRescheduleDraft: Sendable {
    public static let reasonMinimum = 10
    public static let reasonMaximum = 250

    public let clock: CompanyClock
    /// From today up to the end of the day's schedule, else of the task, else a year ahead.
    public let range: ClosedRange<Date>
    public var reason: String = ""
    public var date: Date?
    /// Set by the first "Reschedule": from then on the fields show what is wrong.
    public private(set) var check = FormCheck<Field>()

    /// The sheet's fields, top to bottom.
    public enum Field: Hashable, Sendable {
        case reason, date
    }

    public init(day: TaskDay, clock: CompanyClock) {
        self.clock = clock
        let today = clock.calendar.startOfDay(for: clock.now())
        let fallback = clock.calendar.date(byAdding: .day, value: 365, to: today) ?? today
        let end = (day.schedule?.toDate ?? day.task?.endDate).map { clock.calendar.startOfDay(for: $0) } ?? fallback
        range = today...max(today, end)
    }

    public var reasonError: DisplayText? { check.shows(reasonFailure) }

    private var reasonFailure: DisplayText? {
        let trimmed = reason.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return .key(.pleaseEnterRescheduledReason) }
        if trimmed.count < Self.reasonMinimum {
            return .key(.minimumMinlengthCharactersRequired, [String(Self.reasonMinimum)])
        }
        if trimmed.count > Self.reasonMaximum {
            return .key(.maximumMaxlengthCharactersOnlyAllowed, [String(Self.reasonMaximum)])
        }
        return nil
    }

    public var dateError: DisplayText? {
        check.shows(date == nil ? DisplayText.key(.required) : nil)
    }

    /// The date a picker starts on: the chosen one, else the first allowed.
    public var shownDate: Date {
        min(max(date ?? range.lowerBound, range.lowerBound), range.upperBound)
    }

    /// Marks the form as submitted and returns the reason and the `yyyy-MM-dd` date when
    /// both are valid.
    public mutating func validate() -> (reason: String, date: String)? {
        guard check.attempt(FormCheck.failing((.reason, reasonFailure != nil), (.date, date == nil))), let date else {
            return nil
        }
        return (reason.trimmingCharacters(in: .whitespacesAndNewlines), clock.dayText(date))
    }
}

/// What the penalty sheet of a day is opened with: the day and the guard it is for.
public struct TaskPenaltyRequest: Sendable, Hashable, Identifiable {
    public let dayID: String
    public let personID: String
    public let personName: String

    public var id: String { dayID }
}

/// One task's days ("Task Details"), for its creator and the company: every day with its
/// status, approval, attempts and history, filters and an export, and under each day the
/// actions the viewer may take (Flutter `TaskDetailsView`).
@MainActor
@Observable
public final class TaskDaysModel {
    public let taskID: String
    public let list: PagedList<TaskDayEntry>
    public private(set) var filters = TaskDayFilters()
    /// The attempt each day shows, by day; a day not listed shows its latest.
    public private(set) var selectedAttempts: [String: Int] = [:]
    /// The day whose action is under way.
    public private(set) var busyDayID: String?
    public private(set) var isExporting = false
    public var exportedFile: ExportedFile?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let tasks: any TaskRepository
    @ObservationIgnored private let counts: PendingCounts?
    @ObservationIgnored private let changes: TaskChangeLog
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let files: any ExportFileStore
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<TaskDayQuery>

    public init(
        taskID: String,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        tasks: any TaskRepository,
        counts: PendingCounts?,
        changes: TaskChangeLog,
        configuration: AppConfiguration? = nil,
        files: any ExportFileStore = TemporaryExportFileStore(),
        timekeeper: Timekeeper = .system
    ) {
        self.taskID = taskID
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.tasks = tasks
        self.counts = counts
        self.changes = changes
        self.configuration = configuration
        self.files = files
        self.timekeeper = timekeeper
        // Each task's days keep the filters used last in this session.
        let remembered = session.filterMemory.recall(TaskDayFilters.self, in: TaskDaysModel.self, context: taskID) ?? TaskDayFilters()
        let criteria = SharedValue(Self.query(taskID: taskID, filters: remembered))
        self.filters = remembered
        self.criteria = criteria
        self.list = PagedList<TaskDayEntry> { page, limit in
            let answer = try await tasks.taskDays(criteria.current, page: page, limit: limit)
            let entries = answer.days.enumerated().map { index, day in
                TaskDayEntry(id: day.id ?? "page-\(page)-\(index)", day: day)
            }
            return Page(items: entries, total: answer.total)
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    /// The owner and site supervisors; a staff member whose role lists a task's days.
    public var canView: Bool {
        TaskAccess.canOpenDays(session.access) && TaskAccess.canViewList(session.access)
    }

    public var isFilterApplied: Bool { filters.isApplied }

    public var canExport: Bool { canView && !list.items.isEmpty }

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    /// Pull to refresh: every day goes back to its latest attempt.
    public func refresh() async {
        selectedAttempts = [:]
        await list.refresh()
    }

    // MARK: Filters

    public func makeFilterDraft() -> TaskDayFilterDraft {
        TaskDayFilterDraft(applied: filters, clock: clock)
    }

    public func apply(_ draft: TaskDayFilterDraft) async {
        await setFilters(draft.selection)
    }

    private nonisolated static func query(taskID: String, filters: TaskDayFilters) -> TaskDayQuery {
        TaskDayQuery(
            taskID: taskID,
            status: filters.status,
            approval: filters.approval,
            fromDate: filters.fromDate,
            toDate: filters.toDate
        )
    }

    public func clearFilters() async {
        await setFilters(TaskDayFilters())
    }

    private func setFilters(_ filters: TaskDayFilters) async {
        self.filters = filters
        session.filterMemory.remember(filters, in: TaskDaysModel.self, context: taskID, unfiltered: TaskDayFilters())
        criteria.current = Self.query(taskID: taskID, filters: filters)
        selectedAttempts = [:]
        await list.reload()
    }

    // MARK: Rows

    public func selectedAttempt(of entry: TaskDayEntry) -> Int {
        selectedAttempts[entry.id] ?? TaskDayRules.latestAttemptIndex(of: entry.day)
    }

    public func selectAttempt(_ index: Int, of entry: TaskDayEntry) {
        guard entry.day.attempts.indices.contains(index) else { return }
        selectedAttempts[entry.id] = index
    }

    public func card(for entry: TaskDayEntry) -> TaskDayCard {
        TaskDayCard(
            day: entry.day,
            style: .manager,
            selectedAttempt: selectedAttempt(of: entry),
            viewer: session.accountType,
            userID: session.user?.id,
            clock: clock,
            configuration: configuration
        )
    }

    public func actions(for entry: TaskDayEntry) -> TaskDayActions {
        TaskDayActions.manager(
            day: entry.day,
            selectedAttempt: selectedAttempt(of: entry),
            viewer: session.accountType,
            access: session.access,
            userID: session.user?.id,
            now: clock.now()
        )
    }

    // MARK: Actions

    /// Accepts a completed day after the user confirmed.
    public func approve(_ entry: TaskDayEntry) async {
        guard actions(for: entry).approve else { return }
        let succeeded = await perform(on: entry) { id in try await self.tasks.approveTaskDay(id: id) }
        if succeeded {
            await counts?.refresh()
        }
    }

    public func rescheduleRequest(for entry: TaskDayEntry) -> TaskRescheduleRequest? {
        guard actions(for: entry).reschedule else { return nil }
        return TaskRescheduleRequest(id: entry.id, draft: TaskRescheduleDraft(day: entry.day, clock: clock))
    }

    /// Moves a day to the date the user chose, with their reason.
    public func reschedule(_ entry: TaskDayEntry, reason: String, date: String) async {
        guard actions(for: entry).reschedule else { return }
        _ = await perform(on: entry) { id in try await self.tasks.rescheduleTaskDay(id: id, reason: reason, date: date) }
    }

    /// Closes a day that fell on a leave, a holiday or a week off, after the user confirmed.
    public func cancelDay(_ entry: TaskDayEntry) async {
        guard actions(for: entry).cancelDay else { return }
        let succeeded = await perform(on: entry) { id in try await self.tasks.cancelSkippedTaskDay(id: id) }
        if succeeded {
            messages.showSuccess(.key(.taskScheduledCanceled))
        }
    }

    /// Deletes one pending day after the user confirmed.
    public func delete(_ entry: TaskDayEntry) async {
        guard actions(for: entry).delete, busyDayID == nil, let id = entry.day.id else { return }
        busyDayID = id
        defer { busyDayID = nil }
        do {
            try await tasks.deleteTaskDay(id: id)
            list.remove(id: entry.id)
            changes.recordChange()
            messages.showSuccess(.key(.taskDetailDeleteSuccessfully))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// A new task for the day's assignee, on the task form.
    public func addTask(for entry: TaskDayEntry) {
        guard actions(for: entry).addTask, let task = entry.day.task else { return }
        navigation.push(.taskForm(.extra(task, person: entry.day.person)))
    }

    /// The penalty sheet for a guard's day that was not done.
    public func penaltyRequest(for entry: TaskDayEntry) -> TaskPenaltyRequest? {
        guard actions(for: entry).applyPenalty, let dayID = entry.day.id else { return nil }
        let personID = entry.day.person?.id ?? entry.day.task?.assignee?.id ?? ""
        let name = entry.day.person?.name ?? entry.day.task?.assignee?.name ?? ""
        return TaskPenaltyRequest(dayID: dayID, personID: personID, personName: name)
    }

    /// The penalty sheet saved a penalty: the list shows the decision.
    public func penaltyApplied() async {
        changes.recordChange()
        await list.refresh()
    }

    /// Runs one action on a day and loads the list again after it.
    private func perform(on entry: TaskDayEntry, _ action: @escaping (String) async throws -> Void) async -> Bool {
        guard busyDayID == nil, let id = entry.day.id else { return false }
        busyDayID = id
        defer { busyDayID = nil }
        do {
            try await action(id)
            // The task list's counts of started and waiting days may have changed.
            changes.recordChange()
            selectedAttempts[entry.id] = nil
            await list.refresh()
            return true
        } catch {
            TaskErrors.report(error, to: messages)
            return false
        }
    }

    // MARK: Export

    /// Every day of the task as a file. The Flutter app sends no filter with it.
    public func export(_ format: AttendanceExportFormat) async {
        guard canExport, !isExporting else { return }
        isExporting = true
        defer { isExporting = false }
        do {
            let data = try await tasks.exportTaskDays(taskID: taskID, format: format)
            let url = try files.save(data, named: TaskExport.fileName("scheduled-task-detail", format: format, clock: clock))
            exportedFile = ExportedFile(url: url)
            messages.showSuccess(.key(.fileDownloadedSuccessfully))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
