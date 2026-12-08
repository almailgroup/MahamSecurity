import Foundation
import Observation
import MahamCore

/// What a row of the schedule list offers, in the Flutter card's order.
public enum ScheduleAction: String, Sendable, Hashable, CaseIterable, Identifiable {
    case edit
    case changePeriod
    case delete
    case cancel

    public var id: String { rawValue }

    public var title: LKey {
        switch self {
        case .edit: return .edit
        case .changePeriod: return .changePeriod
        case .delete: return .delete
        case .cancel: return .cancel
        }
    }

    public var isDestructive: Bool { self == .delete || self == .cancel }
}

/// The status filter of the schedule list.
public enum ScheduleStatusFilter: Sendable, Hashable, CaseIterable, Identifiable {
    case all
    case active
    case cancelled

    public var id: Self { self }

    public var title: LKey {
        switch self {
        case .all: return .all
        case .active: return .active
        case .cancelled: return .cancelled
        }
    }

    /// The server's `isCancel`; nil lists both.
    var cancelStatus: Int? {
        switch self {
        case .all: return nil
        case .active: return 1
        case .cancelled: return 2
        }
    }
}

/// What one schedule's card shows (Flutter `ScheduleItemView`).
public struct ScheduleCard: Sendable, Hashable, Identifiable {
    public struct InstructionLine: Sendable, Hashable, Identifiable {
        public let id: String
        /// `1. Visitors`.
        public let title: String
        public let text: RichTextDocument?
    }

    public let id: String
    public let personName: String
    public let personRole: LKey
    public let personMobile: String?
    public let isActive: Bool
    public let siteName: String?
    public let siteMobile: String?
    public let shiftName: String?
    /// `08:00 AM-04:30 PM`.
    public let hours: String?
    /// `2026-12-01 To 2026-12-31`, with "To" in English as in the Flutter card.
    public let dates: String?
    public let instructions: [InstructionLine]
    public let actions: [ScheduleAction]

    public var statusTitle: LKey { isActive ? .active : .cancelled }
}

/// The applied filters of the schedule list.
public struct ScheduleFilters: Sendable, Hashable {
    public var status: ScheduleStatusFilter
    public var siteID: String?
    public var assigneeID: String?
    /// `yyyy-MM-dd`: the first day of the schedules.
    public var fromDay: String?
    public var toDay: String?

    public init(
        status: ScheduleStatusFilter = .all,
        siteID: String? = nil,
        assigneeID: String? = nil,
        fromDay: String? = nil,
        toDay: String? = nil
    ) {
        self.status = status
        self.siteID = siteID
        self.assigneeID = assigneeID
        self.fromDay = fromDay
        self.toDay = toDay
    }
}

/// What the filter sheet edits (Flutter `showFilterScheduleDialog`): the status, the site,
/// the person and the days, with the lists to choose from.
public struct ScheduleFilterDraft: Sendable {
    public private(set) var status: ScheduleStatusFilter
    public private(set) var siteID: String?
    public private(set) var assigneeID: String?
    public var dates: DateRangeDraft
    public let sites: [EmployeeSiteOption]
    public let people: [SchedulePerson]
    public let workforce: Workforce
    public let showsStatusFilter: Bool
    public let showsSiteFilter: Bool
    public let canClear: Bool

    public mutating func selectStatus(_ status: ScheduleStatusFilter) {
        self.status = status
    }

    /// A person who does not work at the new site is let go.
    public mutating func selectSite(_ id: String?) {
        siteID = id
        if let assigneeID, let id, let person = people.first(where: { $0.id == assigneeID }), !person.siteIDs.contains(id) {
            self.assigneeID = nil
        }
    }

    /// Choosing a person also chooses their site.
    public mutating func selectPerson(_ id: String?) {
        assigneeID = id
        guard showsSiteFilter, let id, let person = people.first(where: { $0.id == id }) else { return }
        if let site = person.siteIDs.first, siteID == nil || !person.siteIDs.contains(siteID ?? "") {
            siteID = site
        }
    }

    /// The people of the chosen site, or everyone.
    public var personChoices: [SchedulePerson] {
        guard let siteID else { return people }
        return people.filter { $0.siteIDs.contains(siteID) }
    }

    public var siteTitle: String? {
        siteID.flatMap { id in sites.first { $0.id == id }?.label }
    }

    public var personTitle: String? {
        assigneeID.flatMap { id in people.first { $0.id == id }?.label }
    }

