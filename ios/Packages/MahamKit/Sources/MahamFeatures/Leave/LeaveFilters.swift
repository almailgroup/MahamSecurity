import Foundation
import MahamCore

/// The filters of the company's leave list and of a site supervisor's employee leave list:
/// the overall status, the leave category and a range of days.
public struct LeaveFilters: Sendable, Hashable {
    public var status: LeaveStatus?
    public var category: LeaveCategory?
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?

    public init(status: LeaveStatus? = nil, category: LeaveCategory? = nil, fromDate: String? = nil, toDate: String? = nil) {
        self.status = status
        self.category = category
        self.fromDate = fromDate
        self.toDate = toDate
    }

    public var isApplied: Bool {
        status != nil || category != nil || fromDate != nil || toDate != nil
    }
}

/// The leave filter sheet while the user is still choosing. Nothing reaches the list until
/// "Apply".
public struct LeaveFilterDraft: Sendable {
    public var status: LeaveStatus?
    public var category: LeaveCategory?
    public var dates: DateRangeDraft

    /// - Parameter accountCreatedAt: the first day the range offers, as in the Flutter
    ///   sheet; the last is five years ahead.
    public init(applied: LeaveFilters, accountCreatedAt: Date?, clock: CompanyClock) {
        status = applied.status
        category = applied.category
        let now = clock.now()
        let latest = clock.calendar.date(byAdding: .year, value: 5, to: now) ?? now
        dates = DateRangeDraft(
            fromDay: applied.fromDate,
            toDay: applied.toDate,
            earliestDate: min(accountCreatedAt ?? now, now),
            latestDate: latest,
            canClear: applied.isApplied,
            clock: clock
        )
    }

    public var selection: LeaveFilters {
        LeaveFilters(status: status, category: category, fromDate: dates.fromDay, toDate: dates.toDay)
    }

    public static let statuses: [LeaveStatus] = LeaveStatus.filterChoices
    public static let categories: [LeaveCategory] = [.paid, .unpaid, .compOff, .floater]
}
