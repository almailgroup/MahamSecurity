import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private extension URLRequest {
    var queryItems: [String: String] {
        guard let url, let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems else {
            return [:]
        }
        return Dictionary(items.map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { first, _ in first })
    }
}

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LiveTaskRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LiveTaskRepository(client: client), transport)
}

private let ok = #"{"message":"Done.","data":null}"#

/// `taskController.getTask`: a site supervisor's task, with the assignee as
/// `siteSupervisor`, and a guard's task with the creator id alone.
private let taskList = """
{"data":[
 {"_id":"t-1","title":"Lock the gate","description":"Lock it before night","startDate":"2026-11-30T21:00:00.000Z",
  "endDate":"2026-12-10T20:59:59.999Z","type":2,"status":1,"priority":3,"scheduleId":"s-1","userType":8,
  "siteSupervisorId":"ss-1","daysOfWeek":[0,"3",6],"hasStartedScheduledTasks":true,"scheduledTaskCount":"4",
  "pendingApprovalCount":2,"createdBy":{"_id":"u-1","name":"Owner"},
  "siteSupervisor":{"_id":"ss-1","name":"Sami","email":"sami@x.com","isActive":1},
  "scheduleObj":{"_id":"s-1","fromDate":"2026-11-30T21:00:00.000Z","toDate":"2026-12-31T20:59:59.999Z","isDeleted":0,
   "siteInfo":{"name":" Tower A "}},
  "scheduleLabel":"Tower A | 01-12-2026 to 31-12-2026",
  "taskDocument":[{"_id":"d-1","name":"plan.pdf","fileUrl":"document/plan.pdf","fileType":"application/pdf","fileSize":"120"}]},
 {"_id":"t-2","title":"Patrol","type":3,"status":2,"userType":5,"guardId":"g-1","createdBy":"u-2",
  "guard":{"_id":"g-1","name":"Ali","isActive":2},"taskDocument":[]}
],"meta":{"total":14,"page":1,"limit":10}}
"""

/// `taskController.getTaskDetails`: a rescheduled day with two attempts and a decision.
private let dayList = """
{"data":[
 {"_id":"d-1","startDate":"2026-12-02T21:00:00.000Z","endDate":"2026-12-03T20:59:59.999Z","type":1,"status":5,
  "isApproved":0,"skipReason":null,"halfDayLeave":true,"rescheduledFromDate":"2026-12-01T21:00:00.000Z",
  "rescheduledFromSkipReason":1,"userType":5,"deadlineAt":"2026-12-03T17:00:00.000Z",
  "incompletePenaltyDecision":1,"incompletePenaltyAmount":"12.5","incompletePenaltyComments":"Late",
  "isIncompletePenaltyLocked":true,"isSalaryReleasedForTaskMonth":false,"hasTaskLinkedPenalty":true,
  "attempts":[
   {"attemptNumber":1,"status":3,"rescheduleReason":"Not done properly","rescheduledAt":"2026-12-02T08:00:00.000Z",
    "statusHistory":[{"status":1,"changedAt":"2026-12-01T06:00:00.000Z","documents":[]},
     {"status":3,"note":"Done","documents":["scheduled-task/a.jpg",""],"changedAt":"2026-12-01T12:00:00.000Z"}]},
   {"attemptNumber":2,"status":1,"statusHistory":[{"status":1,"changedAt":"2026-12-02T08:00:00.000Z"}]}],
  "task":{"_id":"t-1","title":"Lock the gate","type":1,"userType":5,"priority":2,"guardId":"g-1",
   "createdBy":{"_id":"u-1","name":"Owner"}},
  "guard":{"_id":"g-1","name":"Ali","email":"ali@x.com"},
  "schedule":{"_id":"s-1","fromDate":"2026-11-30T21:00:00.000Z","toDate":"2026-12-31T20:59:59.999Z"},
  "taskDocuments":[{"_id":"td-1","fileUrl":"document/plan.pdf"}],
  "scheduledTaskDocuments":[{"_id":"sd-1","fileUrl":"scheduled-task/a.jpg","createdAt":"2026-12-01T12:00:00.000Z"}]},
 {"_id":"d-2","status":9,"isApproved":7}
],"meta":{"total":2}}
"""

