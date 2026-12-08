import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@Suite("Tasks: the task list")
@MainActor
struct TaskListModelTests {
    @Test("who sees the list and its add button")
    func access() async {
        #expect(await TaskHarness(.company).taskList().canView)
        #expect(await TaskHarness(.siteSupervisor).taskList().canAdd)
        #expect(await !TaskHarness(.guard).taskList().canView)
        let staff = await TaskHarness(.companyRole, permissions: [.taskMainList]).taskList()
        #expect(staff.canView && !staff.canAdd)
        #expect(await TaskHarness(.companyRole, permissions: [.taskMainList, .taskMainAdd]).taskList().canAdd)
        #expect(await !TaskHarness(.companyRole, permissions: [.taskMainAdd]).taskList().canView)
    }

    @Test("the first load asks for employees' tasks, and the filter's choices")
    func firstLoad() async {
        let harness = await TaskHarness(.company)
        harness.tasks.taskPages.update { $0[1] = TaskSample.page([TaskSample.task()]) }
        let model = harness.taskList()

        await model.start()

        #expect(model.list.items.map(\.id) == ["t-1"])
        #expect(harness.tasks.taskQueries.get() == [TaskListQuery(workforce: .employees)])
        #expect(harness.directory.siteCalls.get() == 1)
        #expect(harness.directory.employeeCalls.get() == 1)
        #expect(model.showsWorkforceTabs && model.showsSiteFilter)
        #expect(model.canExport)
    }

    @Test("a site supervisor's list keeps to employees and offers no site filter")
    func siteSupervisor() async {
        let harness = await TaskHarness(.siteSupervisor)
        let model = harness.taskList()

        await model.start()
        await model.selectWorkforce(.siteSupervisors)

        #expect(model.showsOwnDaysTab)
        #expect(!model.showsWorkforceTabs && !model.showsSiteFilter)
        #expect(harness.tasks.taskQueries.get().map(\.workforce) == [.employees])
        #expect(harness.directory.siteCalls.get() == 0)
    }

    @Test("the search is lower-cased; switching to site supervisors drops the employee filter")
    func searchAndWorkforce() async {
        let harness = await TaskHarness(.company)
        let model = harness.taskList()
        await model.start()

        await model.search("  Gate ")
        #expect(harness.tasks.taskQueries.get().last?.search == "gate")

        var draft = model.makeFilterDraft()
        draft.selectEmployee(RecordSample.employees[0])
        draft.kind = .weekly
        draft.activity = .inactive
        draft.pendingApprovalOnly = true
        await model.apply(draft)
        let filtered = harness.tasks.taskQueries.get().last
        #expect(filtered?.employeeID == "emp-1")
        // Choosing an employee chose their site.
        #expect(filtered?.siteID == "site-1")
        #expect(filtered?.kind == .weekly)
        #expect(filtered?.activity == .inactive)
        #expect(filtered?.pendingApprovalOnly == true)
        #expect(filtered?.search == "gate")
        #expect(model.isFilterApplied)

        await model.selectWorkforce(.siteSupervisors)
        let switched = harness.tasks.taskQueries.get().last
        #expect(switched?.workforce == .siteSupervisors)
        #expect(switched?.employeeID == nil)
        #expect(!model.showsEmployeeFilter)

        await model.clearFilters()
        #expect(harness.tasks.taskQueries.get().last == TaskListQuery(search: "gate", workforce: .siteSupervisors))
        #expect(!model.isFilterApplied)
    }

    @Test("a list opened for one site keeps that site without counting it as a filter")
    func initialSite() async {
        let harness = await TaskHarness(.company)
        let model = harness.taskList(initialSite: SiteOption(id: "site-9", name: "Mall"))

        await model.start()
        await model.clearFilters()

        #expect(harness.tasks.taskQueries.get().allSatisfy { $0.siteID == "site-9" })
        #expect(!model.showsSiteFilter)
        #expect(!model.isFilterApplied)
    }

    @Test("the filter's dates run from the account's creation to five years ahead")
    func filterDates() async {
        let harness = await TaskHarness(.company)
        let draft = harness.taskList().makeFilterDraft()
        #expect(draft.dates.clock.dayText(draft.dates.earliestDate) == "2023-01-01")
        #expect(draft.dates.clock.dayText(draft.dates.latestDate) == "2028-11-15")
        #expect(!draft.dates.canClear)
    }

    @Test("add and edit open the form; the info button opens the days")
    func navigation() async {
        let harness = await TaskHarness(.company)
        let model = harness.taskList()
        let entry = TaskEntry(id: "t-1", task: TaskSample.task())

        model.add()
        model.edit(entry)
        model.openDays(entry)

        #expect(harness.pushed == [.taskForm(.add(.employees)), .taskForm(.edit(TaskSample.task())), .taskDetails(id: "t-1")])
    }

