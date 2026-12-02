import Foundation

/// Tasks and their days: the creator's lists and actions, the assignee's own days and
/// updates, and the penalty of a day that was not done.
public protocol TaskRepository: Sendable {
    /// `GET /task/get-task`: one page of tasks.
    func tasks(_ query: TaskListQuery, page: Int, limit: Int) async throws -> TaskPage

    /// `GET /task/export-task-summary`: the filtered tasks as a file.
    func exportTasks(_ query: TaskListQuery, format: AttendanceExportFormat) async throws -> Data

    /// `GET /task/get-task-details`: one page of the days of a task.
    func taskDays(_ query: TaskDayQuery, page: Int, limit: Int) async throws -> TaskDayPage

    /// `GET /task/export-scheduled-task-detail`: every day of a task as a file.
    func exportTaskDays(taskID: String, format: AttendanceExportFormat) async throws -> Data

    /// `GET /task/get-scheduled-task`: one page of the signed-in user's own days.
    func assignedTaskDays(_ query: AssignedTaskQuery, page: Int, limit: Int) async throws -> TaskDayPage

    /// `GET /task/schedule-task-details`: one of the user's own days, as it is now.
    func taskDay(id: String) async throws -> TaskDay

    /// `GET /task/active-schedules`: the schedules of a guard or a site supervisor that
    /// a new task can be tied to.
    func activeSchedules(assigneeID: String) async throws -> [ActiveSchedule]

    /// `POST /task/task-add-update`.
    func saveTask(_ draft: TaskDraft) async throws

    /// `DELETE /task/delete-task`: the task and every day of it.
    func deleteTask(id: String) async throws

    /// `DELETE /task/delete-scheduled-task`: one day.
    func deleteTaskDay(id: String) async throws

    /// `PUT /task/approve-scheduled-task`: accepts a completed day.
    func approveTaskDay(id: String) async throws

    /// `PUT /task/approve-scheduled-task` with a reason and a new date: starts a new
    /// attempt on that date.
    func rescheduleTaskDay(id: String, reason: String, date: String) async throws

    /// `PUT /task/approve-scheduled-task` with `cancelSkipped`: closes a day that fell on
    /// a leave, a holiday or a week off.
    func cancelSkippedTaskDay(id: String) async throws

    /// `PUT /task/guard/update-task`: the assignee's status, note and files.
    func updateTaskDay(_ update: TaskDayUpdate) async throws

    /// `GET /penalty-options/active?isPermission=true`.
    func activePenaltyOptions() async throws -> [PenaltyOption]

    /// `POST /penalties` for a day that was not done.
    func applyPenalty(_ draft: TaskPenaltyDraft) async throws

    /// `GET /task/incomplete-task-penalties`: one page of the decisions stored on days.
    func taskPenalties(_ query: TaskPenaltyQuery, page: Int, limit: Int) async throws -> TaskPenaltyPage

    /// `POST /task/incomplete-task-penalties/revoke`: takes an applied penalty back.
    func revokeTaskPenalty(dayID: String, reason: String) async throws
}

public struct LiveTaskRepository: TaskRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func tasks(_ query: TaskListQuery, page: Int, limit: Int) async throws -> TaskPage {
        let request = APIRequest.get("/task/get-task", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<TaskSummary>.self)
        return TaskPage(tasks: response.data.elements, total: response.total)
    }

    public func exportTasks(_ query: TaskListQuery, format: AttendanceExportFormat) async throws -> Data {
        let request = APIRequest.get("/task/export-task-summary", query: query.exportParameters(format: format))
        return try await client.data(for: request).body
    }

    public func taskDays(_ query: TaskDayQuery, page: Int, limit: Int) async throws -> TaskDayPage {
        let request = APIRequest.get("/task/get-task-details", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<TaskDay>.self)
        return TaskDayPage(days: response.data.elements, total: response.total)
    }

    public func exportTaskDays(taskID: String, format: AttendanceExportFormat) async throws -> Data {
        let request = APIRequest.get(
            "/task/export-scheduled-task-detail",
            query: ["taskId": taskID, "exportType": format.rawValue]
        )
        return try await client.data(for: request).body
    }

    public func assignedTaskDays(_ query: AssignedTaskQuery, page: Int, limit: Int) async throws -> TaskDayPage {
        let request = APIRequest.get("/task/get-scheduled-task", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<TaskDay>.self)
        return TaskDayPage(days: response.data.elements, total: response.total)
    }

    public func taskDay(id: String) async throws -> TaskDay {
        let request = APIRequest.get("/task/schedule-task-details", query: ["scheduledTaskId": id])
        return try await client.send(request, as: TaskDay.self).data
    }

    public func activeSchedules(assigneeID: String) async throws -> [ActiveSchedule] {
        let request = APIRequest.get("/task/active-schedules", query: ["guardId": assigneeID])
        return try await client.send(request, as: LossyList<ActiveSchedule>.self).data.elements
    }

    public func saveTask(_ draft: TaskDraft) async throws {
        try await client.perform(APIRequest(.post, "/task/task-add-update", body: .json(draft.body)))
    }

    public func deleteTask(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/task/delete-task", query: ["_id": id]))
    }

    public func deleteTaskDay(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/task/delete-scheduled-task", query: ["_id": id]))
    }

    public func approveTaskDay(id: String) async throws {
        let body: JSONValue = ["scheduledTaskId": .string(id), "isApproved": .int(TaskApproval.approved.rawValue)]
        try await client.perform(APIRequest(.put, "/task/approve-scheduled-task", body: .json(body)))
    }

    public func rescheduleTaskDay(id: String, reason: String, date: String) async throws {
        let body: JSONValue = [
            "scheduledTaskId": .string(id),
            "isApproved": .int(TaskApproval.pending.rawValue),
            "rescheduleReason": .string(reason),
            "rescheduleDate": .string(date),
        ]
        try await client.perform(APIRequest(.put, "/task/approve-scheduled-task", body: .json(body)))
    }

    public func cancelSkippedTaskDay(id: String) async throws {
        let body: JSONValue = ["scheduledTaskId": .string(id), "cancelSkipped": true]
        try await client.perform(APIRequest(.put, "/task/approve-scheduled-task", body: .json(body)))
    }

    public func updateTaskDay(_ update: TaskDayUpdate) async throws {
        try await client.perform(APIRequest(.put, "/task/guard/update-task", body: .json(update.body)))
    }

    public func activePenaltyOptions() async throws -> [PenaltyOption] {
        let request = APIRequest.get("/penalty-options/active", query: ["isPermission": "true"])
        return try await client.send(request, as: LossyList<PenaltyOption>.self).data.elements
    }

    public func applyPenalty(_ draft: TaskPenaltyDraft) async throws {
        try await client.perform(APIRequest(.post, "/penalties", body: .json(draft.body)))
    }

    public func taskPenalties(_ query: TaskPenaltyQuery, page: Int, limit: Int) async throws -> TaskPenaltyPage {
        let request = APIRequest.get("/task/incomplete-task-penalties", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<TaskPenaltyRecord>.self)
        return TaskPenaltyPage(records: response.data.elements, total: response.total)
    }

    public func revokeTaskPenalty(dayID: String, reason: String) async throws {
        let body: JSONValue = ["scheduledTaskId": .string(dayID), "revokeReason": .string(reason)]
        try await client.perform(APIRequest(.post, "/task/incomplete-task-penalties/revoke", body: .json(body)))
    }
}
