import Foundation

// Tasks: what the company or a site supervisor asks a guard or a site supervisor to do,
// and the "task days" the server makes of each task, one per working day. Names follow the
// Flutter models (`TaskResponseData`, `ScheduleTaskResponse`, `TaskAttemptModel`); the
// members are read as the task controller of the server writes them.

/// How often a task comes back (`type`).
public enum TaskKind: Int, Sendable, Hashable, CaseIterable {
    case daily = 1
    case weekly = 2
    case oneTime = 3
}

public enum TaskPriority: Int, Sendable, Hashable, CaseIterable {
    case low = 1
    case medium = 2
    case high = 3
    case urgent = 4
}

/// The state of a task day, and of each attempt at it (Flutter `TasksStatus`).
public enum TaskDayStatus: Int, Sendable, Hashable, CaseIterable {
    case pending = 1
    case inProgress = 2
    case completed = 3
    case canceled = 4
    case rescheduled = 5

    /// Nil stays nil; a number the app does not know reads as pending, as the Flutter
    /// model reads it.
    public init?(serverValue: Int?) {
        guard let serverValue else { return nil }
        self = TaskDayStatus(rawValue: serverValue) ?? .pending
    }

    /// Work that is still expected: pending, in progress, or moved to another day.
    public var isOpen: Bool {
        self == .pending || self == .inProgress || self == .rescheduled
    }
}

/// Whether the task's creator accepted a completed day (`isApproved`). The server knows
/// pending and approved only; rejected is kept because the Flutter app reads it.
public enum TaskApproval: Int, Sendable, Hashable, CaseIterable {
    case pending = 0
    case approved = 1
    case rejected = 2
}

/// Why a day was stored without work expected from the assignee (`skipReason`).
public enum TaskSkipReason: Int, Sendable, Hashable, CaseIterable {
    case leave = 1
    case holiday = 2
    case weekOff = 3
}

/// Whether a task is switched on (`status` of a task).
public enum TaskActivity: Int, Sendable, Hashable, CaseIterable {
    case active = 1
    case inactive = 2
}

/// What was decided about the penalty of a day that was not done
/// (`incompletePenaltyDecision`).
public enum TaskPenaltyDecision: Int, Sendable, Hashable, CaseIterable {
    case applied = 1
    case waived = 2
    case revoked = 3
}

/// The person a task or a day is assigned to, as far as the lists name them.
public struct TaskPerson: Sendable, Hashable, Decodable {
    public var id: String?
    public var name: String?
    public var email: String?
    public var mobile: String?
    /// 1 active, 2 inactive.
    public var isActive: Int?

    public init(id: String? = nil, name: String? = nil, email: String? = nil, mobile: String? = nil, isActive: Int? = nil) {
        self.id = id
        self.name = name
        self.email = email
        self.mobile = mobile
        self.isActive = isActive
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, email, mobile, isActive
    }

    public init(from decoder: any Decoder) throws {
        if let reference = try? FlexibleString(from: decoder).value {
            self.init(id: reference.isEmpty ? nil : reference)
            return
        }
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            id: container.lenientID(.id),
            name: container.lenientString(.name),
            email: container.lenientString(.email),
            mobile: container.lenientString(.mobile),
            isActive: container.lenientInt(.isActive)
        )
    }
}

/// A file attached to a task or to a day of it (a `documents` record).
public struct TaskDocument: Sendable, Hashable, Decodable {
    public var id: String?
    public var name: String?
    /// A path inside the media bucket, or for older records a complete address.
    public var fileURL: String?
    public var fileType: String?
    public var fileSize: Int?
    /// The path of the small copy of a picture or a video.
    public var thumbnail: String?
    public var createdAt: Date?

    public init(
        id: String? = nil,
        name: String? = nil,
        fileURL: String? = nil,
        fileType: String? = nil,
        fileSize: Int? = nil,
        thumbnail: String? = nil,
        createdAt: Date? = nil
    ) {
        self.id = id
        self.name = name
        self.fileURL = fileURL
        self.fileType = fileType
        self.fileSize = fileSize
        self.thumbnail = thumbnail
        self.createdAt = createdAt
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, fileUrl, path, fileType, fileSize, thumbnail, createdAt
    }

