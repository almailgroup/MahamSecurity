import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@Suite("Attendance approval: the rules and the words")
struct AttendanceApprovalRuleTests {
    @Test("a site supervisor answers while neither step did; the company once the site answered and its own step waits")
    func whoseTurn() {
        let fresh = ApprovalSample.approval()
        #expect(AttendanceApprovalRules.isOpen(fresh, for: .siteSupervisor))
        #expect(!AttendanceApprovalRules.isOpen(fresh, for: .company))
        #expect(!AttendanceApprovalRules.isOpen(fresh, for: .companyRole))
        #expect(!AttendanceApprovalRules.isOpen(fresh, for: .guard))
        #expect(!AttendanceApprovalRules.isOpen(ApprovalSample.approval(siteStatus: nil), for: .company))

        let siteAnswered = ApprovalSample.approval(siteStatus: .approved)
        #expect(!AttendanceApprovalRules.isOpen(siteAnswered, for: .siteSupervisor))
        #expect(AttendanceApprovalRules.isOpen(siteAnswered, for: .company))
        #expect(AttendanceApprovalRules.isOpen(siteAnswered, for: .companyRole))
        #expect(AttendanceApprovalRules.isOpen(ApprovalSample.approval(siteStatus: .rejected), for: .company))
        #expect(AttendanceApprovalRules.isOpen(ApprovalSample.approval(siteStatus: .escalated), for: .company))

        let decided = ApprovalSample.approval(siteStatus: .escalated, companyStatus: .approved)
        #expect(!AttendanceApprovalRules.isOpen(decided, for: .company))
    }

    @Test("only the current rejection of a day with an action is revoked, once")
    func revoke() {
        let current = ApprovalSample.approval(companyStatus: .rejected, rejection: .halfDayLeave, isDayFinal: true)
        #expect(AttendanceApprovalRules.mayRevokeDayFinal(current))
        #expect(AttendanceApprovalRules.ownership(of: current) == .current)

        let replaced = ApprovalSample.approval(companyStatus: .rejected, rejection: .penalty, isDayFinal: false)
        #expect(!AttendanceApprovalRules.mayRevokeDayFinal(replaced))
        #expect(AttendanceApprovalRules.ownership(of: replaced) == .replaced)

        let revoked = ApprovalSample.approval(companyStatus: .rejected, rejection: .penalty, isDayFinal: false, revoked: true)
        #expect(AttendanceApprovalRules.ownership(of: revoked) == .revoked)
        #expect(!AttendanceApprovalRules.mayRevokeDayFinal(ApprovalSample.approval(
            companyStatus: .rejected, rejection: .penalty, isDayFinal: true, revoked: true
        )))
        #expect(!AttendanceApprovalRules.mayRevokeDayFinal(ApprovalSample.approval(companyStatus: .approved, isDayFinal: true)))
        #expect(AttendanceApprovalRules.ownership(of: ApprovalSample.approval()) == nil)
    }

    @Test("the company filters the site step only by answers it can see")
    func statusChoices() {
        #expect(AttendanceApprovalRules.siteStatusChoices(isSiteSide: true) == AttendanceApprovalStatus.allCases)
        #expect(AttendanceApprovalRules.siteStatusChoices(isSiteSide: false) == [.approved, .rejected, .escalated])
        #expect(AttendanceApprovalRules.companyStatusChoices == [.pending, .approved, .rejected])
        #expect(AttendanceApprovalRules.showsWorkforceTabs(.siteSupervisor))
        #expect(!AttendanceApprovalRules.showsWorkforceTabs(.guard))
    }

    @Test("a reason is required, of two characters at least, and cut at 500")
    func reason() {
        #expect(AttendanceApprovalRules.reasonFailure("  ") == .key(.attendanceApprovalReasonEmptyError))
        #expect(AttendanceApprovalRules.reasonFailure(" a ") == .key(.reasonMinimumLength))
        #expect(AttendanceApprovalRules.reasonFailure("ok") == nil)
        #expect(AttendanceApprovalRules.limited(String(repeating: "x", count: 600)).count == 500)
    }

    @Test("a deviation reads as hours and minutes, late or early")
    func deviation() {
        #expect(AttendanceRequestText.duration(minutes: 0) == "0m")
        #expect(AttendanceRequestText.duration(minutes: 45) == "45m")
        #expect(AttendanceRequestText.duration(minutes: 120) == "2h")
        #expect(AttendanceRequestText.duration(minutes: 80) == "1h 20m")
        #expect(AttendanceRequestText.deviation(type: 1, minutes: 25) == .key(.attendanceApprovalArrivedLate, ["25m"]))
        #expect(AttendanceRequestText.deviation(type: 2, minutes: 61) == .key(.attendanceApprovalLeftEarly, ["1h 1m"]))
        #expect(AttendanceRequestText.deviation(type: 1, minutes: 0) == nil)
    }

    @Test("each step shows its word in its colour")
    func badges() {
        #expect(AttendanceRequestText.approvalStatus(nil) == RequestBadge(title: .attendanceApprovalPending, tint: .hex(TaskColors.yellow)))
        #expect(AttendanceRequestText.approvalStatus(3).tint == .danger)
        #expect(AttendanceRequestText.approvalStatus(4).title == .escalated)
        #expect(AttendanceRequestText.manualStatus(4) == RequestBadge(title: .cancelled, tint: .muted))
        #expect(AttendanceRequestText.manualStatus(5).title == .replaced)
        #expect(AttendanceRequestText.manualStatus(6).title == .penaltyStatusRevoked)
    }

    @Test("a history change shows the action before it only when it differs")
    func change() {
        let rejected = ApprovalHistoryEntry(previousStatus: 1, newStatus: 3, newRejectionActionType: 3, newPenaltyAmount: 5)
        let first = AttendanceRequestText.change(rejected)
        #expect(first.previous == .key(.attendanceApprovalPending))
        #expect(first.next == .key(.attendanceApprovalActionRejectedPenaltyAmount, ["5"]))

        let labelled = ApprovalHistoryEntry(previousActionLabel: "Half Day", newActionLabel: "Half Day")
        #expect(AttendanceRequestText.change(labelled).previous == nil)

        let revoke = ApprovalHistoryEntry(eventType: 4, previousActionLabel: "Absent")
        let revoked = AttendanceRequestText.change(revoke)
        #expect(revoked.previous == .key(.attendanceApprovalRejectFullDayAbsent))
        #expect(revoked.next == .key(.approvalActionRevoked))

        let unknownBefore = ApprovalHistoryEntry(newStatus: 2)
        #expect(AttendanceRequestText.change(unknownBefore) == (previous: nil, next: .key(.attendanceApprovalApproved)))
    }
}

