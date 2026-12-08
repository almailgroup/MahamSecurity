import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

private func time(_ text: String) throws -> ShiftTime {
    try #require(ShiftTime(text: text))
}

@MainActor
@Suite("Manual entry: the details")
struct ManualEntryDetailsTests {
    @Test("the details keep the list's own fields and read the day's other requests")
    func load() async {
        let harness = await ApprovalHarness(.company)
        harness.approvals.manualDetailOutcome.set(.success(ManualEntryDetail(
            request: ManualEntryRequest(id: "me-1", actionType: 1, appliedActionType: 1, status: 2),
            shiftContext: ManualShiftContext(guardName: "Ali", shiftName: "Morning", dayRequests: [
                ManualDayRequest(
                    requestID: "me-0", requestNumber: 1, actionType: 3, status: 5, checkInTime: "08:00",
                    performedByName: "Sami", performedByType: .siteSupervisor,
                    performedAt: HomeSample.date("2023-11-14T06:00:00Z")
                ),
            ])
        )))
        let model = harness.manualDetails(ApprovalSample.manual())
        #expect(model.canAnswer)

        await model.load()

        #expect(model.phase == .loaded)
        #expect(!model.canAnswer)
        #expect(model.request.person?.name == "Ali")
        #expect(model.request.siteName == "Tower A")
        let rows = model.dayRequests(languageCode: "en")
        #expect(rows.map(\.id) == ["me-0"])
        #expect(rows.first?.title == .attendanceApprovalAbsent)
        #expect(rows.first?.status.title == .replaced)
        #expect(rows.first?.times == nil)
        #expect(rows.first?.actorRole == .siteSupervisor)
        #expect(rows.first?.performedAt == "14-11-2023 09:00 AM")
    }

    @Test("a site supervisor withdraws a pending request and goes back to the list")
    func cancel() async {
        let harness = await ApprovalHarness(.siteSupervisor)
        harness.menu.navigation.push(.manualEntryDetails(ApprovalSample.manual()))
        let model = harness.manualDetails(ApprovalSample.manual())
        #expect(model.canCancel)
        #expect(!model.canAnswer)

        await model.cancel()

        #expect(harness.approvals.calls.get() == ["cancel me-1"])
        #expect(harness.recordedOnce)
        #expect(harness.pushed.isEmpty)
    }

    @Test("the revoke of the day's applied request sends its reason")
    func revoke() async {
        let harness = await ApprovalHarness(.company)
        let model = harness.manualDetails(ApprovalSample.manual(status: .applied, isDayFinal: true))
        #expect(model.canRevoke)

        let revoke = model.makeRevokeModel()
        revoke.reason = "Wrong day"
        #expect(await revoke.submit())

        #expect(harness.approvals.revokes.get() == ["me-1|Wrong day|approve"])
        #expect(harness.recordedOnce)
    }
}

@MainActor
@Suite("Manual entry: approving and rejecting")
struct ManualEntryAnswerTests {
    @Test("the form starts from what the site asked for")
    func start() async {
        let harness = await ApprovalHarness(.company)
        let model = harness.manualApprove(ApprovalSample.manual())

        #expect(model.action == .penalty)
        #expect(model.checkIn == ShiftTime(hour: 8, minute: 0))
        #expect(model.checkOut == ShiftTime(hour: 16, minute: 0))
        #expect(model.amount == "3")
        #expect(model.actionChoices == [.penalty, .halfDay, .absent])
        let summary = model.summary(languageCode: "en")
        #expect(summary.employee == "Ali")
        #expect(summary.day == "14-11-2023")
        #expect(summary.siteAction == .key(.manualEntryActionPenaltyAmount, ["3"]))
    }

    @Test("the company may change the action; an absence sends no times and only a penalty its amount")
    func changeAction() async {
        let harness = await ApprovalHarness(.company)
        let model = harness.manualApprove(ApprovalSample.manual())

        model.choose(.absent)
        #expect(!model.showsTimes)
        #expect(await model.submit())

        #expect(harness.approvals.manualApprovals.get() == [ManualEntryApprovalDraft(action: .absent)])
        #expect(harness.menu.successText == .key(.attendanceApprovalApprovedSuccess))
        #expect(harness.recordedOnce)
    }

