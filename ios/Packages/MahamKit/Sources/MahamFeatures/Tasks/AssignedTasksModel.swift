import Foundation
import Observation
import MahamCore

/// The signed-in user's own task days: the "Tasks/Logs" tab of a guard and a site
/// supervisor, where a task notification also leads, and the "Site" tab of a site
/// supervisor's task list, which adds filters. A day appears once its assignee has checked
/// in on it.
@MainActor
@Observable
public final class AssignedTasksModel {
    public let list: PagedList<TaskDayEntry>
    public private(set) var filters = AssignedTaskFilters()

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let changes: TaskChangeLog
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<AssignedTaskQuery>
    @ObservationIgnored private var seenDayRevision: Int
    @ObservationIgnored private var seenListRevision: Int
    @ObservationIgnored private let remembersFilters: Bool
    /// Whether the user is checked in, as Home last read it; nil while unknown.
    @ObservationIgnored private let checkInState: (@MainActor () -> Bool?)?
    /// Starts the check-in, as the button of Home's attendance card does.
    @ObservationIgnored private let checkIn: (@MainActor () -> Void)?
    /// The list was read while the user was not checked in.
    @ObservationIgnored private var loadedBeforeCheckIn = false

    /// - Parameters:
    ///   - remembersFilters: true for the site supervisor's "Site" tab, the one place with a
    ///     filter button; the Tasks/Logs tab must not open on a filter it cannot show.
    ///   - checkInState: Whether the user is checked in, nil while unknown. The Tasks tab
    ///     passes it, so that its empty list says why it is empty.
    ///   - checkIn: Starts the check-in from the empty list.
    public init(
        session: SessionStore,
        navigation: NavigationState,
        tasks: any TaskRepository,
        changes: TaskChangeLog,
        configuration: AppConfiguration? = nil,
        timekeeper: Timekeeper = .system,
        remembersFilters: Bool = false,
        checkInState: (@MainActor () -> Bool?)? = nil,
        checkIn: (@MainActor () -> Void)? = nil
    ) {
        self.checkInState = checkInState
        self.checkIn = checkIn
        self.session = session
        self.navigation = navigation
        self.changes = changes
        self.configuration = configuration
        self.timekeeper = timekeeper
        self.seenDayRevision = changes.dayRevision
        self.seenListRevision = changes.dayListRevision
        self.remembersFilters = remembersFilters
        let recalled: AssignedTaskFilters? = remembersFilters
            ? session.filterMemory.recall(AssignedTaskFilters.self, in: AssignedTasksModel.self)
            : nil
        let remembered: AssignedTaskFilters = recalled ?? AssignedTaskFilters()
        let criteria = SharedValue(remembered.query)
        self.filters = remembered
        self.criteria = criteria
        self.list = PagedList<TaskDayEntry> { page, limit in
            let answer = try await tasks.assignedTaskDays(criteria.current, page: page, limit: limit)
            let entries = answer.days.enumerated().map { index, day in
                TaskDayEntry(id: day.id ?? "page-\(page)-\(index)", day: day)
            }
            return Page(items: entries, total: answer.total)
        }
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    /// Guards and site supervisors; the server refuses everyone else.
    public var canView: Bool {
        session.accountType == .guard || session.accountType == .siteSupervisor
    }

    public var isFilterApplied: Bool { filters.isApplied }

    /// The user is known not to be checked in, which is why the list is empty: a day
    /// appears only once its assignee has checked in.
    public var needsCheckIn: Bool {
        guard canView, let checkedIn = checkInState?() else { return false }
        return !checkedIn
    }

    /// The words of the empty list: "Check in to see your tasks." before the check-in.
    public var emptyTitle: LKey { needsCheckIn ? .tasksCheckInFirst : .noTasksListFound }

    /// The empty list offers "Check-in" while the user is not checked in.
    public var offersCheckIn: Bool { needsCheckIn && checkIn != nil }

    /// The empty list's "Check-in": Home, and the check-in its attendance card starts.
    public func startCheckIn() {
        guard offersCheckIn else { return }
        checkIn?()
    }

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
        loadedBeforeCheckIn = needsCheckIn
    }

    /// Call when the screen comes back to the front. A day updated on its detail replaces
    /// its row, keeping the assignee and the task's files the detail's answer lacks; when
    /// the new state could not be read, the list loads again. A list read before the
    /// check-in loads again once the user has checked in, since the days appear with it.
    public func reappeared() async {
        guard canView else { return }
        if loadedBeforeCheckIn, !needsCheckIn, checkInState?() == true {
            loadedBeforeCheckIn = false
            await list.refresh()
            return
        }
        if changes.dayListRevision != seenListRevision {
            seenListRevision = changes.dayListRevision
            seenDayRevision = changes.dayRevision
            await list.refresh()
            return
        }
        guard changes.dayRevision != seenDayRevision else { return }
        seenDayRevision = changes.dayRevision
        for entry in list.items {
            guard let updated = changes.updatedDays[entry.id], updated != entry.day else { continue }
            var day = updated
            day.person = entry.day.person
            day.taskDocuments = entry.day.taskDocuments
            list.update(TaskDayEntry(id: entry.id, day: day))
        }
    }

    // MARK: Filters (a site supervisor's "Site" tab)

    public func makeFilterDraft() -> AssignedTaskFilterDraft {
        AssignedTaskFilterDraft(applied: filters, accountCreatedAt: session.user?.createdAt, clock: clock)
    }

    public func apply(_ draft: AssignedTaskFilterDraft) async {
        filters = draft.selection
        rememberFilters()
        criteria.current = filters.query
        await list.reload()
    }

    public func clearFilters() async {
        filters = AssignedTaskFilters()
        rememberFilters()
        criteria.current = filters.query
        await list.reload()
    }

    private func rememberFilters() {
        guard remembersFilters else { return }
        session.filterMemory.remember(filters, in: AssignedTasksModel.self, unfiltered: AssignedTaskFilters())
    }

    // MARK: Rows

    public func card(for entry: TaskDayEntry) -> TaskDayCard {
        TaskDayCard(
            day: entry.day,
            style: .assignee,
            selectedAttempt: TaskDayRules.latestAttemptIndex(of: entry.day),
            viewer: session.accountType,
            userID: session.user?.id,
            clock: clock,
            configuration: configuration
        )
    }

    public func open(_ entry: TaskDayEntry) {
        navigation.push(.assignedTaskDay(entry.day))
    }
}
