import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

/// A guard who works Sunday to Thursday, on policy p-1.
private let guardDetails = GuardDetails(leavePolicyID: "p-1", weekOffDays: [5, 6])

private let activeEmployees = [
    EmployeeOption(id: "emp-1", name: "Ali", email: "ali@x.com", isActive: 1),
    EmployeeOption(id: "emp-2", name: "Ali", email: "ali@x.com", isActive: 1),
    EmployeeOption(id: "emp-3", name: "Bilal", isActive: 2),
]

@MainActor
@Suite("Leave form: one's own leave")
struct LeaveFormOwnTests {
    @Test("a guard's form reads their balances and the policy's types, and sends no person")
    func applyOwn() async {
        let harness = await LeaveHarness(.guard, guardDetails: guardDetails)
        let model = harness.form(.applyOwn)
        await model.start()

        #expect(model.isOwnLeave)
        #expect(!model.showsPersonField)
        #expect(harness.leaves.balanceRequests.get() == ["user-guard"])
        #expect(harness.leaves.typeRequests.get() == ["p-1|-"])
        #expect(model.leaveTypes.map(\.id) == ["t-1", "t-2", "t-3"])
        #expect(!model.canSave)

        model.setStartDate(LeaveSample.day("2023-11-20"))
        model.setEndDate(LeaveSample.day("2023-11-22"))
        model.selectLeaveType(id: "t-1")
        model.setNote("  Family function ")
        #expect(model.requestedDays == 3)
        #expect(model.canSave)

        await model.save()

        let draft = harness.leaves.saved.get().first
        #expect(draft == LeaveDraft(
            leaveTypeID: "t-1",
            leaveTypeNumber: 1,
            days: [
                LeaveDayDraft(day: "2023-11-20", duration: .fullDay),
                LeaveDayDraft(day: "2023-11-21", duration: .fullDay),
                LeaveDayDraft(day: "2023-11-22", duration: .fullDay),
            ],
            reason: "Family function"
        ))
        #expect(harness.menu.successText == .key(.leaveAppliedSuccessfully))
        #expect(harness.changes.revision == 1)
    }

    @Test("an early tap on Apply shows every missing part, goes to the first and sends nothing")
    func applyShowsWhatIsMissing() async {
        let harness = await LeaveHarness(.guard, guardDetails: guardDetails)
        let model = harness.form(.applyOwn)
        await model.start()
        #expect(model.isSaveAvailable && !model.canSave)
        #expect(model.datesError == nil && model.leaveTypeError == nil && model.noteError == nil)

        await model.save()

        #expect(harness.leaves.saved.get().isEmpty)
        #expect(model.check.firstInvalidField == .dates)
        #expect(model.datesError == .key(.pleaseSelectDate))
        #expect(model.leaveTypeError == .key(.errorExtraInputRequired))
        #expect(model.noteError == .key(.errorExtraInputRequired))
        // One's own leave has no person to choose.
        #expect(model.personError == nil)

        model.setStartDate(LeaveSample.day("2023-11-20"))
        model.selectLeaveType(id: "t-1")
        #expect(model.datesError == nil && model.leaveTypeError == nil)
        await model.save()
        #expect(model.check.firstInvalidField == .note && harness.leaves.saved.get().isEmpty)
    }

    @Test("week offs do not count; a range of week offs only says so")
    func weekOffs() async {
        let harness = await LeaveHarness(.guard, guardDetails: guardDetails)
        let model = harness.form(.applyOwn)
        await model.start()

        model.setStartDate(LeaveSample.day("2023-11-16"))
        model.setEndDate(LeaveSample.day("2023-11-20"))

        #expect(model.requestedDays == 3)
        #expect(model.nonWorkingSpans.map(\.reason) == [.weekOff])
        #expect(!model.showsNonWorkingDaysNote)

        model.setStartDate(LeaveSample.day("2023-11-17"))
        model.setEndDate(LeaveSample.day("2023-11-18"))
        #expect(model.requestedDays == 0)
        #expect(model.showsNonWorkingDaysNote)
    }

    @Test("custom durations count half days; full day gives every day back in full")
    func custom() async {
        let harness = await LeaveHarness(.guard, guardDetails: guardDetails)
        let model = harness.form(.applyOwn)
        await model.start()
        model.setStartDate(LeaveSample.day("2023-11-19"))
        model.setEndDate(LeaveSample.day("2023-11-21"))

        model.setDuration(.firstHalf, for: LeaveSample.day("2023-11-19"))
        #expect(model.requestedDays == 3)

        model.setCustom(true)
        model.setDuration(.firstHalf, for: LeaveSample.day("2023-11-19"))
        model.setDuration(.secondHalf, for: LeaveSample.day("2023-11-21"))
        #expect(model.requestedDays == 2)
        #expect(model.rangeEntries.count == 3)

        model.setCustom(false)
        #expect(model.requestedDays == 3)
        #expect(!model.isCustom)
    }

    @Test("the note needs two characters, a letter, and at most 300")
    func note() async {
        let harness = await LeaveHarness(.guard, guardDetails: guardDetails)
        let model = harness.form(.applyOwn)

        #expect(model.noteError == nil)
        model.setNote("a")
        #expect(model.noteError == .key(.minimumMinlengthCharactersRequired, ["2"]))
        model.setNote("12")
        #expect(model.noteError == .key(.pleaseEnterAValidInput))
        model.setNote("")
        #expect(model.noteError == .key(.errorExtraInputRequired))
        model.setNote(String(repeating: "a", count: 320))
        #expect(model.note.count == 300)
        #expect(model.noteError == nil)
    }

    @Test("a guard must give the leave type's advance notice")
    func advanceNotice() async {
        let harness = await LeaveHarness(.guard, guardDetails: guardDetails)
        let model = harness.form(.applyOwn)
        await model.start()
        model.selectLeaveType(id: "t-3")
        model.setNote("Holiday trip")

        model.setStartDate(LeaveSample.day("2023-11-16"))
        #expect(model.noticeMessage == .key(.advanceNoticeRuleHint, ["1", "3"]))
        #expect(!model.canSave)

        model.setStartDate(LeaveSample.day("2023-11-20"))
        #expect(model.noticeMessage == nil)
        #expect(model.canSave)
    }

    @Test("a leave type that asks for a document cannot be sent without one")
    func document() async {
        let harness = await LeaveHarness(.guard, guardDetails: guardDetails)
        let model = harness.form(.applyOwn)
        await model.start()
        model.selectLeaveType(id: "t-2")
        model.setNote("Fever")
        model.setStartDate(LeaveSample.day("2023-11-20"))

        #expect(model.requiresDocument)
        #expect(model.documentError == .key(.pleaseSelectDocument))
        #expect(!model.canSave)

        model.addFiles([LeaveSample.photo()])
        #expect(model.documentError == nil)
        #expect(model.canSave)

        await model.save()
        #expect(harness.uploads.requests.get().map(\.folder) == ["document"])
        #expect(harness.leaves.saved.get().first?.attachments.map(\.name) == ["a.jpg"])
    }

    @Test("no balance left holds the leave back; no policy at all also disables the type field")
    func zeroBalance() async {
        let harness = await LeaveHarness(.guard, guardDetails: guardDetails)
        harness.leaves.balanceOutcome.update { $0 = .success(LeaveSample.balances(remaining: 0)) }
        let model = harness.form(.applyOwn)
        await model.start()

        #expect(model.isZeroBalance)
        #expect(model.canChooseLeaveType)
        #expect(model.leaveTypePlaceholder == .selectLeaveType)
        model.setStartDate(LeaveSample.day("2023-11-20"))
        model.selectLeaveType(id: "t-1")
        model.setNote("Family function")
        #expect(!model.canSave && model.isSaveAvailable)
        await model.save()
        // The zero balance has its own line under the type; the tap goes there.
        #expect(model.check.firstInvalidField == .leaveType && model.leaveTypeError == nil)
        #expect(harness.leaves.saved.get().isEmpty)

        let unassigned = await LeaveHarness(.guard, guardDetails: GuardDetails(weekOffDays: [5, 6]))
        unassigned.leaves.balanceOutcome.update { $0 = .success(LeaveSample.balances(hasAssignment: false)) }
        let other = unassigned.form(.applyOwn)
        await other.start()
        #expect(other.isZeroBalance)
        #expect(!other.canChooseLeaveType)
        #expect(other.leaveTypePlaceholder == .zeroLeaveBalance)
        #expect(other.leaveTypes.isEmpty)
        #expect(unassigned.leaves.typeRequests.get().isEmpty)
        #expect(!other.showsNoPolicyNotice)
    }

    @Test("the balance under the type: what is left, or the yearly days")
    func balanceHint() async {
        let harness = await LeaveHarness(.guard, guardDetails: guardDetails)
        let model = harness.form(.applyOwn)
        await model.start()

        model.selectLeaveType(id: "t-1")
        #expect(model.balanceHint == .remaining("5"))
        model.selectLeaveType(id: "t-3")
        #expect(model.balanceHint == .perYear("30", category: .paidLeave))
        let casual = model.leaveTypeChoices[0]
        #expect(casual.remaining == "5")
        #expect(casual.consumed == "7")
        #expect(casual.quota == "12")
        #expect(casual.style == .paid)
    }

    @Test("the dates of one's own leave go five days back and three months ahead")
    func window() async {
        let harness = await LeaveHarness(.guard, guardDetails: guardDetails)
        let model = harness.form(.applyOwn)

        #expect(model.dateWindow.lowerBound == LeaveSample.day("2023-11-10"))
        model.setStartDate(LeaveSample.day("2023-01-01"))
        #expect(model.startDate == LeaveSample.day("2023-11-10"))
        model.setEndDate(LeaveSample.day("2025-01-01"))
        #expect(model.endDate == LeaveSample.day("2024-02-15"))
    }

    @Test("a site supervisor applies for themselves with their own id and no person")
    func supervisorOwn() async {
        let harness = await LeaveHarness(.siteSupervisor)
        let model = harness.form(.applyOwn)
        await model.start()

        #expect(model.isOwnLeave)
        #expect(!model.checksSchedules)
        #expect(harness.leaves.balanceRequests.get() == ["user-siteSupervisor"])
        #expect(!model.showsNoPolicyNotice)
    }
}