@Suite("Tasks: reading the task list")
struct TaskListRepositoryTests {
    @Test("the list sends the search, the filters, the on and off state as status, and waiting approval as 0")
    func listQuery() async throws {
        let (repository, transport) = try makeRepository(["/api/task/get-task": try Fixture.encrypted(taskList)])
        let query = TaskListQuery(
            search: "gate",
            employeeID: "g-1",
            siteID: "site-1",
            fromDate: "2026-12-01",
            toDate: "2026-12-31",
            kind: .weekly,
            workforce: .siteSupervisors,
            activity: .inactive,
            pendingApprovalOnly: true
        )

        let page = try await repository.tasks(query, page: 2, limit: 10)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "GET")
        #expect(request.queryItems == [
            "page": "2", "limit": "10", "search": "gate", "guardId": "g-1", "siteId": "site-1",
            "startDate": "2026-12-01", "endDate": "2026-12-31", "type": "2", "userType": "8", "status": "2",
            "pendingApproval": "0",
        ])
        #expect(page.total == 14)
        #expect(page.tasks.map(\.id) == ["t-1", "t-2"])
    }

    @Test("an empty list query sends the page only")
    func emptyQuery() async throws {
        let (repository, transport) = try makeRepository(["/api/task/get-task": try Fixture.encrypted(taskList)])

        _ = try await repository.tasks(TaskListQuery(search: ""), page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == ["page": "1", "limit": "10"])
    }

    @Test("a task reads its assignee, schedule, creator, files and weekdays")
    func decoding() async throws {
        let (repository, _) = try makeRepository(["/api/task/get-task": try Fixture.encrypted(taskList)])

        let tasks = try await repository.tasks(TaskListQuery(), page: 1, limit: 10).tasks

        let first = tasks[0]
        #expect(first.kind == .weekly)
        #expect(first.activity == .active)
        #expect(first.priority == .high)
        #expect(first.isForSiteSupervisor)
        #expect(first.workforce == .siteSupervisors)
        #expect(first.assigneeName == "Sami")
        #expect(first.assigneeID == "ss-1")
        #expect(first.assignee?.isActive == 1)
        #expect(first.creatorID == "u-1")
        #expect(first.creatorName == "Owner")
        #expect(first.daysOfWeek == [0, 3, 6])
        #expect(first.hasStartedDays == true)
        #expect(first.dayCount == 4)
        #expect(first.pendingApprovalCount == 2)
        #expect(first.schedule?.siteName == "Tower A")
        #expect(first.schedule?.isDeleted == 0)
        #expect(first.documents.first?.fileURL == "document/plan.pdf")
        #expect(first.documents.first?.fileSize == 120)

        let second = tasks[1]
        #expect(second.kind == .oneTime)
        #expect(second.activity == .inactive)
        #expect(!second.isForSiteSupervisor)
        #expect(second.assigneeID == "g-1")
        #expect(second.creatorID == "u-2")
        #expect(second.isCreated(by: "u-2"))
        #expect(!second.isManageable(by: "u-1"))
        #expect(TaskSummary().isManageable(by: "anyone"))
    }

    @Test("the export sends the filters with the site as siteManagementId, and returns the file")
    func export() async throws {
        let file = Data("xlsx".utf8)
        let (repository, transport) = try makeRepository([
            "/api/task/export-task-summary": HTTPResponse(statusCode: 200, body: file),
        ])
        let query = TaskListQuery(search: "gate", siteID: "site-1", kind: .daily, workforce: .employees, activity: .active)

        let data = try await repository.exportTasks(query, format: .pdf)

        #expect(data == file)
        #expect(try transport.onlyRequest().queryItems == [
            "search": "gate", "type": "1", "siteManagementId": "site-1", "userType": "5", "status": "1",
            "exportType": "2",
        ])
    }
}

