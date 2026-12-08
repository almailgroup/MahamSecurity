import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

private let schedules = [
    ActiveSchedule(id: "s-1", label: "Tower A | 15-Nov-2023 → 30-Nov-2023"),
    ActiveSchedule(id: "s-2", label: "Tower B | 01-Dec-2023 → 31-Dec-2023"),
]

private let activeEmployees = [
    EmployeeOption(id: "g-1", name: "Ali", email: "ali@x.com", siteID: "site-1", isActive: 1),
    EmployeeOption(id: "g-2", name: "Bilal", isActive: 2),
]

@Suite("Tasks: the task form")
@MainActor
struct TaskFormModelTests {
    private func filled(_ model: TaskFormModel, kind: TaskKind = .daily) async {
        model.selectKind(kind)
        model.setTitle("Lock the gate")
        model.setDescription("Lock the gate every evening")
        model.selectPriority(.high)
        await model.selectAssignee(id: "g-1")
        model.setStartDate(model.today)
    }

    @Test("a new task offers the active employees, and the schedule of the one chosen")
    func assignee() async {
        let harness = await TaskHarness(.company)
        harness.directory.employeeOutcome.set(.success(activeEmployees))
        harness.tasks.schedulesOutcome.set(.success([schedules[0]]))
        let model = harness.form(.add(.employees))
        await model.start()

        #expect(model.assigneeChoices.map(\.id) == ["g-1"])
        #expect(!model.showsSchedule)
        await model.selectAssignee(id: "g-1")
        #expect(harness.tasks.scheduleRequests.get() == ["g-1"])
        #expect(model.showsSchedule)
        // The only schedule is chosen by itself.
        #expect(model.scheduleID == "s-1")
        #expect(model.assigneeLabel == "Ali (ali@x.com)")

        harness.tasks.schedulesOutcome.set(.success(schedules))
        await model.selectAssignee(id: "g-2")
        // Not on offer: inactive.
        #expect(model.assigneeID == "g-1")
    }

    @Test("site supervisors are assigned from the site supervisor list")
    func siteSupervisorAssignee() async {
        let harness = await TaskHarness(.company)
        harness.directory.siteSupervisorOutcome.set(.success([SiteSupervisorOption(id: "ss-1", name: "Sami")]))
        let model = harness.form(.add(.siteSupervisors))
        await model.start()
        #expect(model.workforce == .siteSupervisors)
        #expect(model.assigneeChoices.map(\.label) == ["Sami"])
        #expect(harness.directory.employeeCalls.get() == 0)
    }

    @Test("a site supervisor assigns employees only, without the assignee type")
    func siteSupervisorForm() async {
        let harness = await TaskHarness(.siteSupervisor)
        let model = harness.form(.add(.siteSupervisors))
        #expect(model.workforce == .employees)
        #expect(!model.showsAssigneeType)
    }

    @Test("the form is complete once every field passes its rule, and Create stays tappable before")
    func validity() async {
        let harness = await TaskHarness(.company)
        harness.directory.employeeOutcome.set(.success(activeEmployees))
        harness.tasks.schedulesOutcome.set(.success(schedules))
        let model = harness.form(.add(.employees))
        await model.start()
        await filled(model)

        #expect(!model.canSave && model.isSaveAvailable)
        model.selectSchedule(id: "s-2")
        // A daily task needs its end date.
        #expect(!model.canSave)
        model.setEndDate(model.today)
        #expect(model.canSave)

        model.setTitle("Lock")
        #expect(model.titleError == .key(.minimumMinlengthCharactersRequired, ["5"]))
        #expect(!model.canSave)
        model.setTitle("12345")
        #expect(model.titleError == .key(.pleaseEnterAValidInput))
        model.setTitle("Lock the gate")
        model.setDescription("Too short")
        #expect(model.descriptionError == .key(.minimumMinlengthCharactersRequired, ["10"]))
        model.setDescription(String(repeating: "a", count: 600))
        #expect(model.description.count == 500)
        #expect(model.canSave)
    }

