import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

/// `TestTime`'s moment, 15 November 2023, 01:13 in Kuwait.
private let now = HomeSample.now
private let clock = CompanyClock(timeZoneName: "Asia/Kuwait", now: { now })

private func attempt(_ status: TaskDayStatus, reason: String? = nil, rescheduledAt: String? = nil, history: [TaskStatusChange] = []) -> TaskAttempt {
    TaskAttempt(status: status.rawValue, history: history, rescheduleReason: reason, rescheduledAt: rescheduledAt.map(HomeSample.date))
}

@Suite("Tasks: the rules of a day")
struct TaskDayRulesTests {
    @Test("only the company's side sees an open day past its deadline as incomplete")
    func incompleteViewers() {
        let overdue = TaskSample.day(status: .inProgress, deadline: "2023-11-14T20:00:00Z")
        #expect(TaskDayRules.isIncomplete(overdue, viewer: .company, now: now))
        #expect(TaskDayRules.isIncomplete(overdue, viewer: .companyRole, now: now))
        #expect(!TaskDayRules.isIncomplete(overdue, viewer: .siteSupervisor, now: now))
        #expect(!TaskDayRules.isIncomplete(overdue, viewer: .guard, now: now))

        // Not yet past the deadline, done, skipped, or without a deadline: not incomplete.
        #expect(!TaskDayRules.isIncomplete(TaskSample.day(status: .pending), viewer: .company, now: now))
        #expect(!TaskDayRules.isIncomplete(TaskSample.day(status: .completed, deadline: "2023-11-14T20:00:00Z"), viewer: .company, now: now))
        #expect(!TaskDayRules.isIncomplete(TaskSample.day(deadline: "2023-11-14T20:00:00Z", skip: .holiday), viewer: .company, now: now))
        #expect(!TaskDayRules.isIncomplete(TaskSample.day(deadline: nil), viewer: .company, now: now))
    }

    @Test("a skipped day is moved by every manager and cancelled by the owner, a supervisor, or its creator on staff")
    func skippedDays() {
        #expect(TaskDayRules.isSkippedPending(TaskSample.day(status: .rescheduled, skip: .leave)))
        #expect(!TaskDayRules.isSkippedPending(TaskSample.day(status: .canceled, skip: .leave)))
        #expect(TaskDayRules.canRescheduleSkippedDay(.siteSupervisor))
        #expect(!TaskDayRules.canRescheduleSkippedDay(.guard))
        #expect(TaskDayRules.canCancelSkippedDay(.company, isCreator: false))
        #expect(TaskDayRules.canCancelSkippedDay(.siteSupervisor, isCreator: false))
        #expect(!TaskDayRules.canCancelSkippedDay(.companyRole, isCreator: false))
        #expect(TaskDayRules.canCancelSkippedDay(.companyRole, isCreator: true))
    }

    @Test("a penalty is offered for a guard's overdue or rescheduled day until a decision or a released salary")
    func penaltyRule() {
        let overdue = TaskSample.day(status: .pending, deadline: "2023-11-14T20:00:00Z")
        #expect(TaskDayRules.canApplyPenalty(overdue, viewer: .company, isGuardTask: true, now: now))
        #expect(!TaskDayRules.canApplyPenalty(overdue, viewer: .siteSupervisor, isGuardTask: true, now: now))
        #expect(!TaskDayRules.canApplyPenalty(overdue, viewer: .company, isGuardTask: false, now: now))
        #expect(TaskDayRules.canApplyPenalty(TaskSample.day(status: .rescheduled), viewer: .companyRole, isGuardTask: true, now: now))

        var decided = overdue
        decided.penaltyDecision = TaskPenaltyDecision.revoked.rawValue
        #expect(!TaskDayRules.canApplyPenalty(decided, viewer: .company, isGuardTask: true, now: now))
        var released = overdue
        released.isSalaryReleased = true
        #expect(!TaskDayRules.canApplyPenalty(released, viewer: .company, isGuardTask: true, now: now))
        #expect(!TaskDayRules.canApplyPenalty(TaskSample.day(deadline: "2023-11-14T20:00:00Z", skip: .weekOff), viewer: .company, isGuardTask: true, now: now))
    }
}