@Suite("Tasks: reading the days of a task")
struct TaskDayRepositoryTests {
    @Test("the day list sends the task, the status, the approval and the dates")
    func dayQuery() async throws {
        let (repository, transport) = try makeRepository(["/api/task/get-task-details": try Fixture.encrypted(dayList)])
        let query = TaskDayQuery(taskID: "t-1", status: .status(.completed), approval: .approved, fromDate: "2026-12-01")

        _ = try await repository.taskDays(query, page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == [
            "page": "1", "limit": "10", "status": "3", "startDate": "2026-12-01", "taskId": "t-1", "isApproved": "1",
        ])
    }

    @Test("the incomplete filter is sent as the word the server reads")
    func incompleteQuery() async throws {
        let (repository, transport) = try makeRepository(["/api/task/get-task-details": try Fixture.encrypted(dayList)])

        _ = try await repository.taskDays(TaskDayQuery(taskID: "t-1", status: .incomplete), page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems["status"] == "incomplete")
    }

    @Test("a day reads its attempts, history, task, assignee, files and decision")
    func decoding() async throws {
        let (repository, _) = try makeRepository(["/api/task/get-task-details": try Fixture.encrypted(dayList)])

        let page = try await repository.taskDays(TaskDayQuery(taskID: "t-1"), page: 1, limit: 10)

        let day = page.days[0]
        #expect(day.status == .rescheduled)
        #expect(day.approval == .pending)
        #expect(day.kind == .daily)
        #expect(day.halfDayLeave == true)
        #expect(day.skip == nil)
        #expect(day.rescheduledFromSkipReason == 1)
        #expect(day.penaltyDecision == 1)
        #expect(day.penaltyAmount == 12.5)
        #expect(day.isPenaltyLocked == true)
        #expect(day.hasLinkedPenalty == true)
        #expect(day.attempts.count == 2)
        #expect(day.attempts[0].rescheduleReason == "Not done properly")
        #expect(day.attempts[0].history.map(\.status) == [1, 3])
        // An empty path is not a file.
        #expect(day.attempts[0].history[1].documents == ["scheduled-task/a.jpg"])
        #expect(day.task?.creatorID == "u-1")
        #expect(day.task?.isForSiteSupervisor == false)
        #expect(day.person?.name == "Ali")
        #expect(day.schedule?.id == "s-1")
        #expect(day.taskDocuments.map(\.id) == ["td-1"])
        #expect(day.dayDocuments.first?.createdAt != nil)

        // An unknown status reads as pending, an unknown approval as none.
        #expect(page.days[1].status == .pending)
        #expect(page.days[1].approval == nil)
    }

    @Test("the days' export sends the task alone")
    func export() async throws {
        let file = Data("pdf".utf8)
        let (repository, transport) = try makeRepository([
            "/api/task/export-scheduled-task-detail": HTTPResponse(statusCode: 200, body: file),
        ])

        let data = try await repository.exportTaskDays(taskID: "t-1", format: .excel)

        #expect(data == file)
        #expect(try transport.onlyRequest().queryItems == ["taskId": "t-1", "exportType": "1"])
    }

    @Test("the user's own days send the filters, waiting approval as isApproved 0")
    func assignedQuery() async throws {
        let (repository, transport) = try makeRepository(["/api/task/get-scheduled-task": try Fixture.encrypted(dayList)])
        let query = AssignedTaskQuery(kind: .oneTime, status: .inProgress, pendingApprovalOnly: true, toDate: "2026-12-31")

        let page = try await repository.assignedTaskDays(query, page: 1, limit: 10)

        #expect(page.days.count == 2)
        #expect(try transport.onlyRequest().queryItems == [
            "page": "1", "limit": "10", "status": "2", "endDate": "2026-12-31", "type": "3", "isApproved": "0",
        ])
    }

    @Test("one day is read by its id")
    func oneDay() async throws {
        let answer = #"{"message":"ok","data":{"_id":"d-1","status":2,"attempts":[]}}"#
        let (repository, transport) = try makeRepository(["/api/task/schedule-task-details": try Fixture.encrypted(answer)])

        let day = try await repository.taskDay(id: "d-1")

        #expect(day.id == "d-1")
        #expect(day.status == .inProgress)
        #expect(try transport.onlyRequest().queryItems == ["scheduledTaskId": "d-1"])
    }

    @Test("the schedules of an assignee are read with their labels; one without an id is dropped")
    func schedules() async throws {
        let answer = """
        {"data":[{"scheduleId":"s-1","label":"Tower A | 01-Dec-2026 → 31-Dec-2026","fromDate":"2026-11-30T21:00:00.000Z",
          "toDate":"2026-12-31T20:59:59.999Z","shift":{"startTime":"08:00","endTime":"16:00"}},{"label":"broken"}]}
        """
        let (repository, transport) = try makeRepository(["/api/task/active-schedules": try Fixture.encrypted(answer)])

        let schedules = try await repository.activeSchedules(assigneeID: "g-1")

        #expect(schedules.map(\.id) == ["s-1"])
        #expect(schedules[0].shiftStart == "08:00")
        #expect(try transport.onlyRequest().queryItems == ["guardId": "g-1"])
    }
}