    @Test("an early tap on Create shows every missing field, goes to the first and sends nothing")
    func createShowsWhatIsMissing() async {
        let harness = await TaskHarness(.company)
        harness.directory.employeeOutcome.set(.success(activeEmployees))
        harness.tasks.schedulesOutcome.set(.success(schedules))
        let model = harness.form(.add(.employees))
        await model.start()
        model.selectKind(.daily)
        #expect(model.titleError == nil && model.error(for: .assignee) == nil && model.endDateError == nil)

        await model.save()

        #expect(harness.tasks.saved.get().isEmpty)
        #expect(model.check.firstInvalidField == .title)
        #expect(model.titleError == .key(.errorExtraInputRequired))
        #expect(model.descriptionError == .key(.errorExtraInputRequired))
        #expect(model.error(for: .assignee) == .key(.penaltyPleaseSelectGuard))
        #expect(model.endDateError == .key(.errorExtraInputRequired))
        // A new task has its type, its priority and today as its start already.
        #expect(model.error(for: .kind) == nil && model.error(for: .priority) == nil && model.error(for: .startDate) == nil)

        await filled(model)
        #expect(model.error(for: .schedule) == .key(.selectSchedule))
        await model.save()
        #expect(model.check.firstInvalidField == .schedule && harness.tasks.saved.get().isEmpty)
    }

    @Test("a weekly task needs a weekday; a one-time task has no end date")
    func kinds() async {
        let harness = await TaskHarness(.company)
        harness.directory.employeeOutcome.set(.success(activeEmployees))
        harness.tasks.schedulesOutcome.set(.success([schedules[0]]))
        let model = harness.form(.add(.employees))
        await model.start()
        await filled(model, kind: .weekly)
        model.setEndDate(model.today)

        #expect(model.weekdaysError == .key(.taskSelectAtLeastOneDay))
        #expect(!model.canSave)
        model.toggleWeekday(3)
        model.toggleWeekday(1)
        #expect(model.daysOfWeek == [1, 3])
        #expect(model.canSave)
        model.setAllWeekdays(true)
        #expect(model.hasAllWeekdays)

        model.selectKind(.oneTime)
        #expect(model.endDate == nil)
        #expect(model.daysOfWeek.isEmpty)
        #expect(!model.needsEndDate)
        #expect(model.canSave)
    }

    @Test("dates start today; moving the start past the end empties the end and says it is required")
    func dates() async {
        let harness = await TaskHarness(.company)
        let model = harness.form(.add(.employees))
        model.selectKind(.daily)
        let tomorrow = model.clock.calendar.date(byAdding: .day, value: 1, to: model.today) ?? model.today
        let yesterday = model.clock.calendar.date(byAdding: .day, value: -1, to: model.today) ?? model.today

        // The start is today already, so the end can be chosen at once.
        #expect(model.dayText(model.startDate) == "2023-11-15")
        model.setEndDate(tomorrow)
        #expect(model.dayText(model.endDate) == "2023-11-16")
        model.setStartDate(yesterday)
        #expect(model.dayText(model.startDate) == "2023-11-15")
        model.setStartDate(model.clock.calendar.date(byAdding: .day, value: 3, to: model.today) ?? model.today)
        #expect(model.endDate == nil)
        #expect(model.endDateError == .key(.errorExtraInputRequired))
        #expect(model.dayText(model.endRange.lowerBound) == "2023-11-18")
    }

    @Test("without a start date the end date waits for one")
    func endDateNeedsStart() async {
        let harness = await TaskHarness(.company)
        var task = TaskSample.task()
        task.startDate = nil
        let model = harness.form(.edit(task))
        let before = model.endDate
        let later = model.clock.calendar.date(byAdding: .day, value: 2, to: model.today) ?? model.today

        model.setEndDate(later)

        #expect(model.startDate == nil)
        #expect(model.endDate == before)
    }