@Suite("Manual entry: the rules and the words")
struct ManualEntryRuleTests {
    @Test("the company answers, a site supervisor withdraws, and the current applied action is revoked")
    func rights() {
        #expect(ManualEntryRules.mayRevokeDayFinal(ApprovalSample.manual(status: .applied, isDayFinal: true)))
        #expect(!ManualEntryRules.mayRevokeDayFinal(ApprovalSample.manual(status: .pending, isDayFinal: true)))
        #expect(!ManualEntryRules.mayRevokeDayFinal(ApprovalSample.manual(action: nil, status: .applied, isDayFinal: true)))
        #expect(ManualEntryRules.mayRevokeDayFinal(ApprovalSample.manual(action: nil, status: .applied, applied: .absent, isDayFinal: true)))
        #expect(ManualEntryRules.ownership(of: ApprovalSample.manual(status: .superseded)) == .replaced)
        #expect(ManualEntryRules.ownership(of: ApprovalSample.manual(status: .revoked)) == .revoked)
        #expect(ManualEntryRules.ownership(of: ApprovalSample.manual(action: .deleteAttendance, status: .applied)) == nil)
        #expect(ManualEntryRules.showsSite(.companyRole))
        #expect(!ManualEntryRules.showsSite(.siteSupervisor))
    }

    @Test("each action is named, a penalty with its amount, and times alone as check-in and check-out")
    func actions() {
        #expect(AttendanceRequestText.manualAction(1, penalty: 3) == .key(.manualEntryActionPenaltyAmount, ["3"]))
        #expect(AttendanceRequestText.manualAction(1, penalty: nil) == .key(.attendanceDeductPenalty))
        #expect(AttendanceRequestText.manualAction(3, penalty: nil) == .key(.attendanceApprovalAbsent))
        #expect(AttendanceRequestText.manualAction(4, penalty: nil) == .key(.manualEntryActionDelete))
        #expect(AttendanceRequestText.manualAction(5, penalty: nil) == .key(.manualEntryAttendanceEdited))
        #expect(AttendanceRequestText.manualAction(nil, penalty: nil) == .key(.manualEntryActionTimes))
        #expect(AttendanceRequestText.sessionTimes(checkIn: "08:00", checkOut: " ") == "08:00")
    }

