import Foundation
import Observation
import MahamCore

/// One of the user's own task days in full: the day's card, the task's description, the
/// attempts, the reason of a reschedule and the status history, with "Update Task" while
/// the day is still open (Flutter `EmployeeTaskDetailsView`).
@MainActor
@Observable
public final class AssignedTaskDayModel {
    public private(set) var day: TaskDay
    public private(set) var selectedAttempt: Int

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let changes: TaskChangeLog
    @ObservationIgnored private let isCheckedIn: @MainActor () -> Bool
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var seenDayRevision: Int

    /// - Parameter isCheckedIn: Whether the user's attendance is open now, as Home last
    ///   read it.
    public init(
        day: TaskDay,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        changes: TaskChangeLog,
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

    /// Opens the update form. The assignee must be checked in first; the server asks the
    /// same of a guard.
    public func update() {
        guard showsUpdateButton else { return }
        let checksIn = session.accountType == .guard || session.accountType == .siteSupervisor
        if checksIn && !isCheckedIn() {
            messages.show(.key(.toChangeTaskStatusPleaseEnsureYouHaveCheckedIn), kind: .error)
            return
        }
        navigation.push(.updateTaskDay(day))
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
