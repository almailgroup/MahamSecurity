import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Attendance approval: approving and rejecting")
struct AttendanceApprovalDecisionTests {
    @Test("the request is fetched with its shift, keeping the person the list knew")
    func load() async {
        let harness = await ApprovalHarness(.company)
        var fresh = ApprovalSample.approval()
        fresh.person = nil
        harness.approvals.approvalDetailOutcome.set(.success(AttendanceApprovalDetail(
            approval: fresh,
            shiftContext: ApprovalShiftContext(shiftName: "Morning", existingActions: [
                SelfieExistingAction(requestNumber: 1, type: 2, status: 1, companyStatus: 1),
            ])
        )))
        let model = harness.decision(approves: false)

        await model.load()
        await model.load()

        #expect(harness.approvals.calls.get() == ["detail ap-1"])
        #expect(model.phase == .loaded)
        #expect(model.approval?.person?.name == "Ali")
        #expect(model.showsScopeNote)
        #expect(model.title == .rejectionReason)
        #expect(model.existingActionRows(languageCode: "en").first?.action == .key(.attendanceApprovalActionPendingEarlyCheckout))
        let summary = model.summary(languageCode: "en")
        #expect(summary?.employeeName == "Ali")
        #expect(summary?.shift == "Morning")
        #expect(summary?.scheduled == "14/11/2023 08:00 AM")
    }

    @Test("a request that cannot be fetched shows the error and cannot be answered")
    func loadFailure() async {
        let harness = await ApprovalHarness(.company)
        harness.approvals.approvalDetailOutcome.set(.failure(.noConnection))
        let model = harness.decision(nil, approves: true)

        await model.load()
        let sent = await model.submit()

        #expect(model.phase == .failed(APIError.noConnection.summary))
        #expect(!model.canAnswer)
        #expect(!sent)
        #expect(harness.approvals.calls.get() == ["detail ap-1"])
    }

    @Test("an approval is sent at once, then the lists, the day and the counts load again")
    func approve() async {
        let harness = await ApprovalHarness(.company)
        let model = harness.decision(ApprovalSample.siteAnswered, approves: true)

        let sent = await model.submit()

        #expect(sent)
        #expect(harness.approvals.calls.get() == ["approve ap-1"])
        #expect(harness.menu.successText == .key(.attendanceApprovalApprovedSuccess))
        #expect(harness.recordedOnce)
        // A sheet closes itself.
        #expect(harness.pushed.isEmpty)
    }

    @Test("the screen of its own closes after the answer")
    func closesScreen() async {
        let harness = await ApprovalHarness(.company)
        harness.menu.navigation.push(.attendanceApprovalDecision(AttendanceApprovalDecisionArguments(requestID: "ap-1", approves: true)))
        let model = harness.decision(ApprovalSample.siteAnswered, approves: true, closesScreen: true)

        _ = await model.submit()

        #expect(harness.pushed.isEmpty)
    }

    @Test("a rejection needs a reason of two characters")
    func rejectReason() async {
        let harness = await ApprovalHarness(.company)
        let model = harness.decision(ApprovalSample.siteAnswered, approves: false)

        #expect(model.reasonError == nil)
        #expect(await !model.submit())
        #expect(model.reasonError == .key(.attendanceApprovalReasonEmptyError))
        #expect(model.check.firstInvalidField == .reason)
        model.reason = "x"
        #expect(model.reasonError == .key(.reasonMinimumLength))
        model.reason = " Late again "
        #expect(await model.submit())

        #expect(harness.approvals.rejections.get() == [ApprovalRejectionDraft(action: .fullDayAbsent, reason: " Late again ")])
        #expect(harness.menu.successText == .key(.attendanceApprovalRejectedSuccess))
    }

    @Test("a sent rejection's reason is offered on the next rejection; a refused one is not")
    func recentReasons() async {
        let harness = await ApprovalHarness(.company)
        let first = harness.decision(ApprovalSample.siteAnswered, approves: false)
        #expect(first.recentReasons.isEmpty)
        first.reason = " Late again "
        #expect(await first.submit())

        let next = harness.decision(ApprovalSample.siteAnswered, approves: false)
        #expect(next.recentReasons == ["Late again"])
        #expect(harness.decision(ApprovalSample.siteAnswered, approves: true).recentReasons.isEmpty)

        harness.approvals.outcome.set(.failure(.noConnection))
        next.reason = "Left early"
        #expect(await !next.submit())
        #expect(harness.decision(ApprovalSample.siteAnswered, approves: false).recentReasons == ["Late again"])
    }