    @Test("a penalty needs a valid amount and both times")
    func validation() async throws {
        let harness = await ApprovalHarness(.company)
        var request = ApprovalSample.manual()
        request.penaltyAmount = nil
        request.checkOutTime = nil
        let model = harness.manualApprove(request)

        #expect(model.amountError == nil)
        #expect(await !model.submit())
        #expect(model.amountError == .key(.attendanceApprovalPenaltyAmountEmptyError))
        #expect(model.timesError == .key(.pleaseSelectBothCheckInAndCheckOutTimes))
        #expect(model.check.firstInvalidField == .times)

        model.amount = "2.5"
        model.setCheckOut(try time("17:30"))
        #expect(await model.submit())
        #expect(harness.approvals.manualApprovals.get() == [
            ManualEntryApprovalDraft(action: .penalty, checkInTime: "08:00", checkOutTime: "17:30", penaltyAmount: 2.5),
        ])
    }

    @Test("a request for times alone may be approved as it is")
    func timesOnly() async {
        let harness = await ApprovalHarness(.company)
        let model = harness.manualApprove(ApprovalSample.manual(action: nil))

        #expect(model.action == nil)
        #expect(model.actionChoices == [nil, .penalty, .halfDay, .absent])
        #expect(await model.submit())

        #expect(harness.approvals.manualApprovals.get() == [
            ManualEntryApprovalDraft(checkInTime: "08:00", checkOutTime: "16:00"),
        ])
    }

    @Test("a request to delete or edit a visit is confirmed as asked, with nothing else sent")
    func confirmationOnly() async {
        let harness = await ApprovalHarness(.company)
        let deletion = harness.manualApprove(ApprovalSample.manual(action: .deleteAttendance))
        let edit = harness.manualApprove(ApprovalSample.manual("me-2", action: .editAttendance))

        #expect(deletion.isConfirmationOnly)
        #expect(deletion.isDeleteRequest)
        #expect(!deletion.showsTimes)
        #expect(!edit.isDeleteRequest)
        #expect(await deletion.submit())
        #expect(await edit.submit())

        #expect(harness.approvals.manualApprovals.get() == [ManualEntryApprovalDraft(), ManualEntryApprovalDraft()])
        #expect(harness.approvals.calls.get() == ["approve manual me-1", "approve manual me-2"])
    }

    @Test("only the company answers, and only a pending request")
    func rights() async {
        let supervisor = await ApprovalHarness(.siteSupervisor)
        #expect(await !supervisor.manualApprove(ApprovalSample.manual()).submit())
        #expect(await !supervisor.manualReject(ApprovalSample.manual()).submit())

        let company = await ApprovalHarness(.company)
        #expect(await !company.manualApprove(ApprovalSample.manual(status: .applied)).submit())

        #expect(supervisor.approvals.calls.get().isEmpty)
        #expect(company.approvals.calls.get().isEmpty)
    }

    @Test("a rejection needs a reason of two characters")
    func reject() async {
        let harness = await ApprovalHarness(.company)
        let model = harness.manualReject(ApprovalSample.manual())

        #expect(await !model.submit())
        #expect(model.reasonError == .key(.attendanceApprovalReasonEmptyError))
        #expect(model.check.firstInvalidField == .reason)
        model.reason = "Not on site"
        #expect(await model.submit())

        #expect(harness.approvals.manualRejections.get() == ["Not on site"])
        #expect(harness.menu.successText == .key(.attendanceApprovalRejectedSuccess))
        #expect(harness.recordedOnce)
    }
}

@MainActor
@Suite("Manual entry: adding to a day and changing a visit")
struct ManualAttendanceFormTests {
    private static let day = RecordSample.day()