    public init(from decoder: any Decoder) throws {
        if let address = try? FlexibleString(from: decoder).value {
            self.init(fileURL: address)
            return
        }
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            id: container.lenientID(.id),
            name: container.lenientString(.name),
            fileURL: container.lenientString(.fileUrl) ?? container.lenientString(.path),
            fileType: container.lenientString(.fileType),
            fileSize: container.lenientInt(.fileSize),
            thumbnail: container.lenientString(.thumbnail),
            createdAt: container.lenientDate(.createdAt)
        )
    }
}

/// The schedule a task is tied to, as the task list joins it (`scheduleObj`).
public struct TaskScheduleInfo: Sendable, Hashable, Decodable {
    public var id: String?
    public var isDeleted: Int?
    public var isCancel: Int?
    public var fromDate: Date?
    public var toDate: Date?
    /// The schedule's site (`siteInfo.name`).
    public var siteName: String?

    public init(
        id: String? = nil,
        isDeleted: Int? = nil,
        isCancel: Int? = nil,
        fromDate: Date? = nil,
        toDate: Date? = nil,
        siteName: String? = nil
    ) {
        self.id = id
        self.isDeleted = isDeleted
        self.isCancel = isCancel
        self.fromDate = fromDate
        self.toDate = toDate
        self.siteName = siteName
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case isDeleted, isCancel, fromDate, toDate, siteInfo
    }

    private enum SiteKeys: String, CodingKey {
        case name
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        isDeleted = container.lenientInt(.isDeleted)
        isCancel = container.lenientInt(.isCancel)
        fromDate = container.lenientDate(.fromDate)
        toDate = container.lenientDate(.toDate)
        let site = try? container.nestedContainer(keyedBy: SiteKeys.self, forKey: .siteInfo)
        let name = site?.lenientString(.name)?.trimmingCharacters(in: .whitespacesAndNewlines)
        siteName = name?.isEmpty == false ? name : nil
    }
}

/// A task (`GET /task/get-task`, and the `task` joined to each day).
public struct TaskSummary: Sendable, Hashable, Decodable {
    public var id: String?
    public var title: String?
    public var description: String?
    public var startDate: Date?
    public var endDate: Date?
    public var kind: TaskKind?
    /// The account type of the assignee: 5 for a guard, 8 for a site supervisor.
    public var userType: Int?
    public var guardID: String?
    /// `siteSupervisorId`, or the site the older records name instead.
    public var siteSupervisorID: String?
    public var scheduleID: String?
    /// The server's own line for the schedule: "Site | 01-12-2026 to 31-12-2026".
    public var scheduleLabel: String?
    public var schedule: TaskScheduleInfo?
    public var creatorID: String?
    public var creatorName: String?
    /// `guard` for a guard's task, `siteSupervisor` for a site supervisor's.
    public var assignee: TaskPerson?
    /// A site the record names as its assignee (older records).
    public var site: TaskPerson?
    public var documents: [TaskDocument]
    /// Read by the Flutter card, which the server does not send; see `activity`.
    public var isActive: Int?
    /// Whether the task is switched on (`status`).
    public var activity: TaskActivity?
    public var priority: TaskPriority?
    /// 0 Sunday to 6 Saturday; weekly tasks only.
    public var daysOfWeek: [Int]
    /// True once a day of the task is in progress, completed or rescheduled.
    public var hasStartedDays: Bool?
    public var dayCount: Int?
    /// Completed days waiting for the creator's approval.
    public var pendingApprovalCount: Int?

