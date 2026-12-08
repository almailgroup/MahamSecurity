import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@Suite("One day of attendance in full")
@MainActor
struct AttendanceDayModelTests {
    private func pendingRequest() -> AttendanceApprovalRequest {
        AttendanceApprovalRequest(id: "appr-1", siteStatus: .pending, companyStatus: .pending)
    }

    @Test("the list's record is shown at once and fetched again once, quietly")
    func appear() async {
        let harness = await RecordsHarness(.company)
        var fresh = RecordSample.day()
        fresh.effectiveMinutes = 500
        harness.attendance.dayOutcomes.set([.success(fresh)])
        let model = harness.dayModel(RecordSample.day())
        #expect(model.card.effectiveHours == "07h 50m")

        await model.appear()
        await model.appear()

        #expect(harness.attendance.dayRequests.get() == ["day-1"])
        #expect(model.card.effectiveHours == "08h 20m")
        #expect(!model.isRefreshing)
    }

    @Test("a failed refresh keeps the record and says nothing")
    func appearFailure() async {
        let harness = await RecordsHarness(.company)
        harness.attendance.dayOutcomes.set([.failure(.noConnection)])
        let model = harness.dayModel(RecordSample.day())

        await model.appear()
        await model.reload()

        #expect(model.day == RecordSample.day())
        #expect(harness.menu.messages.current == nil)
        #expect(!model.isWorking)
        #expect(harness.attendance.dayRequests.get().count == 2)
    }

    @Test("a day without an id is not fetched")
    func noID() async {
        let harness = await RecordsHarness(.company)
        let model = harness.dayModel(RecordSample.day(nil))

        await model.appear()
        await model.reload()

        #expect(harness.attendance.dayRequests.get().isEmpty)
    }

    @Test("a manual visit can be added to a past, scheduled day with nothing open")
    func addManualEntry() async {
        let company = await RecordsHarness(.company)
        #expect(company.dayModel(RecordSample.day()).showsAddManualEntry)
        // Today is still being made.
        #expect(!company.dayModel(RecordSample.day(date: RecordSample.today)).showsAddManualEntry)

        var unscheduled = RecordSample.day()
        unscheduled.scheduleID = nil
        #expect(!company.dayModel(unscheduled).showsAddManualEntry)

        var waiting = RecordSample.day()
        waiting.periods[0].checkInApproval = pendingRequest()
        #expect(!company.dayModel(waiting).showsAddManualEntry)

        // A pending manual change stops the company, not the site supervisor.
        var requested = RecordSample.day()
        requested.pendingManualEntries = [PendingManualEntry(id: "m1", actionType: 3)]
        #expect(!company.dayModel(requested).showsAddManualEntry)
        let supervisor = await RecordsHarness(.siteSupervisor)
        #expect(supervisor.dayModel(requested).showsAddManualEntry)
    }

    @Test("a staff member needs attendance_upsert_manual to add or edit and attendance_delete to delete")
    func rolePermissions() async {
        let none = await RecordsHarness(.companyRole, permissions: [.attendanceList])
        let noneModel = none.dayModel(RecordSample.day())
        #expect(!noneModel.showsAddManualEntry)
        #expect(noneModel.visits.map(\.canEdit) == [false])
        #expect(noneModel.visits.map(\.canDelete) == [false])

        let editor = await RecordsHarness(.companyRole, permissions: [.attendanceUpsertManual])
        let editorModel = editor.dayModel(RecordSample.day())
        #expect(editorModel.showsAddManualEntry)
        #expect(editorModel.visits.map(\.canEdit) == [true])
        #expect(editorModel.visits.map(\.canDelete) == [false])

        let deleter = await RecordsHarness(.companyRole, permissions: [.attendanceDelete])
        let deleterModel = deleter.dayModel(RecordSample.day())
        #expect(deleterModel.visits.map(\.canEdit) == [false])
        #expect(deleterModel.visits.map(\.canDelete) == [true])

        let guardHarness = await RecordsHarness(.guard)
        let guardModel = guardHarness.dayModel(RecordSample.day())
        #expect(!guardModel.showsAddManualEntry)
        #expect(guardModel.visits.map(\.canEdit) == [false])
        #expect(guardModel.visits.map(\.canDelete) == [false])
    }