@MainActor
@Suite("Leave form: applying on behalf")
struct LeaveFormOnBehalfTests {
    @Test("the company chooses an active employee; choosing loads their week offs, join date, balances and types")
    func company() async {
        let harness = await LeaveHarness(.company)
        harness.directory.employeeOutcome.update { $0 = .success(activeEmployees) }
        harness.leaves.employeeProfileOutcome.update {
            $0 = .success(LeaveSubjectProfile(weekOffDays: [5, 6], joinDate: LeaveSample.day("2023-11-12"), leavePolicyID: "p-9"))
        }
        let model = harness.form(.applyOnBehalf(.employees))
        await model.start()

        #expect(model.showsWorkforceChoice)
        #expect(model.canChoosePerson)
        #expect(model.personChoices.map(\.label) == ["Ali (ali@x.com) · emp-1", "Ali (ali@x.com) · emp-2"])
        #expect(model.siteSupervisors.map(\.id) == ["ss-9"])
        #expect(!model.canSave)

        await model.selectPerson(id: "emp-1")

        #expect(harness.leaves.profileRequests.get() == ["employee-emp-1"])
        #expect(harness.leaves.balanceRequests.get() == ["emp-1"])
        #expect(harness.leaves.typeRequests.get() == ["p-1|emp-1"])
        #expect(model.leaveTypeError == .key(.errorExtraInputRequired))
        #expect(model.dateWindow.lowerBound == LeaveSample.day("2023-11-12"))

        model.selectLeaveType(id: "t-3")
        model.setStartDate(LeaveSample.day("2023-11-16"))
        model.setNote("Family function")
        #expect(model.leaveTypeError == nil)
        #expect(model.noticeMessage == nil)
        #expect(model.requestedDays == 1)
        #expect(model.canSave)

        await model.save()

        #expect(harness.leaves.saved.get().first?.assigneeID == "emp-1")
        #expect(harness.leaves.saved.get().first?.leaveID == nil)
        #expect(harness.leaves.saved.get().first?.removedDocumentIDs == nil)
    }