    public init(
        id: String? = nil,
        title: String? = nil,
        description: String? = nil,
        startDate: Date? = nil,
        endDate: Date? = nil,
        kind: TaskKind? = nil,
        userType: Int? = nil,
        guardID: String? = nil,
        siteSupervisorID: String? = nil,
        scheduleID: String? = nil,
        scheduleLabel: String? = nil,
        schedule: TaskScheduleInfo? = nil,
        creatorID: String? = nil,
        creatorName: String? = nil,
        assignee: TaskPerson? = nil,
        site: TaskPerson? = nil,
        documents: [TaskDocument] = [],
        isActive: Int? = nil,
        activity: TaskActivity? = nil,
        priority: TaskPriority? = nil,
        daysOfWeek: [Int] = [],
        hasStartedDays: Bool? = nil,
        dayCount: Int? = nil,
        pendingApprovalCount: Int? = nil
    ) {
        self.id = id
        self.title = title
        self.description = description
        self.startDate = startDate
        self.endDate = endDate
        self.kind = kind
        self.userType = userType
        self.guardID = guardID
        self.siteSupervisorID = siteSupervisorID
        self.scheduleID = scheduleID
        self.scheduleLabel = scheduleLabel
        self.schedule = schedule
        self.creatorID = creatorID
        self.creatorName = creatorName
        self.assignee = assignee
        self.site = site
        self.documents = documents
        self.isActive = isActive
        self.activity = activity
        self.priority = priority
        self.daysOfWeek = daysOfWeek
        self.hasStartedDays = hasStartedDays
        self.dayCount = dayCount
        self.pendingApprovalCount = pendingApprovalCount
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case title, description, startDate, endDate, type, userType, guardId
        case siteSupervisorId, siteManagementId, siteId, scheduleId, scheduleLabel, scheduleObj, createdBy
        case assignee = "guard"
        case siteSupervisor, site, taskDocument, taskDocuments, isActive, status, priority, daysOfWeek
        case hasStartedScheduledTasks, scheduledTaskCount, pendingApprovalCount
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        title = container.lenientString(.title)
        description = container.lenientString(.description)
        startDate = container.lenientDate(.startDate)
        endDate = container.lenientDate(.endDate)
        kind = container.lenientInt(.type).flatMap(TaskKind.init(rawValue:))
        userType = container.lenientInt(.userType)
        guardID = container.lenientID(.guardId)
        siteSupervisorID = container.lenientID(.siteSupervisorId)
            ?? container.lenientID(.siteManagementId)
            ?? container.lenientID(.siteId)
        scheduleID = container.lenientID(.scheduleId)
        scheduleLabel = container.lenientString(.scheduleLabel)
        schedule = container.lenient(TaskScheduleInfo.self, .scheduleObj)
        let creator = container.lenient(TaskPerson.self, .createdBy)
        creatorID = creator?.id
        creatorName = creator?.name
        assignee = container.lenient(TaskPerson.self, .assignee) ?? container.lenient(TaskPerson.self, .siteSupervisor)
        site = container.lenient(TaskPerson.self, .site)
        documents = container.contains(.taskDocument)
            ? container.lenientList(of: TaskDocument.self, .taskDocument)
            : container.lenientList(of: TaskDocument.self, .taskDocuments)
        isActive = container.lenientInt(.isActive)
        activity = container.lenientInt(.status).flatMap(TaskActivity.init(rawValue:))
        priority = container.lenientInt(.priority).flatMap(TaskPriority.init(rawValue:))
        daysOfWeek = container.lenientList(of: FlexibleInt.self, .daysOfWeek).map(\.value)
        hasStartedDays = container.lenientBool(.hasStartedScheduledTasks)
        dayCount = container.lenientInt(.scheduledTaskCount)
        pendingApprovalCount = container.lenientInt(.pendingApprovalCount)
    }

    /// Whether the task is a site supervisor's rather than a guard's, read the way the
    /// Flutter model reads it.
    public var isForSiteSupervisor: Bool {
        if userType == Workforce.siteSupervisors.rawValue { return true }
        if userType == Workforce.employees.rawValue { return false }
        let hasSite = !(siteSupervisorID ?? "").isEmpty
        let hasGuard = !(guardID ?? "").isEmpty
        if hasSite && !hasGuard { return true }
        return site != nil
    }

    public var workforce: Workforce {
        isForSiteSupervisor ? .siteSupervisors : .employees
    }

    /// The assignee's name, or for an older site task the site's.
    public var assigneeName: String {
        if isForSiteSupervisor {
            return assignee?.name ?? site?.name ?? ""
        }
        return assignee?.name ?? ""
    }

    /// The id the task is assigned to.
    public var assigneeID: String? {
        isForSiteSupervisor ? (siteSupervisorID ?? assignee?.id) : (guardID ?? assignee?.id)
    }

    public func isCreated(by userID: String?) -> Bool {
        guard let userID, !userID.isEmpty, let creatorID, !creatorID.isEmpty else { return false }
        return creatorID == userID
    }

    /// The web panel's rule for editing and deleting: a task without a creator is open to
    /// the company, any other only to its creator.
    public func isManageable(by userID: String?) -> Bool {
        guard let creatorID, !creatorID.isEmpty else { return true }
        guard let userID, !userID.isEmpty else { return false }
        return creatorID == userID
    }
}

/// One page of tasks, with the size of the whole list.
public struct TaskPage: Sendable, Hashable {
    public var tasks: [TaskSummary]
    public var total: Int?

