import Foundation
import MahamCore

/// Who may do what with tasks. Only a Company role is checked against its permission keys;
/// the owner and a site supervisor may use everything the screens offer them, and guards
/// have no task list at all.
public enum TaskAccess {
    /// The task list ("Task List" in the menu, the "Task" tile on Home).
    public static func canViewList(_ access: AccessControl) -> Bool {
        access.allows(AccessRule.managers(.key(.taskMainList)))
    }

    /// The add button needs both the list and the add permission.
    public static func canAdd(_ access: AccessControl) -> Bool {
        canViewList(access) && access.allows(.all([.taskMainAdd, .taskMainList]))
    }

    public static func canOpenDays(_ access: AccessControl) -> Bool {
        access.allows(AccessRule.managers(.key(.taskScheduledList)))
    }

    static func mayEdit(_ access: AccessControl) -> Bool {
        access.allows(.taskMainUpdate)
    }

    static func mayDelete(_ access: AccessControl) -> Bool {
        access.allows(.taskMainDelete)
    }

    static func mayDeleteDays(_ access: AccessControl) -> Bool {
        access.allows(.taskScheduledDelete)
    }
}

/// What one task's card in the task list shows and offers.
public struct TaskCard: Sendable, Hashable {
    public let title: String?
    /// Capitalised; nil when the list does not name the assignee.
    public let assigneeName: String?
    public let isSiteSupervisorTask: Bool
    public let kind: TaskKind?
    public let priority: TaskPriority?
    public let activity: TaskActivity?
    /// `yyyy-MM-dd`, or a dash.
    public let startText: String
    public let endText: String
    /// "Site | 01-12-2026 to 31-12-2026" in the company's time zone.
    public let scheduleLabel: String?
    public let isScheduleDeleted: Bool
    public let showsInactiveAssignee: Bool
    public let documents: [TaskAttachment]
    /// The information button that opens the task's days.
    public let canOpenDays: Bool
    /// Completed days of the viewer's own task that wait for approval, capped at "99+".
    public let pendingApprovalBadge: String?
    public let showsEdit: Bool
    public let showsDelete: Bool

    public init(
        task: TaskSummary,
        userID: String?,
        access: AccessControl,
        clock: CompanyClock,
        configuration: AppConfiguration?
    ) {
        title = task.title
        assigneeName = TaskText.capitalized(task.assigneeName)
        isSiteSupervisorTask = task.isForSiteSupervisor
        kind = task.kind
        priority = task.priority
        activity = task.activity
        startText = TaskText.day(task.startDate, clock: clock)
        endText = TaskText.day(task.endDate, clock: clock)
        scheduleLabel = Self.scheduleLabel(task, clock: clock)
        isScheduleDeleted = task.schedule?.isDeleted == 1
        let isAssigneeActive = task.assignee?.isActive == TaskActivity.active.rawValue
        showsInactiveAssignee = task.assignee != nil && !isAssigneeActive
        documents = TaskTimeline.attachments(task.documents, configuration: configuration)
        canOpenDays = TaskAccess.canOpenDays(access)
        let isCreator = task.isCreated(by: userID)
        pendingApprovalBadge = isCreator ? TaskText.badge(task.pendingApprovalCount) : nil

        showsDelete = task.hasStartedDays != true && isCreator && TaskAccess.mayDelete(access)

        let hasStartedOneTime = task.kind == .oneTime && task.hasStartedDays == true
        let endsTodayOrLater: Bool = {
            guard let endDate = task.endDate else { return false }
            return clock.dayText(endDate) >= clock.today
        }()
        // The server keeps the on and off state in `status`; a task without one is on.
        let isTaskActive = task.activity == nil || task.activity == .active
        showsEdit = !hasStartedOneTime && task.isManageable(by: userID) && TaskAccess.mayEdit(access)
            && endsTodayOrLater && isAssigneeActive && isTaskActive
    }