    @Test("an early tap asks for the person first")
    func applyOnBehalfShowsWhatIsMissing() async {
        let harness = await LeaveHarness(.company)
        harness.directory.employeeOutcome.update { $0 = .success(activeEmployees) }
        let model = harness.form(.applyOnBehalf(.employees))
        await model.start()
        #expect(model.personError == nil)

        await model.save()

        #expect(model.check.firstInvalidField == .person)
        #expect(model.personError == .key(.penaltyPleaseSelectGuard))
        #expect(harness.leaves.saved.get().isEmpty)
        await model.selectPerson(id: "emp-1")
        #expect(model.personError == nil)
    }

    @Test("switching to site supervisors empties what was chosen")
    func switchingWorkforce() async {
        let harness = await LeaveHarness(.company)
        harness.directory.employeeOutcome.update { $0 = .success(activeEmployees) }
        let model = harness.form(.applyOnBehalf(.employees))
        await model.start()
        await model.selectPerson(id: "emp-1")
        model.setStartDate(LeaveSample.day("2023-11-20"))
        model.selectLeaveType(id: "t-1")

        model.selectWorkforce(.siteSupervisors)

        #expect(model.personID == nil)
        #expect(model.leaveTypeID == nil)
        #expect(model.startDate == nil)
        #expect(model.leaveTypes.isEmpty)
        #expect(model.personChoices.map(\.id) == ["ss-9"])

        await model.selectPerson(id: "ss-9")
        #expect(harness.leaves.profileRequests.get().last == "supervisor-ss-9")
        #expect(!model.showsNoPolicyNotice)
    }