    @Test("a new task starts as a one-time task of medium priority from today, and sends them unchanged")
    func presets() async throws {
        let harness = await TaskHarness(.company)
        harness.directory.employeeOutcome.set(.success(activeEmployees))
        harness.tasks.schedulesOutcome.set(.success([schedules[0]]))
        harness.navigation.push(.taskForm(.add(.employees)))
        let model = harness.form(.add(.employees))

        #expect(model.kind == .oneTime)
        #expect(model.priority == .medium)
        #expect(model.dayText(model.startDate) == "2023-11-15")
        #expect(!model.needsEndDate)

        await model.start()
        await model.selectAssignee(id: "g-1")
        model.setTitle("Lock the gate")
        model.setDescription("Lock the gate every evening")
        // Nothing else to choose.
        #expect(model.canSave)
        await model.save()

        let draft = try #require(harness.tasks.saved.get().first)
        #expect(draft.kind == .oneTime)
        #expect(draft.priority == .medium)
        #expect(draft.startDate == "2023-11-15")
        #expect(draft.endDate == nil)
    }

    @Test("a change keeps the task's own type, priority and start date")
    func editKeepsValues() async {
        let harness = await TaskHarness(.company)
        let model = harness.form(.edit(TaskSample.task(kind: .weekly)))
        #expect(model.kind == .weekly)
        #expect(model.priority == .high)
        #expect(model.dayText(model.startDate) == "2023-11-15")
    }

