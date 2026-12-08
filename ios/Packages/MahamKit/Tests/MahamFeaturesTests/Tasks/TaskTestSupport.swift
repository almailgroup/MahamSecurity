import Foundation
import MahamCore
@testable import MahamFeatures

final class StubTaskRepository: TaskRepository, @unchecked Sendable {
    enum Call: Sendable, Equatable {
        case deleteTask(String)
        case deleteDay(String)
        case approve(String)
        case reschedule(String, reason: String, date: String)
        case cancelDay(String)
    }

    let taskQueries = Locked<[TaskListQuery]>([])
    let taskPages = Locked<[Int: Result<TaskPage, APIError>]>([:])
    let dayQueries = Locked<[TaskDayQuery]>([])
    let dayPages = Locked<[Int: Result<TaskDayPage, APIError>]>([:])
    let assignedQueries = Locked<[AssignedTaskQuery]>([])
    let assignedPages = Locked<[Int: Result<TaskDayPage, APIError>]>([:])
    let dayOutcome = Locked<Result<TaskDay, APIError>>(.failure(.noConnection))
    let dayReads = Locked<[String]>([])
    let schedulesOutcome = Locked<Result<[ActiveSchedule], APIError>>(.success([]))
    let scheduleRequests = Locked<[String]>([])
    let saved = Locked<[TaskDraft]>([])
    let saveOutcome = Locked<Result<Void, APIError>>(.success(()))
    let calls = Locked<[Call]>([])
    let callOutcome = Locked<Result<Void, APIError>>(.success(()))
    let updates = Locked<[TaskDayUpdate]>([])
    let updateOutcome = Locked<Result<Void, APIError>>(.success(()))
    let optionsOutcome = Locked<Result<[PenaltyOption], APIError>>(.success(TaskSample.options))
    let penalties = Locked<[TaskPenaltyDraft]>([])
    let penaltyOutcome = Locked<Result<Void, APIError>>(.success(()))
    let exports = Locked<[String]>([])

    func tasks(_ query: TaskListQuery, page: Int, limit: Int) async throws -> TaskPage {
        taskQueries.update { $0.append(query) }
        return try taskPages.get()[page]?.get() ?? TaskPage()
    }

    func exportTasks(_ query: TaskListQuery, format: AttendanceExportFormat) async throws -> Data {
        exports.update { $0.append("tasks-\(format.rawValue)") }
        return Data("file".utf8)
    }

    func taskDays(_ query: TaskDayQuery, page: Int, limit: Int) async throws -> TaskDayPage {
        dayQueries.update { $0.append(query) }
        return try dayPages.get()[page]?.get() ?? TaskDayPage()
    }

    func exportTaskDays(taskID: String, format: AttendanceExportFormat) async throws -> Data {
        exports.update { $0.append("days-\(taskID)-\(format.rawValue)") }
        return Data("file".utf8)
    }

    func assignedTaskDays(_ query: AssignedTaskQuery, page: Int, limit: Int) async throws -> TaskDayPage {
        assignedQueries.update { $0.append(query) }
        return try assignedPages.get()[page]?.get() ?? TaskDayPage()
    }

    func taskDay(id: String) async throws -> TaskDay {
        dayReads.update { $0.append(id) }
        return try dayOutcome.get().get()
    }

    func activeSchedules(assigneeID: String) async throws -> [ActiveSchedule] {
        scheduleRequests.update { $0.append(assigneeID) }
        return try schedulesOutcome.get().get()
    }