    public init(tasks: [TaskSummary] = [], total: Int? = nil) {
        self.tasks = tasks
        self.total = total
    }
}

/// One step of an attempt at a day (`attempts[].statusHistory[]`).
public struct TaskStatusChange: Sendable, Hashable, Decodable {
    public var status: Int?
    public var note: String?
    /// Paths of the files sent with the step.
    public var documents: [String]
    public var changedAt: Date?

    public init(status: Int? = nil, note: String? = nil, documents: [String] = [], changedAt: Date? = nil) {
        self.status = status
        self.note = note
        self.documents = documents
        self.changedAt = changedAt
    }

    private enum CodingKeys: String, CodingKey {
        case status, note, documents, changedAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        status = container.lenientInt(.status)
        note = container.lenientString(.note)
        documents = container.lenientList(of: FlexibleString.self, .documents).map(\.value).filter { !$0.isEmpty }
        changedAt = container.lenientDate(.changedAt)
    }
}

/// One attempt at a day. A reschedule ends an attempt and starts the next one.
public struct TaskAttempt: Sendable, Hashable, Decodable {
    public var number: Int?
    public var status: Int?
    public var history: [TaskStatusChange]
    public var startedAt: Date?
    public var completedAt: Date?
    public var rescheduleReason: String?
    public var rescheduledAt: Date?

    public init(
        number: Int? = nil,
        status: Int? = nil,
        history: [TaskStatusChange] = [],
        startedAt: Date? = nil,
        completedAt: Date? = nil,
        rescheduleReason: String? = nil,
        rescheduledAt: Date? = nil
    ) {
        self.number = number
        self.status = status
        self.history = history
        self.startedAt = startedAt
        self.completedAt = completedAt
        self.rescheduleReason = rescheduleReason
        self.rescheduledAt = rescheduledAt
    }

    private enum CodingKeys: String, CodingKey {
        case attemptNumber, status, statusHistory, startedAt, completedAt, rescheduleReason, rescheduledAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        number = container.lenientInt(.attemptNumber)
        status = container.lenientInt(.status)
        history = container.lenientList(of: TaskStatusChange.self, .statusHistory)
        startedAt = container.lenientDate(.startedAt)
        completedAt = container.lenientDate(.completedAt)
        rescheduleReason = container.lenientString(.rescheduleReason)
        rescheduledAt = container.lenientDate(.rescheduledAt)
    }
}

/// A note of an older day record, from before days kept attempts (`notes[]`).
public struct TaskNote: Sendable, Hashable, Decodable {
    public var id: String?
    public var text: String?
    public var addedAt: Date?
    /// The status the note was written for.
    public var type: Int?

    public init(id: String? = nil, text: String? = nil, addedAt: Date? = nil, type: Int? = nil) {
        self.id = id
        self.text = text
        self.addedAt = addedAt
        self.type = type
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case text, addedAt, type
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        text = container.lenientString(.text)
        addedAt = container.lenientDate(.addedAt)
        type = container.lenientInt(.type)
    }
}

/// The schedule a day belongs to, with the days it runs.
public struct TaskDaySchedule: Sendable, Hashable, Decodable {
    public var id: String?
    public var fromDate: Date?
    public var toDate: Date?

    public init(id: String? = nil, fromDate: Date? = nil, toDate: Date? = nil) {
        self.id = id
        self.fromDate = fromDate
        self.toDate = toDate
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case fromDate, toDate
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        fromDate = container.lenientDate(.fromDate)
        toDate = container.lenientDate(.toDate)
    }
}

