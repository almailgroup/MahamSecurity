import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@MainActor
@Suite("My leave policy")
struct MyLeavePolicyTests {
    @MainActor
    private struct Harness {
        let menu: MenuHarness
        let leaves = StubLeaveRepository()
        let user: User

        init(_ accountType: AccountType = .guard, isVisible: Bool? = true) async {
            var user = HomeSample.user(accountType)
            user.guardLeavePolicyVisible = isVisible
            self.user = user
            menu = await MenuHarness(user: user)
        }

        func model() -> MyLeavePolicyModel {
            MyLeavePolicyModel(session: menu.session, leaves: leaves, timekeeper: Timekeeper(now: { Date() }, sleep: { _ in }))
        }
    }

    @Test("only an employee whose company shows the policy may open it")
    func access() async {
        #expect((await Harness()).model().canView)
        #expect(!(await Harness(isVisible: false)).model().canView)
        #expect(!(await Harness(isVisible: nil)).model().canView)
        #expect(!(await Harness(.siteSupervisor)).model().canView)
        #expect(!(await Harness(.company)).model().canView)
    }

    @Test("the policy, its start in the company's time and each leave type are told in sentences")
    func summary() async throws {
        let harness = await Harness()
        var answer = LeaveSample.balances()
        answer.leaveYearType = 2
        answer.effectiveFrom = HomeSample.date("2026-03-31T22:00:00Z")
        answer.balances[0].carryForwardDays = 3
        answer.balances[0].allocatedDays = 12.5
        answer.balances[1].paidType = 0
        answer.balances[1].leaveCode = ""
        answer.balances[1].eligibleAfterDays = 90
        answer.balances[1].advanceNoticeRequired = true
        answer.balances[1].advanceNoticeDays = [LeaveNoticeRule(leaveDays: 2, applyBeforeDays: 7)]
        harness.leaves.balanceOutcome.set(.success(answer))
        let model = harness.model()

        await model.start()

        #expect(harness.leaves.balanceRequests.get() == [harness.user.id])
        let summary = try #require(model.summary)
        #expect(summary.sentences == [
            .key(.leavePolicyIntro),
            .format(.leavePolicyEffectiveSentence, [.verbatim("Standard"), .verbatim("1 Apr 2026")]),
            .format(.leavePolicyYearTypeSentence, [.key(.financialYear)]),
        ])
        let casual = summary.leaveTypes[0]
        #expect(casual.title == "Casual Leave (CL)")
        #expect(casual.sentences == [
            .text(.key(.leaveTypePaidAllocationSentence, ["Casual Leave", "CL", "12.5"])),
            .text(.key(.leaveTypeBalanceSentence, ["7", "5"])),
        ])
        #expect(casual.callouts == [
            .text(.key(.leaveTypeCarryForwardSentence, ["3"])),
            .key(.leaveTypeEligibleImmediatelySentence),
            .key(.leaveTypeDocumentNotRequiredSentence),
            .key(.leaveTypeAdvanceNoticeNotRequiredSentence),
        ])
        let sick = summary.leaveTypes[1]
        #expect(sick.title == "Sick Leave")
        #expect(sick.sentences[0] == .text(.key(.leaveTypeUnpaidAllocationSentence, ["Sick Leave", "", "10"])))
        #expect(sick.callouts == [
            .key(.leaveTypeNoCarryForwardSentence),
            .text(.key(.leaveTypeEligibleAfterSentence, ["90"])),
            .key(.leaveTypeDocumentRequiredSentence),
            .key(.leaveTypeAdvanceNoticeRequiredSentence),
            .text(.key(.leaveTypeNoticeRuleSentence, ["2", "7"])),
        ])
    }

    @Test("no assignment, no name or no leave types shows that no policy is assigned")
    func empty() async {
        let harness = await Harness()
        let model = harness.model()

        harness.leaves.balanceOutcome.set(.success(LeaveSample.balances(hasAssignment: false)))
        await model.start()
        #expect(model.phase == .loaded && model.summary == nil)

        var unnamed = LeaveSample.balances()
        unnamed.policyName = ""
        harness.leaves.balanceOutcome.set(.success(unnamed))
        await model.refresh()
        #expect(model.summary == nil)

        var noTypes = LeaveSample.balances()
        noTypes.balances = []
        harness.leaves.balanceOutcome.set(.success(noTypes))
        await model.refresh()
        #expect(model.summary == nil)
    }

    @Test("a failed read offers to try again; an unknown year and start read as a dash")
    func failure() async throws {
        let harness = await Harness()
        harness.leaves.balanceOutcome.set(.failure(.noConnection))
        let model = harness.model()
        await model.start()
        guard case .failed = model.phase else {
            Issue.record("expected the error state")
            return
        }

        harness.leaves.balanceOutcome.set(.success(LeaveSample.balances()))
        await model.load()
        let summary = try #require(model.summary)
        #expect(summary.sentences[1] == .format(.leavePolicyEffectiveSentence, [.verbatim("Standard"), .verbatim("—")]))
        #expect(summary.sentences[2] == .format(.leavePolicyYearTypeSentence, [.verbatim("—")]))
    }

    @Test("numbers drop a zero fraction")
    func numbers() {
        #expect(MyLeavePolicyModel.number(12) == "12")
        #expect(MyLeavePolicyModel.number(1.5) == "1.5")
        #expect(MyLeavePolicyModel.number(nil) == "0")
    }
}