@Suite("Tasks: what a day's tiles say")
struct TaskBadgeTests {
    @Test("an approval reads Approved, never the button's Approve")
    func approvalWords() {
        #expect(TaskApproval.allCases.map(\.title) == [.pending, .approved, .rejected])
    }

    @Test("an overdue open day reads Incomplete for the company, its plain status for the assignee")
    func incomplete() {
        let day = TaskSample.day(status: .inProgress, deadline: "2023-11-14T20:00:00Z")
        let company = TaskStatusBadge.resolve(day: day, viewer: .company, attemptStatus: nil, isLatestAttempt: true, clock: clock)
        #expect(company.title == .incomplete)
        #expect(company.tone == .incomplete)
        #expect(company.isOverlay)
        let guardView = TaskStatusBadge.resolve(day: day, viewer: .guard, attemptStatus: nil, isLatestAttempt: true, clock: clock)
        #expect(guardView.title == .inprogress)
        #expect(guardView.tint == .hex(TaskColors.blue))
        #expect(!guardView.isOverlay)
    }

    @Test("a rescheduled day shows Rescheduled while its new attempt is pending, with the earlier day")
    func rescheduled() {
        var day = TaskSample.day(status: .rescheduled)
        day.rescheduledFromDate = HomeSample.date("2023-11-13T21:00:00Z")
        day.rescheduledFromSkipReason = TaskSkipReason.leave.rawValue
        let badge = TaskStatusBadge.resolve(day: day, viewer: .guard, attemptStatus: .pending, isLatestAttempt: true, clock: clock)
        #expect(badge.title == .rescheduled)
        #expect(badge.rescheduledFrom == "Tue 14 Nov 2023")
        #expect(badge.rescheduledFromReason == .leave)
        // An earlier attempt shows its own status.
        let earlier = TaskStatusBadge.resolve(day: day, viewer: .guard, attemptStatus: .completed, isLatestAttempt: false, clock: clock)
        #expect(earlier.title == .complete)
    }

    @Test("a pending day on a leave, a holiday or a week off, or with a half-day leave, says so")
    func skipAndHalfDay() {
        let holiday = TaskStatusBadge.resolve(day: TaskSample.day(skip: .holiday), viewer: .company, attemptStatus: nil, isLatestAttempt: true, clock: clock)
        #expect(holiday.title == .taskSkipHoliday)
        #expect(holiday.tone == .holiday)
        let weekOff = TaskStatusBadge.resolve(day: TaskSample.day(skip: .weekOff), viewer: .company, attemptStatus: nil, isLatestAttempt: true, clock: clock)
        #expect(weekOff.tint == .brand)
        var half = TaskSample.day()
        half.halfDayLeave = true
        let halfDay = TaskStatusBadge.resolve(day: half, viewer: .guard, attemptStatus: nil, isLatestAttempt: true, clock: clock)
        #expect(halfDay.title == .taskHalfDayLeave)
        let none = TaskStatusBadge.resolve(day: TaskDay(id: "x"), viewer: .guard, attemptStatus: nil, isLatestAttempt: true, clock: clock)
        #expect(none.title == nil)
        #expect(none.tint == .muted)
    }

    @Test("the approval tile: an earlier moved attempt reads Rescheduled; an approved day says when")
    func approval() {
        var day = TaskSample.day(status: .completed, approval: .approved)
        day.approvedAt = HomeSample.date("2023-11-14T10:00:00Z")
        let moved = attempt(.completed, reason: "Redo", rescheduledAt: "2023-11-14T09:00:00Z")
        let earlier = TaskApprovalBadge.resolve(day: day, attempt: moved, isLatestAttempt: false, clock: clock)
        #expect(earlier.title == .rescheduled)
        #expect(earlier.captions == [.key(.taskRescheduledOn, ["14 Nov 2023, 12:00 PM"])])

        let latest = TaskApprovalBadge.resolve(day: day, attempt: attempt(.completed), isLatestAttempt: true, clock: clock)
        #expect(latest.title == .approved)
        #expect(latest.tint == .hex(TaskColors.green))
        #expect(latest.captions == [.key(.taskApprovedOn, ["14 Nov 2023, 01:00 PM"])])

        let unknown = TaskApprovalBadge.resolve(day: TaskSample.day(approval: nil), attempt: nil, isLatestAttempt: true, clock: clock)
        #expect(unknown.title == .pending)
    }
}

