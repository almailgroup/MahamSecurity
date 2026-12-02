import Foundation
import MahamCore

/// The rules of a task day that both the creator's and the assignee's screens apply
/// (Flutter `task_skip_reason.dart`).
public enum TaskDayRules {
    /// "Incomplete" is a view of the company: site supervisors and guards never see it.
    public static func seesIncomplete(_ viewer: AccountType) -> Bool {
        switch viewer {
        case .company, .companyRole, .subAdmin, .siteManagement: return true
        default: return false
        }
    }

    public static func hasSkipReason(_ value: Int?) -> Bool {
        value.flatMap(TaskSkipReason.init(rawValue:)) != nil
    }

    /// Open work whose deadline has passed, for a viewer who sees it. A day that fell on
    /// a leave, a holiday or a week off is a record, not unfinished work.
    public static func isIncomplete(
        status: TaskDayStatus?,
        deadline: Date?,
        skipReason: Int?,
        viewer: AccountType,
        now: Date
    ) -> Bool {
        if hasSkipReason(skipReason) { return false }
        guard seesIncomplete(viewer), status?.isOpen == true, let deadline else { return false }
        return now > deadline
    }

    public static func isIncomplete(_ day: TaskDay, viewer: AccountType, now: Date) -> Bool {
        isIncomplete(status: day.status, deadline: day.deadlineAt, skipReason: day.skipReason, viewer: viewer, now: now)
    }

    /// A day that fell on a leave, a holiday or a week off and was not dealt with yet.
    public static func isSkippedPending(_ day: TaskDay) -> Bool {
        hasSkipReason(day.skipReason) && (day.status == .pending || day.status == .rescheduled)
    }

    public static func canRescheduleSkippedDay(_ viewer: AccountType) -> Bool {
        switch viewer {
        case .company, .companyRole, .subAdmin, .siteManagement, .siteSupervisor: return true
        default: return false
        }
    }

    public static func canCancelSkippedDay(_ viewer: AccountType, isCreator: Bool) -> Bool {
        switch viewer {
        case .company, .siteSupervisor, .subAdmin: return true
        case .siteManagement, .companyRole: return isCreator
        default: return false
        }
    }

    /// A penalty for a guard's day that was not done, until a decision is saved or the
    /// month's salary is released. Skipped days never take one.
    public static func canApplyPenalty(_ day: TaskDay, viewer: AccountType, isGuardTask: Bool, now: Date) -> Bool {
        guard isGuardTask, !hasSkipReason(day.skipReason), seesIncomplete(viewer) else { return false }
        if day.isPenaltyLocked == true || day.isSalaryReleased == true { return false }
        if day.hasLinkedPenalty == true { return false }
        if let decision = day.penaltyDecision, TaskPenaltyDecision(rawValue: decision) != nil { return false }
        return isIncomplete(day, viewer: viewer, now: now) || day.status == .rescheduled
    }

    // MARK: Attempts

    /// The attempt at the index, or nil when the day has none there.
    public static func attempt(of day: TaskDay, at index: Int) -> TaskAttempt? {
        day.attempts.indices.contains(index) ? day.attempts[index] : nil
    }

    /// True for the last attempt, and for a day with one attempt or none.
    public static func isLatestAttempt(of day: TaskDay, at index: Int) -> Bool {
        let total = day.attempts.count
        if total <= 1 { return true }
        return index >= total - 1
    }

    /// The index a day opens on: its latest attempt.
    public static func latestAttemptIndex(of day: TaskDay) -> Int {
        max(0, day.attempts.count - 1)
    }
}

/// What a day's "Status" tile says (Flutter `resolveScheduledTaskStatus`).
public struct TaskStatusBadge: Sendable, Hashable {
    public enum Tone: Sendable, Hashable {
        case plain
        case incomplete
        case halfDay
        case leave
        case holiday
        case weekOff
    }

    /// Nil when the day has no status: the tile shows a dash.
    public let title: LKey?
    public let tint: TaskTint
    public let tone: Tone
    /// "EEE dd MMM yyyy" of the day the day was moved from.
    public let rescheduledFrom: String?
    /// Why the earlier day held no work, when it was a leave, a holiday or a week off.
    public let rescheduledFromReason: TaskSkipReason?

    /// The incomplete and skipped states are also shown as a badge on the assignee's card.
    public var isOverlay: Bool { tone != .plain }