/// One day of a task (`ScheduleTaskResponse`): from `GET /task/get-task-details` for the
/// creator, `GET /task/get-scheduled-task` and `GET /task/schedule-task-details` for the
/// assignee.
public struct TaskDay: Sendable, Hashable, Decodable {
    public var id: String?
    /// The note of an older record.
    public var note: String?
    public var notes: [TaskNote]
    public var attempts: [TaskAttempt]
    public var startDate: Date?
    public var endDate: Date?
    public var createdAt: Date?
    public var rescheduledReason: String?
    public var rescheduledAt: Date?
    public var kind: TaskKind?
    public var status: TaskDayStatus?
    public var schedule: TaskDaySchedule?
    public var task: TaskSummary?
    /// The assignee (`guard`, for either account type).
    public var person: TaskPerson?
    /// Files the assignee sent.
    public var dayDocuments: [TaskDocument]
    /// Files of the task itself.
    public var taskDocuments: [TaskDocument]
    public var approval: TaskApproval?
    public var approvedAt: Date?
    /// See `TaskPenaltyDecision`; kept as a number because the Flutter rules test it as one.
    public var penaltyDecision: Int?
    public var penaltyAmount: Double?
    public var penaltyComments: String?
    public var penaltyDecidedAt: Date?
    public var isPenaltyLocked: Bool?
    public var isSalaryReleased: Bool?
    public var hasLinkedPenalty: Bool?
    /// When the day stops counting as open work.
    public var deadlineAt: Date?
    /// See `TaskSkipReason`.
    public var skipReason: Int?
    public var halfDayLeave: Bool?
    public var rescheduledFromDate: Date?
    public var rescheduledFromSkipReason: Int?
    public var userType: Int?

    public init(
        id: String? = nil,
        note: String? = nil,
        notes: [TaskNote] = [],
        attempts: [TaskAttempt] = [],
        startDate: Date? = nil,
        endDate: Date? = nil,
        createdAt: Date? = nil,
        rescheduledReason: String? = nil,
        rescheduledAt: Date? = nil,
        kind: TaskKind? = nil,
        status: TaskDayStatus? = nil,
        schedule: TaskDaySchedule? = nil,
        task: TaskSummary? = nil,
        person: TaskPerson? = nil,
        dayDocuments: [TaskDocument] = [],
        taskDocuments: [TaskDocument] = [],
        approval: TaskApproval? = nil,
        approvedAt: Date? = nil,
        penaltyDecision: Int? = nil,
        penaltyAmount: Double? = nil,
        penaltyComments: String? = nil,
        penaltyDecidedAt: Date? = nil,
        isPenaltyLocked: Bool? = nil,
        isSalaryReleased: Bool? = nil,
        hasLinkedPenalty: Bool? = nil,
        deadlineAt: Date? = nil,
        skipReason: Int? = nil,
        halfDayLeave: Bool? = nil,
        rescheduledFromDate: Date? = nil,
        rescheduledFromSkipReason: Int? = nil,
        userType: Int? = nil
    ) {
        self.id = id
        self.note = note
        self.notes = notes
        self.attempts = attempts
        self.startDate = startDate
        self.endDate = endDate
        self.createdAt = createdAt
        self.rescheduledReason = rescheduledReason
        self.rescheduledAt = rescheduledAt
        self.kind = kind
        self.status = status
        self.schedule = schedule
        self.task = task
        self.person = person
        self.dayDocuments = dayDocuments
        self.taskDocuments = taskDocuments
        self.approval = approval
        self.approvedAt = approvedAt
        self.penaltyDecision = penaltyDecision
        self.penaltyAmount = penaltyAmount
        self.penaltyComments = penaltyComments
        self.penaltyDecidedAt = penaltyDecidedAt
        self.isPenaltyLocked = isPenaltyLocked
        self.isSalaryReleased = isSalaryReleased
        self.hasLinkedPenalty = hasLinkedPenalty
        self.deadlineAt = deadlineAt
        self.skipReason = skipReason
        self.halfDayLeave = halfDayLeave
        self.rescheduledFromDate = rescheduledFromDate
        self.rescheduledFromSkipReason = rescheduledFromSkipReason
        self.userType = userType
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case note, notes, attempts, startDate, endDate, createdAt, rescheduledReason, rescheduledAt
        case type, status, schedule, task
        case person = "guard"
        case scheduledTaskDocuments, taskDocuments, isApproved, approvedAt
        case incompletePenaltyDecision, incompletePenaltyAmount, incompletePenaltyComments, incompletePenaltyDecidedAt
        case isIncompletePenaltyLocked, isSalaryReleasedForTaskMonth, hasTaskLinkedPenalty
        case deadlineAt, skipReason, halfDayLeave, rescheduledFromDate, rescheduledFromSkipReason, userType
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        note = container.lenientString(.note)
        notes = container.lenientList(of: TaskNote.self, .notes)
        attempts = container.lenientList(of: TaskAttempt.self, .attempts)
        startDate = container.lenientDate(.startDate)
        endDate = container.lenientDate(.endDate)
        createdAt = container.lenientDate(.createdAt)
        rescheduledReason = container.lenientString(.rescheduledReason)
        rescheduledAt = container.lenientDate(.rescheduledAt)
        kind = container.lenientInt(.type).flatMap(TaskKind.init(rawValue:))
        status = TaskDayStatus(serverValue: container.lenientInt(.status))
        schedule = container.lenient(TaskDaySchedule.self, .schedule)
        task = container.lenient(TaskSummary.self, .task)
        person = container.lenient(TaskPerson.self, .person)
        dayDocuments = container.lenientList(of: TaskDocument.self, .scheduledTaskDocuments)
        taskDocuments = container.lenientList(of: TaskDocument.self, .taskDocuments)
        approval = container.lenientInt(.isApproved).flatMap(TaskApproval.init(rawValue:))
        approvedAt = container.lenientDate(.approvedAt)
        penaltyDecision = container.lenientInt(.incompletePenaltyDecision)
        penaltyAmount = container.lenientDouble(.incompletePenaltyAmount)
        penaltyComments = container.lenientString(.incompletePenaltyComments)
        penaltyDecidedAt = container.lenientDate(.incompletePenaltyDecidedAt)
        isPenaltyLocked = container.lenientBool(.isIncompletePenaltyLocked)
        isSalaryReleased = container.lenientBool(.isSalaryReleasedForTaskMonth)
        hasLinkedPenalty = container.lenientBool(.hasTaskLinkedPenalty)
        deadlineAt = container.lenientDate(.deadlineAt)
        skipReason = container.lenientInt(.skipReason)
        halfDayLeave = container.lenientBool(.halfDayLeave)
        rescheduledFromDate = container.lenientDate(.rescheduledFromDate)
        rescheduledFromSkipReason = container.lenientInt(.rescheduledFromSkipReason)
        userType = container.lenientInt(.userType)
    }