    @Test("the new task is uploaded and saved with its schedule, then the list loads again")
    func create() async throws {
        let harness = await TaskHarness(.company)
        harness.directory.employeeOutcome.set(.success(activeEmployees))
        harness.tasks.schedulesOutcome.set(.success([schedules[0]]))
        harness.uploads.outcome.set(.success(UploadedFile(key: "document/x.jpg", thumbnailKey: "document/thumbnail/x.jpg")))
        harness.navigation.push(.taskList)
        harness.navigation.push(.taskForm(.add(.employees)))
        let model = harness.form(.add(.employees))
        await model.start()
        await filled(model)
        model.setEndDate(model.today)
        model.addFiles([TaskSample.photo("x.jpg")])

        await model.save()

        let draft = try #require(harness.tasks.saved.get().first)
        #expect(draft.taskID == nil)
        #expect(draft.kind == .daily)
        #expect(draft.workforce == .employees)
        #expect(draft.assigneeID == "g-1")
        #expect(draft.scheduleID == "s-1")
        #expect(draft.startDate == "2023-11-15")
        #expect(draft.endDate == "2023-11-15")
        #expect(draft.priority == .high)
        #expect(draft.newDocuments == [TaskFileUpload(
            path: "document/x.jpg", name: "x.jpg", size: 10, type: "image/jpeg", thumbnail: "document/thumbnail/x.jpg"
        )])
        #expect(harness.uploads.requests.get().map(\.folder) == ["document"])
        #expect(harness.menu.successText == .key(.taskCreatedSuccessfully))
        #expect(harness.changes.revision == 1)
        #expect(harness.pushed == [.taskList])
    }

    @Test("a refused task keeps the form open with the server's message")
    func refused() async {
        let harness = await TaskHarness(.company)
        harness.directory.employeeOutcome.set(.success(activeEmployees))
        harness.tasks.schedulesOutcome.set(.success([schedules[0]]))
        harness.tasks.saveOutcome.set(.failure(.http(HTTPFailure(status: 400, message: "The shift has ended"))))
        harness.navigation.push(.taskForm(.add(.employees)))
        let model = harness.form(.add(.employees))
        await model.start()
        await filled(model, kind: .oneTime)

        await model.save()

        #expect(harness.menu.errorText == .verbatim("The shift has ended"))
        #expect(harness.pushed.count == 1)
        #expect(harness.changes.revision == 0)
    }

    @Test("a change keeps type, assignee and schedule, sends every member, and removes files")
    func edit() async throws {
        let harness = await TaskHarness(.company)
        let task = TaskSample.task(workforce: .siteSupervisors)
        let model = harness.form(.edit(TaskSummary(
            id: task.id, title: task.title, description: task.description, startDate: task.startDate,
            endDate: task.endDate, kind: .weekly, userType: 8, siteSupervisorID: "ss-1", scheduleID: "s-1",
            assignee: task.assignee, documents: task.documents, priority: .low, daysOfWeek: [3, 0]
        )))
        #expect(model.isKindLocked && !model.canChooseAssignee && !model.showsSchedule)
        #expect(model.daysOfWeek == [0, 3])
        #expect(model.assigneeLabel == "ali hassan")
        #expect(model.titleKey == .editTask)
        #expect(model.saveTitle == .update)

        model.selectPriority(.urgent)
        model.removeStoredDocument(at: 0)
        await model.save()

        let draft = try #require(harness.tasks.saved.get().first)
        #expect(draft.taskID == "t-1")
        #expect(draft.kind == .weekly)
        #expect(draft.workforce == .siteSupervisors)
        #expect(draft.assigneeID == "ss-1")
        #expect(draft.scheduleID == "s-1")
        #expect(draft.priority == .urgent)
        #expect(draft.daysOfWeek == [0, 3])
        #expect(draft.startDate == "2023-11-15")
        #expect(draft.endDate == "2023-11-20")
        #expect(draft.removedDocumentIDs == ["doc-1"])
        #expect(harness.menu.successText == .key(.taskUpdatedSuccessfully))
    }

    @Test("a change that changes nothing closes as saved without a request")
    func unchanged() async {
        let harness = await TaskHarness(.company)
        harness.navigation.push(.taskForm(.edit(TaskSample.task())))
        let model = harness.form(.edit(TaskSample.task()))

        await model.save()

        #expect(harness.tasks.saved.get().isEmpty)
        #expect(harness.menu.successText == .key(.taskUpdatedSuccessfully))
        #expect(harness.pushed.isEmpty)
    }

    @Test("a start date that has passed cannot be changed on a change")
    func lockedStart() async {
        let harness = await TaskHarness(.company)
        var task = TaskSample.task()
        task.startDate = HomeSample.date("2023-11-10T21:00:00Z")
        let model = harness.form(.edit(task))
        #expect(model.isStartDateLocked)
        model.setStartDate(model.today)
        #expect(model.dayText(model.startDate) == "2023-11-11")
        model.explainLockedStartDate(taskWord: "task")
        #expect(harness.menu.errorText == .key(.dateNotChangeText, ["task"]))
    }

    @Test("a new task for a day's assignee keeps them and loads their schedules")
    func extra() async {
        let harness = await TaskHarness(.company)
        harness.tasks.schedulesOutcome.set(.success(schedules))
        let model = harness.form(.extra(TaskSample.task(workforce: .siteSupervisors), person: TaskPerson(id: "ss-1", name: "Sami")))
        await model.start()

        #expect(model.mode == .extra)
        #expect(model.assigneeID == "ss-1")
        #expect(model.priority == .medium)
        #expect(model.kind == .oneTime)
        #expect(model.dayText(model.startDate) == "2023-11-15")
        #expect(!model.canChooseAssignee)
        #expect(model.showsSchedule)
        #expect(harness.tasks.scheduleRequests.get() == ["ss-1"])
        #expect(model.scheduleID == nil)
        #expect(model.assigneeLabel == "Sami")
    }

    @Test("staff need the add or the update permission")
    func permissions() async {
        #expect(await !TaskHarness(.companyRole, permissions: [.taskMainList]).form(.add(.employees)).canUse)
        #expect(await TaskHarness(.companyRole, permissions: [.taskMainAdd]).form(.add(.employees)).canUse)
        #expect(await !TaskHarness(.companyRole, permissions: [.taskMainAdd]).form(.edit(TaskSample.task())).canUse)
        #expect(await !TaskHarness(.guard).form(.add(.employees)).canUse)
    }

    @Test("at most five files, of the supported types")
    func files() async {
        let harness = await TaskHarness(.company)
        let model = harness.form(.edit(TaskSample.task()))
        model.addFiles((1...6).map { TaskSample.photo("p\($0).jpg") } + [TaskSample.photo("v.mov")])
        #expect(model.fileCount == 5)
        #expect(!model.canAddFiles)
        #expect(model.addFilesRefusal() == .key(.fileCountLimit, ["5"]))
        #expect(harness.menu.errorText == .key(.fileCountLimit, ["5"]))
    }
}