@Suite("Tasks: the status history")
struct TaskTimelineTests {
    @Test("an attempt's steps show their notes, times and files; the first step shows the task's files")
    func attemptHistory() throws {
        let history = [
            TaskStatusChange(status: 1, changedAt: HomeSample.date("2023-11-14T21:00:00Z")),
            TaskStatusChange(status: 2, note: "Started", documents: ["scheduled-task/a.jpg", "scheduled-task/b.mp4"], changedAt: HomeSample.date("2023-11-14T22:00:00Z")),
            TaskStatusChange(status: 9),
        ]
        let day = TaskSample.day(status: .inProgress, attempts: [attempt(.inProgress, history: history)])
        let configuration = try AppConfiguration(infoDictionary: AppConfigurationSample.info)

        let nodes = TaskTimeline.nodes(of: day, attemptIndex: 0, clock: clock, configuration: configuration)

        #expect(nodes.map(\.title) == [.pending, .inprogress, .statusTitle])
        #expect(nodes[2].titleSuffix == "9")
        #expect(nodes[0].files.map(\.name) == ["plan.pdf"])
        #expect(nodes[0].files.first?.kind == .document)
        #expect(nodes[0].dateText == "15 Nov 2023, 12:00 AM")
        #expect(nodes[1].note == "Started")
        #expect(nodes[1].files.map(\.kind) == [.image, .video])
        #expect(nodes[1].files[0].url == configuration.mediaURL(forPath: "scheduled-task/a.jpg"))
        #expect(nodes[1].files[0].previewURL == nodes[1].files[0].url)
        #expect(nodes[1].files[1].previewURL == nil)
    }

    @Test("the last pending step of a rescheduled day's latest attempt reads Rescheduled")
    func rescheduledStep() {
        let first = attempt(.completed, reason: "Redo", history: [TaskStatusChange(status: 3)])
        let second = attempt(.pending, history: [TaskStatusChange(status: 1)])
        let day = TaskSample.day(status: .rescheduled, attempts: [first, second])

        #expect(TaskTimeline.nodes(of: day, attemptIndex: 1, clock: clock, configuration: nil).map(\.title) == [.rescheduled])
        #expect(TaskTimeline.nodes(of: day, attemptIndex: 0, clock: clock, configuration: nil).map(\.title) == [.complete])
    }

    @Test("an older day without attempts spreads its notes over the steps")
    func legacyNotes() {
        var day = TaskSample.day(status: .completed)
        day.notes = [
            TaskNote(text: "Begun", addedAt: HomeSample.date("2023-11-14T22:00:00Z"), type: 2),
            TaskNote(text: "Finished", addedAt: HomeSample.date("2023-11-15T05:00:00Z"), type: 3),
        ]
        day.dayDocuments = [
            TaskDocument(id: "early", fileURL: "x/early.jpg", createdAt: HomeSample.date("2023-11-14T23:00:00Z")),
            TaskDocument(id: "late", fileURL: "x/late.jpg", createdAt: HomeSample.date("2023-11-15T06:00:00Z")),
        ]

        let nodes = TaskTimeline.nodes(of: day, attemptIndex: 0, clock: clock, configuration: nil)

        #expect(nodes.map(\.title) == [.pending, .inprogress, .complete])
        #expect(nodes[1].note == "Begun")
        #expect(nodes[1].files.map(\.id) == ["early"])
        #expect(nodes[2].files.map(\.id) == ["late"])
    }

