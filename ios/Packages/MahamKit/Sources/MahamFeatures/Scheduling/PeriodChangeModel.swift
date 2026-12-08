import Foundation
import Observation
import MahamCore

/// What "Change Period" is opened for: any schedules, from the button above the list, or
/// one schedule, from its card.
public enum PeriodChangeArguments: Sendable, Hashable, Identifiable {
    /// The people and the site are chosen in the sheet; the site starts at the list's.
    case open(workforce: Workforce, site: SiteOption?)
    /// The schedule's person is fixed and the new period stays inside the schedule.
    case schedule(CompanySchedule)

    public var id: String {
        switch self {
        case .open(let workforce, let site): return "open-\(workforce.rawValue)-\(site?.id ?? "")"
        case .schedule(let schedule): return "schedule-\(schedule.id)"
        }
    }
}

/// Whether the new period keeps one of the site's shifts or names new hours.
public enum ShiftPickMode: Sendable, Hashable, CaseIterable, Identifiable {
    case existing
    case new

    public var id: Self { self }

    public var title: LKey {
        self == .existing ? .oldShift : .addNewShift
    }
}

/// The fields of the sheet an error can stand under.
public enum PeriodChangeField: Sendable, Hashable {
    case site
    case people
    case fromDate
    case toDate
    case schedule
    case shift
    case shiftName
    case startTime
    case endTime
}

/// "Change Period" (Flutter `ChangeSchedulePeriodView`): gives people, or one schedule, a
/// different shift for some days. The server splits the schedules the period overlaps.
@MainActor
@Observable
public final class PeriodChangeModel {
    public let arguments: PeriodChangeArguments
    public private(set) var phase: LoadPhase = .idle
    public private(set) var isSubmitting = false
    /// Set once the period was changed; the sheet closes.
    public private(set) var isFinished = false
    public private(set) var workforce: Workforce
    public private(set) var siteID: String?
    public private(set) var personIDs: [String] = []
    public private(set) var fromDay: String?
    public private(set) var toDay: String?
    /// The schedules of the one chosen person that the period overlaps.
    public private(set) var overlappingSchedules: [ScheduleChoice] = []
    public private(set) var scheduleID: String?
    public private(set) var isLoadingSchedules = false
    public private(set) var shiftMode: ShiftPickMode = .existing
    public private(set) var siteShifts: [Shifting] = []
    public private(set) var isLoadingShifts = false
    public private(set) var shiftID: String?
    /// The existing shift's name, or the duty type chosen for new hours.
    public private(set) var shiftName = ""
    public private(set) var startTime: ShiftTime?
    public private(set) var endTime: ShiftTime?
    public private(set) var errors: [PeriodChangeField: DisplayText] = [:]
    /// Scrolls to the first field with an error and gives a warning tap.
    public private(set) var check = FormCheck<PeriodChangeField>()

    @ObservationIgnored private var directory = ScheduleDirectory()
    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let schedules: any ScheduleRepository
    @ObservationIgnored private let employees: any EmployeeRepository
    @ObservationIgnored private let people: any DirectoryRepository
    @ObservationIgnored private let supervisors: any SiteSupervisorRepository
    @ObservationIgnored private let shiftings: any ShiftingRepository
    @ObservationIgnored private let changes: ScheduleChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(
        arguments: PeriodChangeArguments,
        session: SessionStore,
        messages: MessageCenter,
        schedules: any ScheduleRepository,
        employees: any EmployeeRepository,
        people: any DirectoryRepository,
        supervisors: any SiteSupervisorRepository,
        shiftings: any ShiftingRepository,
        changes: ScheduleChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.arguments = arguments
        self.session = session
        self.messages = messages
        self.schedules = schedules
        self.employees = employees
        self.people = people
        self.supervisors = supervisors
        self.shiftings = shiftings
        self.changes = changes
        self.timekeeper = timekeeper
        switch arguments {
        case .open(let workforce, let site):
            self.workforce = workforce
            siteID = site?.id
        case .schedule(let schedule):
            workforce = schedule.assigneeWorkforce
            siteID = schedule.siteID
            scheduleID = schedule.id
            if let person = schedule.assigneeID {
                personIDs = [person]
            }
        }
    }

    // MARK: What the sheet is

    private var lockedSchedule: CompanySchedule? {
        if case .schedule(let schedule) = arguments { return schedule }
        return nil
    }