@Suite("Tasks: picking files")
struct FilePickRulesTests {
    @Test("files of other types, larger ones and the ones over the count are left out, each with a message")
    func admit() {
        let rules = FilePickRules(extensions: FilePickRules.images, maxCount: 3, maxMegabytes: 1)
        let picked = [
            TaskSample.photo("a.jpg"),
            TaskSample.photo("b.pdf"),
            TaskSample.photo("c.png", bytes: 2 * 1024 * 1024),
            TaskSample.photo("d.webp"),
            TaskSample.photo("e.JPEG"),
        ]

        let outcome = rules.admit(picked, currentCount: 1)

        #expect(outcome.accepted.map(\.fileName) == ["a.jpg", "d.webp"])
        #expect(outcome.messages == [
            .key(.filesUnsupportedTypeDesc), .key(.fileSizeLimit, ["1"]), .key(.fileCountLimit, ["3"]),
        ])
        #expect(PickedFile(fileName: "noextension", contentType: "x", data: Data()).fileExtension == "")
        #expect(rules.admit([TaskSample.photo()], currentCount: 0).messages.isEmpty)
    }
}

@Suite("Tasks: the assignee's update")
@MainActor
struct TaskDayUpdateTests {
    @Test("the day moves forward only: to in progress or complete, and stays complete")
    func statuses() async {
        let harness = await TaskHarness(.guard)
        let pending = harness.update(TaskSample.day())
        #expect(pending.statusChoices == [.inProgress, .completed])
        #expect(pending.selectedStatus == nil)
        pending.selectStatus(.pending)
        #expect(pending.status == .pending)
        pending.selectStatus(.inProgress)
        #expect(pending.selectedStatus == .inProgress)

        let done = harness.update(TaskSample.day(status: .completed))
        #expect(done.isStatusLocked)
        #expect(done.statusChoices == [.completed])
    }

    @Test("opened by Complete, the form starts on Complete with the photo first; a completed day stays as it is")
    func completesFirst() async {
        let harness = await TaskHarness(.guard)
        let model = harness.update(TaskSample.day(status: .pending), completes: true)
        #expect(model.status == .completed)
        #expect(model.selectedStatus == .completed)
        #expect(model.opensCameraFirst)
        #expect(model.requiresCompletionDetails)
        // Nothing is marked wrong before the first try.
        #expect(model.noteError == nil)

        let plain = harness.update(TaskSample.day(status: .pending))
        #expect(plain.opensCameraFirst == false)
        #expect(plain.selectedStatus == nil)

        let done = harness.update(TaskSample.day(status: .completed), completes: true)
        #expect(done.opensCameraFirst == false)
        #expect(done.status == .completed)
    }

    @Test("the server's update type follows what changed")
    func updateKind() {
        #expect(TaskDayUpdateModel.updateKind(status: .completed, statusChanged: true, hasNote: false, hasFiles: false) == .both)
        #expect(TaskDayUpdateModel.updateKind(status: .inProgress, statusChanged: true, hasNote: false, hasFiles: false) == .status)
        #expect(TaskDayUpdateModel.updateKind(status: .inProgress, statusChanged: true, hasNote: true, hasFiles: false) == .both)
        #expect(TaskDayUpdateModel.updateKind(status: .inProgress, statusChanged: false, hasNote: true, hasFiles: true) == .notesAndFiles)
    }