    @Test("a join date after the chosen days empties them")
    func joinDate() async {
        let harness = await LeaveHarness(.company)
        harness.directory.employeeOutcome.update { $0 = .success(activeEmployees) }
        let model = harness.form(.applyOnBehalf(.employees))
        await model.start()
        model.setStartDate(LeaveSample.day("2023-11-01"))
        #expect(model.startDate == LeaveSample.day("2023-11-01"))

        harness.leaves.employeeProfileOutcome.update {
            $0 = .success(LeaveSubjectProfile(joinDate: LeaveSample.day("2023-11-05")))
        }
        await model.selectPerson(id: "emp-1")

        #expect(model.startDate == nil)
        #expect(model.requestedDays == 0)
    }

    @Test("a site supervisor's days for an employee must lie in the employee's schedules")
    func supervisorSchedules() async {
        let harness = await LeaveHarness(.siteSupervisor)
        harness.directory.employeeOutcome.update { $0 = .success(activeEmployees) }
        harness.leaves.scheduleOutcome.update {
            $0 = .success([LeaveScheduleWindow(id: "s-1", fromDate: LeaveSample.day("2023-11-19"), toDate: LeaveSample.day("2023-11-21"), isCancel: 1)])
        }
        let model = harness.form(.applyOnBehalf(.employees))
        await model.start()

        #expect(model.workforce == .employees)
        #expect(!model.showsWorkforceChoice)
        #expect(model.checksSchedules)
        #expect(model.siteSupervisors.isEmpty)

        await model.selectPerson(id: "emp-1")
        #expect(harness.leaves.scheduleRequests.get() == ["emp-1"])
        model.selectLeaveType(id: "t-1")
        model.setNote("Family function")
        model.setStartDate(LeaveSample.day("2023-11-20"))
        model.setEndDate(LeaveSample.day("2023-11-23"))

        #expect(model.scheduleMessage == .key(.leaveDatesNotInSchedule, ["22-11-2023, 23-11-2023"]))
        #expect(!model.canSave && model.isSaveAvailable)
        await model.save()
        #expect(model.check.firstInvalidField == .dates && harness.leaves.saved.get().isEmpty)

        model.setEndDate(LeaveSample.day("2023-11-21"))
        #expect(model.scheduleMessage == nil)
        #expect(model.canSave)
    }

    @Test("a staff member needs leave add; nothing is loaded without it")
    func permission() async {
        let harness = await LeaveHarness(.companyRole, permissions: [.leaveList, .leaveUpdate])
        let model = harness.form(.applyOnBehalf(.employees))

        await model.start()

        #expect(!model.canUse)
        #expect(harness.directory.employeeCalls.get() == 0)
    }

    @Test("a sixth file is the last one")
    func fileLimit() async {
        let harness = await LeaveHarness(.guard, guardDetails: guardDetails)
        let model = harness.form(.applyOwn)

        model.addFiles((1...7).map { LeaveSample.photo("p\($0).jpg") })

        #expect(model.fileCount == 6)
        #expect(model.addFilesRefusal() == .key(.fileCountLimit, ["6"]))
        #expect(harness.menu.errorText == .key(.fileCountLimit, ["6"]))
    }
}

@MainActor
@Suite("Leave form: changing a leave")
struct LeaveFormEditTests {
    private static let document = TaskDocument(id: "doc-1", name: "note.pdf", fileURL: "document/note.pdf")

    private static func ownLeave() -> LeaveRecord {
        LeaveSample.record(
            days: ["2023-11-20", "2023-11-21"],
            durations: [.fullDay, .secondHalf],
            person: LeavePerson(id: "user-guard", name: "Sara"),
            documents: [document]
        )
    }