    /// The schedule's days rebuilt in the company's time zone, with the site from the
    /// schedule or from the server's own label.
    static func scheduleLabel(_ task: TaskSummary, clock: CompanyClock) -> String? {
        let raw = task.scheduleLabel?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        guard let from = task.schedule?.fromDate, let to = task.schedule?.toDate else {
            return raw.isEmpty ? nil : raw
        }
        let fromText = clock.text(from, pattern: "dd-MM-yyyy")
        let toText = clock.text(to, pattern: "dd-MM-yyyy")
        let site: String
        if let name = task.schedule?.siteName, !name.isEmpty {
            site = name
        } else if raw.contains("|") {
            site = raw.split(separator: "|", omittingEmptySubsequences: false).first
                .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) } ?? ""
        } else {
            site = ""
        }
        return site.isEmpty ? "\(fromText) to \(toText)" : "\(site) | \(fromText) to \(toText)"
    }
}

/// The buttons under one day on the task's day list.
public struct TaskDayActions: Sendable, Hashable {
    public var reschedule = false
    public var cancelDay = false
    public var applyPenalty = false
    public var addTask = false
    public var approve = false
    public var delete = false

    public init() {}

    public var isEmpty: Bool {
        !(reschedule || cancelDay || applyPenalty || addTask || approve)
    }
}

/// What one day's card shows. The creator's day list and the assignee's screens draw the
/// same parts; `style` decides the few that differ.
public struct TaskDayCard: Sendable, Hashable {
    public enum Style: Sendable, Hashable {
        /// The day list of a task, for its creator and the company.
        case manager
        /// The assignee's own list and detail.
        case assignee
    }

    public let title: String?
    public let assigneeName: String?
    public let isSiteSupervisorTask: Bool
    public let kind: TaskKind?
    public let priority: TaskPriority?
    public let startText: String
    public let endText: String
    public let description: String?
    public let status: TaskStatusBadge
    public let approval: TaskApprovalBadge
    public let penalty: TaskPenaltyTile?
    public let attemptCount: Int
    public let selectedAttempt: Int
    public let rescheduleNote: TaskRescheduleNote?
    public let timeline: [TaskTimelineNode]
    public let pendingApprovalBadge: String?

    public init(
        day: TaskDay,
        style: Style,
        selectedAttempt: Int,
        viewer: AccountType,
        userID: String?,
        clock: CompanyClock,
        configuration: AppConfiguration?
    ) {
        let task = day.task
        title = TaskText.capitalized(task?.title)
        assigneeName = TaskText.capitalized(task?.assigneeName)
        isSiteSupervisorTask = task?.isForSiteSupervisor ?? false
        kind = day.kind
        priority = task?.priority
        startText = TaskText.day(day.startDate, clock: clock)
        endText = TaskText.day(day.endDate, clock: clock)
        let text = task?.description?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        description = text.isEmpty ? nil : task?.description

        let attempt = TaskDayRules.attempt(of: day, at: selectedAttempt)
        let isLatest = TaskDayRules.isLatestAttempt(of: day, at: selectedAttempt)
        status = TaskStatusBadge.resolve(
            day: day,
            viewer: viewer,
            attemptStatus: TaskDayStatus(serverValue: attempt?.status),
            isLatestAttempt: isLatest,
            clock: clock
        )
        approval = TaskApprovalBadge.resolve(day: day, attempt: attempt, isLatestAttempt: isLatest, clock: clock)
        penalty = Self.penalty(of: day, style: style)
        attemptCount = day.attempts.count
        self.selectedAttempt = selectedAttempt
        rescheduleNote = Self.rescheduleNote(of: day, attempt: attempt, clock: clock)
        timeline = TaskTimeline.nodes(of: day, attemptIndex: selectedAttempt, clock: clock, configuration: configuration)
        pendingApprovalBadge = style == .assignee && task?.isCreated(by: userID) == true
            ? task?.pendingApprovalCount.flatMap { $0 > 0 ? String($0) : nil }
            : nil
    }

    /// The creator's list shows an applied or waived decision; the assignee's card shows
    /// any decision, an unknown one as waived, as the two Flutter cards do.
    static func penalty(of day: TaskDay, style: Style) -> TaskPenaltyTile? {
        guard let decision = day.penaltyDecision else { return nil }
        let isApplied = decision == TaskPenaltyDecision.applied.rawValue
        switch style {
        case .manager:
            guard isApplied || decision == TaskPenaltyDecision.waived.rawValue else { return nil }
        case .assignee:
            break
        }
        return TaskPenaltyTile(isApplied: isApplied, amountText: TaskText.amount(day.penaltyAmount))
    }