    /// Opened from one schedule: the person cannot change and the period stays inside it.
    public var isLocked: Bool { lockedSchedule != nil }

    public var canUse: Bool { session.access.allows(ScheduleRules.update) }

    public var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    // MARK: Loading

    public func start() async {
        guard canUse, !hasStarted else { return }
        hasStarted = true
        await load()
    }

    /// Reads the sites and the people; the site's shifts follow.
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
            dropInactiveOpeningSite()
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                phase = .idle
                hasStarted = false
                return
            }
            phase = .failed(((error as? APIError) ?? .transport(String(describing: type(of: error)))).summary)
        }
    }

    // MARK: Site

    /// The site the sheet was opened from starts chosen only while it is active: the server
    /// answers `Site_not_found` for an inactive one, which the list does not offer either.
    private func dropInactiveOpeningSite() {
        guard !isLocked, let id = siteID, !directory.activeSites.contains(where: { $0.id == id }) else { return }
        siteID = nil
        clearShift()
        siteShifts = []
    }

    /// The active sites; a locked schedule's site stays in the list even when it is not.
    public var sites: [ScheduleChoice] {
        var choices = directory.activeSites.map { ScheduleChoice(id: $0.id, label: $0.label) }
        if let schedule = lockedSchedule, let id = siteID, !choices.contains(where: { $0.id == id }) {
            choices.insert(ScheduleChoice(id: id, label: EmployeeText.filled(schedule.site?.name) ?? id), at: 0)
        }
        return choices
    }

    public var siteTitle: String? {
        guard let siteID else { return nil }
        return sites.first { $0.id == siteID }?.label
    }

    /// A new site has other shifts, so the shift is chosen again.
    public func selectSite(id: String) {
        guard id != siteID, sites.contains(where: { $0.id == id }) else { return }
        siteID = id
        errors[.site] = nil
        clearShift()
        siteShifts = []
    }

    // MARK: People

    public var canChooseWorkforce: Bool { !isLocked }

    public func selectWorkforce(_ workforce: Workforce) {
        guard canChooseWorkforce, workforce != self.workforce else { return }
        self.workforce = workforce
        personIDs = []
        errors[.people] = nil
    }

    /// The active people of the chosen kind.
    public var personChoices: [ScheduleChoice] {
        directory.people(workforce).filter(\.isActive).map { ScheduleChoice(id: $0.id, label: $0.label) }
    }

    public var canChoosePeople: Bool { !isLocked }

    public var peopleTitle: String? {
        if let schedule = lockedSchedule {
            return EmployeeText.filled(schedule.assignee?.name)
        }
        let labels = personChoices.filter { personIDs.contains($0.id) }.map(\.label)
        return labels.isEmpty ? nil : labels.joined(separator: ", ")
    }

    public func setPeople(_ ids: [String]) {
        guard canChoosePeople else { return }
        let allowed = Set(personChoices.map(\.id))
        personIDs = ids.filter { allowed.contains($0) }
        errors[.people] = nil
    }

    // MARK: Days

    public var today: String { clock.today }

    /// The first day the period can start: today, or within a locked schedule from the day
    /// its shift has not started yet.
    public var earliestDay: String {
        guard let schedule = lockedSchedule else { return today }
        let clock = clock
        guard let from = ScheduleDay.text(schedule.fromDate, clock: clock) else { return today }
        return ScheduleRules.earliestChangeDay(
            today: clock.today,
            tomorrow: ScheduleDay.tomorrow(clock: clock),
            scheduleFrom: from,
            shiftStart: schedule.shift?.startTime,
            now: ScheduleDay.timeNow(clock: clock)
        )
    }

    /// The last day: a locked schedule's own last day.
    public var latestDay: String? {
        guard let schedule = lockedSchedule else { return nil }
        return ScheduleDay.text(schedule.toDate, clock: clock)
    }

    public var fromDate: Date? { ScheduleDay.date(fromDay, clock: clock) }

    public var toDate: Date? { ScheduleDay.date(toDay, clock: clock) }

    public var fromRange: ClosedRange<Date> {
        dateRange(from: earliestDay)
    }

    public var toRange: ClosedRange<Date> {
        dateRange(from: fromDay ?? earliestDay)
    }

    private func dateRange(from day: String) -> ClosedRange<Date> {
        let clock = clock
        let lower = ScheduleDay.date(day, clock: clock) ?? clock.calendar.startOfDay(for: clock.now())
        let upper = ScheduleDay.date(latestDay ?? ScheduleRules.latestDay, clock: clock) ?? lower
        return lower...max(lower, upper)
    }

    /// The day a date field shows first: its first allowed day.
    public func suggestedDate(in range: ClosedRange<Date>) -> Date {
        range.lowerBound
    }

    public var canChooseToDate: Bool { fromDay != nil }

    /// A "to" day before the new "from" day is let go.
    public func setFromDate(_ date: Date?) {
        fromDay = date.map(clock.dayText)
        if let fromDay, let toDay, toDay < fromDay {
            self.toDay = nil
        }
        errors[.fromDate] = nil
    }

    public func setToDate(_ date: Date?) {
        guard canChooseToDate else { return }
        toDay = date.map(clock.dayText)
        errors[.toDate] = nil
    }

    // MARK: Overlapping schedules

    /// What the lookup of overlapping schedules depends on; the sheet runs it again when
    /// this changes.
    public var scheduleLookupKey: [String] {
        [workforce.rawValue.description, siteID ?? "", personIDs.joined(separator: ","), fromDay ?? "", toDay ?? ""]
    }

    /// With one person and a period chosen, the active schedules of that person at the site
    /// that the period overlaps. One is chosen when there is only one; with several the user
    /// chooses, as the server cannot.
    public func refreshOverlappingSchedules() async {
        guard !isLocked else { return }
        guard personIDs.count == 1, let siteID, let fromDay, let toDay, fromDay <= toDay else {
            overlappingSchedules = []
            scheduleID = nil
            isLoadingSchedules = false
            return
        }
        let key = scheduleLookupKey
        let previous = scheduleID
        isLoadingSchedules = true
        let query = CompanyScheduleQuery(
            cancelStatus: 1,
            siteID: siteID,
            assigneeID: personIDs[0],
            workforce: workforce
        )
        do {
            let page = try await schedules.schedules(query, page: 1, limit: 100)
            guard key == scheduleLookupKey else { return }
            let clock = clock
            let raw = page.schedules.compactMap { schedule -> ScheduleChoice? in
                guard schedule.isActiveSchedule,
                      let from = ScheduleDay.text(schedule.fromDate, clock: clock),
                      let to = ScheduleDay.text(schedule.toDate, clock: clock),
                      from <= toDay, to >= fromDay
                else { return nil }
                return ScheduleChoice(id: schedule.id, label: Self.scheduleLabel(schedule, from: from, to: to))
            }
            let choices = Self.uniqueLabels(raw)
            overlappingSchedules = choices
            if choices.count == 1 {
                scheduleID = choices[0].id
            } else {
                scheduleID = choices.contains(where: { $0.id == previous }) ? previous : nil
            }
            errors[.schedule] = nil
            isLoadingSchedules = false
        } catch {
            guard key == scheduleLookupKey, !(error is CancellationError), (error as? APIError) != .cancelled else { return }
            overlappingSchedules = []
            scheduleID = nil
            isLoadingSchedules = false
        }
    }

    /// The user chooses only between several schedules.
    public var showsSchedulePicker: Bool { !isLocked && overlappingSchedules.count > 1 }

    public var scheduleTitle: String? {
        guard let scheduleID else { return nil }
        return overlappingSchedules.first { $0.id == scheduleID }?.label
    }

    public func selectSchedule(id: String) {
        guard overlappingSchedules.contains(where: { $0.id == id }) else { return }
        scheduleID = id
        errors[.schedule] = nil
    }

    /// `Morning (01-12-2026 – 31-12-2026)`.
    nonisolated static func scheduleLabel(_ schedule: CompanySchedule, from: String, to: String) -> String {
        let name = EmployeeText.filled(schedule.shift?.name)
        let times = [schedule.shift?.startTime, schedule.shift?.endTime].compactMap { EmployeeText.filled($0) }
        let shift = name ?? times.joined(separator: " - ")
        let range = "\(dashDay(from)) – \(dashDay(to))"
        return shift.isEmpty ? range : "\(shift) (\(range))"
    }

    /// `yyyy-MM-dd` as `dd-MM-yyyy`.
    nonisolated static func dashDay(_ day: String) -> String {
        let parts = day.split(separator: "-")
        guard parts.count == 3 else { return day }
        return "\(parts[2])-\(parts[1])-\(parts[0])"
    }

    /// Labels that repeat get ` (1)`, ` (2)` and so on, as in the Flutter pickers.
    nonisolated static func uniqueLabels(_ choices: [ScheduleChoice]) -> [ScheduleChoice] {
        var counts: [String: Int] = [:]
        for choice in choices {
            counts[choice.label, default: 0] += 1
        }
        var seen: [String: Int] = [:]
        return choices.map { choice in
            guard counts[choice.label, default: 0] > 1 else { return choice }
            let next = seen[choice.label, default: 0] + 1
            seen[choice.label] = next
            return ScheduleChoice(id: choice.id, label: "\(choice.label) (\(next))")
        }
    }

    // MARK: Shift

    /// Reads the active shifts of the chosen site; the sheet runs it again when the site
    /// changes.
    public func loadShifts() async {
        guard let siteID else {
            siteShifts = []
            isLoadingShifts = false
            return
        }
        isLoadingShifts = true
        do {
            let shifts = try await shiftings.activeShiftings(siteID: siteID)
            guard siteID == self.siteID else { return }
            // Shifts with hours of their own go last, as in the Flutter list.
            let standard = shifts.filter { !Self.isCustomName($0.name) }
            let custom = shifts.filter { Self.isCustomName($0.name) }
            siteShifts = standard + custom
            isLoadingShifts = false
        } catch {
            guard siteID == self.siteID, !(error is CancellationError), (error as? APIError) != .cancelled else { return }
            siteShifts = []
            isLoadingShifts = false
        }
    }

    nonisolated static func isCustomName(_ name: String?) -> Bool {
        let trimmed = (name ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard trimmed.hasPrefix("custom") else { return false }
        let rest = trimmed.dropFirst("custom".count)
        return rest.first.map { !($0.isLetter || $0.isNumber || $0 == "_") } ?? true
    }

    public var canChooseShift: Bool { siteID != nil }

    /// Choosing between an existing shift and new hours needs a site first.
    public func selectShiftMode(_ mode: ShiftPickMode) {
        guard canChooseShift else {
            messages.show(.key(.pleaseSelectSiteFirst), kind: .error)
            return
        }
        guard mode != shiftMode else { return }
        shiftMode = mode
        clearShift()
    }

    private func clearShift() {
        shiftID = nil
        shiftName = ""
        startTime = nil
        endTime = nil
        errors[.shift] = nil
        errors[.shiftName] = nil
        errors[.startTime] = nil
        errors[.endTime] = nil
    }

    /// The site's shifts with their hours.
    public var shiftChoices: [ScheduleChoice] {
        Self.uniqueLabels(siteShifts.map { shift in
            ScheduleChoice(id: shift.id, label: ShiftHoursText.label(name: shift.name, start: shift.startTime, end: shift.endTime))
        })
    }

    public var shiftTitle: String? {
        guard let shiftID else { return nil }
        return shiftChoices.first { $0.id == shiftID }?.label
    }

    public func selectShift(id: String) {
        guard let shift = siteShifts.first(where: { $0.id == id }) else { return }
        shiftID = id
        shiftName = EmployeeText.filled(shift.name) ?? ""
        startTime = ShiftTime(text: shift.startTime)
        endTime = ShiftTime(text: shift.endTime)
        errors[.shift] = nil
        errors[.startTime] = nil
        errors[.endTime] = nil
    }

    public var newShiftName: ShiftName? {
        shiftMode == .new ? ShiftName(rawValue: shiftName) : nil
    }

    /// A duty type the site already has brings that shift's hours along.
    public func selectShiftName(_ name: ShiftName) {
        guard shiftMode == .new else { return }
        shiftName = name.rawValue
        shiftID = nil
        errors[.shiftName] = nil
        let match = siteShifts.first { shift in
            shift.name?.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() == name.rawValue.lowercased()
                && ShiftTime(text: shift.startTime) != nil && ShiftTime(text: shift.endTime) != nil
        }
        startTime = match.flatMap { ShiftTime(text: $0.startTime) }
        endTime = match.flatMap { ShiftTime(text: $0.endTime) }
        if match != nil {
            errors[.startTime] = nil
            errors[.endTime] = nil
        }
    }

    public func setStartTime(_ time: ShiftTime) {
        startTime = time
        errors[.startTime] = nil
    }

    public func setEndTime(_ time: ShiftTime) {
        endTime = time
        errors[.endTime] = nil
    }

    /// The duty type sent with the period: the chosen one for new hours, or the existing
    /// shift's when it is one of the three.
    var periodShiftName: String? {
        let name = shiftName.trimmingCharacters(in: .whitespacesAndNewlines)
        let prefersName = shiftMode == .new || (ShiftName(rawValue: name) != nil && !Self.isCustomName(name))
        return prefersName && !name.isEmpty ? name : nil
    }

    // MARK: Submitting

    public var canSubmit: Bool {
        canUse && phase == .loaded && !isSubmitting && !isLoadingSchedules && !isLoadingShifts
    }

    /// The checks of the Flutter sheet, in its order; the first error of each field shows.
    func validationErrors() -> [PeriodChangeField: DisplayText] {
        var errors: [PeriodChangeField: DisplayText] = [:]
        let today = today
        if siteID == nil {
            errors[.site] = .key(.pleaseSelectSite)
        }
        if personIDs.isEmpty {
            errors[.people] = .key(workforce == .siteSupervisors ? .pleaseSelectSiteSupervisor : .selectEmployee)
        }
        if let fromDay {
            if fromDay < today {
                errors[.fromDate] = .key(.cannotChangePastPeriod)
            } else if isLocked, fromDay < earliestDay || latestDay.map({ fromDay > $0 }) ?? false {
                errors[.fromDate] = .key(.periodMustBeWithinSchedule)
            }
        } else {
            errors[.fromDate] = .key(.fromDateRequired)
        }
        if let toDay {
            if let fromDay, fromDay > toDay {
                errors[.toDate] = .key(.fromDateMustBeBeforeToDate)
            } else if isLocked, let latestDay, toDay > latestDay {
                errors[.toDate] = .key(.periodMustBeWithinSchedule)
            }
        } else {
            errors[.toDate] = .key(.toDateRequired)
        }
        switch shiftMode {
        case .existing:
            if shiftID == nil {
                errors[.shift] = .key(.selectShift)
            }
        case .new:
            if ShiftName(rawValue: shiftName.trimmingCharacters(in: .whitespacesAndNewlines)) == nil {
                errors[.shiftName] = .key(.selectShiftName)
            }
        }
        if startTime == nil {
            errors[.startTime] = .key(.selectStartTime)
        }
        if endTime == nil {
            errors[.endTime] = .key(.selectEndTime)
        }
        if let startTime, let endTime, startTime == endTime {
            errors[.endTime] = .key(.fromAndToTimeCannotBeTheSame)
        }
        if !isLocked, overlappingSchedules.count > 1, scheduleID == nil {
            errors[.schedule] = .key(.selectSchedule)
        }
        if errors[.startTime] == nil, fromDay == today, let startTime, ScheduleDay.timeNow(clock: clock) > startTime {
            errors[.startTime] = .key(.cannotChangeToPastTime)
        }
        return errors
    }

    /// The fields in the order the sheet shows them. The shift, the duty type and the hours
    /// share one section, which the sheet scrolls to as a whole.
    static let fieldOrder: [PeriodChangeField] = [.site, .people, .fromDate, .toDate, .schedule, .shift]

    static func section(of field: PeriodChangeField) -> PeriodChangeField {
        switch field {
        case .shiftName, .startTime, .endTime: return .shift
        default: return field
        }
    }

    /// Sends the new period. When it changed for some of the people only, the server says
    /// which; the sheet closes either way and the list loads again.
    public func submit() async {
        guard canSubmit else { return }
        let found = validationErrors()
        errors = found
        let failing: Set<PeriodChangeField> = Set(found.keys.map(Self.section(of:)))
        guard check.attempt(Self.fieldOrder.filter(failing.contains)), let draft else { return }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            let outcome = try await schedules.changePeriod(draft)
            if outcome.isPartial, let message = EmployeeText.filled(outcome.message) {
                messages.show(.verbatim(message), kind: .info)
            } else {
                messages.showSuccess(.key(.periodChangedSuccessfully))
            }
            changes.recordChange()
            isFinished = true
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    var draft: PeriodChangeDraft? {
        guard let fromDay, let toDay, let startTime, let endTime else { return nil }
        return PeriodChangeDraft(
            assigneeIDs: personIDs,
            scheduleID: scheduleID,
            siteID: siteID,
            workforce: workforce,
            fromDate: fromDay,
            toDate: toDay,
            startTime: startTime.text,
            endTime: endTime.text,
            shiftName: periodShiftName
        )
    }
}
