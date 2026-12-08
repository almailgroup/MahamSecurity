import Foundation
import Observation
import MahamCore

/// The schedule form's fields that can be missing, top to bottom.
public enum ScheduleFormField: Hashable, Sendable {
    case person, site, shift, fromDate, toDate
}

/// "Add Schedule" and "Update Schedule" (Flutter `AssignGuardView`): who works, at which
/// site, in which of its shifts, between which days, with which of the site's
/// instructions. Choosing a person brings their site along. Once a schedule has started,
/// its person and first day stay as they are.
@MainActor
@Observable
public final class ScheduleFormModel {
    public let arguments: ScheduleFormArguments
    public private(set) var phase: LoadPhase = .idle
    public private(set) var isSaving = false
    /// Shows every missing field once "Create" or "Update" is tapped.
    public private(set) var check = FormCheck<ScheduleFormField>()
    public private(set) var workforce: Workforce
    public private(set) var personID: String?
    public private(set) var siteID: String?
    public private(set) var shiftID: String?
    public private(set) var instructionIDs: [String]
    public private(set) var fromDay: String?
    public private(set) var toDay: String?
    public private(set) var shifts: [Shifting] = []
    /// The shifts of the chosen site were read, so an empty list means it has none.
    public private(set) var hasLoadedShifts = false
    public private(set) var instructions: [Instruction] = []

    @ObservationIgnored private var directory = ScheduleDirectory()
    @ObservationIgnored private var didStart = false
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let schedules: any ScheduleRepository
    @ObservationIgnored private let employees: any EmployeeRepository
    @ObservationIgnored private let people: any DirectoryRepository
    @ObservationIgnored private let supervisors: any SiteSupervisorRepository
    @ObservationIgnored private let shiftings: any ShiftingRepository
    @ObservationIgnored private let instructionSource: any InstructionRepository
    @ObservationIgnored private let changes: ScheduleChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(
        arguments: ScheduleFormArguments,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        schedules: any ScheduleRepository,
        employees: any EmployeeRepository,
        people: any DirectoryRepository,
        supervisors: any SiteSupervisorRepository,
        shiftings: any ShiftingRepository,
        instructions: any InstructionRepository,
        changes: ScheduleChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.arguments = arguments
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.schedules = schedules
        self.employees = employees
        self.people = people
        self.supervisors = supervisors
        self.shiftings = shiftings
        self.instructionSource = instructions
        self.changes = changes
        self.timekeeper = timekeeper
        switch arguments {
        case .add:
            workforce = .employees
            instructionIDs = []
            fromDay = session.companyClock(now: timekeeper.now).today
        case .edit(let schedule):
            let clock = session.companyClock(now: timekeeper.now)
            workforce = schedule.assigneeWorkforce
            personID = schedule.assigneeID
            siteID = schedule.siteID
            shiftID = schedule.shiftID
            instructionIDs = schedule.instructions.compactMap(\.id)
            fromDay = ScheduleDay.text(schedule.fromDate, clock: clock)
            toDay = ScheduleDay.text(schedule.toDate, clock: clock)
        }
    }

    // MARK: What the form is

    public var isEditing: Bool { arguments.isEditing }

    private var editedSchedule: CompanySchedule? {
        if case .edit(let schedule) = arguments { return schedule }
        return nil
    }

    public var canUse: Bool {
        session.access.allows(isEditing ? ScheduleRules.update : ScheduleRules.addForm)
    }

    public var titleKey: LKey { isEditing ? .updateSchedule : .addSchedule }

    public var saveTitle: LKey { isEditing ? .update : .create }

    public var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    /// A schedule that has started keeps its person and its first day.
    public var scheduleHasStarted: Bool {
        guard let schedule = editedSchedule, let from = ScheduleDay.text(schedule.fromDate, clock: clock) else {
            return false
        }
        return from <= clock.today
    }

    // MARK: Loading

    public func start() async {
        guard canUse, !didStart else { return }
        didStart = true
        await load()
    }

