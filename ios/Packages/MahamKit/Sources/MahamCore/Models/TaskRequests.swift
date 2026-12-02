import Foundation

/// Which tasks the task list asks for (`GET /task/get-task`, and its export).
public struct TaskListQuery: Sendable, Hashable {
    /// Lower-cased by the screen, as the Flutter list sends it.
    public var search: String?
    public var employeeID: String?
    public var siteID: String?
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?
    public var kind: TaskKind?
    public var workforce: Workforce?
    public var activity: TaskActivity?
    /// Only tasks with a completed day that waits for approval.
    public var pendingApprovalOnly: Bool

    public init(
        search: String? = nil,
        employeeID: String? = nil,
        siteID: String? = nil,
        fromDate: String? = nil,
        toDate: String? = nil,
        kind: TaskKind? = nil,
        workforce: Workforce? = nil,
        activity: TaskActivity? = nil,
        pendingApprovalOnly: Bool = false
    ) {
        self.search = search
        self.employeeID = employeeID
        self.siteID = siteID
        self.fromDate = fromDate
        self.toDate = toDate
        self.kind = kind
        self.workforce = workforce
        self.activity = activity
        self.pendingApprovalOnly = pendingApprovalOnly
    }

    /// The on and off filter goes out as `status`, the member the server reads; the
    /// Flutter app sends `isActive`, which the server ignores.
    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["page": page, "limit": limit]
        parameters.set("startDate", fromDate)
        parameters.set("endDate", toDate)
        if let search, !search.isEmpty {
            parameters.set("search", search)
        }
        parameters.set("siteId", siteID)
        parameters.set("status", activity?.rawValue)
        parameters.set("type", kind?.rawValue)
        parameters.set("guardId", employeeID)
        parameters.set("userType", workforce?.rawValue)
        parameters.set("pendingApproval", pendingApprovalOnly ? TaskApproval.pending.rawValue : nil)
        return parameters
    }

    /// The export takes the list's filters, with the site as `siteManagementId`.
    func exportParameters(format: AttendanceExportFormat) -> QueryParameters {
        var parameters = QueryParameters()
        if let search, !search.isEmpty {
            parameters.set("search", search)
        }
        parameters.set("type", kind?.rawValue)
        parameters.set("startDate", fromDate)
        parameters.set("endDate", toDate)
        parameters.set("siteManagementId", siteID)
        parameters.set("guardId", employeeID)
        parameters.set("userType", workforce?.rawValue)
        parameters.set("status", activity?.rawValue)
        parameters.set("pendingApproval", pendingApprovalOnly ? TaskApproval.pending.rawValue : nil)
        parameters.set("exportType", format.rawValue)
        return parameters
    }
}

/// Which of the user's own task days to list (`GET /task/get-scheduled-task`). A guard's
/// list has no filters; a site supervisor filters their own days on the task list.
public struct AssignedTaskQuery: Sendable, Hashable {
    public var kind: TaskKind?
    public var status: TaskDayStatus?
    /// Only completed days that wait for approval.
    public var pendingApprovalOnly: Bool
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?

    public init(
        kind: TaskKind? = nil,
        status: TaskDayStatus? = nil,
        pendingApprovalOnly: Bool = false,
        fromDate: String? = nil,
        toDate: String? = nil
    ) {
        self.kind = kind
        self.status = status
        self.pendingApprovalOnly = pendingApprovalOnly
        self.fromDate = fromDate
        self.toDate = toDate
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["page": page, "limit": limit]
        parameters.set("status", status?.rawValue)
        parameters.set("startDate", fromDate)
        parameters.set("endDate", toDate)
        parameters.set("type", kind?.rawValue)
        parameters.set("isApproved", pendingApprovalOnly ? TaskApproval.pending.rawValue : nil)
        return parameters
    }
}

/// The status filter of a task's days: one status, or the days whose deadline passed with
/// the work still open.
public enum TaskDayStatusFilter: Sendable, Hashable {
    case status(TaskDayStatus)
    case incomplete

    /// The server takes a status number, or the word `incomplete`.
    var queryValue: String {
        switch self {
        case .status(let status): return String(status.rawValue)
        case .incomplete: return "incomplete"
        }
    }
}

