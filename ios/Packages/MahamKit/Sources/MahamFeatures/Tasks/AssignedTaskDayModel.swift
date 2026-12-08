import Foundation
import Observation
import MahamCore

/// One of the user's own task days in full: the day's card, the task's description, the
/// attempts, the reason of a reschedule and the status history, with "Update Task" while
/// the day is still open (Flutter `EmployeeTaskDetailsView`).
///
/// Two buttons do the everyday steps without the form: "In Progress" sends the status at
/// once, and "Complete" opens the form on Complete with the photo first.
@MainActor
@Observable
public final class AssignedTaskDayModel {
    public private(set) var day: TaskDay
    public private(set) var selectedAttempt: Int
    /// "In Progress" is on its way to the server.
    public private(set) var isStarting = false

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let changes: TaskChangeLog
    @ObservationIgnored private let tasks: (any TaskRepository)?
    @ObservationIgnored private let isCheckedIn: @MainActor () -> Bool
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var seenDayRevision: Int

    /// - Parameters:
    ///   - isCheckedIn: Whether the user's attendance is open now, as Home last read it.
    ///   - tasks: Sends "In Progress"; without it the day offers the form only.
    public init(
        day: TaskDay,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        changes: TaskChangeLog,
        tasks: (any TaskRepository)? = nil,
        isCheckedIn: @escaping @MainActor () -> Bool,
        configuration: AppConfiguration? = nil,
        timekeeper: Timekeeper = .system
    ) {
        self.day = day
        self.selectedAttempt = TaskDayRules.latestAttemptIndex(of: day)
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.changes = changes
        self.tasks = tasks
        self.isCheckedIn = isCheckedIn
        self.configuration = configuration
        self.timekeeper = timekeeper
        self.seenDayRevision = changes.dayRevision
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    public var card: TaskDayCard {
        TaskDayCard(
            day: day,
            style: .assignee,
            selectedAttempt: selectedAttempt,
            viewer: session.accountType,
            userID: session.user?.id,
            clock: clock,
            configuration: configuration
        )
    }

    public func selectAttempt(_ index: Int) {
        guard day.attempts.indices.contains(index) else { return }
        selectedAttempt = index
    }

    /// "Update Task" is offered while the day is open, holds work, and its deadline has
    /// not passed. A site supervisor only reads a task the company gave an employee.
    public var showsUpdateButton: Bool {
        if day.status == .completed || day.status == .canceled { return false }
        if TaskDayRules.hasSkipReason(day.skipReason) { return false }
        if let deadline = day.deadlineAt, deadline < clock.now() { return false }
        if session.accountType == .siteSupervisor, let task = day.task, !task.isForSiteSupervisor { return false }
        return true
    }

    /// "In Progress": for a day that has not started yet (pending or rescheduled).
    public var showsStartButton: Bool {
        guard tasks != nil, showsUpdateButton else { return false }
        return day.status == nil || day.status == .pending || day.status == .rescheduled
    }

    /// "Complete": for every day that can still be updated.
    public var showsCompleteButton: Bool { showsUpdateButton }

    /// Opens the update form. The assignee must be checked in first; the server asks the
    /// same of a guard.
    public func update() {
        guard showsUpdateButton, mayChangeStatus() else { return }
        navigation.push(.updateTaskDay(day))
    }

    /// "Complete": the update form, on Complete, with the photo first. The server still
    /// needs a note and a file to complete a day.
    public func complete() {
        guard showsCompleteButton, mayChangeStatus() else { return }
        navigation.push(.completeTaskDay(day))
    }

    /// "In Progress": sends the status at once, with no note and no file, which the server
    /// does not need for it, then shows the day as the server now has it.
    public func start() async {
        guard showsStartButton, !isStarting, let tasks, let dayID = day.id, mayChangeStatus() else { return }
        isStarting = true
        defer { isStarting = false }
        do {
            try await tasks.updateTaskDay(TaskDayUpdate(
                dayID: dayID,
                kind: .status,
                status: .inProgress,
                note: nil,
                files: []
            ))
            messages.showSuccess(.key(.taskUpdatedSuccessfully))
            if var refreshed = try? await tasks.taskDay(id: dayID) {
                if refreshed.person == nil { refreshed.person = day.person }
                if refreshed.taskDocuments.isEmpty { refreshed.taskDocuments = day.taskDocuments }
                changes.recordUpdate(of: refreshed)
                seenDayRevision = changes.dayRevision
                day = refreshed
                selectedAttempt = TaskDayRules.latestAttemptIndex(of: refreshed)
            } else {
                day.status = .inProgress
                changes.recordDayListChange()
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// A guard and a site supervisor change a day's status only while checked in; the
    /// refusal says so.
    private func mayChangeStatus() -> Bool {
        let checksIn = session.accountType == .guard || session.accountType == .siteSupervisor
        if checksIn && !isCheckedIn() {
            messages.show(.key(.toChangeTaskStatusPleaseEnsureYouHaveCheckedIn), kind: .error)
            return false
        }
        return true
    }

    /// Call when the screen comes back to the front: an update saved on the form shows
    /// here, on its latest attempt.
    public func reappeared() {
        guard changes.dayRevision != seenDayRevision else { return }
        seenDayRevision = changes.dayRevision
        guard let id = day.id, let updated = changes.updatedDays[id] else { return }
        var refreshed = updated
        if refreshed.person == nil { refreshed.person = day.person }
        if refreshed.taskDocuments.isEmpty { refreshed.taskDocuments = day.taskDocuments }
        day = refreshed
        selectedAttempt = TaskDayRules.latestAttemptIndex(of: refreshed)
    }
}