    @Test("completing needs a note of 2 to 255 characters and a file")
    func completion() async {
        let harness = await TaskHarness(.guard)
        let model = harness.update(TaskSample.day(status: .inProgress))
        #expect(model.noteError == nil)

        model.selectStatus(.completed)
        #expect(model.noteError == .key(.errorExtraInputRequired))
        #expect(model.filesError == .key(.pleaseSelectDocument))
        await model.submit()
        #expect(harness.tasks.updates.get().isEmpty)
        // The missing file is said under its field only, as on every other form.
        #expect(harness.menu.errorText == nil)
        #expect(model.check.firstInvalidField == .note)

        model.setNote("x")
        #expect(model.noteError == .key(.minimumMinlengthCharactersRequired, ["2"]))
        model.addFiles([TaskSample.photo()])
        await model.submit()
        #expect(harness.tasks.updates.get().isEmpty)
    }

    @Test("a completed day is sent with its note and uploaded files, read again and shown below")
    func submitComplete() async throws {
        let harness = await TaskHarness(.guard)
        harness.uploads.outcome.set(.success(UploadedFile(key: "document/a.jpg")))
        let refreshed = TaskSample.day(status: .completed)
        harness.tasks.dayOutcome.set(.success(refreshed))
        harness.navigation.push(.assignedTaskDay(TaskSample.day(status: .inProgress)))
        harness.navigation.push(.updateTaskDay(TaskSample.day(status: .inProgress)))
        let model = harness.update(TaskSample.day(status: .inProgress))
        model.selectStatus(.completed)
        model.setNote("  Gate locked  ")
        model.addFiles([TaskSample.photo()])

        await model.submit()

        let update = try #require(harness.tasks.updates.get().first)
        #expect(update == TaskDayUpdate(
            dayID: "d-1",
            kind: .both,
            status: .completed,
            note: "Gate locked",
            files: [TaskFileUpload(path: "document/a.jpg", name: "a.jpg", size: 10, type: "image/jpeg")]
        ))
        #expect(harness.tasks.dayReads.get() == ["d-1"])
        #expect(harness.changes.updatedDays["d-1"] == refreshed)
        #expect(harness.menu.successText == .key(.taskUpdatedSuccessfully))
        #expect(harness.pushed == [.assignedTaskDay(TaskSample.day(status: .inProgress))])
    }

    @Test("a note alone keeps the status out; when the day cannot be read again both screens close")
    func noteOnly() async throws {
        let harness = await TaskHarness(.guard)
        harness.navigation.push(.assignedTaskDay(TaskSample.day(status: .inProgress)))
        harness.navigation.push(.updateTaskDay(TaskSample.day(status: .inProgress)))
        let model = harness.update(TaskSample.day(status: .inProgress))
        model.setNote("On my way")

        await model.submit()

        let update = try #require(harness.tasks.updates.get().first)
        #expect(update.kind == .notesAndFiles)
        #expect(update.status == nil)
        #expect(harness.pushed.isEmpty)
        #expect(harness.changes.dayListRevision == 1)
    }

    @Test("nothing changed: both screens close as updated without a request")
    func unchanged() async {
        let harness = await TaskHarness(.guard)
        harness.navigation.push(.assignedTaskDay(TaskSample.day(status: .inProgress)))
        harness.navigation.push(.updateTaskDay(TaskSample.day(status: .inProgress)))
        let model = harness.update(TaskSample.day(status: .inProgress))

        await model.submit()

        #expect(harness.tasks.updates.get().isEmpty)
        #expect(harness.pushed.isEmpty)
        #expect(harness.menu.successText == .key(.taskUpdatedSuccessfully))
    }

    @Test("the first pick takes pictures only, later ones documents too, six files at most")
    func files() async {
        let harness = await TaskHarness(.guard)
        let model = harness.update(TaskSample.day(status: .inProgress))
        #expect(!model.fileRules.allowsPDF)
        model.addFiles([TaskSample.photo("plan.pdf")])
        #expect(model.files.isEmpty)
        model.addFiles([TaskSample.photo()])
        #expect(model.fileRules.allowsPDF)
        model.addFiles([TaskSample.photo("plan.pdf")])
        #expect(model.files.count == 2)
        model.addFiles((1...6).map { TaskSample.photo("p\($0).jpg") })
        #expect(model.files.count == 6)
        #expect(model.addFilesRefusal() == .key(.fileCountLimit, ["6"]))
        model.removeFile(id: model.files[0].id)
        #expect(model.canAddFiles)
    }
}

