import Foundation
import Observation
import MahamCore

/// The task form (Flutter `AddTaskView`): a new task, a change of one, or a new task for
/// the assignee of a day ("Add task" under a day).
///
/// The fields follow the Flutter form: type, title, the assignee type (fixed by the tab
/// the form was opened from, and hidden for a site supervisor, who assigns employees
/// only), the assignee, the schedule (new tasks only; picked by itself when there is just
/// one), start and end dates, the weekdays of a weekly task, priority, description and up
/// to five files. A new task starts as a one-time task of medium priority from today. A
/// change sends every member a new task does, as the web panel does, because the server
/// checks them again.
@MainActor
@Observable
public final class TaskFormModel {
    /// The fields of the form, in the order of the screen.
    public enum Field: Sendable, Hashable, CaseIterable {
        case kind
        case title
        case assignee
        case schedule
        case startDate
        case endDate
        case weekdays
        case priority
        case description
    }

    public enum Mode: Sendable, Hashable {
        case add
        case edit
        /// A new task for the assignee of a day; the assignee cannot be changed.
        case extra
    }

    public static let titleRule = ExtraInputRule(minLength: 5, maxLength: 500, requiresLetter: true)
    public static let descriptionRule = ExtraInputRule(minLength: 10, maxLength: 500, requiresLetter: true)
    public static let descriptionLimit = 500
    public static let maxFiles = 5
    public static let fileRules = FilePickRules(extensions: FilePickRules.imagesAndPDF, maxCount: maxFiles, maxMegabytes: 30)
    /// A new task starts as a one-time task of medium priority from today; the server
    /// requires the type only, so these fill what the person would pick.
    public static let presetKind: TaskKind = .oneTime
    public static let presetPriority: TaskPriority = .medium

    public let mode: Mode
    /// Whose task it is: fixed for the whole form.
    public let workforce: Workforce

    public private(set) var kind: TaskKind?
    public private(set) var title: String
    public private(set) var description: String
    public private(set) var priority: TaskPriority?
    public private(set) var assigneeID: String?
    public private(set) var employees: [EmployeeOption] = []
    public private(set) var siteSupervisors: [SiteSupervisorOption] = []
    public private(set) var isLoadingAssignees = false
    public private(set) var schedules: [ActiveSchedule] = []
    public private(set) var isLoadingSchedules = false
    /// True once the schedules of the chosen assignee have been asked for.
    public private(set) var hasLoadedSchedules = false
    public private(set) var scheduleID: String?
    /// Calendar days at the start of the day, in the company's time zone.
    public private(set) var startDate: Date?
    public private(set) var endDate: Date?
    public private(set) var daysOfWeek: [Int]
    /// The task's files that are kept.
    public private(set) var storedDocuments: [TaskDocument]
    public private(set) var newFiles: [PickedFile] = []
    public private(set) var isSaving = false
    public private(set) var isTitleEdited = false
    public private(set) var isDescriptionEdited = false
    /// Set when moving the start date past the end date emptied the end date.
    public private(set) var isEndDateCleared = false
    public private(set) var check = FormCheck<Field>()

    @ObservationIgnored private let task: TaskSummary?
    @ObservationIgnored private let fallbackAssigneeName: String
    @ObservationIgnored private var removedDocumentIDs: [String] = []
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let tasks: any TaskRepository
    @ObservationIgnored private let directory: any DirectoryRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private let changes: TaskChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private var scheduleGeneration = 0