    @Test("a company decision that differs from the request is shown beside it, each with its own times")
    func comparison() {
        var request = ApprovalSample.manual(action: .penalty, status: .applied, applied: .halfDay)
        request.appliedCheckInTime = "09:00"
        request.appliedCheckOutTime = "15:00"

        let comparison = AttendanceRequestPresenter.comparison(request)

        #expect(comparison.siteAction == .key(.manualEntryActionPenaltyAmount, ["3"]))
        #expect(comparison.siteTimes == "08:00 - 16:00")
        #expect(comparison.companyAction == .key(.attendanceApprovalHalfDay))
        #expect(comparison.companyTimes == "09:00 - 15:00")
        #expect(comparison.reason == "Forgot to punch")

        let same = AttendanceRequestPresenter.comparison(ApprovalSample.manual(action: .penalty, status: .applied, applied: .penalty))
        #expect(same.siteAction == nil)
        #expect(same.companyAction == nil)
    }

    @Test("a card shows the applied action in the list and the request's own in the details")
    @MainActor
    func card() async {
        let harness = await ApprovalHarness(.company)
        let clock = harness.session.companyClock(now: { Date() })
        let request = ApprovalSample.manual(action: .penalty, status: .applied, applied: .absent)

        let row = AttendanceRequestPresenter.manualCard(
            request, showsSite: true, isDetails: false, canAnswer: false, canCancel: false, canRevoke: false,
            clock: clock, languageCode: "en"
        )
        let details = AttendanceRequestPresenter.manualCard(
            request, showsSite: false, isDetails: true, canAnswer: false, canCancel: false, canRevoke: false,
            clock: clock, languageCode: "en"
        )

        #expect(row.action == .key(.attendanceApprovalAbsent))
        #expect(row.siteName == "Tower A")
        #expect(row.day == "14-11-2023")
        #expect(row.requestedAt == "14/11/2023 09:00 AM")
        #expect(row.shift == "Morning (08:00 - 16:00)")
        #expect(row.session == .times("08:00 - 16:00"))
        #expect(row.actionTimes == nil)
        #expect(details.action == .key(.manualEntryActionPenaltyAmount, ["3"]))
        // The day ended as an absence, which has no times.
        #expect(details.actionTimes == nil)
        #expect(details.siteName == nil)

        let pending = AttendanceRequestPresenter.manualCard(
            ApprovalSample.manual(), showsSite: false, isDetails: true, canAnswer: true, canCancel: false, canRevoke: false,
            clock: clock, languageCode: "en"
        )
        #expect(pending.actionTimes == "08:00 - 16:00")
        #expect(pending.status.title == .attendanceApprovalPending)
    }

    @Test("a deletion shows the visit it removes, open when it has no check-out")
    @MainActor
    func deletedVisit() async {
        let harness = await ApprovalHarness(.company)
        let clock = harness.session.companyClock(now: { Date() })
        var request = ApprovalSample.manual(action: .deleteAttendance)
        request.targetCheckIn = HomeSample.date("2023-11-14T05:00:00Z")

        #expect(AttendanceRequestPresenter.session(of: request, clock: clock, languageCode: "en") == .withoutCheckOut(checkIn: "08:00"))
        request.targetCheckOut = HomeSample.date("2023-11-14T13:00:00Z")
        #expect(AttendanceRequestPresenter.session(of: request, clock: clock, languageCode: "en") == .times("08:00 - 16:00"))
        #expect(AttendanceRequestPresenter.session(of: ApprovalSample.manual(action: .absent), clock: clock, languageCode: "en") == .none)
    }

    @Test("the shift history keeps the groups with changes, manual ones named by their action")
    @MainActor
    func groups() async {
        let harness = await ApprovalHarness(.company)
        let clock = harness.session.companyClock(now: { Date() })
        let entry = ApprovalHistoryEntry(newStatus: 2, performedByName: "Owner", performedByType: .company)
        let groups = [
            ApprovalHistoryGroup(requestID: "ap-0", requestNumber: 1, requestType: 1, status: 5, supersededByRequestNumber: 2, entries: [entry]),
            ApprovalHistoryGroup(requestID: "me-1", isManualEntry: true, requestNumber: 2, actionType: 2, status: 2, entries: [entry, entry]),
            ApprovalHistoryGroup(requestID: "ap-2", requestNumber: 3, requestType: 2, status: 1),
        ]

        let rows = AttendanceRequestPresenter.groups(groups, currentID: "me-1", clock: clock, languageCode: "en")

        #expect(rows.map(\.id) == ["ap-0", "me-1"])
        #expect(rows[0].type == .attendanceApprovalLateCheckInTitle)
        #expect(rows[0].isReplaced)
        #expect(rows[1].type == .attendanceApprovalHalfDay)
        #expect(rows[1].status?.title == .attendanceApprovalApproved)
        #expect(rows[1].updateCount == "2")
        #expect(rows[1].isCurrent)
        #expect(rows[1].lines.first?.actorRole == .companyLabel)
    }
}