@Suite("Tasks: the penalty of a day")
@MainActor
struct TaskPenaltyFormTests {
    @Test("staff send their position and its address; the owner sends none")
    func location() async {
        let staff = await TaskHarness(.companyRole)
        let model = staff.penalty()
        await model.start()
        #expect(model.requiresLocation)
        #expect(model.location == .found(address: AttendanceSample.address.fullAddress))
        #expect(model.options.map(\.id) == ["o-1", "o-2"])

        let owner = await TaskHarness(.company)
        let ownModel = owner.penalty()
        await ownModel.start()
        #expect(ownModel.location == .notNeeded)
        #expect(owner.location.asks.isEmpty)
    }

    @Test("a refused position is shown, and the penalty cannot be sent without one")
    func deniedLocation() async {
        let harness = await TaskHarness(.companyRole)
        harness.location.status = .refused
        let model = harness.penalty()
        await model.start()
        #expect(model.location == .denied)

        model.selectOption(TaskSample.options[0])
        model.comments = "Not done at all"
        await model.submit()
        #expect(model.failure == .key(.locationRequired))
        #expect(harness.tasks.penalties.get().isEmpty)
    }

    @Test("an option fills its amount; the amount keeps two decimals and stays within the limit")
    func amount() async {
        let harness = await TaskHarness(.company)
        let model = harness.penalty()
        model.selectOption(TaskSample.options[0])
        #expect(model.amount == "5.00")
        model.selectOption(TaskSample.options[1])
        #expect(model.amount.isEmpty)

        model.setAmount("12.345")
        #expect(model.amount.isEmpty)
        model.setAmount("١٢٫٥")
        #expect(model.amount == "12.5")
        model.setAmount("abc")
        #expect(model.amount == "12.5")

        await model.submit()
        #expect(model.amountError == nil)
        #expect(model.commentsError == .key(.penaltyPleaseEnterComments))
        model.setAmount("100000")
        #expect(model.amountError == .key(.penaltyAmountRangeError))
        model.setAmount("0")
        #expect(model.amountError == .key(.penaltyAmountRangeError))
        model.setAmount("")
        #expect(model.amountError == .key(.penaltyPleaseEnterAmount))
        model.setAmount(".")
        #expect(model.amountError == .key(.penaltyEnterValidAmount))
        model.comments = "Late"
        #expect(model.commentsError == .key(.penaltyCommentsMinLength))
    }

    @Test("a valid penalty is stored on the day and the sheet closes; a refusal stays on the sheet")
    func submit() async throws {
        let harness = await TaskHarness(.companyRole)
        let model = harness.penalty()
        await model.start()
        #expect(model.optionError == nil)
        await model.submit()
        #expect(model.optionError == .key(.penaltyPleaseSelectOption))
        #expect(model.check.firstInvalidField == .option)

        model.selectOption(TaskSample.options[0])
        model.setAmount("7.5")
        model.comments = "  Not done at all  "
        harness.tasks.penaltyOutcome.set(.failure(.http(HTTPFailure(status: 400, message: "Salary released"))))
        await model.submit()
        #expect(model.failure == .verbatim("Salary released"))
        #expect(!model.isFinished)

        harness.tasks.penaltyOutcome.set(.success(()))
        await model.submit()
        let draft = try #require(harness.tasks.penalties.get().last)
        #expect(draft == TaskPenaltyDraft(
            dayID: "d-1", personID: "g-1", optionID: "o-1", amount: 7.5, comments: "Not done at all",
            latitude: AttendanceSample.atSite.latitude, longitude: AttendanceSample.atSite.longitude
        ))
        #expect(model.isFinished)
    }
}
