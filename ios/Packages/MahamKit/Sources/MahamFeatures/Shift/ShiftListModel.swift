import Foundation
import Observation
import MahamCore

/// What one schedule's card on the "Shift" list shows.
public struct ShiftCard: Sendable, Hashable {
    /// The shift's name as the company wrote it; the screen puts the word "Shift" after it.
    public let shiftName: String
    /// `08:00 AM to 04:30 PM`. "to" is English in every language, as in the Flutter app.
    public let hours: String
    public let siteName: String
    public let siteEmail: String
    public let siteMobile: String
    /// `yyyy-MM-dd` in the company's time zone.
    public let fromDate: String
    public let toDate: String
    public let address: String

    public init(shift: AssignedShift, clock: CompanyClock) {
        shiftName = shift.shift?.name?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        hours = Self.hours(of: shift.shift)
        siteName = shift.site?.name ?? ""
        siteEmail = shift.site?.email ?? ""
        siteMobile = shift.site?.mobile ?? ""
        fromDate = shift.fromDate.map(clock.dayText) ?? ""
        toDate = shift.toDate.map(clock.dayText) ?? ""
        address = shift.site?.address?.fullAddress ?? ""
    }

    static func hours(of timing: ShiftTiming?) -> String {
        "\(CompanyClock.twelveHour(timing?.startTime ?? "")) to \(CompanyClock.twelveHour(timing?.endTime ?? ""))"
    }
}

/// The user's own schedules ("Shift"): the bottom bar destination of guards and site
/// supervisors, also opened by the "schedule created" notification. A paged list with a
/// search and a filter by dates; a card opens the schedule in full.
@MainActor
@Observable
public final class ShiftListModel {
    /// One schedule in the list.
    public struct Entry: Sendable, Hashable, Identifiable {
        public let id: String
        public let shift: AssignedShift
    }

    public let list: PagedList<Entry>
    /// The applied date filter, `yyyy-MM-dd`.
    public private(set) var fromDay: String?
    public private(set) var toDay: String?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let criteria: SharedValue<AssignedShiftQuery>
    @ObservationIgnored private let searchField: ListSearch

    /// The filter's dates reach this far beyond today, as in the Flutter sheet.
    public static let yearsAhead = 5

    public init(
        session: SessionStore,
        navigation: NavigationState,
        scheduling: any SchedulingRepository,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.timekeeper = timekeeper
        let criteria = SharedValue(AssignedShiftQuery(workforce: Self.workforce(for: session.accountType)))
        let remembered = session.filterMemory.recall(RememberedDays.self, in: ShiftListModel.self) ?? RememberedDays()
        criteria.current.fromDate = remembered.fromDay
        criteria.current.toDate = remembered.toDay
        self.fromDay = remembered.fromDay
        self.toDay = remembered.toDay
        self.criteria = criteria
        // The Flutter list trims and lower-cases what is typed.
        self.searchField = ListSearch(sleep: timekeeper.sleep) { text in
            text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        }
        self.list = PagedList<Entry> { page, limit in
            let answer = try await scheduling.assignedShifts(criteria.current, page: page, limit: limit)
            let entries = answer.shifts.enumerated().map { index, shift in
                Entry(id: shift.id ?? "page-\(page)-\(index)", shift: shift)
            }
            return Page(items: entries, total: answer.total)
        }
    }

    /// A site supervisor's schedules are mixed with those of the employees at their sites;
    /// the list asks for the supervisor's own only.
    static func workforce(for accountType: AccountType) -> Workforce? {
        accountType == .siteSupervisor ? .siteSupervisors : nil
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    public var isFilterApplied: Bool {
        fromDay != nil || toDay != nil
    }

    // MARK: Search and filter

    /// Call with every change of the search text; the list loads again once typing stops.
    public func search(_ text: String) async {
        guard let query = await searchField.settle(text) else { return }
        criteria.current.search = query
        await list.reload()
    }

    /// The filter sheet starts from the applied dates. Days run from the day the account
    /// was created, in the company's time zone, to five years from today.
    public func makeFilterDraft() -> DateRangeDraft {
        let clock = clock
        let now = clock.now()
        let created = session.user?.createdAt.map { clock.calendar.startOfDay(for: $0) }
        let latest = clock.calendar.date(byAdding: .year, value: Self.yearsAhead, to: now) ?? now
        return DateRangeDraft(
            fromDay: fromDay,
            toDay: toDay,
            earliestDate: created ?? clock.calendar.startOfDay(for: now),
            latestDate: latest,
            canClear: isFilterApplied,
            clock: clock
        )
    }

    public func apply(_ draft: DateRangeDraft) async {
        fromDay = draft.fromDay
        toDay = draft.toDay
        await reloadWithFilter()
    }

    public func clearFilters() async {
        fromDay = nil
        toDay = nil
        await reloadWithFilter()
    }

    private func reloadWithFilter() async {
        session.filterMemory.remember(
            RememberedDays(fromDay: fromDay, toDay: toDay),
            in: ShiftListModel.self,
            unfiltered: RememberedDays()
        )
        criteria.current.fromDate = fromDay
        criteria.current.toDate = toDay
        await list.reload()
    }

    // MARK: Rows

    public func card(for entry: Entry) -> ShiftCard {
        ShiftCard(shift: entry.shift, clock: clock)
    }

    public func open(_ entry: Entry) {
        navigation.push(.shiftDetails(entry.shift))
    }
}