    func saveTask(_ draft: TaskDraft) async throws {
        saved.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func deleteTask(id: String) async throws {
        calls.update { $0.append(.deleteTask(id)) }
        try callOutcome.get().get()
    }

    func deleteTaskDay(id: String) async throws {
        calls.update { $0.append(.deleteDay(id)) }
        try callOutcome.get().get()
    }

    func approveTaskDay(id: String) async throws {
        calls.update { $0.append(.approve(id)) }
        try callOutcome.get().get()
    }

    func rescheduleTaskDay(id: String, reason: String, date: String) async throws {
        calls.update { $0.append(.reschedule(id, reason: reason, date: date)) }
        try callOutcome.get().get()
    }

    func cancelSkippedTaskDay(id: String) async throws {
        calls.update { $0.append(.cancelDay(id)) }
        try callOutcome.get().get()
    }

    func updateTaskDay(_ update: TaskDayUpdate) async throws {
        updates.update { $0.append(update) }
        try updateOutcome.get().get()
    }

    func activePenaltyOptions() async throws -> [PenaltyOption] {
        try optionsOutcome.get().get()
    }

    func applyPenalty(_ draft: TaskPenaltyDraft) async throws {
        penalties.update { $0.append(draft) }
        try penaltyOutcome.get().get()
    }

    let penaltyQueries = Locked<[TaskPenaltyQuery]>([])
    let penaltyPages = Locked<[Int: Result<TaskPenaltyPage, APIError>]>([:])
    let revokes = Locked<[String]>([])
    let revokeOutcome = Locked<Result<Void, APIError>>(.success(()))

    func taskPenalties(_ query: TaskPenaltyQuery, page: Int, limit: Int) async throws -> TaskPenaltyPage {
        penaltyQueries.update { $0.append(query) }
        return try penaltyPages.get()[page]?.get() ?? TaskPenaltyPage()
    }

    func revokeTaskPenalty(dayID: String, reason: String) async throws {
        revokes.update { $0.append("\(dayID): \(reason)") }
        try revokeOutcome.get().get()
    }
}

enum TaskSample {
    /// `TestTime`'s clock: 15 November 2023, 01:13 in Kuwait.
    static func date(_ text: String) -> Date {
        HomeSample.date(text)
    }

    static let options = [
        PenaltyOption(id: "o-1", title: LocalizedText(["en": "Late", "ar": "تأخير"]), amount: 5, isActive: 1),
        PenaltyOption(id: "o-2", title: LocalizedText(["en": "Others"]), isActive: 1),
    ]

    static func task(
        _ id: String = "t-1",
        kind: TaskKind = .daily,
        workforce: Workforce = .employees,
        creator: String? = "user-company",
        assigneeActive: Int? = 1,
        activity: TaskActivity? = .active,
        endDate: String = "2023-11-20T20:59:59Z",
        hasStarted: Bool? = false,
        pendingApprovals: Int? = 0
    ) -> TaskSummary {
        TaskSummary(
            id: id,
            title: "Lock the gate",
            description: "Lock the gate every evening",
            startDate: date("2023-11-14T21:00:00Z"),
            endDate: date(endDate),
            kind: kind,
            userType: workforce.rawValue,
            guardID: workforce == .employees ? "g-1" : nil,
            siteSupervisorID: workforce == .siteSupervisors ? "ss-1" : nil,
            scheduleID: "s-1",
            scheduleLabel: "Tower A | 15-11-2023 to 30-11-2023",
            schedule: TaskScheduleInfo(
                id: "s-1",
                isDeleted: 0,
                fromDate: date("2023-11-14T21:00:00Z"),
                toDate: date("2023-11-30T20:59:59Z"),
                siteName: "Tower A"
            ),
            creatorID: creator,
            creatorName: "Owner",
            assignee: TaskPerson(id: workforce == .employees ? "g-1" : "ss-1", name: "ali hassan", isActive: assigneeActive),
            documents: [TaskDocument(id: "doc-1", name: "plan.pdf", fileURL: "document/plan.pdf")],
            activity: activity,
            priority: .high,
            daysOfWeek: kind == .weekly ? [0, 3] : [],
            hasStartedDays: hasStarted,
            pendingApprovalCount: pendingApprovals
        )
    }

    static func day(
        _ id: String = "d-1",
        status: TaskDayStatus = .pending,
        approval: TaskApproval? = .pending,
        attempts: [TaskAttempt] = [],
        deadline: String? = "2023-11-15T13:00:00Z",
        skip: TaskSkipReason? = nil,
        task: TaskSummary = TaskSample.task(),
        penaltyDecision: Int? = nil
    ) -> TaskDay {
        TaskDay(
            id: id,
            attempts: attempts,
            startDate: date("2023-11-14T21:00:00Z"),
            endDate: date("2023-11-15T20:59:59Z"),
            createdAt: date("2023-11-14T21:00:00Z"),
            kind: task.kind,
            status: status,
            schedule: TaskDaySchedule(id: "s-1", fromDate: date("2023-11-14T21:00:00Z"), toDate: date("2023-11-30T20:59:59Z")),
            task: task,
            person: TaskPerson(id: "g-1", name: "Ali Hassan"),
            taskDocuments: [TaskDocument(id: "doc-1", name: "plan.pdf", fileURL: "document/plan.pdf")],
            approval: approval,
            penaltyDecision: penaltyDecision,
            deadlineAt: deadline.map(date),
            skipReason: skip?.rawValue,
            userType: task.userType
        )
    }

