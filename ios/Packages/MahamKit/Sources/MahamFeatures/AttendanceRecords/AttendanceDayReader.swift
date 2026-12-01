import Foundation
import MahamCore

/// What is still open about the approval requests of a day.
public struct AttendanceApprovalBacklog: Sendable, Hashable {
    /// Requests the site supervisor has not answered.
    public var sitePending: Int
    /// Requests the site approved and the company has not answered.
    public var awaitingCompany: Int

    public init(sitePending: Int = 0, awaitingCompany: Int = 0) {
        self.sitePending = sitePending
        self.awaitingCompany = awaitingCompany
    }

    public var hasPending: Bool { sitePending > 0 || awaitingCompany > 0 }
}

/// The action that was taken on a day: a penalty, half a day, or absent.
public struct AttendanceDayAction: Sendable, Hashable {
    public let title: LKey
    /// The penalty in Kuwaiti dinar, written as the Flutter app writes it.
    public let amount: String?
    public let tone: AttendanceActionTone
    /// Where the action came from. Only the day overview names it.
    public let source: LKey?

    public init(title: LKey, amount: String? = nil, tone: AttendanceActionTone, source: LKey? = nil) {
        self.title = title
        self.amount = amount
        self.tone = tone
        self.source = source
    }
}

/// One side of a visit in the detail of a day: the check-in or the check-out.
public enum PunchSide: Sendable, Hashable {
    case checkIn
    case checkOut
}

/// The rules by which a day of attendance is read, shared by the list, the cards and the
/// detail. They are the Flutter app's, including where they look arbitrary.
public enum AttendanceDayReader {
    // MARK: Status

    /// A leave, a holiday or a week off decided for the day wins; otherwise the day shows
    /// what its punches say.
    public static func shownStatus(of day: DailyAttendance) -> AttendanceDayStatus? {
        switch day.status {
        case .leave, .holiday, .weekOff: return day.status
        case .present, .absent, .scheduled, nil: return day.autoStatus
        }
    }

    /// The visits by check-in time; a visit without one comes last.
    public static func sortedPeriods(of day: DailyAttendance) -> [AttendancePeriod] {
        day.periods.enumerated().sorted { first, second in
            switch (first.element.checkIn, second.element.checkIn) {
            case let (earlier?, later?) where earlier != later: return earlier < later
            case (.some, nil): return true
            case (nil, .some): return false
            default: return first.offset < second.offset
            }
        }.map(\.element)
    }

    // MARK: Hours and amounts

    /// `08h 05m`, as on a day's card.
    public static func paddedHours(minutes: Int?) -> String {
        let total = minutes ?? 0
        return String(format: "%02dh %02dm", total / 60, total % 60)
    }

    /// `8h 05m`, as in a person's own list.
    public static func hours(minutes: Int?) -> String {
        let total = minutes ?? 0
        return String(format: "%dh %02dm", total / 60, total % 60)
    }

    /// A whole amount without decimals, any other as it is.
    public static func amountText(_ amount: Double) -> String {
        if amount == amount.rounded(), abs(amount) < 1e15 {
            return String(Int(amount))
        }
        return String(amount)
    }

    /// The largest penalty any visit of the day carries.
    static func largestPenalty(of day: DailyAttendance) -> Double? {
        day.periods
            .flatMap { [$0.checkInPenaltyAmount, $0.checkOutPenaltyAmount] }
            .compactMap { $0 }
            .max()
    }

    // MARK: Approvals

    /// A side is closed once the visit itself says approved or rejected, or both approvers
    /// approved the request.
    static func isResolved(_ request: AttendanceApprovalRequest?, status: AttendanceApprovalStatus?) -> Bool {
        if status == .approved || status == .rejected { return true }
        return request?.isFullyApproved ?? false
    }

    static func isAwaitingCompany(_ request: AttendanceApprovalRequest) -> Bool {
        request.siteStatus == .approved && request.companyStatus == .pending
    }

    private static func count(
        _ request: AttendanceApprovalRequest?,
        status: AttendanceApprovalStatus?,
        into backlog: inout AttendanceApprovalBacklog
    ) {
        if isResolved(request, status: status) { return }
        if let request {
            if request.siteStatus == .pending {
                backlog.sitePending += 1
            } else if isAwaitingCompany(request) {
                backlog.awaitingCompany += 1
            }
        } else if status == .pending {
            backlog.sitePending += 1
        }
    }

    public static func backlog(of period: AttendancePeriod) -> AttendanceApprovalBacklog {
        var backlog = AttendanceApprovalBacklog()
        count(period.checkInApproval, status: period.checkInApprovalStatus, into: &backlog)
        count(period.checkOutApproval, status: period.checkOutApprovalStatus, into: &backlog)
        return backlog
    }

    public static func backlog(of day: DailyAttendance) -> AttendanceApprovalBacklog {
        day.periods.reduce(into: AttendanceApprovalBacklog()) { total, period in
            let own = backlog(of: period)
            total.sitePending += own.sitePending
            total.awaitingCompany += own.awaitingCompany
        }
    }

    /// The request of one side while it still waits for an answer; nil once it is closed
    /// or when there is none.
    public static func openRequest(of period: AttendancePeriod, side: PunchSide) -> AttendanceApprovalRequest? {
        let request = side == .checkIn ? period.checkInApproval : period.checkOutApproval
        let status = side == .checkIn ? period.checkInApprovalStatus : period.checkOutApprovalStatus
        guard let request, !isResolved(request, status: status) else { return nil }
        return request.siteStatus == .pending || isAwaitingCompany(request) ? request : nil
    }