    @Test("a visit cannot be corrected today, while something is open, or by a supervisor when the company entered it")
    func corrections() async {
        let company = await RecordsHarness(.company)
        let supervisor = await RecordsHarness(.siteSupervisor)

        let open = company.dayModel(RecordSample.day()).visits[0]
        #expect(open.canEdit)
        #expect(open.canDelete)

        let today = company.dayModel(RecordSample.day(date: RecordSample.today)).visits[0]
        #expect(!today.canEdit)
        #expect(!today.canDelete)

        // A day without a date is not "today".
        #expect(company.dayModel(RecordSample.day(date: nil)).visits[0].canDelete)

        var requested = RecordSample.day()
        requested.pendingManualEntries = [PendingManualEntry(id: "m1", actionType: 4)]
        #expect(!company.dayModel(requested).visits[0].canEdit)
        #expect(!supervisor.dayModel(requested).visits[0].canDelete)

        var waiting = RecordSample.day(periods: [RecordSample.visit("a"), RecordSample.visit("b", checkIn: "13:30:00", checkOut: nil)])
        waiting.periods[0].checkOutApproval = pendingRequest()
        let rows = company.dayModel(waiting).visits
        #expect(rows.map(\.canEdit) == [false, true])
        #expect(rows.map(\.canDelete) == [false, true])

        var companyEntry = RecordSample.day()
        companyEntry.periods[0].isManualCheckOut = true
        companyEntry.manualEntrySource = 2
        #expect(company.dayModel(companyEntry).visits[0].canEdit)
        #expect(!supervisor.dayModel(companyEntry).visits[0].canEdit)
        #expect(!supervisor.dayModel(companyEntry).visits[0].canDelete)
        // A supervisor's own manual entry stays theirs to correct.
        companyEntry.manualEntrySource = 1
        #expect(supervisor.dayModel(companyEntry).visits[0].canDelete)
    }

    @Test("a visit shows both punches with their time, selfie and who entered them")
    func lines() async {
        let harness = await RecordsHarness(.company)
        var manual = RecordSample.visit("manual", checkIn: "05:00:00", checkOut: "13:00:00")
        manual.isManualCheckIn = true
        manual.manualCheckInByName = "ali khan"
        manual.isManualCheckOut = true
        manual.isAutoCheckedOut = true
        manual.checkInSelfiePath = "selfies/in.jpg"
        var open = RecordSample.visit(nil, checkIn: "13:30:00", checkOut: nil)
        open.isAutoCheckedOut = true
        var day = RecordSample.day(periods: [open, manual])
        day.manualEntryAppliedByName = "Owner One"

        let rows = harness.dayModel(day).visits

        #expect(rows.map(\.id) == ["manual", "visit-1"])
        #expect(rows[0].checkIn.time == "08:00 AM")
        #expect(rows[0].checkIn.enteredBy == "A KHAN")
        #expect(rows[0].checkIn.selfiePath == "selfies/in.jpg")
        #expect(!rows[0].checkIn.isAutomatic)
        #expect(rows[0].checkOut.time == "04:00 PM")
        // The check-out names nobody itself, so the day's manual entry does.
        #expect(rows[0].checkOut.enteredBy == "O ONE")
        #expect(rows[0].checkOut.isAutomatic)
        #expect(rows[0].checkOut.selfiePath == nil)
        #expect(rows[0].checkIn.title == .checkIn)
        #expect(rows[0].checkOut.title == .checkOut)
        #expect(rows[0].checkIn.approvalTitle == .attendanceApprovalLateCheckInTitle)
        #expect(rows[0].checkOut.approvalTitle == .attendanceApprovalEarlyCheckOutTitle)

        #expect(rows[1].checkIn.enteredBy == nil)
        #expect(rows[1].checkOut.time == nil)
        // A missing check-out is not an automatic one.
        #expect(!rows[1].checkOut.isAutomatic)
    }

