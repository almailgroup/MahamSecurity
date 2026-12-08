import Foundation
import Observation
import MahamCore

/// One person the leave form's picker offers.
public struct LeavePersonChoice: Sendable, Hashable, Identifiable {
    public let id: String
    /// "Name (email)", with the end of the id when two people would read the same.
    public let label: String
}

/// The look of a leave type in the type sheet, after the Flutter tile's colours.
public enum LeaveTypeStyle: Sendable, Hashable {
    case unpaid
    case paid
    case compOff
    case floater
    case other

    init(paidType: Int?) {
        switch paidType {
        case 0?, 2?: self = .unpaid
        case 1?: self = .paid
        case 3?: self = .compOff
        case 4?: self = .floater
        default: self = .other
        }
    }

    public var tint: TaskTint {
        switch self {
        case .unpaid: return .hex(LeaveColors.grey)
        case .paid: return .hex(LeaveColors.paid)
        case .compOff: return .hex(LeaveColors.compOff)
        case .floater: return .hex(LeaveColors.floater)
        case .other: return .brand
        }
    }
}

/// One leave type in the type sheet, with the person's balance of it.
public struct LeaveTypeChoice: Sendable, Hashable, Identifiable {
    public let id: String
    public let name: String
    /// The category's name, for the types whose number is a leave category.
    public let category: LKey?
    public let style: LeaveTypeStyle
    /// Shown with "∞" and without the consumed and quota figures.
    public let isUnlimited: Bool
    public let remaining: String
    public let consumed: String
    public let quota: String
}

/// The line under the leave type field.
public enum LeaveBalanceHint: Sendable, Hashable {
    /// "Available: 4.5 days".
    case remaining(String)
    /// "Available: ∞".
    case unlimited
    /// The person has no balance for the type: "Available: 12 days (Paid Leave)".
    case perYear(String, category: LKey?)
}

/// The parts of the leave form that can keep it from being sent, in the order of the
/// screen.
public enum LeaveFormField: Sendable, Hashable, CaseIterable {
    case person
    case dates
    case leaveType
    case durations
    case note
    case document
}

/// Applying for leave or changing one (Flutter `ApplyLeaveScreen`, `LeaveForm` and
/// `LeaveCubit`).
///
/// A guard, and a site supervisor for themselves, apply for their own leave: every field
/// is open, also when editing. The company applies for an employee or a site supervisor,
/// a site supervisor for an employee of their sites; editing such a leave changes the leave
/// type only.
///
/// The form loads the person's balances and the leave types of their policy, their week
/// offs and join date, the company's holidays, and for a site supervisor applying for an
/// employee that employee's schedules at the supervisor's sites.
@MainActor
@Observable
public final class LeaveFormModel {
    /// "Note to approver" once typed in.
    public static let noteRule = ExtraInputRule(minLength: 2, maxLength: 300, requiresLetter: true)
    public static let noteLimit = 300
    public static let maxFiles = 6
    public static let fileRules = FilePickRules(extensions: FilePickRules.imagesAndPDF, maxCount: maxFiles, maxMegabytes: 30)

    public let isEditing: Bool
    /// The signed-in guard or site supervisor applies for themselves.
    public let isOwnLeave: Bool
    /// Whose leave it is when someone applies on behalf.
    public private(set) var workforce: Workforce
    public private(set) var personID: String?
    public private(set) var employees: [EmployeeOption] = []
    public private(set) var siteSupervisors: [SiteSupervisorOption] = []
    public private(set) var isLoadingPeople = false
    /// 0 Sunday to 6 Saturday.
    public private(set) var weekOffDays: [Int]
    public private(set) var joinDay: Date?
    public private(set) var holidays: [Holiday] = []
    /// Nil until the person's balances have been read.
    public private(set) var balances: LeaveBalances?
    public private(set) var leaveTypes: [LeaveTypeOption] = []
    public private(set) var isLoadingLeaveTypes = false
    public private(set) var leaveTypeID: String?
    /// The leave type was emptied by a change of person, which the field reports.
    public private(set) var isLeaveTypeCleared = false
    public private(set) var startDate: Date?
    public private(set) var endDate: Date?
    /// "Custom": a duration per day instead of full days.
    public private(set) var isCustom = false
    public private(set) var durations: [Date: LeaveDuration] = [:]
    public private(set) var note: String
    public private(set) var isNoteEdited = false
    /// The leave's files that are kept.
    public private(set) var storedDocuments: [TaskDocument]
    public private(set) var newFiles: [PickedFile] = []
    public private(set) var schedules: [LeaveScheduleWindow] = []
    /// True once the employee's schedules have been asked for.
    public private(set) var hasLoadedSchedules = false
    public private(set) var isSaving = false
    public private(set) var check = FormCheck<LeaveFormField>()