    @Test("a deleted task leaves the list with a message; a refused one stays")
    func delete() async {
        let harness = await TaskHarness(.company)
        harness.tasks.taskPages.update { $0[1] = TaskSample.page([TaskSample.task("t-1"), TaskSample.task("t-2")]) }
        let model = harness.taskList()
        await model.start()

        await model.delete(model.list.items[0])
        #expect(harness.tasks.calls.get() == [.deleteTask("t-1")])
        #expect(model.list.items.map(\.id) == ["t-2"])
        #expect(harness.menu.successText == .key(.taskDeletedSuccessfully))

        harness.tasks.callOutcome.set(.failure(.http(HTTPFailure(status: 400, message: "Started"))))
        await model.delete(model.list.items[0])
        #expect(model.list.items.map(\.id) == ["t-2"])
        #expect(harness.menu.errorText == .verbatim("Started"))
    }

    @Test("a task saved on the form makes the list load again when it comes back")
    func reappeared() async {
        let harness = await TaskHarness(.company)
        let model = harness.taskList()
        await model.start()
        let loads = harness.tasks.taskQueries.get().count

        await model.reappeared()
        #expect(harness.tasks.taskQueries.get().count == loads)

        harness.changes.recordChange()
        await model.reappeared()
        #expect(harness.tasks.taskQueries.get().count == loads + 1)
    }

    @Test("the export saves the file under the Flutter app's name and offers it")
    func export() async {
        let harness = await TaskHarness(.company)
        harness.tasks.taskPages.update { $0[1] = TaskSample.page([TaskSample.task()]) }
        let model = harness.taskList()
        await model.start()

        await model.export(.excel)

        #expect(harness.files.saved.get().map(\.name) == ["task-summary-20231115011320.xlsx"])
        #expect(model.exportedFile != nil)
        #expect(harness.menu.successText == .key(.fileDownloadedSuccessfully))
    }
}

@Suite("Tasks: the user's own days")
@MainActor
struct AssignedTasksTests {
    @Test("guards and site supervisors see their days; nobody else asks for them")
    func access() async {
        let harness = await TaskHarness(.guard)
        harness.tasks.assignedPages.update { $0[1] = TaskSample.days([TaskSample.day()]) }
        let model = harness.assigned()
        await model.start()
        #expect(model.list.items.map(\.id) == ["d-1"])
        #expect(harness.tasks.assignedQueries.get() == [AssignedTaskQuery()])

        let company = await TaskHarness(.company)
        await company.assigned().start()
        #expect(company.tasks.assignedQueries.get().isEmpty)
    }

    @Test("before the check-in the empty tab says why and offers the check-in; after it the list loads again")
    func checkInFirst() async {
        let harness = await TaskHarness(.guard)
        // Boxed: the model's closure reads it after the test changes it.
        let checkedIn = Locked<Bool?>(false)
        var checkIns = 0
        let model = AssignedTasksModel(
            session: harness.session,
            navigation: harness.navigation,
            tasks: harness.tasks,
            changes: harness.changes,
            checkInState: { checkedIn.get() },
            checkIn: { checkIns += 1 }
        )
        await model.start()
        #expect(model.needsCheckIn)
        #expect(model.emptyTitle == .tasksCheckInFirst)
        #expect(model.offersCheckIn)
        model.startCheckIn()
        #expect(checkIns == 1)

        checkedIn.set(true)
        harness.tasks.assignedPages.update { $0[1] = TaskSample.days([TaskSample.day()]) }
        await model.reappeared()
        #expect(model.needsCheckIn == false)
        #expect(model.emptyTitle == .noTasksListFound)
        #expect(model.list.items.map(\.id) == ["d-1"])
        #expect(harness.tasks.assignedQueries.get().count == 2)
    }

    @Test("while the check-in is unknown, and on the supervisor's Site tab, the empty list keeps its own words")
    func checkInUnknown() async {
        let harness = await TaskHarness(.guard)
        let unknown = AssignedTasksModel(
            session: harness.session,
            navigation: harness.navigation,
            tasks: harness.tasks,
            changes: harness.changes,
            checkInState: { nil },
            checkIn: {}
        )
        #expect(unknown.needsCheckIn == false)
        #expect(unknown.offersCheckIn == false)
        #expect(harness.assigned(remembersFilters: true).emptyTitle == .noTasksListFound)
    }