    static func page(_ tasks: [TaskSummary]) -> Result<TaskPage, APIError> {
        .success(TaskPage(tasks: tasks, total: tasks.count))
    }

    static func days(_ days: [TaskDay]) -> Result<TaskDayPage, APIError> {
        .success(TaskDayPage(days: days, total: days.count))
    }

    static func photo(_ name: String = "a.jpg", bytes: Int = 10) -> PickedFile {
        PickedFile(fileName: name, contentType: "image/jpeg", data: Data(repeating: 1, count: bytes))
    }
}

/// A signed-in session with the task screens' models and what they talk to.
@MainActor
struct TaskHarness {
    let menu: MenuHarness
    let tasks = StubTaskRepository()
    let directory = StubDirectoryRepository()
    let uploads = StubUploadRepository()
    let changes = TaskChangeLog()
    let files = StubExportFileStore()
    let time = TestTime()
    let location = FakeLocation()
    let addresses = FakeAddresses()

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        var user = HomeSample.user(accountType)
        user.createdAt = HomeSample.date("2023-01-01T00:00:00Z")
        menu = await MenuHarness(user: user, permissions: PermissionSet(permissions))
    }

    var session: SessionStore { menu.session }
    var navigation: NavigationState { menu.navigation }
    var pushed: [Route] { menu.pushed }

    func taskList(initialSite: SiteOption? = nil) -> TaskListModel {
        TaskListModel(
            session: session,
            navigation: navigation,
            messages: menu.messages,
            tasks: tasks,
            directory: directory,
            changes: changes,
            configuration: nil,
            initialSite: initialSite,
            files: files,
            timekeeper: time.running
        )
    }

    func assigned(remembersFilters: Bool = false) -> AssignedTasksModel {
        AssignedTasksModel(
            session: session,
            navigation: navigation,
            tasks: tasks,
            changes: changes,
            timekeeper: time.running,
            remembersFilters: remembersFilters
        )
    }

    func assignedDay(_ day: TaskDay, checkedIn: Bool = true) -> AssignedTaskDayModel {
        AssignedTaskDayModel(
            day: day,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            changes: changes,
            tasks: tasks,
            isCheckedIn: { checkedIn },
            timekeeper: time.running
        )
    }

    func update(_ day: TaskDay, completes: Bool = false) -> TaskDayUpdateModel {
        TaskDayUpdateModel(
            day: day,
            navigation: navigation,
            messages: menu.messages,
            tasks: tasks,
            uploads: uploads,
            changes: changes,
            completes: completes
        )
    }

    func form(_ arguments: TaskFormArguments) -> TaskFormModel {
        TaskFormModel(
            arguments: arguments,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            tasks: tasks,
            directory: directory,
            uploads: uploads,
            changes: changes,
            timekeeper: time.running
        )
    }

    func days(_ taskID: String = "t-1") -> TaskDaysModel {
        TaskDaysModel(
            taskID: taskID,
            session: session,
            navigation: navigation,
            messages: menu.messages,
            tasks: tasks,
            counts: menu.counts,
            changes: changes,
            files: files,
            timekeeper: time.running
        )
    }

    func penalty(_ request: TaskPenaltyRequest = TaskPenaltyRequest(dayID: "d-1", personID: "g-1", personName: "Ali")) -> TaskPenaltyFormModel {
        TaskPenaltyFormModel(request: request, session: session, tasks: tasks, location: location, addresses: addresses)
    }

    func taskPenalties() -> TaskPenaltiesModel {
        TaskPenaltiesModel(
            session: session,
            navigation: navigation,
            messages: menu.messages,
            tasks: tasks,
            counts: menu.counts,
            timekeeper: time.running
        )
    }

    var clock: CompanyClock { session.companyClock(now: { self.time.now }) }
}