    @ObservationIgnored private let record: LeaveRecord?
    @ObservationIgnored private var removedDocumentIDs: [String] = []
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let leaves: any LeaveRepository
    @ObservationIgnored private let directory: any DirectoryRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private let changes: LeaveChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var hasStarted = false
    /// Raised with every change of person; answers for an earlier one are dropped.
    @ObservationIgnored private var subjectGeneration = 0

    public init(
        arguments: LeaveFormArguments,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        leaves: any LeaveRepository,
        directory: any DirectoryRepository,
        uploads: any UploadRepository,
        changes: LeaveChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.leaves = leaves
        self.directory = directory
        self.uploads = uploads
        self.changes = changes
        self.timekeeper = timekeeper
        let clock = session.companyClock(now: timekeeper.now)
        let accountType = session.accountType
        let ownDetails = session.user?.guardDetails
        switch arguments {
        case .applyOwn:
            isEditing = false
            isOwnLeave = accountType == .guard || accountType == .siteSupervisor
            record = nil
            workforce = accountType == .siteSupervisor ? .siteSupervisors : .employees
            note = ""
            storedDocuments = []
        case .applyOnBehalf(let subject):
            isEditing = false
            isOwnLeave = accountType == .guard
            record = nil
            // A site supervisor applies for employees only.
            workforce = accountType == .siteSupervisor ? .employees : subject
            note = ""
            storedDocuments = []
        case .edit(let leave, let subject):
            isEditing = true
            let viewer = LeaveViewer(accountType: accountType, userID: session.user?.id, access: session.access)
            isOwnLeave = accountType == .guard || LeaveRules.isOwnSiteSupervisorLeave(leave, viewer: viewer)
            record = leave
            if let type = leave.person?.userType, let known = Workforce(rawValue: type) {
                workforce = known
            } else {
                workforce = subject
            }
            personID = leave.person?.id
            note = leave.reason ?? ""
            storedDocuments = leave.documents
            leaveTypeID = leave.leaveTypeID
            let calendar = clock.calendar
            let days = leave.days.compactMap { (day: LeaveDay) -> (Date, LeaveDuration)? in
                guard let date = day.date else { return nil }
                return (calendar.startOfDay(for: date), day.duration ?? .fullDay)
            }
            durations = Dictionary(days, uniquingKeysWith: { _, last in last })
            startDate = days.first?.0
            endDate = days.last?.0
            isCustom = days.contains { $0.1 != .fullDay }
        }
        if isOwnLeave {
            weekOffDays = ownDetails?.weekOffDays ?? []
            joinDay = ownDetails?.joinDate.map { clock.calendar.startOfDay(for: $0) }
        } else {
            weekOffDays = []
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    private var planner: LeavePlanner {
        LeavePlanner(clock: clock, weekOffDays: weekOffDays, holidays: holidays)
    }

    private var accountType: AccountType { session.accountType }

    // MARK: Who sees what

    public var titleKey: LKey { isEditing ? .editLeave : .applyLeave }

    public var saveTitle: LKey { isEditing ? .update : .apply }

    /// A staff member needs `leave_add` to create a leave and `leave_update` to change one:
    /// the server asks for `leave_update` whenever the leave's id is sent.
    public var canUse: Bool {
        let key: PermissionKey = isEditing ? .leaveUpdate : .leaveAdd
        return session.access.allows(AccessRule(accountTypes: AccessRule.everyone.accountTypes, requirement: .key(key)))
    }

    /// A change of someone else's leave changes the leave type only.
    public var isReadOnly: Bool {
        isEditing && !isOwnLeave
    }

    /// The company chooses between an employee and a site supervisor.
    public var showsWorkforceChoice: Bool {
        !isOwnLeave && (accountType == .company || accountType == .companyRole)
    }

    public var showsPersonField: Bool { !isOwnLeave }

    /// The person is chosen on a new leave only.
    public var canChoosePerson: Bool { !isOwnLeave && !isEditing }

    /// The person the leave is for is a site supervisor.
    private var subjectIsSiteSupervisor: Bool {
        isOwnLeave ? accountType == .siteSupervisor : workforce == .siteSupervisors
    }

    private var hasSubject: Bool {
        isOwnLeave || (personID.map { !$0.isEmpty } ?? false)
    }

    /// The person's id for the balances and the leave types.
    private var subjectID: String? {
        isOwnLeave ? session.user?.id : personID
    }

    // MARK: Loading

    /// Loads the holidays and, for one's own leave or a change, the person's leave
    /// context; on behalf, the people to choose from.
    public func start() async {
        guard canUse, !hasStarted else { return }
        hasStarted = true
        async let holidayList: Void = loadHolidays()
        if isOwnLeave {
            if let id = subjectID {
                subjectGeneration += 1
                await loadLeaveTypes(subjectID: id, policyHint: session.user?.guardDetails?.leavePolicyID, assigneeID: nil, generation: subjectGeneration)
            }
        } else {
            await loadPeople()
            if isEditing, let personID {
                await loadSubjectContext(personID)
            }
        }
        await holidayList
    }

    /// A missing holiday list does not stop anyone applying.
    private func loadHolidays() async {
        if let found = try? await leaves.holidays() {
            holidays = found
        }
    }

    /// The company loads both lists; a site supervisor the employees only.
    private func loadPeople() async {
        isLoadingPeople = true
        defer { isLoadingPeople = false }
        do {
            employees = try await directory.employees()
        } catch {
            LeaveErrors.report(error, to: messages)
        }
        guard showsWorkforceChoice else { return }
        do {
            siteSupervisors = try await leaves.siteSupervisors()
        } catch {
            LeaveErrors.report(error, to: messages)
        }
    }

    /// The person's week offs, join date, balances and leave types, and for a site
    /// supervisor applying for an employee that employee's schedules.
    private func loadSubjectContext(_ id: String) async {
        subjectGeneration += 1
        let generation = subjectGeneration
        isLoadingLeaveTypes = true
        var policyHint: String?
        do {
            let profile = workforce == .siteSupervisors
                ? try await leaves.siteSupervisorProfile(id: id)
                : try await leaves.employeeProfile(id: id)
            guard generation == subjectGeneration else { return }
            weekOffDays = profile.weekOffDays
            setJoinDay(profile.joinDate)
            policyHint = profile.leavePolicyID
            refreshDurationsAfterWeekOffChange()
        } catch {
            guard generation == subjectGeneration else { return }
            LeaveErrors.report(error, to: messages)
        }
        await loadLeaveTypes(subjectID: id, policyHint: policyHint, assigneeID: id, generation: generation)
        if checksSchedules {
            await loadSchedules(for: id, generation: generation)
        }
    }

    /// The balances, then the policy's leave types. The server keeps the types on the
    /// person's assignment when it is told whose leave it is.
    private func loadLeaveTypes(subjectID: String, policyHint: String?, assigneeID: String?, generation: Int) async {
        isLoadingLeaveTypes = true
        defer {
            if generation == subjectGeneration { isLoadingLeaveTypes = false }
        }
        do {
            let answer = try await leaves.balances(personID: subjectID)
            guard generation == subjectGeneration else { return }
            balances = answer
            leaveTypes = answer.hasAssignment ? answer.leaveTypes : []
            if !answer.weekOffDays.isEmpty {
                weekOffDays = answer.weekOffDays
                refreshDurationsAfterWeekOffChange()
            }
            if let policy = LeaveText.trimmed(answer.policyID ?? policyHint) {
                let types = try await leaves.leaveTypes(policyID: policy, assigneeID: assigneeID)
                guard generation == subjectGeneration else { return }
                leaveTypes = types
            }
            matchEditedLeaveType()
            chooseOnlyLeaveType()
        } catch {
            guard generation == subjectGeneration else { return }
            LeaveErrors.report(error, to: messages)
        }
    }

    /// A site supervisor applying for an employee: every working day must lie inside one of
    /// the employee's schedules at the supervisor's sites.
    public var checksSchedules: Bool {
        accountType == .siteSupervisor && !isOwnLeave && !isEditing
    }

    private func loadSchedules(for id: String, generation: Int) async {
        schedules = []
        hasLoadedSchedules = false
        let found = (try? await leaves.employeeSchedules(employeeID: id)) ?? []
        guard generation == subjectGeneration else { return }
        // A failed read counts as no schedule, as in the Flutter form.
        schedules = found
        hasLoadedSchedules = true
    }

    /// A change keeps its leave type: the stored id first, then the name, the code, and a
    /// category that has one type only.
    private func matchEditedLeaveType() {
        guard isEditing, let record, leaveTypeID == record.leaveTypeID else { return }
        if let id = record.leaveTypeID, leaveTypes.contains(where: { $0.id == id }) { return }
        let match = Self.matchingType(for: record, in: leaveTypes)
        if let match {
            leaveTypeID = match.id
        }
    }

    /// A new leave whose person has one leave type takes it; a change keeps its own type.
    private func chooseOnlyLeaveType() {
        guard !isEditing, leaveTypeID == nil, let only = OnlyChoice.pick(leaveTypes, current: nil) else { return }
        leaveTypeID = only.id
    }

    static func matchingType(for record: LeaveRecord, in types: [LeaveTypeOption]) -> LeaveTypeOption? {
        if let id = LeaveText.trimmed(record.leaveTypeID), let byID = types.first(where: { $0.id == id }) {
            return byID
        }
        if let name = LeaveText.trimmed(record.leaveName),
           let byName = types.first(where: { $0.name.trimmingCharacters(in: .whitespacesAndNewlines) == name }) {
            return byName
        }
        if let code = LeaveText.trimmed(record.leaveCode),
           let byCode = types.first(where: { $0.code.trimmingCharacters(in: .whitespacesAndNewlines) == code }) {
            return byCode
        }
        let sameCategory = types.filter { $0.paidType != nil && $0.paidType == record.category?.rawValue }
        return sameCategory.count == 1 ? sameCategory[0] : nil
    }

    // MARK: Person

    /// Switching between employee and site supervisor empties everything chosen for the
    /// previous person.
    public func selectWorkforce(_ workforce: Workforce) {
        guard showsWorkforceChoice, !isEditing, workforce != self.workforce else { return }
        self.workforce = workforce
        subjectGeneration += 1
        personID = nil
        leaveTypeID = nil
        isLeaveTypeCleared = false
        leaveTypes = []
        balances = nil
        isLoadingLeaveTypes = false
        weekOffDays = []
        joinDay = nil
        startDate = nil
        endDate = nil
        durations = [:]
        isCustom = false
        schedules = []
        hasLoadedSchedules = false
    }

    /// The people the picker offers: active employees, or the active site supervisors.
    public var personChoices: [LeavePersonChoice] {
        switch workforce {
        case .employees:
            let shown = employees.filter { $0.isActiveEmployee || $0.id == personID }
            return Self.labelled(shown.map { ($0.id, $0.label) })
        case .siteSupervisors:
            return Self.labelled(siteSupervisors.map { ($0.id, $0.label) })
        }
    }

    /// Two people with the same name and email get the end of their id, as in the Flutter
    /// picker.
    static func labelled(_ people: [(id: String, label: String)]) -> [LeavePersonChoice] {
        let counts = Dictionary(people.map { ($0.label, 1) }, uniquingKeysWith: +)
        return people.compactMap { (person: (id: String, label: String)) -> LeavePersonChoice? in
            guard !person.label.isEmpty else { return nil }
            guard (counts[person.label] ?? 0) > 1, !person.id.isEmpty else {
                return LeavePersonChoice(id: person.id, label: person.label)
            }
            return LeavePersonChoice(id: person.id, label: "\(person.label) · \(person.id.suffix(6))")
        }
    }

    /// The chosen person's label, or the name the leave carries.
    public var personLabel: String? {
        if let personID, let choice = personChoices.first(where: { $0.id == personID }) {
            return choice.label
        }
        return LeaveText.trimmed(record?.person?.name)
    }

    /// Nobody to choose: the field says so instead of offering an empty list.
    public var hasNoPeople: Bool {
        canChoosePerson && !isLoadingPeople && personChoices.isEmpty
    }

    /// Choosing a person empties the leave type and loads their leave context.
    public func selectPerson(id: String) async {
        guard canChoosePerson, id != personID, personChoices.contains(where: { $0.id == id }) else { return }
        personID = id
        leaveTypeID = nil
        isLeaveTypeCleared = true
        leaveTypes = []
        balances = nil
        schedules = []
        hasLoadedSchedules = false
        await loadSubjectContext(id)
    }

    // MARK: Leave type

    public var selectedType: LeaveTypeOption? {
        guard let leaveTypeID else { return nil }
        return leaveTypes.first { $0.id == leaveTypeID }
    }

    /// The field's text: the chosen type, or on a change the leave's own type until the
    /// types have loaded.
    public var leaveTypeLabel: DisplayText? {
        if let selectedType { return .verbatim(selectedType.name) }
        if let record, leaveTypeID != nil, leaveTypeID == record.leaveTypeID {
            return LeaveText.typeName(of: record)
        }
        return nil
    }

    public var leaveTypeChoices: [LeaveTypeChoice] {
        leaveTypes.map { (type: LeaveTypeOption) -> LeaveTypeChoice in
            let balance = balances?.balance(forType: type.id)
            let quota = balance?.allocatedDays ?? type.daysPerYear ?? 0
            let consumed = balance == nil ? 0 : (balance?.takenDays ?? 0)
            let remaining = balance == nil ? (type.daysPerYear ?? 0) : (balance?.remainingDays ?? 0)
            return LeaveTypeChoice(
                id: type.id,
                name: type.name,
                category: type.paidType.flatMap(LeaveCategory.init(rawValue:))?.title,
                style: LeaveTypeStyle(paidType: type.paidType),
                isUnlimited: type.paidType == LeaveCategory.unpaid.rawValue,
                remaining: LeaveText.days(remaining),
                consumed: LeaveText.days(consumed),
                quota: LeaveText.days(quota)
            )
        }
    }

    /// One leave type on offer, chosen: the field reads as fixed text, with the balance
    /// still under it.
    public var isLeaveTypeFixed: Bool {
        OnlyChoice.isFixed(leaveTypes.map(\.id), chosen: leaveTypeID)
    }

    public func selectLeaveType(id: String) {
        guard leaveTypes.contains(where: { $0.id == id }) else { return }
        leaveTypeID = id
        isLeaveTypeCleared = false
    }

    /// The type sheet cannot open while the types load, or when the person has no balance
    /// at all.
    public var canChooseLeaveType: Bool {
        !isLoadingLeaveTypes && !(isZeroBalance && (balances?.balances.isEmpty ?? true))
    }

    public var leaveTypePlaceholder: LKey {
        isZeroBalance && (balances?.balances.isEmpty ?? true) ? .zeroLeaveBalance : .selectLeaveType
    }

    /// Shown once a new person cleared the type, or once the button was tapped. A zero
    /// balance has a line of its own under the field.
    public var leaveTypeError: DisplayText? {
        guard !isZeroBalance else { return nil }
        return check.shows(failure(of: .leaveType), early: isLeaveTypeCleared && leaveTypeID == nil)
    }

    public var balanceHint: LeaveBalanceHint? {
        guard !isLoadingLeaveTypes, let type = selectedType else { return nil }
        if let balance = balances?.balance(forType: type.id) {
            return .remaining(LeaveText.days(balance.remainingDays ?? 0))
        }
        if type.paidType == LeaveCategory.unpaid.rawValue { return .unlimited }
        return .perYear(LeaveText.days(type.daysPerYear ?? 0), category: type.paidType.flatMap(LeaveCategory.init(rawValue:))?.title)
    }

    /// No leave type has days left (Flutter `hasZeroLeaveBalance`). A change is never
    /// blocked by it.
    public var isZeroBalance: Bool {
        guard !isEditing, !isLoadingLeaveTypes, hasSubject, let balances else { return false }
        guard !balances.balances.isEmpty else { return true }
        let best = balances.balances.map(\.remaining).max() ?? 0
        return max(best, 0) <= 0
    }

    /// "No leave policy is assigned": the person has a balance but no leave type to apply
    /// for. A site supervisor's leave does not show it.
    public var showsNoPolicyNotice: Bool {
        !isLoadingLeaveTypes && leaveTypes.isEmpty && balances != nil && hasSubject && !isZeroBalance
            && !subjectIsSiteSupervisor
    }

    private var hasNoPolicy: Bool { hasSubject && leaveTypes.isEmpty }

    // MARK: Dates and durations

    /// The days the pickers offer.
    public var dateWindow: ClosedRange<Date> {
        planner.window(onBehalf: !isOwnLeave, joinDay: joinDay)
    }

    public var endWindow: ClosedRange<Date> {
        let window = dateWindow
        let first = startDate.map { min(max($0, window.lowerBound), window.upperBound) } ?? window.lowerBound
        return first...window.upperBound
    }

    /// Choosing the first day also chooses it as the last when that would come earlier.
    /// A new range starts with full days, as the Flutter range picker does.
    public func setStartDate(_ date: Date) {
        guard !isReadOnly else { return }
        let window = dateWindow
        let day = planner.day(min(max(date, window.lowerBound), window.upperBound))
        startDate = day
        if let endDate, endDate >= day {
            self.endDate = endDate
        } else {
            endDate = day
        }
        resetToFullDays()
    }

    public func setEndDate(_ date: Date) {
        guard !isReadOnly, startDate != nil else { return }
        let window = endWindow
        endDate = planner.day(min(max(date, window.lowerBound), window.upperBound))
        resetToFullDays()
    }

    /// "Full Day" or "Custom". Full day gives every working day a full day again.
    public func setCustom(_ isOn: Bool) {
        guard !isReadOnly, startDate != nil, endDate != nil else { return }
        if !isOn {
            resetToFullDays()
        }
        isCustom = isOn
    }

    public func setDuration(_ duration: LeaveDuration, for day: Date) {
        guard isCustom, !isReadOnly else { return }
        durations[planner.day(day)] = duration
    }

    private func resetToFullDays() {
        isCustom = false
        guard let startDate, let endDate else {
            durations = [:]
            return
        }
        let working = planner.workingDays(from: startDate, through: endDate)
        durations = Dictionary(working.map { ($0, LeaveDuration.fullDay) }, uniquingKeysWith: { first, _ in first })
    }

    /// New week offs change which days count. A change keeps the leave's own days.
    private func refreshDurationsAfterWeekOffChange() {
        guard !isEditing, let startDate, let endDate else { return }
        let working = planner.workingDays(from: startDate, through: endDate)
        if isCustom {
            let kept = working.map { ($0, durations[$0] ?? .fullDay) }
            durations = Dictionary(kept, uniquingKeysWith: { first, _ in first })
        } else {
            durations = Dictionary(working.map { ($0, LeaveDuration.fullDay) }, uniquingKeysWith: { first, _ in first })
        }
    }

    /// A join date after the chosen first day empties the dates.
    private func setJoinDay(_ date: Date?) {
        joinDay = date.map { planner.day($0) }
        guard let joinDay, let startDate, startDate < joinDay else { return }
        self.startDate = nil
        endDate = nil
        durations = [:]
        isCustom = false
    }

    public func dayText(_ date: Date?) -> String? {
        date.map { clock.text($0, pattern: "dd MMM") }
    }

    /// The days the leave counts: a half day is 0.5.
    public var requestedDays: Double {
        durations.values.reduce(0) { $0 + $1.dayCount }
    }

    public var requestedDayCount: LeaveDayCount {
        LeaveDayCount(requestedDays)
    }

    /// The working days with their durations and the days off between them, for the
    /// custom durations.
    public var rangeEntries: [LeaveRangeEntry] {
        guard let startDate, let endDate else { return [] }
        return planner.entries(from: startDate, through: endDate)
    }

    /// The days-off notices of the range, shown under "Full Day".
    public var nonWorkingSpans: [LeaveNonWorkingSpan] {
        rangeEntries.compactMap { (entry: LeaveRangeEntry) -> LeaveNonWorkingSpan? in
            if case .nonWorking(let span) = entry { return span }
            return nil
        }
    }

    public func duration(on day: Date) -> LeaveDuration? {
        durations[planner.day(day)]
    }

    /// Nothing counts because every day of the range is a week off.
    public var showsNonWorkingDaysNote: Bool {
        guard requestedDays == 0, let startDate, let endDate else { return false }
        return planner.hasOnlyWeekOffs(from: startDate, through: endDate)
    }

    // MARK: Rules

    /// Guards and site supervisors, also when applying for an employee, must give the
    /// leave type's advance notice; the company need not.
    private var enforcesNotice: Bool {
        accountType == .guard || accountType == .siteSupervisor
    }

    private var noticeViolation: LeaveNoticeRule? {
        guard enforcesNotice else { return nil }
        return planner.noticeViolation(
            of: selectedType,
            requestedDays: requestedDays,
            earliestDay: durations.keys.min() ?? startDate
        )
    }

    public var noticeMessage: DisplayText? {
        noticeViolation.map { (rule: LeaveNoticeRule) in
            .key(.advanceNoticeRuleHint, [LeaveText.days(rule.leaveDays), String(rule.applyBeforeDays)])
        }
    }

    private var scheduleConflict: LeaveScheduleConflict? {
        guard checksSchedules, hasLoadedSchedules, let startDate, let endDate else { return nil }
        return planner.scheduleConflict(from: startDate, through: endDate, schedules: schedules)
    }

    public var scheduleMessage: DisplayText? {
        guard let conflict = scheduleConflict else { return nil }
        let days = conflict.days.map { LeavePlanner.dayText($0, clock: clock) }.joined(separator: ", ")
        return .key(conflict.noActiveSchedule ? .noActiveScheduleForLeaveDates : .leaveDatesNotInSchedule, [days])
    }

    // MARK: Note

    public func setNote(_ text: String) {
        guard !isReadOnly else { return }
        let limited = String(text.prefix(Self.noteLimit))
        guard limited != note else { return }
        note = limited
        isNoteEdited = true
    }

    private var noteFailure: ExtraInputFailure? {
        (isNoteEdited ? Self.noteRule : .untouched).failure(for: note)
    }

    public var noteError: DisplayText? {
        check.shows(failure(of: .note), early: isNoteEdited)
    }

    // MARK: Files

    public var fileCount: Int { storedDocuments.count + newFiles.count }

    public var canAddFiles: Bool { !isReadOnly }

    public func addFilesRefusal() -> DisplayText? {
        fileCount < Self.maxFiles ? nil : FilePickRules.countLimit(Self.maxFiles)
    }

    public func addFiles(_ picked: [PickedFile]) {
        guard canAddFiles else { return }
        let outcome = Self.fileRules.admit(picked, currentCount: fileCount)
        newFiles.append(contentsOf: outcome.accepted)
        if let message = outcome.messages.last {
            messages.show(message, kind: .error)
        }
    }

    public func removeNewFile(id: PickedFile.ID) {
        guard canAddFiles else { return }
        newFiles.removeAll { $0.id == id }
    }

    /// Takes a stored file off the form; it is deleted when the leave is saved.
    public func removeStoredDocument(at index: Int) {
        guard canAddFiles, storedDocuments.indices.contains(index) else { return }
        let document = storedDocuments.remove(at: index)
        if let id = document.id {
            removedDocumentIDs.append(id)
        }
    }

    /// The leave type asks for a medical document.
    public var requiresDocument: Bool { selectedType?.medicalDocumentRequired == true }

    public var documentError: DisplayText? {
        requiresDocument && fileCount == 0 ? .key(.pleaseSelectDocument) : nil
    }

    // MARK: Messages

    /// Under the person, once the button was tapped before one was chosen.
    public var personError: DisplayText? {
        check.shows(failure(of: .person))
    }

    /// Under the dates, once the button was tapped before both were chosen. A clash with
    /// the schedules or the notice has its own line at once.
    public var datesError: DisplayText? {
        check.shows(missingDates)
    }

    /// The days count nothing: at once when every day is a week off, otherwise once the
    /// button was tapped.
    public var durationsError: DisplayText? {
        check.shows(failure(of: .durations), early: showsNonWorkingDaysNote)
    }

    private var missingDates: DisplayText? {
        startDate == nil || endDate == nil ? .key(.pleaseSelectDate) : nil
    }

    /// What keeps each part from being sent, whether or not the screen shows it yet.
    func failure(of field: LeaveFormField) -> DisplayText? {
        switch field {
        case .person:
            guard !hasSubject else { return nil }
            return .key(workforce == .siteSupervisors ? .pleaseSelectSiteSupervisor : .penaltyPleaseSelectGuard)
        case .dates:
            return missingDates ?? scheduleMessage ?? noticeMessage
        case .leaveType:
            if hasNoPolicy { return .key(.noLeavePolicyAssigned) }
            if isZeroBalance { return .key(.zeroLeaveBalance) }
            return leaveTypeID == nil ? .key(.errorExtraInputRequired) : nil
        case .durations:
            return startDate != nil && endDate != nil && requestedDays <= 0 ? .key(.leaveRequestIncludesNonWorkingDays) : nil
        case .note:
            return noteFailure.map { (failure: ExtraInputFailure) in TaskFormModel.message(failure, rule: Self.noteRule) }
        case .document:
            return documentError
        }
    }

    // MARK: Saving

    /// Every required field is filled and no rule is broken.
    public var canSave: Bool {
        isSaveAvailable && invalidFields.isEmpty
    }

    /// The button is tappable unless the form is being sent or still reads the leave types
    /// or the schedules of the chosen days. An unfinished form does not grey it.
    public var isSaveAvailable: Bool {
        canUse && !isSaving && !isLoadingLeaveTypes && !isWaitingForSchedules
    }

    /// The dates are chosen and the schedules they are checked against are still loading.
    private var isWaitingForSchedules: Bool {
        guard checksSchedules, !hasLoadedSchedules, let startDate, let endDate else { return false }
        return !planner.workingDays(from: startDate, through: endDate).isEmpty
    }

    private var invalidFields: [LeaveFormField] {
        LeaveFormField.allCases.filter { (field: LeaveFormField) in failure(of: field) != nil }
    }

    /// The first day lies before the person joined.
    private var joinDateRefusal: DisplayText? {
        guard let joinDay else { return nil }
        let beforeJoin = (startDate.map { $0 < joinDay } ?? false) || durations.keys.contains { $0 < joinDay }
        guard beforeJoin else { return nil }
        return .key(.leaveBeforeJoinDate, [clock.text(joinDay, pattern: "dd MMM yyyy")])
    }

    /// What the form would send now.
    var draft: LeaveDraft? {
        guard let leaveTypeID else { return nil }
        let assignee: String? = isOwnLeave ? nil : (personID ?? record?.person?.id)
        if !isOwnLeave, assignee == nil { return nil }
        let days = durations.keys.sorted().map { (day: Date) -> LeaveDayDraft in
            LeaveDayDraft(day: clock.dayText(day), duration: durations[day] ?? .fullDay)
        }
        return LeaveDraft(
            leaveID: isEditing ? record?.id : nil,
            assigneeID: assignee,
            leaveTypeID: leaveTypeID,
            leaveTypeNumber: selectedType?.paidType ?? LeaveCategory.unpaid.rawValue,
            days: days,
            reason: note.trimmingCharacters(in: .whitespacesAndNewlines),
            removedDocumentIDs: isEditing ? removedDocumentIDs : nil
        )
    }

    /// Whether a change changes anything (Flutter `isLeaveDataEdited`).
    var hasChanges: Bool {
        guard isEditing, let record else { return true }
        let calendar = clock.calendar
        let original: [String: LeaveDuration] = Dictionary(
            record.days.compactMap { (day: LeaveDay) -> (String, LeaveDuration)? in
                guard let date = day.date else { return nil }
                return (clock.dayText(calendar.startOfDay(for: date)), day.duration ?? .fullDay)
            },
            uniquingKeysWith: { _, last in last }
        )
        let current: [String: LeaveDuration] = Dictionary(
            durations.map { (clock.dayText($0.key), $0.value) },
            uniquingKeysWith: { _, last in last }
        )
        let reasonChanged = (record.reason ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            != note.trimmingCharacters(in: .whitespacesAndNewlines)
        let typeChanged = leaveTypeID != record.leaveTypeID
        let totalChanged = record.totalDays != requestedDays
        let filesChanged = !newFiles.isEmpty || !removedDocumentIDs.isEmpty
        return reasonChanged || typeChanged || totalChanged || filesChanged || original != current
    }

    /// Uploads the new files and saves the leave. A change that changes nothing closes the
    /// form as saved, as the Flutter form does.
    public func save() async {
        guard isSaveAvailable, check.attempt(invalidFields) else { return }
        if let refusal = joinDateRefusal {
            messages.show(refusal, kind: .error)
            return
        }
        guard hasChanges else {
            messages.showSuccess(.key(.leaveUpdatedSuccessfully))
            navigation.pop()
            return
        }
        guard var pending = draft else {
            messages.show(.key(workforce == .siteSupervisors ? .selectSiteSupervisor : .selectEmployee), kind: .error)
            return
        }
        isSaving = true
        defer { isSaving = false }
        do {
            pending.attachments = try await TaskUploads.upload(newFiles, with: uploads)
            try await leaves.saveLeave(pending)
            messages.showSuccess(.key(isEditing ? .leaveUpdatedSuccessfully : .leaveAppliedSuccessfully))
            changes.recordChange()
            navigation.pop()
        } catch {
            LeaveErrors.report(error, to: messages)
        }
    }
}