    /// Reads the sites and the people, then the chosen site's shifts and instructions.
    public func load() async {
        guard canUse else { return }
        phase = .loading
        do {
            directory = try await ScheduleDirectory.load(
                employees: employees,
                directory: people,
                supervisors: supervisors,
                includesSupervisors: true
            )
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                phase = .idle
                didStart = false
                return
            }
            phase = .failed(((error as? APIError) ?? .transport(String(describing: type(of: error)))).summary)
            return
        }
        if let siteID {
            await loadSiteLists(siteID)
        }
    }

    // MARK: Person

    public var canChoosePerson: Bool { !scheduleHasStarted }

    public func selectWorkforce(_ workforce: Workforce) {
        guard canChoosePerson, workforce != self.workforce else { return }
        self.workforce = workforce
        personID = nil
        siteID = nil
        clearSiteLists()
    }

    /// The active people of the chosen kind; the edited schedule's person stays in the list
    /// even when no longer active.
    public var personChoices: [SchedulePerson] {
        directory.people(workforce).filter { $0.isActive || $0.id == editedSchedule?.assigneeID }
    }

    public var personTitle: String? {
        guard let personID else { return nil }
        return personChoices.first { $0.id == personID }?.label
            ?? (personID == editedSchedule?.assigneeID ? EmployeeText.filled(editedSchedule?.assignee?.name) : nil)
    }

    /// The person's site comes along when it is active; otherwise the site is chosen again.
    public func selectPerson(id: String) async {
        guard canChoosePerson, let person = personChoices.first(where: { $0.id == id }) else { return }
        personID = id
        shiftID = nil
        instructionIDs = []
        guard let site = person.siteIDs.first, activeSites.contains(where: { $0.id == site }) else {
            siteID = nil
            clearSiteLists()
            return
        }
        await chooseSite(site)
    }

    // MARK: Site

    public var activeSites: [EmployeeSiteOption] { directory.activeSites }

    public var siteTitle: String? {
        guard let siteID else { return nil }
        return directory.siteLabel(siteID)
            ?? (siteID == editedSchedule?.siteID ? EmployeeText.filled(editedSchedule?.site?.name) : nil)
    }

    public func selectSite(id: String) async {
        guard activeSites.contains(where: { $0.id == id }) else { return }
        await chooseSite(id)
    }

    /// Another site has other shifts and instructions.
    private func chooseSite(_ id: String) async {
        siteID = id
        shiftID = nil
        instructionIDs = []
        clearSiteLists()
        await loadSiteLists(id)
    }

    private func clearSiteLists() {
        shifts = []
        instructions = []
        hasLoadedShifts = false
    }

    /// The site's active shifts and all its instructions. A failure leaves the lists empty
    /// and is reported; the user can choose the site again.
    private func loadSiteLists(_ id: String) async {
        do {
            async let shiftList = shiftings.activeShiftings(siteID: id)
            async let instructionList = instructionSource.siteInstructions(siteID: id)
            let (loadedShifts, loadedInstructions) = try await (shiftList, instructionList)
            guard id == siteID else { return }
            shifts = loadedShifts.filter(\.isActiveShift)
            instructions = loadedInstructions
            hasLoadedShifts = true
            // A change keeps its own shift; a newly chosen site with one shift takes it.
            if shiftID == nil {
                shiftID = OnlyChoice.pick(shifts, current: nil)?.id
            }
        } catch {
            guard id == siteID else { return }
            hasLoadedShifts = true
            TaskErrors.report(error, to: messages)
        }
    }

    // MARK: Shift

    public var shiftChoices: [ScheduleChoice] {
        shifts.map { ScheduleChoice(id: $0.id, label: ShiftHoursText.label(name: $0.name, start: $0.startTime, end: $0.endTime)) }
    }

    public var shiftTitle: String? {
        guard let shiftID else { return nil }
        if let choice = shiftChoices.first(where: { $0.id == shiftID }) { return choice.label }
        guard shiftID == editedSchedule?.shiftID, let shift = editedSchedule?.shift else { return nil }
        return ShiftHoursText.label(name: shift.name, start: shift.startTime, end: shift.endTime)
    }

    /// What the empty shift list says.
    /// The shift comes from the site's shifts, so it is chosen after the site.
    public var canChooseShift: Bool { siteID != nil }

    /// Shown under the locked shift and instruction fields until a site is chosen, so no
    /// tap leads nowhere.
    public var siteFirstHint: LKey? { siteID == nil ? .pleaseSelectSiteFirst : nil }

    public var shiftEmptyText: LKey {
        siteID == nil ? .pleaseSelectSite : .noShiftAvailableForThisSite
    }

    /// The site's one shift, chosen: the field reads as fixed text.
    public var isShiftFixed: Bool {
        OnlyChoice.isFixed(shifts.map(\.id), chosen: shiftID)
    }

    public func selectShift(id: String) {
        guard shifts.contains(where: { $0.id == id }) else { return }
        shiftID = id
    }

    // MARK: Instructions

    public var canChooseInstructions: Bool { siteID != nil }

    public var instructionChoices: [ScheduleChoice] {
        instructions.map { ScheduleChoice(id: $0.id, label: EmployeeText.filled($0.title) ?? "") }
    }

    /// The chosen instructions' titles, in the order chosen.
    public var instructionsTitle: String? {
        let known = Dictionary(instructions.map { ($0.id, $0.title ?? "") }, uniquingKeysWith: { first, _ in first })
        let edited = Dictionary(
            (editedSchedule?.instructions ?? []).compactMap { item in item.id.map { ($0, item.title ?? "") } },
            uniquingKeysWith: { first, _ in first }
        )
        let titles = instructionIDs.compactMap { EmployeeText.filled(known[$0] ?? edited[$0]) }
        return titles.isEmpty ? nil : titles.joined(separator: ", ")
    }

    public func setInstructions(_ ids: [String]) {
        guard canChooseInstructions else { return }
        let allowed = Set(instructions.map(\.id))
        instructionIDs = ids.filter { allowed.contains($0) }
    }

    // MARK: Days

    public var canChooseFromDate: Bool { !scheduleHasStarted }

    public var fromDate: Date? { ScheduleDay.date(fromDay, clock: clock) }

    public var toDate: Date? { ScheduleDay.date(toDay, clock: clock) }

    public var fromRange: ClosedRange<Date> { dateRange(from: clock.today) }

    public var toRange: ClosedRange<Date> { dateRange(from: fromDay ?? clock.today) }

    private func dateRange(from day: String) -> ClosedRange<Date> {
        let clock = clock
        let lower = ScheduleDay.date(day, clock: clock) ?? clock.calendar.startOfDay(for: clock.now())
        let upper = ScheduleDay.date(ScheduleRules.latestDay, clock: clock) ?? lower
        return lower...max(lower, upper)
    }

    /// A "to" day before the new "from" day is let go.
    public func setFromDate(_ date: Date?) {
        guard canChooseFromDate else { return }
        fromDay = date.map(clock.dayText)
        if let fromDay, let toDay, toDay < fromDay {
            self.toDay = nil
        }
    }

    public var canChooseToDate: Bool { fromDay != nil }

    public func setToDate(_ date: Date?) {
        guard canChooseToDate else { return }
        toDay = date.map(clock.dayText)
    }

    // MARK: Prerequisites

    /// What has to exist before a schedule can be saved (Flutter
    /// `_missingPrerequisiteItems`). Empty until the lists were read.
    public var missingPrerequisites: [LKey] {
        guard phase == .loaded else { return [] }
        var items: [LKey] = []
        if !directory.people(workforce).contains(where: \.isActive) {
            items.append(workforce == .siteSupervisors ? .assignGuardPrerequisiteAddSiteSupervisor : .assignGuardPrerequisiteAddEmployee)
        }
        if activeSites.isEmpty {
            items.append(.guardPrerequisiteAddSite)
        } else if let schedule = editedSchedule, let site = schedule.siteID,
                  !activeSites.contains(where: { $0.id == site }) {
            items.append(.guardPrerequisiteInactiveSite)
        }
        if siteID != nil, hasLoadedShifts, shifts.isEmpty {
            items.append(.assignGuardPrerequisiteAddShift)
        }
        return items
    }

    public var prerequisiteIntro: LKey {
        isEditing ? .assignGuardPrerequisiteBannerIntroEdit : .assignGuardPrerequisiteBannerIntro
    }

    public var prerequisiteFooter: LKey {
        isEditing ? .assignGuardPrerequisiteBannerFooterEdit : .assignGuardPrerequisiteBannerFooter
    }

    // MARK: Saving

    /// Saving waits for the lists and for what has to exist first, which the banner names.
    /// An unfinished form does not stop the button: a tap shows what is missing.
    public var isSaveAvailable: Bool {
        canUse && phase == .loaded && missingPrerequisites.isEmpty
    }

    public var personError: DisplayText? {
        check.shows(personID == nil ? .key(workforce == .siteSupervisors ? .pleaseSelectSiteSupervisor : .penaltyPleaseSelectGuard) : nil)
    }

    public var siteError: DisplayText? {
        check.shows(siteID == nil ? .key(.pleaseSelectSite) : nil)
    }

    public var shiftError: DisplayText? {
        check.shows(shiftID == nil ? .key(.errorExtraInputRequired) : nil)
    }

    public var fromDateError: DisplayText? {
        check.shows(fromDay == nil ? .key(.pleaseSelectDate) : nil)
    }

    public var toDateError: DisplayText? {
        check.shows(toDay == nil ? .key(.pleaseSelectDate) : nil)
    }

    /// The fields that still need something, top to bottom.
    var invalidFields: [ScheduleFormField] {
        FormCheck.failing(
            (.person, personID == nil),
            (.site, siteID == nil),
            (.shift, shiftID == nil),
            (.fromDate, fromDay == nil),
            (.toDate, toDay == nil)
        )
    }

    public var canSave: Bool {
        isSaveAvailable && !isSaving && draft != nil
    }

    /// Sends the schedule. An unchanged schedule is not sent; the form closes as if it was.
    /// An unfinished one shows what is missing.
    public func save() async {
        guard isSaveAvailable, !isSaving, check.attempt(invalidFields), let draft else { return }
        isSaving = true
        defer { isSaving = false }
        do {
            if let schedule = editedSchedule {
                if hasChanges(from: schedule, to: draft) {
                    try await schedules.updateSchedule(id: schedule.id, draft)
                    changes.recordChange()
                }
                messages.showSuccess(.key(.scheduleUpdatedSuccessfully))
            } else {
                try await schedules.createSchedule(draft)
                changes.recordChange()
                messages.showSuccess(.key(.scheduleCreatedSuccessfully))
            }
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    var draft: ScheduleDraft? {
        guard let personID, let siteID, let shiftID, let fromDay, let toDay else { return nil }
        return ScheduleDraft(
            siteID: siteID,
            shiftID: shiftID,
            assigneeID: personID,
            workforce: workforce,
            fromDate: fromDay,
            toDate: toDay,
            instructionIDs: instructionIDs
        )
    }

    private func hasChanges(from schedule: CompanySchedule, to draft: ScheduleDraft) -> Bool {
        let clock = clock
        return schedule.siteID != draft.siteID
            || schedule.shiftID != draft.shiftID
            || schedule.assigneeID != draft.assigneeID
            || schedule.assigneeWorkforce != draft.workforce
            || ScheduleDay.text(schedule.fromDate, clock: clock) != draft.fromDate
            || ScheduleDay.text(schedule.toDate, clock: clock) != draft.toDate
            || schedule.instructions.compactMap(\.id) != draft.instructionIDs
    }
}