    /// Whose turn it is: the company answers while its own status is pending; a site
    /// supervisor only while neither has answered.
    public static func canAnswer(_ request: AttendanceApprovalRequest, as accountType: AccountType) -> Bool {
        switch accountType {
        case .company, .companyRole, .admin, .subAdmin:
            return request.companyStatus == .pending
        case .siteSupervisor:
            return request.siteStatus == .pending && request.companyStatus == .pending
        default:
            return false
        }
    }

    // MARK: Actions taken on the day

    /// The action a day's card names under its effective hours.
    public static func cardAction(of day: DailyAttendance) -> AttendanceDayAction? {
        if day.hasManualEntryAction, let type = day.manualEntryActionType {
            switch type {
            case 1:
                return AttendanceDayAction(
                    title: .attendanceApprovalPenaltyDeduction,
                    amount: day.manualEntryPenaltyAmount.map(amountText),
                    tone: .danger
                )
            case 2: return AttendanceDayAction(title: .attendanceApprovalHalfDay, tone: .warning)
            case 3: return AttendanceDayAction(title: .attendanceApprovalAbsent, tone: .danger)
            default: return nil
            }
        }
        if day.hasApprovalRejection, let type = day.approvalRejectionActionType {
            switch type {
            case 3:
                return AttendanceDayAction(
                    title: .attendanceApprovalPenaltyDeduction,
                    amount: largestPenalty(of: day).map(amountText),
                    tone: .danger
                )
            case 2: return AttendanceDayAction(title: .attendanceApprovalHalfDay, tone: .warning)
            case 1: return AttendanceDayAction(title: .attendanceApprovalAbsent, tone: .danger)
            default: return nil
            }
        }
        return nil
    }

    /// The "final action" of the day overview, with where it came from.
    public static func finalAction(of day: DailyAttendance) -> AttendanceDayAction? {
        if day.hasManualEntryAction {
            switch day.manualEntryActionType {
            case 1:
                return AttendanceDayAction(
                    title: .attendanceDeductPenalty,
                    amount: day.manualEntryPenaltyAmount.map(amountText),
                    tone: .danger,
                    source: .attendanceFromManualEntry
                )
            case 2:
                return AttendanceDayAction(
                    title: .attendanceApprovalHalfDay, tone: .warning, source: .attendanceFromManualEntry
                )
            case 3:
                return AttendanceDayAction(
                    title: .attendanceApprovalAbsent, tone: .danger, source: .attendanceFromManualEntry
                )
            default:
                return nil
            }
        }

        let type = day.dayFinalActionType ?? (day.hasApprovalRejection ? day.approvalRejectionActionType : nil)
        let source = finalActionSource(of: day)
        switch type {
        case 3:
            let amount = day.dayFinalActionPenaltyAmount ?? largestPenalty(of: day)
            return AttendanceDayAction(
                title: .attendanceDeductPenalty, amount: amount.map(amountText), tone: .danger, source: source
            )
        case 2:
            return AttendanceDayAction(title: .attendanceApprovalHalfDay, tone: .warning, source: source)
        case 1:
            return AttendanceDayAction(title: .attendanceApprovalAbsent, tone: .danger, source: source)
        default:
            return nil
        }
    }

    private static func finalActionSource(of day: DailyAttendance) -> LKey? {
        if day.dayFinalActionSource == 2 { return .attendanceFromMissedSelfie }
        if day.dayFinalActionSource == 1 || day.hasApprovalRejection {
            return day.dayFinalActionApprovalType == 2 ? .attendanceFromEarlyCheckOut : .attendanceFromLateCheckIn
        }
        return nil
    }

    /// What a pending manual change asks for.
    public static func title(of request: PendingManualEntry) -> LKey {
        switch request.actionType {
        case 5: return .manualEntryAttendanceEdited
        case 4: return .delete
        case 3: return .attendanceApprovalAbsent
        case 2: return .attendanceApprovalHalfDay
        case 1: return .attendanceApprovalPenalty
        default: return .pending
        }
    }

    // MARK: Names

    /// The short form of the name of whoever entered a time by hand, for the badge beside
    /// it: "A KHAN", "AR" or, for a single word, its first letters.
    public static func badgeInitials(of name: String?) -> String {
        guard let name else { return "?" }
        let primary = name.split(separator: "/", omittingEmptySubsequences: false).first.map(String.init) ?? ""
        let parts = primary.split(whereSeparator: { $0.isWhitespace }).map(String.init)
        guard let first = parts.first, let last = parts.last else { return "?" }
        if parts.count == 1 {
            return (first.count <= 4 ? first : String(first.prefix(3))).uppercased()
        }
        let initial = String(first.prefix(1)).uppercased()
        return last.count <= 4 ? "\(initial) \(last.uppercased())" : initial + String(last.prefix(1)).uppercased()
    }

    /// A name with its first letter in upper case.
    public static func capitalized(_ name: String?) -> String? {
        guard let name = name?.trimmingCharacters(in: .whitespacesAndNewlines), !name.isEmpty else { return nil }
        return name.prefix(1).uppercased() + name.dropFirst()
    }
}