    @Test("a file's kind follows its extension")
    func fileKinds() {
        #expect(TaskAttachment.kind(of: "a/b.JPG") == .image)
        #expect(TaskAttachment.kind(of: "a/b.webp?x=1") == .image)
        #expect(TaskAttachment.kind(of: "a/b.mov") == .video)
        #expect(TaskAttachment.kind(of: "a/b.pdf") == .document)
        #expect(TaskAttachment.kind(of: "noextension") == .document)
    }
}

@Suite("Tasks: the actions under a day")
struct TaskDayActionTests {
    private let owner = AccessControl(accountType: .company)

    private func actions(_ day: TaskDay, viewer: AccountType = .company, access: AccessControl? = nil, user: String = "user-company", attempt: Int? = nil) -> TaskDayActions {
        TaskDayActions.manager(
            day: day,
            selectedAttempt: attempt ?? TaskDayRules.latestAttemptIndex(of: day),
            viewer: viewer,
            access: access ?? AccessControl(accountType: viewer),
            userID: user,
            now: now
        )
    }

    @Test("the creator approves, reschedules or adds a task for a completed day waiting for approval")
    func completedDay() {
        let day = TaskSample.day(status: .completed, attempts: [attempt(.completed)])
        let mine = actions(day)
        #expect(mine.approve && mine.reschedule && mine.addTask)
        #expect(!mine.delete && !mine.applyPenalty && !mine.cancelDay)

        let other = actions(day, user: "someone-else")
        #expect(!other.approve && !other.reschedule && !other.addTask)

        var approved = day
        approved.approval = .approved
        #expect(actions(approved).isEmpty)
    }

    @Test("an earlier attempt offers nothing")
    func earlierAttempt() {
        let day = TaskSample.day(status: .completed, attempts: [attempt(.completed, reason: "Redo"), attempt(.completed)])
        #expect(actions(day, attempt: 0).isEmpty)
        #expect(actions(day, attempt: 1).approve)
    }

    @Test("an incomplete guard day offers reschedule, penalty and a new task to the company, whoever created it")
    func incompleteDay() {
        let day = TaskSample.day(status: .pending, deadline: "2023-11-14T20:00:00Z", task: TaskSample.task(creator: "user-site"))
        let company = actions(day)
        #expect(company.reschedule && company.applyPenalty && company.addTask)
        #expect(!company.approve)
        // A site supervisor never sees it as incomplete, and does not own this task.
        #expect(actions(day, viewer: .siteSupervisor, user: "user-siteSupervisor").isEmpty)
    }

    @Test("a skipped pending day is moved, and cancelled by those allowed to")
    func skippedDay() {
        let day = TaskSample.day(status: .pending, skip: .leave, task: TaskSample.task(creator: "user-company"))
        let staffNotCreator = actions(day, viewer: .companyRole, user: "user-companyRole")
        #expect(staffNotCreator.reschedule)
        #expect(!staffNotCreator.cancelDay)
        #expect(!staffNotCreator.addTask && !staffNotCreator.delete && !staffNotCreator.applyPenalty)
        #expect(actions(day).cancelDay)
    }

    @Test("a pending day is deleted by staff with the day permission, never by a supervisor on someone else's guard task")
    func deleteDay() {
        let day = TaskSample.day(status: .pending)
        #expect(actions(day).delete)
        let staff = AccessControl(accountType: .companyRole, permissions: PermissionSet([.taskMainList]))
        #expect(!actions(day, viewer: .companyRole, access: staff).delete)
        let allowed = AccessControl(accountType: .companyRole, permissions: PermissionSet([.taskScheduledDelete]))
        #expect(actions(day, viewer: .companyRole, access: allowed).delete)
        #expect(!actions(day, viewer: .siteSupervisor, user: "user-siteSupervisor").delete)
        #expect(!actions(TaskSample.day(status: .inProgress)).delete)
    }
}