    @Test("a site supervisor's visit shows the check-in and check-out photos as a guard's does")
    func supervisorPhotos() async {
        let harness = await RecordsHarness(.company)
        var visit = RecordSample.visit("visit-s", checkIn: "05:00:00", checkOut: "13:00:00")
        visit.checkInSelfiePath = "attendance-selfie/in.jpg"
        visit.checkOutSelfiePath = "attendance-selfie/out.jpg"
        var day = RecordSample.day(periods: [visit])
        day.person?.accountType = .siteSupervisor

        let rows = harness.dayModel(day).visits

        #expect(rows.first?.checkIn.selfiePath == "attendance-selfie/in.jpg")
        #expect(rows.first?.checkOut.selfiePath == "attendance-selfie/out.jpg")
    }

    @Test("an open request is shown to everyone and answered by whoever's turn it is")
    func approvals() async {
        var day = RecordSample.day()
        day.periods[0].checkInApproval = pendingRequest()
        day.periods[0].checkOutApproval = AttendanceApprovalRequest(id: "appr-2", siteStatus: .approved, companyStatus: .pending)

        let company = await RecordsHarness(.company)
        var row = company.dayModel(day).visits[0]
        #expect(row.checkIn.approval?.id == "appr-1")
        #expect(row.checkIn.canAnswerApproval)
        #expect(row.checkOut.canAnswerApproval)

        let supervisor = await RecordsHarness(.siteSupervisor)
        row = supervisor.dayModel(day).visits[0]
        #expect(row.checkIn.canAnswerApproval)
        #expect(row.checkOut.approval?.id == "appr-2")
        #expect(!row.checkOut.canAnswerApproval)

        let viewer = await RecordsHarness(.companyRole, permissions: [.attendanceList])
        row = viewer.dayModel(day).visits[0]
        #expect(row.checkIn.approval != nil)
        #expect(!row.checkIn.canAnswerApproval)

        let approver = await RecordsHarness(.companyRole, permissions: [.attendanceApprovalAdd])
        #expect(approver.dayModel(day).visits[0].checkIn.canAnswerApproval)

        // A request without an id cannot be answered, and a closed one is not shown.
        day.periods[0].checkInApproval?.id = nil
        day.periods[0].checkOutApprovalStatus = .approved
        row = company.dayModel(day).visits[0]
        #expect(!row.checkIn.canAnswerApproval)
        #expect(row.checkOut.approval == nil)
    }

    @Test("deleting a visit removes it, fetches the day again and tells the list")
    func delete() async {
        let harness = await RecordsHarness(.company)
        let after = RecordSample.day(periods: [])
        harness.attendance.dayOutcomes.set([.success(after)])
        let model = harness.dayModel(RecordSample.day())

        await model.delete(model.visits[0])

        #expect(harness.attendance.deletedVisits.get() == ["visit-1"])
        #expect(harness.attendance.dayRequests.get() == ["day-1"])
        #expect(model.day == after)
        #expect(model.visits.isEmpty)
        #expect(harness.menu.successText == .key(.attendanceDeletedSuccessfully))
        #expect(harness.changes.revision == 1)
        #expect(!model.isWorking)
    }

    @Test("a refused deletion shows the server's message and changes nothing")
    func deleteRefused() async {
        let harness = await RecordsHarness(.company)
        let refusal = APIError.http(HTTPFailure(status: 400, message: "Attendance is locked for payroll."))
        harness.attendance.deleteOutcome.set(.failure(refusal))
        let model = harness.dayModel(RecordSample.day())

        await model.delete(model.visits[0])

        #expect(harness.menu.errorText == .verbatim("Attendance is locked for payroll."))
        #expect(harness.attendance.dayRequests.get().isEmpty)
        #expect(model.day == RecordSample.day())
        #expect(harness.changes.revision == 0)
    }

    @Test("when the day cannot be fetched after a deletion, the list is still told")
    func deleteThenFetchFails() async {
        let harness = await RecordsHarness(.company)
        harness.attendance.dayOutcomes.set([.failure(.timeout)])
        let model = harness.dayModel(RecordSample.day())

        await model.delete(model.visits[0])

        #expect(harness.attendance.deletedVisits.get() == ["visit-1"])
        #expect(harness.changes.revision == 1)
        #expect(harness.menu.errorText == APIError.timeout.displayText)
        #expect(harness.menu.successText == nil)
    }