    @Test("a row opens the day")
    func open() async {
        let harness = await TaskHarness(.guard)
        let model = harness.assigned()
        model.open(TaskDayEntry(id: "d-1", day: TaskSample.day()))
        #expect(harness.pushed == [.assignedTaskDay(TaskSample.day())])
    }

    @Test("a site supervisor's own days filter by type, status, waiting approval and dates")
    func filters() async {
        let harness = await TaskHarness(.siteSupervisor)
        let model = harness.assigned()
        await model.start()

        var draft = model.makeFilterDraft()
        draft.kind = .oneTime
        draft.status = .completed
        draft.pendingApprovalOnly = true
        draft.dates.setFromDate(HomeSample.date("2023-11-01T00:00:00Z"))
        await model.apply(draft)

        #expect(harness.tasks.assignedQueries.get().last == AssignedTaskQuery(
            kind: .oneTime, status: .completed, pendingApprovalOnly: true, fromDate: "2023-11-01"
        ))
        #expect(model.isFilterApplied)
        await model.clearFilters()
        #expect(harness.tasks.assignedQueries.get().last == AssignedTaskQuery())
    }

    @Test("an updated day replaces its row and keeps its assignee and the task's files")
    func updatedRow() async {
        let harness = await TaskHarness(.guard)
        harness.tasks.assignedPages.update { $0[1] = TaskSample.days([TaskSample.day("d-1"), TaskSample.day("d-2")]) }
        let model = harness.assigned()
        await model.start()

        var updated = TaskSample.day("d-1", status: .inProgress)
        updated.person = nil
        updated.taskDocuments = []
        harness.changes.recordUpdate(of: updated)
        await model.reappeared()

        #expect(model.list.items[0].day.status == .inProgress)
        #expect(model.list.items[0].day.person?.name == "Ali Hassan")
        #expect(model.list.items[0].day.taskDocuments.count == 1)
        #expect(model.list.items[1].day.status == .pending)

        let loads = harness.tasks.assignedQueries.get().count
        harness.changes.recordDayListChange()
        await model.reappeared()
        #expect(harness.tasks.assignedQueries.get().count == loads + 1)
    }
}

@Suite("Tasks: one of the user's own days")
@MainActor
struct AssignedTaskDayTests {
    @Test("Update Task is offered while the day is open, holds work and its deadline has not passed")
    func updateButton() async {
        let harness = await TaskHarness(.guard)
        #expect(harness.assignedDay(TaskSample.day()).showsUpdateButton)
        #expect(!harness.assignedDay(TaskSample.day(status: .completed)).showsUpdateButton)
        #expect(!harness.assignedDay(TaskSample.day(status: .canceled)).showsUpdateButton)
        #expect(!harness.assignedDay(TaskSample.day(skip: .leave)).showsUpdateButton)
        #expect(!harness.assignedDay(TaskSample.day(deadline: "2023-11-14T20:00:00Z")).showsUpdateButton)

        let supervisor = await TaskHarness(.siteSupervisor)
        #expect(!supervisor.assignedDay(TaskSample.day()).showsUpdateButton)
        let own = TaskSample.day(task: TaskSample.task(workforce: .siteSupervisors))
        #expect(supervisor.assignedDay(own).showsUpdateButton)
    }

    @Test("the form opens only after check-in")
    func checkIn() async {
        let harness = await TaskHarness(.guard)
        harness.assignedDay(TaskSample.day(), checkedIn: false).update()
        #expect(harness.pushed.isEmpty)
        #expect(harness.menu.errorText == .key(.toChangeTaskStatusPleaseEnsureYouHaveCheckedIn))

        harness.assignedDay(TaskSample.day(), checkedIn: true).update()
        #expect(harness.pushed == [.updateTaskDay(TaskSample.day())])
    }

    @Test("In Progress is offered on a day not started yet; Complete on every day that can be updated")
    func stepButtons() async {
        let harness = await TaskHarness(.guard)
        let pending = harness.assignedDay(TaskSample.day(status: .pending))
        #expect(pending.showsStartButton)
        #expect(pending.showsCompleteButton)
        #expect(harness.assignedDay(TaskSample.day(status: .rescheduled)).showsStartButton)

        let started = harness.assignedDay(TaskSample.day(status: .inProgress))
        #expect(started.showsStartButton == false)
        #expect(started.showsCompleteButton)

        let done = harness.assignedDay(TaskSample.day(status: .completed))
        #expect(done.showsStartButton == false)
        #expect(done.showsCompleteButton == false)
    }

