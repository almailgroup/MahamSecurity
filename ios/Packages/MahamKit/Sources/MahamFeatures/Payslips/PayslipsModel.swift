import Foundation
import Observation
import MahamCore

/// Whose payslip of which month a details screen shows.
public struct PayslipPeriod: Sendable, Hashable {
    /// The employee's user id, which the download names (`guardId`).
    public let personID: String
    /// 1 to 12.
    public let month: Int
    public let year: Int

    public init(personID: String, month: Int, year: Int) {
        self.personID = personID
        self.month = month
        self.year = year
    }
}

/// The calendar months, for titles.
public enum CalendarMonth {
    /// The translated name of a month number, or nil outside 1 to 12.
    public static func title(_ month: Int) -> LKey? {
        let names: [LKey] = [
            .january, .february, .march, .april, .may, .june,
            .july, .august, .september, .october, .november, .december,
        ]
        guard (1...12).contains(month) else { return nil }
        return names[month - 1]
    }
}

/// "Payslips" for guards and site supervisors: a year to choose, and its months from the
/// month the person joined to the current one, newest first. A month opens its payslip.
@MainActor
@Observable
public final class PayslipsModel {
    public private(set) var selectedYear: Int

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(session: SessionStore, navigation: NavigationState, timekeeper: Timekeeper = .system) {
        self.session = session
        self.navigation = navigation
        self.timekeeper = timekeeper
        let clock = session.companyClock(now: timekeeper.now)
        selectedYear = clock.calendar.component(.year, from: clock.now())
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    /// The day the person joined: the employee record's join date, else the day the
    /// account was created. Nil when neither is known; then there is nothing to choose.
    public var joinDate: Date? {
        session.user?.guardDetails?.joinDate ?? session.user?.createdAt
    }

    /// From the current year back to the year the person joined.
    public var years: [Int] {
        guard let joinDate else { return [] }
        let calendar = clock.calendar
        let current = calendar.component(.year, from: clock.now())
        let first = calendar.component(.year, from: joinDate)
        guard first <= current else { return [] }
        return Array((first...current).reversed())
    }

    /// The months of the selected year that can have a payslip, newest first: from the
    /// join month in the year of joining, up to and including the current month in the
    /// current year.
    public var months: [Int] {
        guard let joinDate else { return [] }
        let calendar = clock.calendar
        let now = clock.now()
        let currentYear = calendar.component(.year, from: now)
        let joinYear = calendar.component(.year, from: joinDate)
        guard selectedYear >= joinYear, selectedYear <= currentYear else { return [] }
        let first = selectedYear == joinYear ? calendar.component(.month, from: joinDate) : 1
        let last = selectedYear == currentYear ? calendar.component(.month, from: now) : 12
        guard first <= last else { return [] }
        return Array((first...last).reversed())
    }

    public func select(year: Int) {
        guard years.contains(year) else { return }
        selectedYear = year
    }

    /// The payslip is the person's own: the employee record's user, else the account.
    public var personID: String {
        let fromRecord = session.user?.guardDetails?.userID?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return fromRecord.isEmpty ? (session.user?.id ?? "") : fromRecord
    }

    public func open(month: Int) {
        navigation.push(.payslipDetails(PayslipPeriod(personID: personID, month: month, year: selectedYear)))
    }
}