/// Which days of one task to list (`GET /task/get-task-details`).
public struct TaskDayQuery: Sendable, Hashable {
    public var taskID: String
    public var status: TaskDayStatusFilter?
    public var approval: TaskApproval?
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?

    public init(
        taskID: String,
        status: TaskDayStatusFilter? = nil,
        approval: TaskApproval? = nil,
        fromDate: String? = nil,
        toDate: String? = nil
    ) {
        self.taskID = taskID
        self.status = status
        self.approval = approval
        self.fromDate = fromDate
        self.toDate = toDate
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["page": page, "limit": limit]
        parameters.set("status", status?.queryValue)
        parameters.set("startDate", fromDate)
        parameters.set("endDate", toDate)
        parameters.set("taskId", taskID)
        parameters.set("isApproved", approval?.rawValue)
        return parameters
    }
}

/// A file stored for a task, as the task calls take it (Flutter `UploadFileResponse`).
public struct TaskFileUpload: Sendable, Hashable {
    /// The stored path.
    public var path: String
    public var name: String
    public var size: Int
    /// The media type, for example `image/jpeg`.
    public var type: String
    public var thumbnail: String?

    public init(path: String, name: String, size: Int, type: String, thumbnail: String? = nil) {
        self.path = path
        self.name = name
        self.size = size
        self.type = type
        self.thumbnail = thumbnail
    }

    var json: JSONValue {
        var object: [String: JSONValue] = [
            "path": .string(path),
            "fileUrl": .string(path),
            "name": .string(name),
            "size": .int(size),
            "type": .string(type),
        ]
        if let thumbnail {
            object["thumbnail"] = .string(thumbnail)
        }
        return .object(object)
    }
}

/// What the task form sends (`POST /task/task-add-update`): a new task without `taskID`,
/// a change of an existing one with it.
///
/// A change carries every member a new task does, as the web panel sends it: the server
/// compares the type, the assignee type and the assignee with the stored task, and asks
/// again for the schedule of a daily or weekly task and the weekdays of a weekly one.
public struct TaskDraft: Sendable, Hashable {
    public var taskID: String?
    public var title: String
    public var description: String
    public var kind: TaskKind
    public var workforce: Workforce
    public var assigneeID: String
    public var scheduleID: String?
    public var priority: TaskPriority
    /// `yyyy-MM-dd`.
    public var startDate: String
    /// `yyyy-MM-dd`; daily and weekly tasks only.
    public var endDate: String?
    /// 0 Sunday to 6 Saturday; weekly tasks only.
    public var daysOfWeek: [Int]
    public var newDocuments: [TaskFileUpload]
    /// Ids of the task's stored files to delete.
    public var removedDocumentIDs: [String]

    public init(
        taskID: String? = nil,
        title: String,
        description: String,
        kind: TaskKind,
        workforce: Workforce,
        assigneeID: String,
        scheduleID: String?,
        priority: TaskPriority,
        startDate: String,
        endDate: String?,
        daysOfWeek: [Int] = [],
        newDocuments: [TaskFileUpload] = [],
        removedDocumentIDs: [String] = []
    ) {
        self.taskID = taskID
        self.title = title
        self.description = description
        self.kind = kind
        self.workforce = workforce
        self.assigneeID = assigneeID
        self.scheduleID = scheduleID
        self.priority = priority
        self.startDate = startDate
        self.endDate = endDate
        self.daysOfWeek = daysOfWeek
        self.newDocuments = newDocuments
        self.removedDocumentIDs = removedDocumentIDs
    }

    var body: JSONValue {
        var object: [String: JSONValue] = [
            "title": .string(title),
            "description": .string(description),
            "startDate": .string(startDate),
            "type": .int(kind.rawValue),
            "userType": .int(workforce.rawValue),
            "priority": .int(priority.rawValue),
            "taskDocument": .array(newDocuments.map(\.json)),
            "removeTaskDocument": .array(removedDocumentIDs.map { JSONValue.string($0) }),
        ]
        if let taskID, !taskID.isEmpty {
            object["taskId"] = .string(taskID)
        }
        switch workforce {
        case .employees: object["guardId"] = .string(assigneeID)
        case .siteSupervisors: object["siteSupervisorId"] = .string(assigneeID)
        }
        if let scheduleID, !scheduleID.isEmpty {
            object["scheduleId"] = .string(scheduleID)
        }
        if kind != .oneTime, let endDate, !endDate.isEmpty {
            object["endDate"] = .string(endDate)
        }
        if kind == .weekly {
            object["daysOfWeek"] = .array(daysOfWeek.sorted().map { JSONValue.int($0) })
        }
        return .object(object)
    }
}