    @Test("a visit that may not be deleted is not sent")
    func deleteNotAllowed() async {
        let harness = await RecordsHarness(.company)
        let model = harness.dayModel(RecordSample.day(date: RecordSample.today))

        await model.delete(model.visits[0])

        #expect(harness.attendance.deletedVisits.get().isEmpty)
    }

    @Test("the entry points lead to manual attendance, the manual entry list and the approval answer")
    func entryPoints() async {
        let harness = await RecordsHarness(.company)
        var day = RecordSample.day()
        let model = harness.dayModel(day)

        model.addManualEntry()
        model.edit(model.visits[0])
        model.reviewManualEntries()

        #expect(harness.pushed == [
            .manualAttendance(ManualAttendanceArguments(day: day, purpose: .add)),
            .manualAttendance(ManualAttendanceArguments(day: day, purpose: .edit, visit: day.periods[0])),
            .manualEntryReview(ManualEntryListArguments(search: "sara ahmed", status: .pending, workforce: .employees)),
        ])

        day.periods[0].checkInApproval = pendingRequest()
        let waiting = harness.dayModel(day)
        waiting.answer(waiting.visits[0].checkIn, approve: true)
        waiting.answer(waiting.visits[0].checkIn, approve: false)
        // Nothing is open about the check-out.
        waiting.answer(waiting.visits[0].checkOut, approve: true)
        // And nothing can be added while a request waits.
        waiting.addManualEntry()

        #expect(Array(harness.pushed.suffix(2)) == [
            .attendanceApprovalDecision(AttendanceApprovalDecisionArguments(requestID: "appr-1", approves: true)),
            .attendanceApprovalDecision(AttendanceApprovalDecisionArguments(requestID: "appr-1", approves: false)),
        ])
        #expect(harness.pushed.count == 5)
    }

    @Test("the manual entry list of a site supervisor's day opens on the site supervisors")
    func reviewSupervisorEntries() async {
        let harness = await RecordsHarness(.company)
        var day = RecordSample.day()
        day.person?.accountType = .siteSupervisor
        let model = harness.dayModel(day)

        model.reviewManualEntries()

        #expect(harness.pushed == [
            .manualEntryReview(ManualEntryListArguments(search: "sara ahmed", status: .pending, workforce: .siteSupervisors)),
        ])
    }

    @Test("coming back fetches the day again only when a screen above changed attendance")
    func reappeared() async {
        let harness = await RecordsHarness(.company)
        let fresh = RecordSample.day(periods: [])
        harness.attendance.dayOutcomes.set([.success(fresh)])
        let model = harness.dayModel(RecordSample.day())

        await model.reappeared()
        #expect(harness.attendance.dayRequests.get().isEmpty)

        harness.changes.recordChange()
        await model.reappeared()
        await model.reappeared()

        #expect(harness.attendance.dayRequests.get() == ["day-1"])
        #expect(model.day == fresh)
    }

    @Test("a deletion on the day itself does not fetch it once more on the way back")
    func reappearedAfterDelete() async {
        let harness = await RecordsHarness(.company)
        let model = harness.dayModel(RecordSample.day())

        await model.delete(model.visits[0])
        await model.reappeared()

        #expect(harness.attendance.dayRequests.get() == ["day-1"])
    }

    @Test("the day overview and the map are read from the current record")
    func overview() async {
        let harness = await RecordsHarness(.company)
        var day = RecordSample.day()
        day.dayFinalActionType = 2
        day.dayFinalActionSource = 1
        let model = harness.dayModel(day)

        #expect(model.finalAction == AttendanceDayAction(
            title: .attendanceApprovalHalfDay, tone: .warning, source: .attendanceFromLateCheckIn
        ))
        #expect(model.map.personName == "sara ahmed")
        #expect(model.map.stops.map(\.id) == ["0-in", "0-out"])
    }
}