    @Test("In Progress sends the status alone at once and shows the day as the server has it")
    func start() async {
        let harness = await TaskHarness(.guard)
        let refreshed = TaskSample.day(status: .inProgress)
        harness.tasks.dayOutcome.set(.success(refreshed))
        let model = harness.assignedDay(TaskSample.day(status: .pending))

        await model.start()

        #expect(harness.tasks.updates.get() == [
            TaskDayUpdate(dayID: "d-1", kind: .status, status: .inProgress, note: nil, files: []),
        ])
        #expect(harness.tasks.dayReads.get() == ["d-1"])
        #expect(model.day.status == .inProgress)
        #expect(harness.changes.updatedDays["d-1"] == refreshed)
        #expect(harness.menu.successText == .key(.taskUpdatedSuccessfully))
        #expect(harness.pushed.isEmpty)
        #expect(model.showsStartButton == false)
    }

    @Test("In Progress and Complete need the check-in too; Complete opens the form on Complete")
    func stepsNeedCheckIn() async {
        let harness = await TaskHarness(.guard)
        let away = harness.assignedDay(TaskSample.day(status: .pending), checkedIn: false)
        await away.start()
        away.complete()
        #expect(harness.tasks.updates.get().isEmpty)
        #expect(harness.pushed.isEmpty)
        #expect(harness.menu.errorText == .key(.toChangeTaskStatusPleaseEnsureYouHaveCheckedIn))

        harness.assignedDay(TaskSample.day(status: .pending)).complete()
        #expect(harness.pushed == [.completeTaskDay(TaskSample.day(status: .pending))])
    }

    @Test("a refused In Progress is said and leaves the day as it was")
    func startRefused() async {
        let harness = await TaskHarness(.guard)
        harness.tasks.updateOutcome.set(.failure(.noConnection))
        let model = harness.assignedDay(TaskSample.day(status: .pending))

        await model.start()

        #expect(model.day.status == .pending)
        #expect(harness.menu.errorText != nil)
    }

    @Test("the day opens on its latest attempt and shows an update saved above it")
    func attemptsAndUpdate() async {
        let harness = await TaskHarness(.guard)
        let attempts = [TaskAttempt(status: 3, rescheduleReason: "Redo"), TaskAttempt(status: 1)]
        let model = harness.assignedDay(TaskSample.day(status: .rescheduled, attempts: attempts))
        #expect(model.selectedAttempt == 1)
        model.selectAttempt(0)
        #expect(model.card.selectedAttempt == 0)
        model.selectAttempt(5)
        #expect(model.selectedAttempt == 0)

        var updated = TaskSample.day(status: .inProgress, attempts: attempts + [TaskAttempt(status: 2)])
        updated.taskDocuments = []
        harness.changes.recordUpdate(of: updated)
        model.reappeared()
        #expect(model.day.status == .inProgress)
        #expect(model.selectedAttempt == 2)
        #expect(model.day.taskDocuments.count == 1)
    }
}

@Suite("Tasks: the days of a task")
@MainActor
struct TaskDaysModelTests {
    @Test("staff need the list and the day permissions")
    func access() async {
        #expect(await TaskHarness(.company).days().canView)
        #expect(await TaskHarness(.siteSupervisor).days().canView)
        #expect(await !TaskHarness(.companyRole, permissions: [.taskMainList]).days().canView)
        #expect(await TaskHarness(.companyRole, permissions: [.taskMainList, .taskScheduledList]).days().canView)
    }

    @Test("the filter sends the status, incomplete included, and the approval")
    func filters() async {
        let harness = await TaskHarness(.company)
        let model = harness.days()
        await model.start()
        #expect(harness.tasks.dayQueries.get() == [TaskDayQuery(taskID: "t-1")])

        var draft = model.makeFilterDraft()
        draft.status = .incomplete
        draft.approval = .approved
        await model.apply(draft)
        #expect(harness.tasks.dayQueries.get().last == TaskDayQuery(taskID: "t-1", status: .incomplete, approval: .approved))
        #expect(model.isFilterApplied)

        // "All" clears a filter.
        draft = model.makeFilterDraft()
        draft.status = nil
        await model.apply(draft)
        #expect(harness.tasks.dayQueries.get().last?.status == nil)
    }

    @Test("approving a day refreshes the list and the counts")
    func approve() async {
        let harness = await TaskHarness(.company)
        let day = TaskSample.day(status: .completed, attempts: [TaskAttempt(status: 3)])
        harness.tasks.dayPages.update { $0[1] = TaskSample.days([day]) }
        let model = harness.days()
        await model.start()
        let loads = harness.tasks.dayQueries.get().count

        await model.approve(model.list.items[0])

        #expect(harness.tasks.calls.get() == [.approve("d-1")])
        #expect(harness.tasks.dayQueries.get().count == loads + 1)
        #expect(harness.menu.dashboard.calls.get() == 1)
        #expect(harness.changes.revision == 1)
    }