    public static func resolve(
        day: TaskDay,
        viewer: AccountType,
        attemptStatus: TaskDayStatus?,
        isLatestAttempt: Bool,
        clock: CompanyClock
    ) -> TaskStatusBadge {
        let status = attemptStatus ?? day.status
        let from = day.rescheduledFromDate.map { clock.text($0, pattern: "EEE dd MMM yyyy") }
        let fromReason = day.rescheduledFromSkipReason.flatMap(TaskSkipReason.init(rawValue:))
        func badge(_ title: LKey?, _ tint: TaskTint, _ tone: Tone) -> TaskStatusBadge {
            TaskStatusBadge(title: title, tint: tint, tone: tone, rescheduledFrom: from, rescheduledFromReason: fromReason)
        }

        let isIncomplete = TaskDayRules.isIncomplete(
            status: status,
            deadline: day.deadlineAt,
            skipReason: day.skipReason,
            viewer: viewer,
            now: clock.now()
        )
        if isLatestAttempt && isIncomplete {
            return badge(.incomplete, .hex(TaskColors.red), .incomplete)
        }
        // After a reschedule the day stays "Rescheduled" while its new attempt is pending.
        let shown: TaskDayStatus? = isLatestAttempt && day.status == .rescheduled && status == .pending
            ? .rescheduled
            : status
        if let skip = day.skip, shown == .pending {
            let tone: Tone
            switch skip {
            case .leave: tone = .leave
            case .holiday: tone = .holiday
            case .weekOff: tone = .weekOff
            }
            return badge(skip.title, skip.tint, tone)
        }
        if day.halfDayLeave == true, shown == .pending {
            return badge(.taskHalfDayLeave, .hex(TaskColors.yellow), .halfDay)
        }
        return badge(shown?.title, shown?.tint ?? .muted, .plain)
    }
}

/// What a day's "Approval Status" tile says (Flutter `resolveAttemptApprovalStatus`).
public struct TaskApprovalBadge: Sendable, Hashable {
    public let title: LKey
    public let tint: TaskTint
    /// "Approved On: …" and "Rescheduled On: …", each on its own line.
    public let captions: [DisplayText]

    public static func resolve(
        day: TaskDay,
        attempt: TaskAttempt?,
        isLatestAttempt: Bool,
        clock: CompanyClock
    ) -> TaskApprovalBadge {
        let wasRescheduled = !(attempt?.rescheduleReason ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        let title: LKey
        let tint: TaskTint
        if !isLatestAttempt && wasRescheduled {
            title = .rescheduled
            tint = TaskDayStatus.rescheduled.tint
        } else if isLatestAttempt {
            let approval = day.approval ?? .pending
            title = approval.title
            tint = approval.tint
        } else {
            title = TaskApproval.pending.title
            tint = TaskApproval.pending.tint
        }
        var captions: [DisplayText] = []
        if isLatestAttempt, day.approval == .approved, let approvedAt = day.approvedAt {
            captions.append(.key(.taskApprovedOn, [TaskText.moment(approvedAt, clock: clock)]))
        }
        if let rescheduledAt = attempt?.rescheduledAt {
            captions.append(.key(.taskRescheduledOn, [TaskText.moment(rescheduledAt, clock: clock)]))
        }
        return TaskApprovalBadge(title: title, tint: tint, captions: captions)
    }
}

/// The decision about the penalty of a day that was not done.
public struct TaskPenaltyTile: Sendable, Hashable {
    public let isApplied: Bool
    /// The applied amount as Dart prints a number.
    public let amountText: String
}

/// The reason and the moment a day was moved, above the timeline.
public struct TaskRescheduleNote: Sendable, Hashable {
    public let reason: String
    /// `01 Dec 2026, 09:30 AM`; nil when no moment is known.
    public let dateText: String?
}

/// One step of the status timeline.
public struct TaskTimelineNode: Sendable, Hashable, Identifiable {
    public let id: Int
    /// The step's status; for a number the app does not know, "Status :" with the number.
    public let title: LKey
    public let titleSuffix: String?
    public let tint: TaskTint
    public let note: String?
    /// `01 Dec 2026, 09:30 AM`.
    public let dateText: String?
    public let files: [TaskAttachment]
}

/// Builds the status timeline of an attempt (Flutter `StatusHistoryTimeline`). A day of
/// an older record has no attempts; its notes and files are spread over the steps the
/// way the Flutter widget spreads them.
public enum TaskTimeline {
    public static func nodes(
        of day: TaskDay,
        attemptIndex: Int,
        clock: CompanyClock,
        configuration: AppConfiguration?
    ) -> [TaskTimelineNode] {
        if !day.attempts.isEmpty {
            let index = day.attempts.indices.contains(attemptIndex) ? attemptIndex : 0
            let history = day.attempts[index].history
            if !history.isEmpty {
                return attemptNodes(day: day, index: index, history: history, clock: clock, configuration: configuration)
            }
        }
        return legacyNodes(of: day, clock: clock, configuration: configuration)
    }

