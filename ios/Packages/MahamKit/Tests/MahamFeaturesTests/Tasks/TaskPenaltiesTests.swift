import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

private func record(_ id: String = "d-1", decision: Int? = 1) -> TaskPenaltyRecord {
    TaskPenaltyRecord(
        id: id,
        startDate: HomeSample.date("2023-11-13T21:00:00Z"),
        amount: 7.5,
        comments: "Late",
        decidedAt: HomeSample.date("2023-11-14T10:00:00Z"),
        decision: decision,
        personName: "Ali",
        taskID: "t-1",
        taskTitle: "Lock the gate",
        decidedByName: nil
    )
}

@Suite("Tasks: the task penalties list")
@MainActor
struct TaskPenaltiesModelTests {
    @Test("staff need the penalty list; only the owner and reviewers revoke")
    func access() async {
        #expect(await TaskHarness(.siteSupervisor).taskPenalties().canView)
        #expect(await !TaskHarness(.siteSupervisor).taskPenalties().canRevoke)
        #expect(await !TaskHarness(.companyRole).taskPenalties().canView)
        let reviewer = await TaskHarness(.companyRole, permissions: [.penaltyList, .penaltyReview]).taskPenalties()
        #expect(reviewer.canView && reviewer.canRevoke)
        #expect(await !TaskHarness(.guard).taskPenalties().canView)
    }

    @Test("the list follows the tab, the search and the filter")
    func query() async {
        let harness = await TaskHarness(.company)
        let model = harness.taskPenalties()
        await model.start()
        #expect(harness.tasks.penaltyQueries.get() == [TaskPenaltyQuery()])

        await model.selectWorkforce(.siteSupervisors)
        await model.search(" Gate ")
        var draft = model.makeFilterDraft()
        draft.decision = .revoked
        await model.apply(draft)
        #expect(harness.tasks.penaltyQueries.get().last == TaskPenaltyQuery(workforce: .siteSupervisors, decision: .revoked, search: "Gate"))
        #expect(model.isFilterApplied)
        #expect(draft.dates.clock.dayText(draft.dates.earliestDate) == "2021-01-01")

        await model.clearFilters()
        #expect(harness.tasks.penaltyQueries.get().last == TaskPenaltyQuery(workforce: .siteSupervisors, search: "Gate"))
    }

    @Test("a card reads the decision, and offers Revoke on an applied penalty to reviewers")
    func card() async {
        let harness = await TaskHarness(.company)
        let model = harness.taskPenalties()
        let applied = model.card(for: TaskPenaltyEntry(id: "d-1", record: record()))
        #expect(applied.decisionTitle == .penaltyApplied)
        #expect(applied.canRevoke)
        #expect(applied.amountText == "7.5")
        #expect(applied.decidedBy == "\u{2014}")
        #expect(applied.taskDayText == "14 Nov 2023")
        #expect(applied.decidedAtText == "14 Nov 2023, 01:00 PM")
        #expect(model.card(for: TaskPenaltyEntry(id: "d-2", record: record(decision: 2))).decisionTitle == .penaltySkipped)
        #expect(!model.card(for: TaskPenaltyEntry(id: "d-3", record: record(decision: 3))).canRevoke)
        #expect(model.card(for: TaskPenaltyEntry(id: "d-4", record: record(decision: nil))).decisionTitle == .penaltyStatusPending)
    }

    @Test("a revoke reason must hold a Latin letter")
    func revokeReason() {
        var draft = TaskPenaltyRevokeDraft()
        #expect(draft.reasonError == nil)
        #expect(draft.validate() == nil)
        #expect(draft.reasonError == .key(.revokeReasonRequired))
        #expect(draft.check.firstInvalidField == .reason)
        draft.reason = "خطأ ١٢"
        #expect(draft.validate() == nil)
        #expect(draft.reasonError == .key(.revokeReasonInvalid))
        draft.reason = "  Wrong day  "
        #expect(draft.validate() == "Wrong day")
    }

    @Test("a revoked penalty reads Revoked, or leaves a list filtered to another decision")
    func revoke() async {
        let harness = await TaskHarness(.company)
        harness.tasks.penaltyPages.update { $0[1] = .success(TaskPenaltyPage(records: [record("d-1"), record("d-2")], total: 2)) }
        let model = harness.taskPenalties()
        await model.start()

        await model.revoke(model.list.items[0], reason: "Wrong day")
        #expect(harness.tasks.revokes.get() == ["d-1: Wrong day"])
        #expect(model.list.items[0].record.decision == 3)
        #expect(model.list.items[0].record.comments == "Wrong day")
        #expect(harness.menu.successText == .key(.penaltyRevokedSuccessfully))

        var draft = model.makeFilterDraft()
        draft.decision = .applied
        await model.apply(draft)
        await model.revoke(model.list.items[1], reason: "Wrong day")
        #expect(model.list.items.map(\.id) == ["d-1"])
    }

    @Test("a row opens its task's days")
    func open() async {
        let harness = await TaskHarness(.siteSupervisor)
        harness.taskPenalties().open(TaskPenaltyEntry(id: "d-1", record: record()))
        #expect(harness.pushed == [.taskDetails(id: "t-1")])
    }
}