    static func rescheduleNote(of day: TaskDay, attempt: TaskAttempt?, clock: CompanyClock) -> TaskRescheduleNote? {
        let reason = attempt?.rescheduleReason ?? day.rescheduledReason ?? ""
        guard !reason.isEmpty else { return nil }
        let date = attempt?.rescheduledAt ?? day.rescheduledAt ?? day.startDate
        return TaskRescheduleNote(reason: reason, dateText: date.map { TaskText.moment($0, clock: clock) })
    }

    /// More than one attempt: the card offers to switch between them.
    public var showsAttempts: Bool { attemptCount > 1 }
}

extension TaskDayActions {
    /// What the creator's day list offers under a day (Flutter `task_details_view.dart`
    /// and `TaskDetailsItemView`). Every action except delete needs the latest attempt.
    static func manager(
        day: TaskDay,
        selectedAttempt: Int,
        viewer: AccountType,
        access: AccessControl,
        userID: String?,
        now: Date
    ) -> TaskDayActions {
        let task = day.task
        let isSiteTask = task?.isForSiteSupervisor == true
        let canManage = [.company, .companyRole, .subAdmin, .siteSupervisor].contains(viewer)
        let isAdmin = [.company, .companyRole, .subAdmin].contains(viewer)
        let isCreator = task?.isCreated(by: userID) ?? false
        let supervisorViewOnly = viewer == .siteSupervisor && !isSiteTask && !isCreator
        let canManageActions = canManage && isCreator && !supervisorViewOnly
        let canApproveTask = canManageActions
        let isIncomplete = TaskDayRules.isIncomplete(day, viewer: viewer, now: now)
        let isGuardTask = task?.userType == Workforce.employees.rawValue || !isSiteTask
        let isSkipped = TaskDayRules.hasSkipReason(day.skipReason)
        let skippedPending = TaskDayRules.isSkippedPending(day)
        let canPenalize = TaskDayRules.canApplyPenalty(day, viewer: viewer, isGuardTask: isGuardTask, now: now)
        let canRescheduleSkipped = skippedPending && TaskDayRules.canRescheduleSkippedDay(viewer)
        let canCancelSkipped = skippedPending && TaskDayRules.canCancelSkippedDay(viewer, isCreator: isCreator)
        let canRescheduleIncomplete = isIncomplete || (isSiteTask ? isAdmin && isCreator : canApproveTask)
        let offersReschedule = canApproveTask || isIncomplete || canRescheduleSkipped
        let offersAddTask = !isSkipped && (canManageActions || isIncomplete)

        let attempt = TaskDayRules.attempt(of: day, at: selectedAttempt)
        let isLatest = TaskDayRules.isLatestAttempt(of: day, at: selectedAttempt)
        let isAttemptCompleted = attempt.map { $0.status == TaskDayStatus.completed.rawValue } ?? (day.status == .completed)
        let awaitsApproval = isLatest && isAttemptCompleted && (day.approval == nil || day.approval == .pending)
        let hasDecision = day.hasLinkedPenalty == true
            || day.penaltyDecision == TaskPenaltyDecision.applied.rawValue
            || day.penaltyDecision == TaskPenaltyDecision.waived.rawValue
            || day.isPenaltyLocked == true
            || day.isSalaryReleased == true

        var actions = TaskDayActions()
        actions.reschedule = offersReschedule && isLatest
            && (awaitsApproval || (isIncomplete && canRescheduleIncomplete) || skippedPending)
        actions.cancelDay = canCancelSkipped && isLatest
        actions.applyPenalty = canPenalize && isLatest && !isSkipped
            && (isIncomplete || day.status == .rescheduled) && !hasDecision
        actions.addTask = offersAddTask && isLatest && !isSkipped && (awaitsApproval || isIncomplete)
        actions.approve = canApproveTask && awaitsApproval
        actions.delete = !supervisorViewOnly && !isSkipped && day.status == .pending
            && TaskAccess.mayDeleteDays(access)
        return actions
    }
}