    @Test("adding to a day fetches the day's requests and sends the times as a new visit")
    func addVisit() async throws {
        let harness = await ApprovalHarness(.company)
        harness.approvals.shiftContextOutcome.set(.success(ManualShiftContext(dayRequests: [ManualDayRequest(requestID: "me-0", status: 1)])))
        harness.menu.navigation.push(.manualAttendance(ManualAttendanceArguments(day: Self.day, purpose: .add)))
        let model = harness.form(ManualAttendanceArguments(day: Self.day, purpose: .add))

        await model.load()
        await model.load()
        #expect(harness.approvals.shiftContextRequests.get() == ["emp-1|sched-1|2023-11-14"])
        #expect(model.showsScopeNote)
        #expect(model.checkIn == nil)

        #expect(model.submission == nil)
        #expect(model.timesError == nil)
        await model.submit()
        #expect(model.timesError == .key(.pleaseSelectBothCheckInAndCheckOutTimes))
        #expect(model.check.firstInvalidField == .times)
        #expect(harness.approvals.visits.get().isEmpty)

        model.setCheckIn(try time("08:00"))
        model.setCheckOut(try time("16:00"))
        await model.submit()

        #expect(harness.approvals.visits.get() == [ManualVisitDraft(
            guardID: "emp-1", schedulingID: "sched-1", date: "2023-11-14", checkInTime: "08:00", checkOutTime: "16:00"
        )])
        #expect(harness.menu.successText == .key(.manualAttendanceCreatedSuccessfully))
        #expect(harness.recordedOnce)
        #expect(harness.pushed.isEmpty)
    }

    @Test("an action files a request with a reason, a penalty with its amount, an absence without times")
    func request() async throws {
        let harness = await ApprovalHarness(.siteSupervisor)
        let model = harness.form(ManualAttendanceArguments(day: Self.day, purpose: .add))
        model.setCheckIn(try time("08:00"))
        model.setCheckOut(try time("16:00"))

        model.choose(.penalty)
        await model.submit()
        #expect(model.amountError == .key(.attendanceApprovalPenaltyAmountEmptyError))
        #expect(model.reasonError == .key(.attendanceApprovalReasonEmptyError))
        #expect(model.check.firstInvalidField == .amount)
        model.amount = "1.5"
        model.reason = "Late"
        #expect(model.submission == .request(ManualEntryCreateDraft(
            guardID: "emp-1", schedulingID: "sched-1", date: "2023-11-14", action: .penalty,
            checkInTime: "08:00", checkOutTime: "16:00", penaltyAmount: 1.5, reason: "Late"
        )))

        model.choose(.absent)
        #expect(!model.showsTimes)
        await model.submit()

        #expect(harness.approvals.created.get() == [ManualEntryCreateDraft(
            guardID: "emp-1", schedulingID: "sched-1", date: "2023-11-14", action: .absent, reason: "Late"
        )])
    }

    @Test("changing a visit starts from its times and writes each side in turn")
    func editTimes() async {
        let harness = await ApprovalHarness(.company)
        let second = RecordSample.visit("visit-2", checkIn: "14:00:00", checkOut: "15:00:00")
        var day = Self.day
        day.periods.append(second)
        let model = harness.form(ManualAttendanceArguments(day: day, purpose: .edit, visit: day.periods[0]))

        await model.load()
        #expect(harness.approvals.shiftContextRequests.get().isEmpty)
        #expect(model.checkIn == ShiftTime(hour: 8, minute: 0))
        #expect(model.checkOut == ShiftTime(hour: 16, minute: 0))
        #expect(model.submitTitle == .update)

        await model.submit()

        #expect(harness.approvals.timeChanges.get() == [
            ManualTimeChange(attendanceID: "visit-1", side: .checkIn, date: "2023-11-14", time: "08:00"),
            ManualTimeChange(attendanceID: "visit-1", side: .checkOut, date: "2023-11-14", time: "16:00"),
        ])
        #expect(harness.menu.successText == .key(.attendanceUpdatedSuccessfully))
    }

    @Test("a refused first side stops the second and keeps the form open")
    func editRefused() async {
        let harness = await ApprovalHarness(.company)
        harness.approvals.outcome.set(.failure(.noConnection))
        harness.menu.navigation.push(.manualAttendance(ManualAttendanceArguments(day: Self.day, purpose: .edit)))
        let model = harness.form(ManualAttendanceArguments(day: Self.day, purpose: .edit))

        await model.submit()

        #expect(harness.approvals.calls.get() == ["update in"])
        #expect(harness.menu.errorText == APIError.noConnection.displayText)
        #expect(harness.approvalChanges.revision == 0)
        #expect(harness.pushed.count == 1)
    }

    @Test("an action on a changed visit names the visit it replaces; an automatic check-out is chosen again")
    func editWithAction() async throws {
        let harness = await ApprovalHarness(.company)
        var day = Self.day
        day.periods[0].isAutoCheckedOut = true
        let model = harness.form(ManualAttendanceArguments(day: day, purpose: .edit))
        #expect(model.checkOut == nil)

        model.setCheckOut(try time("15:00"))
        model.choose(.halfDay)
        model.reason = "Left early"
        await model.submit()

        #expect(harness.approvals.created.get() == [ManualEntryCreateDraft(
            guardID: "emp-1", schedulingID: "sched-1", date: "2023-11-14", action: .halfDay,
            checkInTime: "08:00", checkOutTime: "15:00", reason: "Left early", attendanceID: "visit-1"
        )])
    }

    @Test("the notice tells a site supervisor about a waiting request, and each side about an applied one")
    func notices() async {
        var pending = Self.day
        pending.pendingManualEntries = [PendingManualEntry(id: "me-0")]
        var applied = Self.day
        applied.hasManualEntryAction = true

        let supervisor = await ApprovalHarness(.siteSupervisor)
        #expect(supervisor.form(ManualAttendanceArguments(day: pending, purpose: .add)).dayNotice == .manualEntryPendingDayNotice)
        #expect(supervisor.form(ManualAttendanceArguments(day: applied, purpose: .add)).dayNotice == .manualEntryAppliedDayNoticeSite)
        #expect(supervisor.form(ManualAttendanceArguments(day: Self.day, purpose: .add)).dayNotice == nil)

        let company = await ApprovalHarness(.company)
        #expect(company.form(ManualAttendanceArguments(day: pending, purpose: .add)).dayNotice == nil)
        #expect(company.form(ManualAttendanceArguments(day: applied, purpose: .add)).dayNotice == .manualEntryAppliedDayNoticeCompany)
    }

    @Test("a staff member needs attendance_upsert_manual to send")
    func rights() async {
        let staff = await ApprovalHarness(.companyRole)
        let model = staff.form(ManualAttendanceArguments(day: Self.day, purpose: .edit))
        #expect(!model.canSubmit)
        await model.submit()
        #expect(staff.approvals.calls.get().isEmpty)

        let allowed = await ApprovalHarness(.companyRole, permissions: [.attendanceUpsertManual])
        #expect(allowed.form(ManualAttendanceArguments(day: Self.day, purpose: .edit)).canSubmit)
    }
}