@Suite("Tasks: what is sent")
struct TaskRequestBodyTests {
    @Test("a new daily task for a guard sends the schedule, the end date and no task id")
    func createDaily() async throws {
        let (repository, transport) = try makeRepository(["/api/task/task-add-update": try Fixture.encrypted(ok)])
        let draft = TaskDraft(
            title: "Lock the gate",
            description: "Lock it every evening",
            kind: .daily,
            workforce: .employees,
            assigneeID: "g-1",
            scheduleID: "s-1",
            priority: .high,
            startDate: "2026-12-02",
            endDate: "2026-12-10",
            daysOfWeek: [1],
            newDocuments: [TaskFileUpload(path: "document/a.jpg", name: "a.jpg", size: 10, type: "image/jpeg", thumbnail: "document/thumbnail/a.jpg")]
        )

        try await repository.saveTask(draft)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: request) == [
            "title": "Lock the gate",
            "description": "Lock it every evening",
            "startDate": "2026-12-02",
            "endDate": "2026-12-10",
            "type": 1,
            "userType": 5,
            "priority": 3,
            "guardId": "g-1",
            "scheduleId": "s-1",
            "taskDocument": [[
                "path": "document/a.jpg", "fileUrl": "document/a.jpg", "name": "a.jpg", "size": 10,
                "type": "image/jpeg", "thumbnail": "document/thumbnail/a.jpg",
            ]],
            "removeTaskDocument": [],
        ])
    }

    @Test("a change of a site supervisor's weekly task sends every member with the weekdays")
    func editWeekly() async throws {
        let (repository, transport) = try makeRepository(["/api/task/task-add-update": try Fixture.encrypted(ok)])
        let draft = TaskDraft(
            taskID: "t-1",
            title: "Lock the gate",
            description: "Lock it every evening",
            kind: .weekly,
            workforce: .siteSupervisors,
            assigneeID: "ss-1",
            scheduleID: "s-1",
            priority: .low,
            startDate: "2026-12-02",
            endDate: "2026-12-30",
            daysOfWeek: [5, 0],
            removedDocumentIDs: ["d-1"]
        )

        try await repository.saveTask(draft)

        #expect(try Fixture.decryptedBody(of: transport.onlyRequest()) == [
            "taskId": "t-1",
            "title": "Lock the gate",
            "description": "Lock it every evening",
            "startDate": "2026-12-02",
            "endDate": "2026-12-30",
            "type": 2,
            "userType": 8,
            "priority": 1,
            "siteSupervisorId": "ss-1",
            "scheduleId": "s-1",
            "daysOfWeek": [0, 5],
            "taskDocument": [],
            "removeTaskDocument": ["d-1"],
        ])
    }

    @Test("a one-time task sends no end date and no weekdays")
    func oneTime() {
        let draft = TaskDraft(
            title: "Check", description: "Check the cameras", kind: .oneTime, workforce: .employees,
            assigneeID: "g-1", scheduleID: nil, priority: .medium, startDate: "2026-12-02", endDate: "2026-12-05",
            daysOfWeek: [1]
        )
        guard case .object(let body) = draft.body else {
            Issue.record("The body is not an object.")
            return
        }
        #expect(body["endDate"] == nil)
        #expect(body["daysOfWeek"] == nil)
        #expect(body["scheduleId"] == nil)
    }

    @Test("deletions carry the id as _id")
    func deletions() async throws {
        let (repository, transport) = try makeRepository([
            "/api/task/delete-task": try Fixture.encrypted(ok),
            "/api/task/delete-scheduled-task": try Fixture.encrypted(ok),
        ])

        try await repository.deleteTask(id: "t-1")
        try await repository.deleteTaskDay(id: "d-1")

        let requests = transport.requests
        #expect(requests.map(\.httpMethod) == ["DELETE", "DELETE"])
        #expect(requests[0].queryItems == ["_id": "t-1"])
        #expect(requests[1].url?.path == "/api/task/delete-scheduled-task")
        #expect(requests[1].queryItems == ["_id": "d-1"])
    }

    @Test("approve, reschedule and cancel go to the same endpoint with their own members")
    func decisions() async throws {
        let (repository, transport) = try makeRepository(["/api/task/approve-scheduled-task": try Fixture.encrypted(ok)])

        try await repository.approveTaskDay(id: "d-1")
        try await repository.rescheduleTaskDay(id: "d-1", reason: "The guard was sick", date: "2026-12-05")
        try await repository.cancelSkippedTaskDay(id: "d-2")

        let bodies = try transport.requests.map { try Fixture.decryptedBody(of: $0) }
        #expect(transport.requests.allSatisfy { $0.httpMethod == "PUT" })
        #expect(bodies == [
            ["scheduledTaskId": "d-1", "isApproved": 1],
            ["scheduledTaskId": "d-1", "isApproved": 0, "rescheduleReason": "The guard was sick", "rescheduleDate": "2026-12-05"],
            ["scheduledTaskId": "d-2", "cancelSkipped": true],
        ])
    }

    @Test("an assignee's update sends the type, the status, the note and the files")
    func update() async throws {
        let (repository, transport) = try makeRepository(["/api/task/guard/update-task": try Fixture.encrypted(ok)])
        let update = TaskDayUpdate(
            dayID: "d-1",
            kind: .both,
            status: .completed,
            note: "Gate locked",
            files: [TaskFileUpload(path: "document/b.png", name: "b.png", size: 5, type: "image/png")]
        )

        try await repository.updateTaskDay(update)
        try await repository.updateTaskDay(TaskDayUpdate(dayID: "d-1", kind: .notesAndFiles, status: nil, note: nil, files: []))

        let requests = transport.requests
        #expect(requests.first?.httpMethod == "PUT")
        #expect(try Fixture.decryptedBody(of: requests[0]) == [
            "taskId": "d-1", "type": 3, "status": 3, "note": "Gate locked",
            "scheduleDocument": [["path": "document/b.png", "fileUrl": "document/b.png", "name": "b.png", "size": 5, "type": "image/png"]],
        ])
        #expect(try Fixture.decryptedBody(of: requests[1]) == ["taskId": "d-1", "type": 2])
    }

    @Test("a task penalty names the day, and a whole amount goes out as an integer")
    func penalty() async throws {
        let (repository, transport) = try makeRepository(["/api/penalties": try Fixture.encrypted(ok, status: 201)])

        try await repository.applyPenalty(TaskPenaltyDraft(
            dayID: "d-1", personID: "g-1", optionID: "o-1", amount: 5, comments: "Not done",
            latitude: 29.375, longitude: 47.98
        ))
        try await repository.applyPenalty(TaskPenaltyDraft(dayID: "d-1", personID: "g-1", optionID: "o-1", amount: 7.25, comments: "Again"))

        let requests = transport.requests
        #expect(requests.first?.httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: requests[0]) == [
            "guardId": "g-1", "comments": "Not done", "penaltyAmount": 5, "penaltyOptionId": "o-1",
            "scheduledTaskId": "d-1", "latitude": 29.375, "longitude": 47.98,
        ])
        #expect(try Fixture.decryptedBody(of: requests[1]) == [
            "guardId": "g-1", "comments": "Again", "penaltyAmount": 7.25, "penaltyOptionId": "o-1", "scheduledTaskId": "d-1",
        ])
    }

    @Test("the active penalty options are asked for with the permission flag and read in every language")
    func penaltyOptions() async throws {
        let answer = """
        {"data":[{"_id":"o-1","title":{"EN":"Late","ar":"تأخير"},"amount":"5","isActive":1,"isDefault":"true"},
         {"_id":"o-2","name":"Others","amount":null},{"title":{"en":"No id"}}]}
        """
        let (repository, transport) = try makeRepository(["/api/penalty-options/active": try Fixture.encrypted(answer)])

        let options = try await repository.activePenaltyOptions()

        #expect(try transport.onlyRequest().queryItems == ["isPermission": "true"])
        #expect(options.map(\.id) == ["o-1", "o-2"])
        #expect(options[0].displayName(languageCode: "ar") == "تأخير")
        #expect(options[0].displayName(languageCode: "hi") == "Late")
        #expect(options[0].pickerLabel(languageCode: "en") == "Late (5.00)")
        #expect(options[0].isDefault)
        #expect(options[1].pickerLabel(languageCode: "en") == "Others")
        #expect(PenaltyOption(id: "x").displayName(languageCode: "en") == "\u{2014}")
    }

    @Test("the site supervisors of a form are the whole active list")
    func siteSupervisors() async throws {
        let answer = #"{"data":[{"_id":"ss-1","name":"Sami","email":"sami@x.com"},{"name":"No id"}]}"#
        let (client, transport, _) = try Fixture.client(
            tokens: RepositoryFixture.tokens,
            handler: RepositoryFixture.server(["/api/site-supervisor/list": try Fixture.encrypted(answer)])
        )

        let people = try await LiveDirectoryRepository(client: client).siteSupervisors()

        #expect(people.map(\.label) == ["Sami (sami@x.com)"])
        #expect(try transport.onlyRequest().queryItems == ["page": "0", "limit": "10", "isActive": "1"])
    }
}