@Suite("Tasks: a task's card")
struct TaskCardTests {
    private func card(_ task: TaskSummary, user: String = "user-company", access: AccessControl = AccessControl(accountType: .company)) -> TaskCard {
        TaskCard(task: task, userID: user, access: access, clock: clock, configuration: nil)
    }

    @Test("the creator edits a task that still runs and deletes one that has not started")
    func ownerActions() {
        let open = card(TaskSample.task())
        #expect(open.showsEdit && open.showsDelete)

        #expect(!card(TaskSample.task(hasStarted: true)).showsDelete)
        #expect(card(TaskSample.task(hasStarted: true)).showsEdit)
        #expect(!card(TaskSample.task(kind: .oneTime, hasStarted: true)).showsEdit)
        // Ended yesterday in Kuwait.
        #expect(!card(TaskSample.task(endDate: "2023-11-14T20:59:59Z")).showsEdit)
        #expect(!card(TaskSample.task(assigneeActive: 2)).showsEdit)
        #expect(!card(TaskSample.task(activity: .inactive)).showsEdit)
        #expect(card(TaskSample.task(activity: nil)).showsEdit)
    }

    @Test("someone else's task: no delete; edit only when it has no creator")
    func otherCreator() {
        #expect(!card(TaskSample.task(creator: "other")).showsEdit)
        #expect(!card(TaskSample.task(creator: "other")).showsDelete)
        #expect(card(TaskSample.task(creator: nil)).showsEdit)
        #expect(!card(TaskSample.task(creator: nil)).showsDelete)
    }

    @Test("a staff member edits, deletes and opens days as the role allows")
    func staff() {
        let none = AccessControl(accountType: .companyRole, permissions: PermissionSet([.taskMainList]))
        let limited = card(TaskSample.task(creator: "user-companyRole"), user: "user-companyRole", access: none)
        #expect(!limited.showsEdit && !limited.showsDelete && !limited.canOpenDays)
        let full = AccessControl(
            accountType: .companyRole,
            permissions: PermissionSet([.taskMainList, .taskMainUpdate, .taskMainDelete, .taskScheduledList])
        )
        let allowed = card(TaskSample.task(creator: "user-companyRole"), user: "user-companyRole", access: full)
        #expect(allowed.showsEdit && allowed.showsDelete && allowed.canOpenDays)
    }

    @Test("the card names the schedule, an inactive assignee and the waiting days of the creator's own task")
    func content() {
        let shown = card(TaskSample.task(assigneeActive: 2, pendingApprovals: 120))
        #expect(shown.scheduleLabel == "Tower A | 15-11-2023 to 30-11-2023")
        #expect(shown.showsInactiveAssignee)
        #expect(shown.pendingApprovalBadge == "99+")
        #expect(shown.assigneeName == "Ali hassan")
        #expect(shown.startText == "2023-11-15")
        #expect(shown.documents.map(\.name) == ["plan.pdf"])
        #expect(card(TaskSample.task(pendingApprovals: 3), user: "other").pendingApprovalBadge == nil)
        var withoutSchedule = TaskSample.task()
        withoutSchedule.schedule = nil
        #expect(card(withoutSchedule).scheduleLabel == "Tower A | 15-11-2023 to 30-11-2023")
    }

    @Test("a manager's day card shows an applied or waived decision; the assignee's card any decision")
    func penaltyTiles() {
        let applied = TaskSample.day(penaltyDecision: 1)
        #expect(TaskDayCard.penalty(of: applied, style: .manager) == TaskPenaltyTile(isApplied: true, amountText: "0"))
        var amount = applied
        amount.penaltyAmount = 12.5
        #expect(TaskDayCard.penalty(of: amount, style: .assignee)?.amountText == "12.5")
        let revoked = TaskSample.day(penaltyDecision: 3)
        #expect(TaskDayCard.penalty(of: revoked, style: .manager) == nil)
        #expect(TaskDayCard.penalty(of: revoked, style: .assignee) == TaskPenaltyTile(isApplied: false, amountText: "0"))
    }
}
