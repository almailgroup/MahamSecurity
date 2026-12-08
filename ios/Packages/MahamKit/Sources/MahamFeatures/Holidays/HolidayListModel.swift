import Foundation
import Observation
import MahamCore

/// "Holiday List" under Settings: the company's holidays, latest first, each with its
/// delete button for those who may change them, and "Add Holiday" at the bottom.
@MainActor
@Observable
public final class HolidayListModel {
    public let list: PagedList<Holiday>
    /// The holiday being removed; the screen shows the blocking loader meanwhile.
    public private(set) var busyHolidayID: String?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let holidays: any HolidayRepository
    @ObservationIgnored private let changes: HolidayChangeLog
    @ObservationIgnored private let now: @Sendable () -> Date
    @ObservationIgnored private var seenRevision: Int

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        holidays: any HolidayRepository,
        changes: HolidayChangeLog,
        now: @escaping @Sendable () -> Date = { Date() }
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.holidays = holidays
        self.changes = changes
        self.now = now
        self.seenRevision = changes.revision
        self.list = PagedList<Holiday> { page, limit in
            let answer = try await holidays.holidays(page: page, limit: limit)
            return Page(items: answer.holidays, total: answer.total)
        }
    }

    // MARK: Who sees what

    public var canView: Bool { session.access.allows(HolidayRules.view) }

    public var canAdd: Bool { session.access.allows(HolidayRules.update) }

    public var canDelete: Bool { session.access.allows(HolidayRules.update) }

    private var clock: CompanyClock { session.companyClock(now: now) }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    /// Call when the screen comes back to the front: the list loads again after a holiday
    /// was added above it.
    public func reappeared() async {
        guard canView, changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        await list.refresh()
    }

    public func refresh() async {
        guard canView else { return }
        await list.refresh()
    }

    // MARK: Cards

    /// The month and weekday are in the app's language, the digits Western; the day is the
    /// company's.
    public func card(for holiday: Holiday, languageCode: String) -> HolidayCard {
        let clock = self.clock
        let date = holiday.date
        return HolidayCard(
            id: holiday.id ?? "",
            title: holiday.title ?? "",
            month: date.map { clock.text($0, pattern: "MMM", languageCode: languageCode) } ?? "",
            dayOfMonth: date.map { clock.text($0, pattern: "d") } ?? "",
            date: date.map { clock.dayText($0) } ?? "",
            weekday: date.map { clock.text($0, pattern: "EEEE", languageCode: languageCode) } ?? "",
            canDelete: canDelete && holiday.id != nil
        )
    }

    // MARK: Adding and removing

    /// Opens "Add Holiday" with the days of the holidays loaded so far, as the Flutter
    /// list passes them.
    public func add() {
        guard canAdd else { return }
        let clock = self.clock
        let taken = Set(list.items.compactMap { $0.date.map(clock.dayText) })
        navigation.push(.holidayForm(HolidayFormArguments(takenDays: taken)))
    }

    public var deleteQuestion: EmployeeQuestion {
        EmployeeQuestion(title: .key(.delete), message: .key(.deleteDesc), confirmTitle: .delete, isDestructive: true)
    }

    /// Removes a holiday the user confirmed.
    public func delete(_ holiday: Holiday) async {
        guard canDelete, busyHolidayID == nil, let id = holiday.id else { return }
        busyHolidayID = id
        defer { busyHolidayID = nil }
        do {
            try await holidays.deleteHoliday(id: id)
            list.remove(id: holiday.id)
            messages.showSuccess(.key(.holidayDeletedSuccessfully))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