    public init(
        arguments: TaskFormArguments,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        tasks: any TaskRepository,
        directory: any DirectoryRepository,
        uploads: any UploadRepository,
        changes: TaskChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.tasks = tasks
        self.directory = directory
        self.uploads = uploads
        self.changes = changes
        self.timekeeper = timekeeper
        let clock = session.companyClock(now: timekeeper.now)
        let today = Prefill.today(clock)
        switch arguments {
        case .add(let workforce):
            mode = .add
            task = nil
            // A site supervisor assigns employees only.
            self.workforce = session.accountType == .siteSupervisor ? .employees : workforce
            // What most tasks are, so a new task asks only for what differs.
            kind = Self.presetKind
            priority = Self.presetPriority
            startDate = today
            title = ""
            description = ""
            daysOfWeek = []
            storedDocuments = []
            fallbackAssigneeName = ""
        case .edit(let task):
            mode = .edit
            self.task = task
            workforce = task.workforce
            kind = task.kind
            title = task.title ?? ""
            description = task.description ?? ""
            priority = task.priority ?? .medium
            assigneeID = task.assigneeID
            startDate = task.startDate.map { clock.calendar.startOfDay(for: $0) }
            endDate = task.endDate.map { clock.calendar.startOfDay(for: $0) }
            daysOfWeek = task.kind == .weekly ? task.daysOfWeek.sorted() : []
            storedDocuments = task.documents
            fallbackAssigneeName = task.assigneeName
        case .extra(let task, let person):
            mode = .extra
            self.task = task
            workforce = task.workforce
            kind = Self.presetKind
            priority = Self.presetPriority
            startDate = today
            title = ""
            description = ""
            assigneeID = task.assigneeID ?? person?.id
            daysOfWeek = []
            storedDocuments = []
            fallbackAssigneeName = person?.name ?? task.assigneeName
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    public var isEditing: Bool { mode == .edit }

    public var titleKey: LKey { isEditing ? .editTask : .addTask }

    public var saveTitle: LKey { isEditing ? .update : .create }

    /// Adding needs `task_main_add`, changing `task_main_update`.
    public var canUse: Bool {
        let key: PermissionKey = isEditing ? .taskMainUpdate : .taskMainAdd
        return session.access.allows(AccessRule.managers(.key(key)))
    }

    /// A site supervisor never sees the assignee type: it is always an employee.
    public var showsAssigneeType: Bool { session.accountType != .siteSupervisor }

    /// The type of a task cannot change once it exists.
    public var isKindLocked: Bool { isEditing }

    /// The assignee is chosen on a new task only.
    public var canChooseAssignee: Bool { mode == .add }

    // MARK: Loading

    /// Loads the people to assign, and for "Add task" under a day the assignee's schedules.
    public func start() async {
        guard canUse, !hasStarted else { return }
        hasStarted = true
        await loadAssignees()
        if mode == .extra, let assigneeID {
            await loadSchedules(for: assigneeID)
        }
    }

    private func loadAssignees() async {
        isLoadingAssignees = true
        defer { isLoadingAssignees = false }
        do {
            switch workforce {
            case .employees: employees = try await directory.employees()
            case .siteSupervisors: siteSupervisors = try await directory.siteSupervisors()
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    private func loadSchedules(for assigneeID: String) async {
        scheduleGeneration += 1
        let generation = scheduleGeneration
        isLoadingSchedules = true
        schedules = []
        scheduleID = nil
        hasLoadedSchedules = false
        defer {
            if generation == scheduleGeneration { isLoadingSchedules = false }
        }
        do {
            let found = try await tasks.activeSchedules(assigneeID: assigneeID)
            guard generation == scheduleGeneration else { return }
            schedules = found
            hasLoadedSchedules = true
            if found.count == 1 {
                scheduleID = found[0].id
            }
        } catch {
            guard generation == scheduleGeneration else { return }
            hasLoadedSchedules = true
            TaskErrors.report(error, to: messages)
        }
    }

    // MARK: Assignee

    /// The people the picker offers: active employees, or the active site supervisors.
    public var assigneeChoices: [TaskAssigneeChoice] {
        switch workforce {
        case .employees:
            return employees
                .filter { $0.isActiveEmployee || $0.id == assigneeID }
                .map { TaskAssigneeChoice(id: $0.id, label: $0.label) }
                .filter { !$0.label.isEmpty }
        case .siteSupervisors:
            return siteSupervisors
                .map { TaskAssigneeChoice(id: $0.id, label: $0.label) }
                .filter { !$0.label.isEmpty }
        }
    }

    /// "Name (email)" from the list, else the name the task or the day carries.
    public var assigneeLabel: String? {
        if let assigneeID, let choice = assigneeChoices.first(where: { $0.id == assigneeID }) {
            return choice.label
        }
        let name = fallbackAssigneeName.trimmingCharacters(in: .whitespacesAndNewlines)
        return name.isEmpty ? nil : name
    }

    /// Nobody to assign: the field says so instead of offering an empty list.
    public var hasNoAssignees: Bool {
        !isLoadingAssignees && assigneeChoices.isEmpty && assigneeLabel == nil
    }

    /// Choosing a person replaces the schedule with theirs.
    public func selectAssignee(id: String) async {
        guard canChooseAssignee, id != assigneeID, assigneeChoices.contains(where: { $0.id == id }) else { return }
        assigneeID = id
        await loadSchedules(for: id)
    }

    // MARK: Schedule

    /// New tasks are tied to one of the assignee's schedules.
    public var showsSchedule: Bool { mode != .edit && assigneeID != nil }

    public func selectSchedule(id: String) {
        guard schedules.contains(where: { $0.id == id }) else { return }
        scheduleID = id
    }

    public var selectedSchedule: ActiveSchedule? {
        schedules.first { $0.id == scheduleID }
    }

    // MARK: Type, title, priority, description

    public func selectKind(_ kind: TaskKind) {
        guard !isKindLocked else { return }
        self.kind = kind
        if kind == .oneTime {
            endDate = nil
            isEndDateCleared = false
        }
        if kind != .weekly {
            daysOfWeek = []
        }
    }

    public func setTitle(_ text: String) {
        guard text != title else { return }
        title = text
        isTitleEdited = true
    }

    public func setDescription(_ text: String) {
        let limited = String(text.prefix(Self.descriptionLimit))
        guard limited != description else { return }
        description = limited
        isDescriptionEdited = true
    }

    public func selectPriority(_ priority: TaskPriority) {
        self.priority = priority
    }

    private var titleFailure: ExtraInputFailure? {
        (isTitleEdited ? Self.titleRule : .untouched).failure(for: title)
    }

    private var descriptionFailure: ExtraInputFailure? {
        (isDescriptionEdited ? Self.descriptionRule : .untouched).failure(for: description)
    }

    public var titleError: DisplayText? {
        check.shows(failure(of: .title), early: isTitleEdited)
    }

    public var descriptionError: DisplayText? {
        check.shows(failure(of: .description), early: isDescriptionEdited)
    }

    /// The message under a choice once the button was tapped before it was made.
    public func error(for field: Field) -> DisplayText? {
        switch field {
        case .title: return titleError
        case .description: return descriptionError
        case .endDate: return endDateError
        case .weekdays: return weekdaysError
        case .kind, .assignee, .schedule, .startDate, .priority: return check.shows(failure(of: field))
        }
    }

    func failure(of field: Field) -> DisplayText? {
        switch field {
        case .kind: return kind == nil ? .key(.pleaseSelectTaskType) : nil
        case .title: return titleFailure.map { Self.message($0, rule: Self.titleRule) }
        case .assignee:
            guard (assigneeID ?? "").isEmpty else { return nil }
            return .key(workforce == .employees ? .penaltyPleaseSelectGuard : .pleaseSelectSiteSupervisor)
        case .schedule: return showsSchedule && scheduleID == nil ? .key(.selectSchedule) : nil
        case .startDate: return startDate == nil ? .key(.pleaseSelectDate) : nil
        case .endDate:
            guard needsEndDate else { return nil }
            if let startDate, let endDate, endDate < startDate { return .key(.endDateCannotBeEarlierThanStartDate) }
            return endDate == nil ? .key(.errorExtraInputRequired) : nil
        case .weekdays: return showsWeekdays && daysOfWeek.isEmpty ? .key(.taskSelectAtLeastOneDay) : nil
        case .priority: return priority == nil ? .key(.selectPriority) : nil
        case .description: return descriptionFailure.map { Self.message($0, rule: Self.descriptionRule) }
        }
    }

    static func message(_ failure: ExtraInputFailure, rule: ExtraInputRule) -> DisplayText {
        switch failure {
        case .required: return .key(.errorExtraInputRequired)
        case .tooShort: return .key(.minimumMinlengthCharactersRequired, [String(rule.minLength)])
        case .tooLong: return .key(.maximumMaxlengthCharactersOnlyAllowed, [String(rule.maxLength)])
        case .noLetter: return .key(.pleaseEnterAValidInput)
        }
    }

    // MARK: Dates

    /// Daily and weekly tasks run from a start to an end date.
    public var needsEndDate: Bool { kind == .daily || kind == .weekly }

    public var today: Date { clock.calendar.startOfDay(for: clock.now()) }

    /// The last day the pickers offer, as the Flutter pickers do.
    public var latestDate: Date {
        clock.calendar.date(from: DateComponents(year: 2100, month: 1, day: 1)) ?? today
    }

    /// A start date that has passed stays as it is on a change.
    public var isStartDateLocked: Bool {
        guard isEditing, let startDate else { return false }
        return startDate < today
    }

    public var startRange: ClosedRange<Date> { today...max(today, latestDate) }

    public var endRange: ClosedRange<Date> {
        let first = startDate ?? today
        return first...max(first, latestDate)
    }

    public func setStartDate(_ date: Date) {
        guard !isStartDateLocked else { return }
        let day = clock.calendar.startOfDay(for: min(max(date, startRange.lowerBound), startRange.upperBound))
        startDate = day
        if let endDate, day > endDate {
            self.endDate = nil
            isEndDateCleared = true
        }
    }

    public func setEndDate(_ date: Date) {
        guard needsEndDate, startDate != nil else { return }
        endDate = clock.calendar.startOfDay(for: min(max(date, endRange.lowerBound), endRange.upperBound))
        isEndDateCleared = false
    }

    /// Tells the user why the start date cannot be changed. `taskWord` is "task" in the
    /// app's language, as the message names it.
    public func explainLockedStartDate(taskWord: String) {
        messages.show(.key(.dateNotChangeText, [taskWord]), kind: .error)
    }

    /// The end date is chosen after the start date.
    public func explainMissingStartDate() {
        messages.show(.key(.pleaseSelectStartDateFirst), kind: .error)
    }

    /// An end before the start, or an end cleared by a later start, shows at once; an end
    /// never chosen once the button was tapped.
    public var endDateError: DisplayText? {
        check.shows(failure(of: .endDate), early: endDate != nil || isEndDateCleared)
    }

    public func dayText(_ date: Date?) -> String? {
        date.map { clock.dayText($0) }
    }

    // MARK: Weekdays

    public var showsWeekdays: Bool { kind == .weekly }

    public var hasAllWeekdays: Bool { daysOfWeek.count == TaskWeekday.all.count }

    public func toggleWeekday(_ day: Int) {
        guard TaskWeekday.all.contains(day) else { return }
        if let index = daysOfWeek.firstIndex(of: day) {
            daysOfWeek.remove(at: index)
        } else {
            daysOfWeek.append(day)
            daysOfWeek.sort()
        }
    }

    public func setAllWeekdays(_ isOn: Bool) {
        daysOfWeek = isOn ? TaskWeekday.all : []
    }

    public var weekdaysError: DisplayText? {
        failure(of: .weekdays)
    }

    // MARK: Files

    public var fileCount: Int { storedDocuments.count + newFiles.count }

    public var canAddFiles: Bool { fileCount < Self.maxFiles }

    public func addFilesRefusal() -> DisplayText? {
        canAddFiles ? nil : FilePickRules.countLimit(Self.maxFiles)
    }

    public func addFiles(_ picked: [PickedFile]) {
        let outcome = Self.fileRules.admit(picked, currentCount: fileCount)
        newFiles.append(contentsOf: outcome.accepted)
        if let message = outcome.messages.last {
            messages.show(message, kind: .error)
        }
    }

    public func removeNewFile(id: PickedFile.ID) {
        newFiles.removeAll { $0.id == id }
    }

    /// Removes a stored file from the form; it is deleted when the task is saved.
    public func removeStoredDocument(at index: Int) {
        guard storedDocuments.indices.contains(index) else { return }
        let document = storedDocuments.remove(at: index)
        if let id = document.id {
            removedDocumentIDs.append(id)
        }
    }

    // MARK: Saving

    /// Every required field is filled and passes its rule.
    public var canSave: Bool {
        isSaveAvailable && invalidFields.isEmpty
    }

    /// The button is tappable while the form may be sent at all. Unlike the Flutter form,
    /// which greys it, a tap on an unfinished form shows every missing field.
    public var isSaveAvailable: Bool {
        canUse && !isSaving
    }

    private var invalidFields: [Field] {
        Field.allCases.filter { (field: Field) in failure(of: field) != nil }
    }

    /// What the form would send now.
    var draft: TaskDraft? {
        guard let kind, let priority, let startDate, let assigneeID else { return nil }
        let end: String? = needsEndDate ? endDate.map { clock.dayText($0) } : nil
        return TaskDraft(
            taskID: isEditing ? task?.id : nil,
            title: title.trimmingCharacters(in: .whitespacesAndNewlines),
            description: description.trimmingCharacters(in: .whitespacesAndNewlines),
            kind: kind,
            workforce: workforce,
            assigneeID: assigneeID,
            scheduleID: isEditing ? task?.scheduleID : scheduleID,
            priority: priority,
            startDate: clock.dayText(startDate),
            endDate: end,
            daysOfWeek: kind == .weekly ? daysOfWeek : [],
            newDocuments: [],
            removedDocumentIDs: removedDocumentIDs
        )
    }

    /// Whether a change of a task changes anything. Unlike the Flutter form, a new
    /// priority or new weekdays count.
    var hasChanges: Bool {
        guard let task, isEditing else { return true }
        let changed = TaskFormModel.trimmed(task.title) != title.trimmingCharacters(in: .whitespacesAndNewlines)
            || TaskFormModel.trimmed(task.description) != description.trimmingCharacters(in: .whitespacesAndNewlines)
            || task.startDate.map { clock.dayText($0) } != startDate.map { clock.dayText($0) }
            || (needsEndDate && task.endDate.map { clock.dayText($0) } != endDate.map { clock.dayText($0) })
            || (task.priority ?? .medium) != priority
            || (kind == .weekly && task.daysOfWeek.sorted() != daysOfWeek)
        return changed || !newFiles.isEmpty || !removedDocumentIDs.isEmpty
    }

    private static func trimmed(_ text: String?) -> String {
        text?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
    }

    /// Uploads the new files and saves the task. A change that changes nothing closes the
    /// form as saved, as the Flutter form does.
    public func save() async {
        guard isSaveAvailable, check.attempt(invalidFields), var pending = draft else { return }
        guard hasChanges else {
            messages.showSuccess(.key(.taskUpdatedSuccessfully))
            navigation.pop()
            return
        }
        isSaving = true
        defer { isSaving = false }
        do {
            pending.newDocuments = try await TaskUploads.upload(newFiles, with: uploads)
            try await tasks.saveTask(pending)
            messages.showSuccess(.key(isEditing ? .taskUpdatedSuccessfully : .taskCreatedSuccessfully))
            changes.recordChange()
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}

/// One person the task form's picker offers.
public struct TaskAssigneeChoice: Sendable, Hashable, Identifiable {
    public let id: String
    /// "Name (email)".
    public let label: String
}