    @Test("one's own leave opens with its days, durations, note, type and files")
    func opening() async {
        let harness = await LeaveHarness(.guard, guardDetails: guardDetails)
        let model = harness.form(.edit(Self.ownLeave(), workforce: .employees))

        #expect(model.isEditing)
        #expect(model.isOwnLeave)
        #expect(!model.isReadOnly)
        #expect(model.startDate == LeaveSample.day("2023-11-20"))
        #expect(model.endDate == LeaveSample.day("2023-11-21"))
        #expect(model.isCustom)
        #expect(model.requestedDays == 1.5)
        #expect(model.note == "Family function")
        #expect(model.leaveTypeLabel == .verbatim("Casual Leave"))
        #expect(model.storedDocuments.count == 1)

        await model.start()
        #expect(model.selectedType?.id == "t-1")
        #expect(model.saveTitle == .update)
    }

    @Test("a change that changes nothing closes as saved without a request")
    func unchanged() async {
        let harness = await LeaveHarness(.guard, guardDetails: guardDetails)
        let model = harness.form(.edit(Self.ownLeave(), workforce: .employees))
        await model.start()

        await model.save()

        #expect(harness.leaves.saved.get().isEmpty)
        #expect(harness.menu.successText == .key(.leaveUpdatedSuccessfully))
    }

    @Test("a change sends the leave's id and the files to delete")
    func changed() async {
        let harness = await LeaveHarness(.guard, guardDetails: guardDetails)
        let model = harness.form(.edit(Self.ownLeave(), workforce: .employees))
        await model.start()

        model.removeStoredDocument(at: 0)
        model.setNote("Family wedding")
        await model.save()

        let draft = harness.leaves.saved.get().first
        #expect(draft?.leaveID == "l-1")
        #expect(draft?.assigneeID == nil)
        #expect(draft?.removedDocumentIDs == ["doc-1"])
        #expect(draft?.reason == "Family wedding")
        #expect(draft?.days == [
            LeaveDayDraft(day: "2023-11-20", duration: .fullDay),
            LeaveDayDraft(day: "2023-11-21", duration: .secondHalf),
        ])
    }

    @Test("someone else's leave changes its type only, and sends the person")
    func onBehalf() async {
        let harness = await LeaveHarness(.company)
        harness.directory.employeeOutcome.update { $0 = .success(activeEmployees) }
        let record = LeaveSample.record(person: LeavePerson(id: "emp-1", name: "Ali"))
        let model = harness.form(.edit(record, workforce: .employees))
        await model.start()

        #expect(model.isReadOnly)
        #expect(!model.canChoosePerson)
        #expect(!model.canAddFiles)
        #expect(harness.leaves.typeRequests.get() == ["p-1|emp-1"])

        model.setNote("Changed")
        model.setStartDate(LeaveSample.day("2023-11-25"))
        model.setCustom(true)
        #expect(model.note == "Family function")
        #expect(model.startDate == LeaveSample.day("2023-11-20"))
        #expect(!model.isCustom)

        model.selectLeaveType(id: "t-3")
        #expect(model.noticeMessage == nil)
        await model.save()

        let draft = harness.leaves.saved.get().first
        #expect(draft?.leaveID == "l-1")
        #expect(draft?.assigneeID == "emp-1")
        #expect(draft?.leaveTypeID == "t-3")
        #expect(draft?.removedDocumentIDs == [])
    }

    @Test("a staff member changes a leave with leave update; leave add alone is not enough")
    func editPermission() async {
        let record = LeaveSample.record(person: LeavePerson(id: "emp-1", name: "Ali"))

        let addOnly = await LeaveHarness(.companyRole, permissions: [.leaveList, .leaveAdd])
        let refused = addOnly.form(.edit(record, workforce: .employees))
        await refused.start()
        #expect(!refused.canUse)
        #expect(addOnly.directory.employeeCalls.get() == 0)
        #expect(addOnly.form(.applyOnBehalf(.employees)).canUse)

        let updater = await LeaveHarness(.companyRole, permissions: [.leaveList, .leaveUpdate])
        let allowed = updater.form(.edit(record, workforce: .employees))
        #expect(allowed.canUse)
    }

    @Test("a leave whose stored type is gone finds it by name, code or a lone category")
    func typeMatching() {
        var record = LeaveSample.record(leaveTypeID: "gone", leaveName: "Sick Leave")
        #expect(LeaveFormModel.matchingType(for: record, in: LeaveSample.types)?.id == "t-2")
        record.leaveName = nil
        record.leaveCode = "AL"
        #expect(LeaveFormModel.matchingType(for: record, in: LeaveSample.types)?.id == "t-3")
        record.leaveCode = nil
        #expect(LeaveFormModel.matchingType(for: record, in: LeaveSample.types) == nil)
        #expect(LeaveFormModel.matchingType(for: record, in: [LeaveSample.types[0]])?.id == "t-1")
    }
}