    @Test("a penalty needs its option and an amount, which the option fills")
    func penalty() async {
        let harness = await ApprovalHarness(.company)
        harness.approvals.options.set([ApprovalSample.option])
        let model = harness.decision(ApprovalSample.siteAnswered, approves: false)
        model.reason = "Late again"

        await model.choose(.penalty)
        await model.choose(.halfDayLeave)
        await model.choose(.penalty)
        #expect(harness.approvals.optionLoads.get() == 1)
        #expect(!model.isAmountEnabled)

        #expect(await !model.submit())
        #expect(model.optionError == .key(.penaltyPleaseSelectOption))
        #expect(model.amountError == .key(.attendanceApprovalPenaltyAmountEmptyError))
        #expect(model.check.firstInvalidField == .option)

        model.choose(ApprovalSample.option)
        #expect(model.amount == "5.00")
        model.amount = "٧.٥"
        #expect(model.amount == "7.5")
        model.amount = "0"
        #expect(model.amountError == .key(.attendanceApprovalEnterValidAmount))
        model.amount = "7.5"
        #expect(await model.submit())

        #expect(harness.approvals.rejections.get() == [
            ApprovalRejectionDraft(action: .penalty, reason: "Late again", penaltyOptionID: "po-1", penaltyAmount: 7.5),
        ])
    }

    @Test("a refused answer shows the server's message and records nothing")
    func refused() async {
        let harness = await ApprovalHarness(.company)
        harness.approvals.outcome.set(.failure(.noConnection))
        let model = harness.decision(ApprovalSample.siteAnswered, approves: true)

        #expect(await !model.submit())

        #expect(harness.menu.errorText == APIError.noConnection.displayText)
        #expect(harness.approvalChanges.revision == 0)
        #expect(!model.isSubmitting)
    }

    @Test("nobody answers out of turn or without attendance_approval_add")
    func outOfTurn() async {
        let supervisor = await ApprovalHarness(.siteSupervisor)
        #expect(await !supervisor.decision(ApprovalSample.approval(siteStatus: .approved), approves: true).submit())

        let staff = await ApprovalHarness(.companyRole, permissions: [.attendanceApprovalList])
        #expect(await !staff.decision(ApprovalSample.siteAnswered, approves: true).submit())

        // The site has not answered yet.
        let company = await ApprovalHarness(.company)
        #expect(await !company.decision(approves: true).submit())

        #expect(supervisor.approvals.calls.get().isEmpty)
        #expect(staff.approvals.calls.get().isEmpty)
        #expect(company.approvals.calls.get().isEmpty)
    }
}

@MainActor
@Suite("Attendance approval: the details")
struct AttendanceApprovalDetailsTests {
    @Test("the details fetch the request with both histories")
    func load() async {
        let harness = await ApprovalHarness(.company)
        let entry = ApprovalHistoryEntry(id: "h-1", newStatus: 2, performedByName: "Owner", performedByType: .company)
        harness.approvals.approvalDetailOutcome.set(.success(AttendanceApprovalDetail(
            approval: ApprovalSample.approval(siteStatus: .approved, companyStatus: .approved),
            shiftContext: ApprovalShiftContext(guardName: "Ali", shiftDate: HomeSample.date("2023-11-13T21:00:00Z"), shiftName: "Morning"),
            requestHistory: [entry],
            historyGroups: [ApprovalHistoryGroup(requestID: "ap-1", requestNumber: 1, requestType: 1, status: 2, entries: [entry])]
        )))
        let model = harness.approvalDetails(ApprovalSample.siteAnswered)
        #expect(model.canAnswer)

        await model.load()

        #expect(!model.canAnswer)
        #expect(model.shiftHeader(languageCode: "en") == ShiftContextHeader(employee: "Ali", day: "14-11-2023", shift: "Morning"))
        #expect(model.requestHistory(languageCode: "en").map(\.id) == ["h-1"])
        #expect(model.historyGroups(languageCode: "en").first?.isCurrent == true)
        #expect(model.hasShiftHistory)
        #expect(model.card(languageCode: "en").grace == "10")
        #expect(model.card(languageCode: "en").day == "14/11/2023")
    }

    @Test("the revoke of the day's rejection sends the attendance choice and records the change")
    func revoke() async {
        let harness = await ApprovalHarness(.company)
        let rejected = ApprovalSample.approval(siteStatus: .approved, companyStatus: .rejected, rejection: .halfDayLeave, isDayFinal: true)
        let model = harness.approvalDetails(rejected)
        #expect(model.canRevoke)

        let revoke = model.makeRevokeModel()
        revoke.reason = "Wrong shift"
        #expect(await revoke.submit())

        #expect(harness.approvals.revokes.get() == ["ap-1|Wrong shift|approve"])
        #expect(harness.recordedOnce)
        #expect(harness.menu.successText == .key(.actionRevokedSuccessfully))

        let staff = await ApprovalHarness(.companyRole, permissions: [.attendanceApprovalList, .attendanceApprovalAdd])
        #expect(!staff.approvalDetails(rejected).canRevoke)
    }

    @Test("an answer from the details goes back to the list")
    func finished() async {
        let harness = await ApprovalHarness(.company)
        harness.menu.navigation.push(.attendanceApprovalDetails(ApprovalSample.siteAnswered))
        let model = harness.approvalDetails(ApprovalSample.siteAnswered)

        let decision = model.makeDecisionModel(approves: true)
        #expect(await decision.submit())
        model.finished()

        #expect(harness.pushed.isEmpty)
    }
}