    /// The reason the day holds no work, when it is one the app knows.
    public var skip: TaskSkipReason? {
        skipReason.flatMap(TaskSkipReason.init(rawValue:))
    }
}

/// One page of task days, with the size of the whole list.
public struct TaskDayPage: Sendable, Hashable {
    public var days: [TaskDay]
    public var total: Int?

    public init(days: [TaskDay] = [], total: Int? = nil) {
        self.days = days
        self.total = total
    }
}

/// A schedule of the assignee that a new task can be tied to (`GET /task/active-schedules`).
public struct ActiveSchedule: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    /// The server's line: "Site | 01-Dec-2026 → 31-Dec-2026", in the request's language.
    public var label: String?
    public var fromDate: Date?
    public var toDate: Date?
    public var shiftStart: String?
    public var shiftEnd: String?

    public init(
        id: String,
        label: String? = nil,
        fromDate: Date? = nil,
        toDate: Date? = nil,
        shiftStart: String? = nil,
        shiftEnd: String? = nil
    ) {
        self.id = id
        self.label = label
        self.fromDate = fromDate
        self.toDate = toDate
        self.shiftStart = shiftStart
        self.shiftEnd = shiftEnd
    }

    private enum CodingKeys: String, CodingKey {
        case scheduleId, label, fromDate, toDate, shift
    }

    private enum ShiftKeys: String, CodingKey {
        case startTime, endTime
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.scheduleId) else {
            throw DecodingError.dataCorruptedError(
                forKey: .scheduleId, in: container, debugDescription: "A schedule needs an id."
            )
        }
        self.id = id
        label = container.lenientString(.label)
        fromDate = container.lenientDate(.fromDate)
        toDate = container.lenientDate(.toDate)
        let shift = try? container.nestedContainer(keyedBy: ShiftKeys.self, forKey: .shift)
        shiftStart = shift?.lenientString(.startTime)
        shiftEnd = shift?.lenientString(.endTime)
    }
}