/// What an assignee's update of a day changes (`type` of `PUT /task/guard/update-task`).
public enum TaskDayUpdateKind: Int, Sendable, Hashable {
    case status = 1
    case notesAndFiles = 2
    case both = 3
}

/// An assignee's update of a day: a new status, a note, files, or all of them.
public struct TaskDayUpdate: Sendable, Hashable {
    public var dayID: String
    public var kind: TaskDayUpdateKind
    /// Sent unless only a note and files are added.
    public var status: TaskDayStatus?
    public var note: String?
    public var files: [TaskFileUpload]

    public init(dayID: String, kind: TaskDayUpdateKind, status: TaskDayStatus?, note: String?, files: [TaskFileUpload]) {
        self.dayID = dayID
        self.kind = kind
        self.status = status
        self.note = note
        self.files = files
    }

    var body: JSONValue {
        var object: [String: JSONValue] = [
            "taskId": .string(dayID),
            "type": .int(kind.rawValue),
        ]
        if let status {
            object["status"] = .int(status.rawValue)
        }
        if let note, !note.isEmpty {
            object["note"] = .string(note)
        }
        if !files.isEmpty {
            object["scheduleDocument"] = .array(files.map(\.json))
        }
        return .object(object)
    }
}

/// A penalty for a day that was not done (`POST /penalties` with `scheduledTaskId`). The
/// server stores it on the day, not among the penalties.
public struct TaskPenaltyDraft: Sendable, Hashable {
    public var dayID: String
    /// The guard the day belongs to.
    public var personID: String
    public var optionID: String
    public var amount: Double
    public var comments: String
    public var latitude: Double?
    public var longitude: Double?

    public init(
        dayID: String,
        personID: String,
        optionID: String,
        amount: Double,
        comments: String,
        latitude: Double? = nil,
        longitude: Double? = nil
    ) {
        self.dayID = dayID
        self.personID = personID
        self.optionID = optionID
        self.amount = amount
        self.comments = comments
        self.latitude = latitude
        self.longitude = longitude
    }

    var body: JSONValue {
        var object: [String: JSONValue] = [
            "guardId": .string(personID),
            "comments": .string(comments),
            "penaltyAmount": Self.number(amount),
            "penaltyOptionId": .string(optionID),
            "scheduledTaskId": .string(dayID),
        ]
        if let latitude {
            object["latitude"] = .double(latitude)
        }
        if let longitude {
            object["longitude"] = .double(longitude)
        }
        return .object(object)
    }

    /// A whole amount goes out as an integer, as the Flutter app parses "5" into one.
    static func number(_ value: Double) -> JSONValue {
        if let whole = Int(exactly: value) { return .int(whole) }
        return .double(value)
    }
}

/// Which task penalty decisions to list (`GET /task/incomplete-task-penalties`).
public struct TaskPenaltyQuery: Sendable, Hashable {
    /// Guards' decisions, or site supervisors'.
    public var workforce: Workforce
    public var decision: TaskPenaltyDecision?
    /// Calendar days of the decision, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?
    public var search: String?

    public init(
        workforce: Workforce = .employees,
        decision: TaskPenaltyDecision? = nil,
        fromDate: String? = nil,
        toDate: String? = nil,
        search: String? = nil
    ) {
        self.workforce = workforce
        self.decision = decision
        self.fromDate = fromDate
        self.toDate = toDate
        self.search = search
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["page": page, "limit": limit]
        parameters.set("decision", decision?.rawValue)
        parameters.set("startDate", fromDate)
        parameters.set("endDate", toDate)
        if let search, !search.isEmpty {
            parameters.set("search", search)
        }
        parameters.set("assigneeUserType", workforce.rawValue)
        return parameters
    }
}