@Suite("Tasks: the task penalties")
struct TaskPenaltyRepositoryTests {
    @Test("the list sends the workforce, the decision, the dates and the search, and reads each decision")
    func list() async throws {
        let answer = """
        {"data":[{"_id":"d-1","startDate":"2026-11-30T21:00:00.000Z","incompletePenaltyDecision":1,
          "incompletePenaltyAmount":5,"incompletePenaltyComments":"Late","incompletePenaltyDecidedAt":"2026-12-01T08:00:00.000Z",
          "guard":{"_id":"g-1","name":"Ali"},"task":{"_id":"t-1","title":"Lock the gate"},"decidedBy":{"_id":"u-1","name":"Owner"}},
         {"incompletePenaltyDecision":2}],
         "meta":{"total":1}}
        """
        let (repository, transport) = try makeRepository(["/api/task/incomplete-task-penalties": try Fixture.encrypted(answer)])
        let query = TaskPenaltyQuery(workforce: .siteSupervisors, decision: .waived, fromDate: "2026-12-01", search: "gate")

        let page = try await repository.taskPenalties(query, page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == [
            "page": "1", "limit": "10", "decision": "2", "startDate": "2026-12-01", "search": "gate", "assigneeUserType": "8",
        ])
        #expect(page.records == [TaskPenaltyRecord(
            id: "d-1",
            startDate: HomeDate.parse("2026-11-30T21:00:00Z"),
            amount: 5,
            comments: "Late",
            decidedAt: HomeDate.parse("2026-12-01T08:00:00Z"),
            decision: 1,
            personName: "Ali",
            taskID: "t-1",
            taskTitle: "Lock the gate",
            decidedByName: "Owner"
        )])
    }

    @Test("a revoke names the day and the reason")
    func revoke() async throws {
        let (repository, transport) = try makeRepository(["/api/task/incomplete-task-penalties/revoke": try Fixture.encrypted(ok)])

        try await repository.revokeTaskPenalty(dayID: "d-1", reason: "Wrong day")

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: request) == ["scheduledTaskId": "d-1", "revokeReason": "Wrong day"])
    }
}

private enum HomeDate {
    static func parse(_ text: String) -> Date? {
        ISO8601DateFormatter().date(from: text)
    }
}