/// A reason a penalty can be given for, from the company's catalogue
/// (`GET /penalty-options/active`).
public struct PenaltyOption: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    public var title: LocalizedText
    public var name: String?
    /// The preset amount; nil when the option has none.
    public var amount: Double?
    public var isActive: Int?
    public var isDefault: Bool

    public init(
        id: String,
        title: LocalizedText = LocalizedText(),
        name: String? = nil,
        amount: Double? = nil,
        isActive: Int? = nil,
        isDefault: Bool = false
    ) {
        self.id = id
        self.title = title
        self.name = name
        self.amount = amount
        self.isActive = isActive
        self.isDefault = isDefault
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case otherID = "id"
        case title, name, amount, isActive, isDefault
        case snakeDefault = "is_default"
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) ?? container.lenientID(.otherID) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "An option needs an id.")
        }
        self.id = id
        title = container.lenient(LocalizedText.self, .title) ?? LocalizedText()
        name = container.lenientString(.name)
        amount = container.lenientDouble(.amount)
        isActive = container.lenientInt(.isActive)
        isDefault = container.lenientBool(.isDefault) ?? container.lenientBool(.snakeDefault) ?? false
    }

    /// The option's name in one language, else in English, else in any language, else
    /// its plain name, else a dash.
    public func displayName(languageCode: String) -> String {
        let text = title.text(for: languageCode).trimmingCharacters(in: .whitespacesAndNewlines)
        if !text.isEmpty { return text }
        let plain = name?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return plain.isEmpty ? "\u{2014}" : plain
    }

    /// The preset amount with two decimals, as it fills the amount field.
    public var formattedAmount: String? {
        amount.map { String(format: "%.2f", locale: Locale(identifier: "en_US_POSIX"), $0) }
    }

    /// "Late arrival (5.00)", or the name alone without a preset amount.
    public func pickerLabel(languageCode: String) -> String {
        let name = displayName(languageCode: languageCode)
        guard let formattedAmount else { return name }
        return "\(name) (\(formattedAmount))"
    }
}

/// A decision about the penalty of a day that was not done, as the "Task Penalties" list
/// shows it (`GET /task/incomplete-task-penalties`). Its id is the day's.
public struct TaskPenaltyRecord: Sendable, Hashable, Decodable {
    public var id: String
    public var startDate: Date?
    public var endDate: Date?
    public var status: Int?
    public var createdAt: Date?
    public var amount: Double?
    public var comments: String?
    public var decidedAt: Date?
    /// See `TaskPenaltyDecision`.
    public var decision: Int?
    public var personName: String?
    public var taskID: String?
    public var taskTitle: String?
    public var decidedByName: String?

    public init(
        id: String,
        startDate: Date? = nil,
        endDate: Date? = nil,
        status: Int? = nil,
        createdAt: Date? = nil,
        amount: Double? = nil,
        comments: String? = nil,
        decidedAt: Date? = nil,
        decision: Int? = nil,
        personName: String? = nil,
        taskID: String? = nil,
        taskTitle: String? = nil,
        decidedByName: String? = nil
    ) {
        self.id = id
        self.startDate = startDate
        self.endDate = endDate
        self.status = status
        self.createdAt = createdAt
        self.amount = amount
        self.comments = comments
        self.decidedAt = decidedAt
        self.decision = decision
        self.personName = personName
        self.taskID = taskID
        self.taskTitle = taskTitle
        self.decidedByName = decidedByName
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case startDate, endDate, status, createdAt
        case incompletePenaltyAmount, incompletePenaltyComments, incompletePenaltyDecidedAt, incompletePenaltyDecision
        case person = "guard"
        case task, decidedBy
    }

    private struct Named: Decodable {
        let id: String?
        let name: String?
        let title: String?

        private enum CodingKeys: String, CodingKey {
            case id = "_id"
            case name, title
        }

        init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            id = container.lenientID(.id)
            name = container.lenientString(.name)
            title = container.lenientString(.title)
        }
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A decision needs its day's id.")
        }
        self.id = id
        startDate = container.lenientDate(.startDate)
        endDate = container.lenientDate(.endDate)
        status = container.lenientInt(.status)
        createdAt = container.lenientDate(.createdAt)
        amount = container.lenientDouble(.incompletePenaltyAmount)
        comments = container.lenientString(.incompletePenaltyComments)
        decidedAt = container.lenientDate(.incompletePenaltyDecidedAt)
        decision = container.lenientInt(.incompletePenaltyDecision)
        personName = container.lenient(Named.self, .person)?.name
        let task = container.lenient(Named.self, .task)
        taskID = task?.id
        taskTitle = task?.title
        decidedByName = container.lenient(Named.self, .decidedBy)?.name
    }
}

/// One page of task penalty decisions.
public struct TaskPenaltyPage: Sendable, Hashable {
    public var records: [TaskPenaltyRecord]
    public var total: Int?

    public init(records: [TaskPenaltyRecord] = [], total: Int? = nil) {
        self.records = records
        self.total = total
    }
}
