import Foundation
import Observation
import MahamCore

/// The fields of the holiday form, in screen order.
public enum HolidayFormField: Sendable, Hashable {
    case day
    case title
}

/// "Add Holiday": a day from tomorrow on that is not already a holiday, and its title.
@MainActor
@Observable
public final class HolidayFormModel {
    public let arguments: HolidayFormArguments
    public private(set) var isSaving = false
    /// Set by a tap on "Continue" while a field is missing or wrong.
    public private(set) var check = FormCheck<HolidayFormField>()
    /// The chosen day, at midnight in the company's zone.
    public private(set) var day: Date?
    public private(set) var hasEditedTitle = false

    private var storedTitle = ""

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let holidays: any HolidayRepository
    @ObservationIgnored private let changes: HolidayChangeLog
    @ObservationIgnored private let now: @Sendable () -> Date

    public init(
        arguments: HolidayFormArguments,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        holidays: any HolidayRepository,
        changes: HolidayChangeLog,
        now: @escaping @Sendable () -> Date = { Date() }
    ) {
        self.arguments = arguments
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.holidays = holidays
        self.changes = changes
        self.now = now
    }

    public var canUse: Bool { session.access.allows(HolidayRules.update) }

    /// The company's clock: the day is chosen and sent as the company's calendar day.
    public var clock: CompanyClock { session.companyClock(now: now) }

    // MARK: Day

    /// From tomorrow to the first day of 2100, as the Flutter calendar offers them.
    public var dayRange: ClosedRange<Date> {
        let clock = self.clock
        let calendar = clock.calendar
        let today = calendar.startOfDay(for: clock.now())
        let tomorrow = calendar.date(byAdding: .day, value: 1, to: today) ?? today
        let last = calendar.date(from: DateComponents(year: 2100, month: 1, day: 1)) ?? tomorrow
        return tomorrow...max(tomorrow, last)
    }

    public func setDay(_ date: Date?) {
        guard let date else {
            day = nil
            return
        }
        let range = dayRange
        let start = clock.calendar.startOfDay(for: date)
        day = min(max(start, range.lowerBound), range.upperBound)
    }

    /// A day the list already holds. The Flutter calendar greys these out; the system
    /// calendar cannot, so the field says why the day cannot be kept.
    public var isDayTaken: Bool {
        guard let day else { return false }
        return arguments.takenDays.contains(clock.dayText(day))
    }

    public var dayError: DisplayText? {
        if isDayTaken { return .key(.holidayDayTaken) }
        return day == nil ? check.shows(.key(.pleaseSelectDate)) : nil
    }

    // MARK: Title

    /// Letters and spaces, at most fifty characters.
    public var title: String {
        get { storedTitle }
        set {
            let filtered = HolidayRules.filteredTitle(newValue)
            guard filtered != storedTitle else { return }
            storedTitle = filtered
            hasEditedTitle = true
        }
    }

    public var titleError: DisplayText? {
        check.shows(HolidayRules.titleRule.error(for: storedTitle), early: hasEditedTitle)
    }

    // MARK: Saving

    /// The form is complete and may be sent now.
    public var canSave: Bool {
        isSaveAvailable && invalidFields.isEmpty
    }

    /// "Continue" is tappable while nothing is being sent; an unfinished form does not grey
    /// it.
    public var isSaveAvailable: Bool { canUse && !isSaving }

    private var invalidFields: [HolidayFormField] {
        FormCheck<HolidayFormField>.failing(
            (.day, day == nil || isDayTaken),
            (.title, HolidayRules.titleRule.failure(for: storedTitle) != nil)
        )
    }

    public func save() async {
        guard isSaveAvailable, check.attempt(invalidFields), let day else { return }
        isSaving = true
        defer { isSaving = false }
        do {
            try await holidays.addHoliday(title: InputValidator.dartTrimmed(storedTitle), day: clock.dayText(day))
            changes.recordChange()
            messages.showSuccess(.key(.holidaySuccess))
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