    private static func attemptNodes(
        day: TaskDay,
        index: Int,
        history: [TaskStatusChange],
        clock: CompanyClock,
        configuration: AppConfiguration?
    ) -> [TaskTimelineNode] {
        let isLatest = TaskDayRules.isLatestAttempt(of: day, at: index)
        return history.enumerated().map { position, change in
            let showsRescheduled = position == history.count - 1 && isLatest && day.status == .rescheduled
                && change.status == TaskDayStatus.pending.rawValue
            let known = change.status.flatMap(TaskDayStatus.init(rawValue:))
            let status: TaskDayStatus? = showsRescheduled ? .rescheduled : known
            let files: [TaskAttachment]
            if !change.documents.isEmpty {
                files = change.documents.enumerated().map { fileIndex, path in
                    TaskAttachment.make(
                        id: "step-\(position)-\(fileIndex)",
                        reference: path,
                        name: nil,
                        thumbnail: nil,
                        configuration: configuration
                    )
                }
            } else if change.status == TaskDayStatus.pending.rawValue {
                files = attachments(day.taskDocuments, configuration: configuration)
            } else {
                files = []
            }
            return TaskTimelineNode(
                id: position,
                title: status?.title ?? .statusTitle,
                titleSuffix: status == nil ? change.status.map(String.init) : nil,
                tint: status?.tint ?? .hex(TaskColors.blue),
                note: change.note,
                dateText: change.changedAt.map { TaskText.moment($0, clock: clock) },
                files: files
            )
        }
    }

    private static func legacyNodes(of day: TaskDay, clock: CompanyClock, configuration: AppConfiguration?) -> [TaskTimelineNode] {
        let notes = day.notes
        let pendingNote = notes.first { $0.type == TaskDayStatus.pending.rawValue }
        var inProgressNote = notes.first { $0.type == TaskDayStatus.inProgress.rawValue }
        var completedNote = notes.first { $0.type == TaskDayStatus.completed.rawValue }
        let cancelNote = notes.first { $0.type == TaskDayStatus.canceled.rawValue }
        let mapped = [pendingNote, inProgressNote, completedNote, cancelNote].compactMap { $0 }
        var unmapped = notes.filter { note in !mapped.contains(note) }
        if inProgressNote == nil, !unmapped.isEmpty {
            inProgressNote = unmapped.removeFirst()
        }
        if completedNote == nil, !unmapped.isEmpty {
            completedNote = unmapped.removeFirst()
        }

        var inProgressFiles: [TaskDocument] = []
        var completedFiles: [TaskDocument] = []
        let sent = day.dayDocuments
        if !sent.isEmpty {
            if let completedAt = completedNote?.addedAt, inProgressNote != nil {
                inProgressFiles = sent.filter { document in
                    guard let created = document.createdAt else { return false }
                    return created < completedAt
                }
                completedFiles = sent.filter { document in
                    guard let created = document.createdAt else { return true }
                    return created >= completedAt
                }
                if completedFiles.isEmpty && inProgressFiles.isEmpty {
                    completedFiles = sent
                }
            } else if day.status == .inProgress {
                inProgressFiles = sent
            } else {
                completedFiles = sent
            }
        }

        func moment(_ date: Date?) -> String? {
            date.map { TaskText.moment($0, clock: clock) }
        }

        var nodes: [TaskTimelineNode] = [
            TaskTimelineNode(
                id: 0,
                title: TaskDayStatus.pending.title,
                titleSuffix: nil,
                tint: TaskDayStatus.pending.tint,
                note: pendingNote?.text,
                dateText: moment(pendingNote?.addedAt ?? day.createdAt ?? day.startDate),
                files: attachments(day.taskDocuments, configuration: configuration)
            ),
        ]
        let isInProgress = day.status == .inProgress
        let isCompleted = day.status == .completed
        if isInProgress || isCompleted || inProgressNote != nil {
            nodes.append(TaskTimelineNode(
                id: 1,
                title: TaskDayStatus.inProgress.title,
                titleSuffix: nil,
                tint: TaskDayStatus.inProgress.tint,
                note: inProgressNote?.text ?? (isInProgress ? day.note : nil),
                dateText: moment(inProgressNote?.addedAt ?? (isInProgress ? day.startDate : nil)),
                files: attachments(inProgressFiles, configuration: configuration)
            ))
        }
        if isCompleted || completedNote != nil {
            nodes.append(TaskTimelineNode(
                id: 2,
                title: TaskDayStatus.completed.title,
                titleSuffix: nil,
                tint: TaskDayStatus.completed.tint,
                note: completedNote?.text ?? (isCompleted ? day.note : nil),
                dateText: moment(completedNote?.addedAt ?? day.endDate ?? day.startDate),
                files: attachments(completedFiles, configuration: configuration)
            ))
        }
        if day.status == .canceled || cancelNote != nil {
            nodes.append(TaskTimelineNode(
                id: 3,
                title: TaskDayStatus.canceled.title,
                titleSuffix: nil,
                tint: TaskDayStatus.canceled.tint,
                note: cancelNote?.text ?? day.note,
                dateText: moment(cancelNote?.addedAt ?? day.endDate),
                files: []
            ))
        }
        return nodes
    }

    static func attachments(_ documents: [TaskDocument], configuration: AppConfiguration?) -> [TaskAttachment] {
        documents.enumerated().compactMap { index, document in
            TaskAttachment.make(document, index: index, configuration: configuration)
        }
    }
}