    var filters: ScheduleFilters {
        ScheduleFilters(status: status, siteID: siteID, assigneeID: assigneeID, fromDay: dates.fromDay, toDay: dates.toDay)
    }
}

/// "Schedule List" (Flutter `ScheduleListView`): the company's schedules, or one site's,
/// in an employees tab and a site supervisors tab, searched and filtered, with the actions
/// the role allows on each card. A site supervisor reads the employees' schedules at their
/// sites.
@MainActor
@Observable
public final class ScheduleListModel {
    public let list: PagedList<CompanySchedule>
    /// The site the list is fixed to, when opened from a site.
    public let initialSite: SiteOption?
    public private(set) var workforce: Workforce = .employees
    public private(set) var filters: ScheduleFilters
    /// The schedule an action is under way for.
    public private(set) var busyScheduleID: String?
    public private(set) var isPreparingFilter = false

    @ObservationIgnored private var directory: ScheduleDirectory?
    @ObservationIgnored private var seenRevision: Int
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let schedules: any ScheduleRepository
    @ObservationIgnored private let employees: any EmployeeRepository
    @ObservationIgnored private let people: any DirectoryRepository
    @ObservationIgnored private let supervisors: any SiteSupervisorRepository
    @ObservationIgnored private let changes: ScheduleChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<CompanyScheduleQuery>
    @ObservationIgnored private let searchField: ListSearch