    @Test("rescheduling asks for a reason of 10 to 250 characters and a date up to the schedule's end")
    func reschedule() async throws {
        let harness = await TaskHarness(.company)
        let day = TaskSample.day(status: .completed, attempts: [TaskAttempt(status: 3)])
        harness.tasks.dayPages.update { $0[1] = TaskSample.days([day]) }
        let model = harness.days()
        await model.start()
        let entry = model.list.items[0]

        var draft = try #require(model.rescheduleRequest(for: entry)).draft
        #expect(draft.clock.dayText(draft.range.lowerBound) == "2023-11-15")
        #expect(draft.clock.dayText(draft.range.upperBound) == "2023-11-30")
        let empty = draft.validate()
        #expect(empty == nil)
        #expect(draft.reasonError == .key(.pleaseEnterRescheduledReason))
        #expect(draft.dateError == .key(.required))
        #expect(draft.check.firstInvalidField == .reason)
        draft.reason = "Too short"
        #expect(draft.reasonError == .key(.minimumMinlengthCharactersRequired, ["10"]))
        draft.reason = "  The guard was sick  "
        draft.date = draft.range.upperBound
        let checked = draft.validate()
        let valid = try #require(checked)
        #expect(valid.reason == "The guard was sick")
        #expect(valid.date == "2023-11-30")

        await model.reschedule(entry, reason: valid.reason, date: valid.date)
        #expect(harness.tasks.calls.get() == [.reschedule("d-1", reason: "The guard was sick", date: "2023-11-30")])
        #expect(model.rescheduleRequest(for: TaskDayEntry(id: "x", day: TaskSample.day(status: .inProgress))) == nil)
    }

    @Test("cancelling a skipped day and deleting a pending one say so")
    func cancelAndDelete() async {
        let harness = await TaskHarness(.company)
        harness.tasks.dayPages.update { $0[1] = TaskSample.days([TaskSample.day("d-1", skip: .holiday), TaskSample.day("d-2")]) }
        let model = harness.days()
        await model.start()

        await model.cancelDay(model.list.items[0])
        #expect(harness.menu.successText == .key(.taskScheduledCanceled))
        await model.delete(model.list.items[1])
        #expect(harness.tasks.calls.get() == [.cancelDay("d-1"), .deleteDay("d-2")])
        #expect(harness.menu.successText == .key(.taskDetailDeleteSuccessfully))
        #expect(model.list.items.map(\.id) == ["d-1"])
    }

    @Test("Add task opens the form for the day's assignee; a penalty is offered for an overdue guard day")
    func addTaskAndPenalty() async {
        let harness = await TaskHarness(.company)
        let overdue = TaskSample.day(deadline: "2023-11-14T20:00:00Z")
        let model = harness.days()
        let entry = TaskDayEntry(id: "d-1", day: overdue)

        model.addTask(for: entry)
        #expect(harness.pushed == [.taskForm(.extra(TaskSample.task(), person: TaskPerson(id: "g-1", name: "Ali Hassan")))])
        #expect(model.penaltyRequest(for: entry) == TaskPenaltyRequest(dayID: "d-1", personID: "g-1", personName: "Ali Hassan"))
        #expect(model.penaltyRequest(for: TaskDayEntry(id: "d-2", day: TaskSample.day())) == nil)
    }

    @Test("a day's attempt can be chosen and goes back to the latest on refresh")
    func attempts() async {
        let harness = await TaskHarness(.company)
        let day = TaskSample.day(status: .rescheduled, attempts: [TaskAttempt(status: 3, rescheduleReason: "Redo"), TaskAttempt(status: 1)])
        harness.tasks.dayPages.update { $0[1] = TaskSample.days([day]) }
        let model = harness.days()
        await model.start()
        let entry = model.list.items[0]

        #expect(model.selectedAttempt(of: entry) == 1)
        model.selectAttempt(0, of: entry)
        #expect(model.card(for: entry).approval.title == .rescheduled)
        await model.refresh()
        #expect(model.selectedAttempt(of: entry) == 1)
    }

    @Test("the export of a day list sends the task only")
    func export() async {
        let harness = await TaskHarness(.company)
        harness.tasks.dayPages.update { $0[1] = TaskSample.days([TaskSample.day()]) }
        let model = harness.days()
        await model.start()

        await model.export(.pdf)
        #expect(harness.tasks.exports.get() == ["days-t-1-2"])
        #expect(harness.files.saved.get().map(\.name) == ["scheduled-task-detail-20231115011320.pdf"])
    }
}