    /// - Parameters:
    ///   - employees: where the sites come from.
    ///   - people: where the employees come from.
    ///   - supervisors: where the site supervisors come from, with their sites.
    public init(
        initialSite: SiteOption? = nil,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        schedules: any ScheduleRepository,
        employees: any EmployeeRepository,
        people: any DirectoryRepository,
        supervisors: any SiteSupervisorRepository,
        changes: ScheduleChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.initialSite = initialSite
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.schedules = schedules
        self.employees = employees
        self.people = people
        self.supervisors = supervisors
        self.changes = changes
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
        // A list opened for one site starts on that site; the general list on the filters
        // used last in this session.
        let filters = initialSite == nil
            ? session.filterMemory.recall(ScheduleFilters.self, in: ScheduleListModel.self) ?? ScheduleFilters(siteID: nil)
            : ScheduleFilters(siteID: initialSite?.id)
        self.filters = filters
        let isSupervisor = session.accountType == .siteSupervisor
        let criteria = SharedValue(Self.query(for: filters, workforce: .employees, search: nil))
        self.criteria = criteria
        // The Flutter list trims and lower-cases what is typed.
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        }
        self.list = PagedList<CompanySchedule> { page, limit in
            let query = criteria.current
            let answer = isSupervisor
                ? try await schedules.supervisedSchedules(query, page: page, limit: limit)
                : try await schedules.schedules(query, page: page, limit: limit)
            return Page(items: answer.schedules, total: answer.total)
        }
    }

    static func query(for filters: ScheduleFilters, workforce: Workforce, search: String?) -> CompanyScheduleQuery {
        CompanyScheduleQuery(
            search: search,
            cancelStatus: filters.status.cancelStatus,
            siteID: filters.siteID,
            assigneeID: filters.assigneeID,
            fromDate: filters.fromDay,
            toDate: filters.toDay,
            workforce: workforce
        )
    }

    // MARK: Who sees what

    public var canView: Bool { session.access.allows(ScheduleRules.list) }

    public var canAdd: Bool { session.access.allows(ScheduleRules.add) }

    /// "Change Period" over any schedules, above the list.
    public var canChangePeriods: Bool { session.access.allows(ScheduleRules.update) }

    private var isSupervisorView: Bool { session.accountType == .siteSupervisor }

    /// Only the company's own accounts see the site supervisors' schedules.
    public var showsWorkforceTabs: Bool { !isSupervisorView }

    public var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    public var isFilterApplied: Bool {
        filters.status != .all || filters.siteID != initialSite?.id || filters.assigneeID != nil
            || filters.fromDay != nil || filters.toDay != nil
    }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    /// Call when the screen comes back to the front, or a period change closes: the list
    /// loads again after schedules changed.
    public func reappeared() async {
        guard canView, changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        await list.refresh()
    }

    public func refresh() async {
        guard canView else { return }
        await list.refresh()
    }

    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        criteria.current.search = query.isEmpty ? nil : query
        await list.reload()
    }

    /// The other tab lists other people, so the person filter goes.
    public func selectWorkforce(_ workforce: Workforce) async {
        guard canView, showsWorkforceTabs, workforce != self.workforce else { return }
        self.workforce = workforce
        filters.assigneeID = nil
        await reloadWithFilters()
    }

    // MARK: Filters

    /// The lists are read once, when the sheet is first opened. Days run from the day the
    /// account was created to five years from today, as in the Flutter sheet.
    public func makeFilterDraft() async -> ScheduleFilterDraft {
        if directory == nil {
            isPreparingFilter = true
            directory = try? await ScheduleDirectory.load(
                employees: employees,
                directory: people,
                supervisors: supervisors,
                includesSupervisors: showsWorkforceTabs
            )
            isPreparingFilter = false
        }
        let clock = clock
        let now = clock.now()
        let created = session.user?.createdAt.map { clock.calendar.startOfDay(for: $0) }
        let latest = clock.calendar.date(byAdding: .year, value: ShiftListModel.yearsAhead, to: now) ?? now
        let dates = DateRangeDraft(
            fromDay: filters.fromDay,
            toDay: filters.toDay,
            earliestDate: created ?? clock.calendar.startOfDay(for: now),
            latestDate: latest,
            canClear: isFilterApplied,
            clock: clock
        )
        let lists = directory ?? ScheduleDirectory()
        return ScheduleFilterDraft(
            status: filters.status,
            siteID: filters.siteID,
            assigneeID: filters.assigneeID,
            dates: dates,
            sites: lists.sites,
            people: lists.people(workforce),
            workforce: workforce,
            showsStatusFilter: !isSupervisorView,
            showsSiteFilter: initialSite == nil && session.accountType.showsSiteFilterInLists,
            canClear: isFilterApplied
        )
    }

    public func apply(_ draft: ScheduleFilterDraft) async {
        var chosen = draft.filters
        if !draft.showsSiteFilter {
            chosen.siteID = initialSite?.id
        }
        if !draft.showsStatusFilter {
            chosen.status = .all
        }
        filters = chosen
        await reloadWithFilters()
    }

    public func clearFilters() async {
        filters = ScheduleFilters(siteID: initialSite?.id)
        await reloadWithFilters()
    }

    private func reloadWithFilters() async {
        guard canView else { return }
        if initialSite == nil {
            // The list reopens on the employees' tab, so a site supervisor chosen on the
            // other tab is not kept.
            var kept = filters
            if workforce != .employees { kept.assigneeID = nil }
            session.filterMemory.remember(kept, in: ScheduleListModel.self, unfiltered: ScheduleFilters(siteID: nil))
        }
        let search = criteria.current.search
        criteria.current = Self.query(for: filters, workforce: workforce, search: search)
        await list.reload()
    }

    // MARK: Cards

    public func card(for schedule: CompanySchedule) -> ScheduleCard {
        let clock = clock
        let from = ScheduleDay.text(schedule.fromDate, clock: clock)
        let to = ScheduleDay.text(schedule.toDate, clock: clock)
        let instructions = schedule.instructions.enumerated().map { index, instruction in
            let text = RichTextDocument(html: instruction.details ?? "")
            return ScheduleCard.InstructionLine(
                id: instruction.id ?? "instruction-\(index)",
                title: "\(index + 1). \(instruction.title ?? "")",
                text: text.hasText ? text : nil
            )
        }
        let hours = ShiftHoursText.range(schedule.shift?.startTime, schedule.shift?.endTime, separator: "-")
        return ScheduleCard(
            id: schedule.id,
            personName: EmployeeText.filled(schedule.assignee?.name) ?? "",
            personRole: schedule.assigneeWorkforce.personTitle,
            personMobile: EmployeeText.filled(schedule.assignee?.mobile),
            isActive: schedule.isActiveSchedule,
            siteName: EmployeeText.filled(schedule.site?.name),
            siteMobile: EmployeeText.filled(schedule.site?.mobile),
            shiftName: EmployeeText.filled(schedule.shift?.name),
            hours: hours.isEmpty ? nil : hours,
            dates: from.flatMap { from in to.map { "\(from) To \($0)" } },
            instructions: instructions,
            actions: actions(for: schedule)
        )
    }

    /// The Flutter list's rules, on calendar days in the company's time zone.
    func actions(for schedule: CompanySchedule) -> [ScheduleAction] {
        let access = session.access
        let canUpdate = access.allows(ScheduleRules.update)
        let canDelete = access.allows(ScheduleRules.delete)
        let clock = clock
        let today = clock.today
        let from = ScheduleDay.text(schedule.fromDate, clock: clock)
        let to = ScheduleDay.text(schedule.toDate, clock: clock)
        let isActive = schedule.isActiveSchedule
        let nothingDeleted = !(schedule.site?.isDeletedRecord ?? false)
            && !(schedule.assignee?.isDeletedRecord ?? false)
            && !(schedule.shift?.isDeletedRecord ?? false)
        let nothingInactive = !(schedule.site?.isInactive ?? false)
            && !(schedule.assignee?.isInactive ?? false)
            && !(schedule.shift?.isInactive ?? false)
        let endsAfterToday = to.map { $0 > today } ?? false

        var actions: [ScheduleAction] = []
        if canUpdate, isActive, endsAfterToday, nothingDeleted, nothingInactive {
            actions.append(.edit)
        }
        if canUpdate, isActive, nothingDeleted, let to, earliestChangeDay(for: schedule) <= to {
            actions.append(.changePeriod)
        }
        if canDelete, let from, from > today {
            actions.append(.delete)
        }
        // The server asks `scheduling_update` to cancel, where the Flutter list asked for
        // the delete key.
        if canUpdate, isActive, endsAfterToday, nothingDeleted {
            actions.append(.cancel)
        }
        return actions
    }

    func earliestChangeDay(for schedule: CompanySchedule) -> String {
        let clock = clock
        return ScheduleRules.earliestChangeDay(
            today: clock.today,
            tomorrow: ScheduleDay.tomorrow(clock: clock),
            scheduleFrom: ScheduleDay.text(schedule.fromDate, clock: clock),
            shiftStart: schedule.shift?.startTime,
            now: ScheduleDay.timeNow(clock: clock)
        )
    }

    // MARK: Questions

    public func question(for action: ScheduleAction) -> EmployeeQuestion? {
        switch action {
        case .cancel:
            return EmployeeQuestion(
                title: .key(.areYouSure),
                message: .joined([.key(.cancelScheduleConfirmText), .verbatim("\n"), .key(.deleteScheduleTasksInactive)]),
                confirmTitle: .yesLabel,
                isDestructive: true
            )
        case .delete:
            return EmployeeQuestion(
                title: .key(.areYouSure),
                message: .joined([.key(.deleteScheduleConfirmText), .verbatim("\n"), .key(.deleteScheduleTasksInactive)]),
                confirmTitle: .delete,
                isDestructive: true
            )
        case .edit, .changePeriod:
            return nil
        }
    }

    // MARK: Opening

    public func add() {
        guard canAdd else { return }
        navigation.push(.scheduleForm(.add))
    }

    public func edit(_ schedule: CompanySchedule) {
        guard actions(for: schedule).contains(.edit) else { return }
        navigation.push(.scheduleForm(.edit(schedule)))
    }

    /// "Change Period" over any schedules; the sheet starts at the list's site.
    public func periodChangeForAny() -> PeriodChangeArguments? {
        canChangePeriods ? .open(workforce: workforce, site: initialSite) : nil
    }

    /// "Change Period" on one schedule. Once the schedule's last day has started, nothing
    /// can be changed any more, which the user is told.
    public func periodChange(for schedule: CompanySchedule) -> PeriodChangeArguments? {
        guard actions(for: schedule).contains(.changePeriod) else {
            if canChangePeriods, schedule.isActiveSchedule {
                messages.show(.key(.cannotChangeStartedScheduling), kind: .error)
            }
            return nil
        }
        return .schedule(schedule)
    }

    // MARK: Actions

    /// Runs a cancel or a delete the user confirmed.
    public func perform(_ action: ScheduleAction, on schedule: CompanySchedule) async {
        guard busyScheduleID == nil, actions(for: schedule).contains(action) else { return }
        busyScheduleID = schedule.id
        defer { busyScheduleID = nil }
        do {
            switch action {
            case .cancel:
                try await schedules.cancelSchedule(id: schedule.id)
                var updated = schedule
                updated.isCancel = 2
                list.update(updated)
                messages.showSuccess(.key(.cancelScheduleSuccessfully))
            case .delete:
                try await schedules.deleteSchedule(id: schedule.id)
                list.remove(id: schedule.id)
                messages.showSuccess(.key(.deleteScheduleSuccessfully))
            case .edit, .changePeriod:
                return
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
