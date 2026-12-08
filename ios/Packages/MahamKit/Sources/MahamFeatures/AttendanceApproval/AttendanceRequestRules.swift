import Foundation
import Observation
import MahamCore

/// A status word on a card, in its colour.
public struct RequestBadge: Sendable, Hashable {
    public let title: LKey
    public let tint: TaskTint

    public init(title: LKey, tint: TaskTint) {
        self.title = title
        self.tint = tint
    }
}

/// Lets the approval and manual entry lists know that a request changed on a screen above
/// them, so they load again when the user comes back.
@MainActor
@Observable
public final class ApprovalChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}

/// The rules of late check-in and early check-out requests (Flutter
/// `attendance_approval_helpers.dart`), checked against the server's routes.
public enum AttendanceApprovalRules {
    /// The list and the details: staff need `attendance_approval_list`.
    public static let list = AccessRule.managers(.key(.attendanceApprovalList))
    /// Approve and reject: staff need `attendance_approval_add`.
    public static let answer = AccessRule.managers(.key(.attendanceApprovalAdd))
    /// Revoking the day's final action: the owner, and staff with `penalty_review`.
    public static let revoke = AccessRule.company(.key(.penaltyReview))
    /// The server takes rejection reasons of 2 to 500 characters.
    public static let minimumReasonLength = 2
    public static let maximumReasonLength = 500

    private static let pending = AttendanceApprovalStatus.pending.rawValue
    private static let rejected = AttendanceApprovalStatus.rejected.rawValue

    static func isPending(_ status: Int?) -> Bool {
        status == nil || status == pending
    }

    /// Whose turn it is: a site supervisor while neither step answered, the company while
    /// its own step waits and the site has answered or passed the request on. The server
    /// refuses the company with `Site_approval_required` before that, so a request still
    /// waiting for the site is read-only there.
    public static func isOpen(_ approval: AttendanceApproval, for accountType: AccountType) -> Bool {
        switch accountType {
        case .siteSupervisor: return isPending(approval.siteStatus) && isPending(approval.companyStatus)
        case .company, .companyRole: return isPending(approval.companyStatus) && siteHasAnswered(approval.siteStatus)
        default: return false
        }
    }

    /// The site step the company may act after (`isAttendanceCompanyVisibleSiteStatus`).
    static func siteHasAnswered(_ status: Int?) -> Bool {
        switch status.flatMap(AttendanceApprovalStatus.init(rawValue:)) {
        case .approved?, .rejected?, .escalated?: return true
        case .pending?, nil: return false
        }
    }

    static func isRevocableAction(_ action: Int?) -> Bool {
        action.flatMap(AttendanceRejectionAction.init(rawValue:)) != nil
    }

    /// Only the rejection that decides the day now, with Absent, Half day or Penalty, and
    /// not revoked yet.
    public static func mayRevokeDayFinal(_ approval: AttendanceApproval) -> Bool {
        guard approval.penaltyRevoked != true, approval.isDayFinalAttendanceAction == true else { return false }
        guard approval.companyStatus == rejected else { return false }
        return isRevocableAction(approval.rejectionActionType)
    }

    public static func ownership(of approval: AttendanceApproval) -> DayFinalOwnership? {
        if approval.isDayFinalAttendanceAction == true { return .current }
        guard approval.companyStatus == rejected, isRevocableAction(approval.rejectionActionType) else { return nil }
        return approval.penaltyRevoked == true ? .revoked : .replaced
    }

    /// The Employees and Site Supervisors tabs.
    public static func showsWorkforceTabs(_ accountType: AccountType) -> Bool {
        [.company, .companyRole, .siteSupervisor].contains(accountType)
    }

    /// A site supervisor's list reads the status filters from the site's side.
    public static func isSiteSide(_ accountType: AccountType) -> Bool {
        accountType == .siteSupervisor
    }

    /// The site statuses the filter offers. The company's list holds only requests the
    /// site answered or passed on, and the server answers a pending site filter there
    /// with an empty list.
    public static func siteStatusChoices(isSiteSide: Bool) -> [AttendanceApprovalStatus] {
        isSiteSide ? AttendanceApprovalStatus.allCases : [.approved, .rejected, .escalated]
    }

    /// The company step is never escalated.
    public static let companyStatusChoices: [AttendanceApprovalStatus] = [.pending, .approved, .rejected]

    /// A rejection reason: required, and at least two characters as the server needs.
    public static func reasonFailure(_ text: String) -> DisplayText? {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return .key(.attendanceApprovalReasonEmptyError) }
        if trimmed.count < minimumReasonLength { return .key(.reasonMinimumLength) }
        return nil
    }

    /// Keeps a typed reason within the server's limit.
    static func limited(_ text: String) -> String {
        text.count > maximumReasonLength ? String(text.prefix(maximumReasonLength)) : text
    }
}

/// The rules of manual entry requests (Flutter `manual_entry_helpers.dart`), checked
/// against the server's routes.
public enum ManualEntryRules {
    /// The list and the details: staff need `manual_entry_list`.
    public static let list = AccessRule.managers(.key(.manualEntryList))
    /// Approve and reject: the owner, and staff with `manual_entry_add`. Site supervisors
    /// may not.
    public static let answer = AccessRule.company(.key(.manualEntryAdd))
    /// Withdrawing a pending request: site supervisors only.
    public static let cancel = AccessRule.siteSupervisors
    /// Revoking the day's final action: the owner, and staff with `penalty_review`.
    public static let revoke = AccessRule.company(.key(.penaltyReview))

    /// The statuses the filter offers. A replaced request is not one of them.
    public static let statusChoices: [ManualEntryStatus] = [.pending, .applied, .rejected, .cancelled, .revoked]

    static func isPending(_ request: ManualEntryRequest) -> Bool {
        request.status == ManualEntryStatus.pending.rawValue
    }

    /// What the request did once it was applied, else what it asked for.
    static func appliedAction(of request: ManualEntryRequest) -> Int? {
        request.appliedActionType ?? request.actionType
    }

    static func isRevocableAction(_ action: Int?) -> Bool {
        guard let action, let known = ManualEntryAction(rawValue: action) else { return false }
        return ManualEntryAction.dayActions.contains(known)
    }

    /// Only the applied request that decides the day now, with Penalty, Half day or Absent.
    public static func mayRevokeDayFinal(_ request: ManualEntryRequest) -> Bool {
        guard request.isDayFinalAttendanceAction == true, request.status == ManualEntryStatus.applied.rawValue else {
            return false
        }
        return isRevocableAction(appliedAction(of: request))
    }

    public static func ownership(of request: ManualEntryRequest) -> DayFinalOwnership? {
        guard isRevocableAction(appliedAction(of: request)) else { return nil }
        if request.isDayFinalAttendanceAction == true { return .current }
        if request.status == ManualEntryStatus.revoked.rawValue { return .revoked }
        if request.status == ManualEntryStatus.superseded.rawValue { return .replaced }
        return nil
    }

    /// The company side sees the site of each request.
    public static func showsSite(_ accountType: AccountType) -> Bool {
        accountType == .company || accountType == .companyRole
    }

    /// The company applied another action than the site asked for.
    static func hasDifferentCompanyAction(_ request: ManualEntryRequest) -> Bool {
        guard request.status == ManualEntryStatus.applied.rawValue, let applied = request.appliedActionType else {
            return false
        }
        return applied != (request.actionType ?? ManualEntryAction.editAttendance.rawValue)
    }
}

/// The words, colours and times of the approval and manual entry screens.
public enum AttendanceRequestText {
    static let dash = "\u{2014}"

    // MARK: Approval requests

    /// A step of an approval request: pending, approved, rejected or escalated.
    public static func approvalStatus(_ status: Int?) -> RequestBadge {
        switch status.flatMap(AttendanceApprovalStatus.init(rawValue:)) {
        case .approved?: return RequestBadge(title: .attendanceApprovalApproved, tint: .hex(TaskColors.green))
        case .rejected?: return RequestBadge(title: .attendanceApprovalRejected, tint: .danger)
        case .escalated?: return RequestBadge(title: .escalated, tint: .hex(0x3B82F6))
        case .pending?, nil: return RequestBadge(title: .attendanceApprovalPending, tint: .hex(TaskColors.yellow))
        }
    }

    public static func approvalType(_ type: Int?) -> LKey {
        switch type.flatMap(AttendanceApprovalType.init(rawValue:)) {
        case .lateCheckIn?: return .attendanceApprovalLateCheckIn
        case .earlyCheckOut?: return .attendanceApprovalEarlyCheckOut
        case nil: return .unknown
        }
    }

    /// The type as a history group names it.
    static func approvalTypeTitle(_ type: Int?) -> LKey {
        switch type.flatMap(AttendanceApprovalType.init(rawValue:)) {
        case .lateCheckIn?: return .attendanceApprovalLateCheckInTitle
        case .earlyCheckOut?: return .attendanceApprovalEarlyCheckOutTitle
        case nil: return .unknown
        }
    }

    /// `1h 20m`, `45m`, `2h`; `0m` without a deviation.
    public static func duration(minutes: Int?) -> String {
        let total = minutes ?? 0
        guard total > 0 else { return "0m" }
        let hours = total / 60
        let rest = total % 60
        if hours == 0 { return "\(rest)m" }
        if rest == 0 { return "\(hours)h" }
        return "\(hours)h \(rest)m"
    }

    /// "arrived 20m late", "left 1h early".
    public static func deviation(type: Int?, minutes: Int?) -> DisplayText? {
        guard let minutes, minutes > 0 else { return nil }
        let text = duration(minutes: minutes)
        switch type.flatMap(AttendanceApprovalType.init(rawValue:)) {
        case .lateCheckIn?: return .key(.attendanceApprovalArrivedLate, [text])
        case .earlyCheckOut?: return .key(.attendanceApprovalLeftEarly, [text])
        case nil: return .verbatim(text)
        }
    }

    /// What a rejection does to the day, as the reject form and the card name it.
    public static func rejectionAction(_ action: Int?) -> LKey? {
        action.flatMap(AttendanceRejectionAction.init(rawValue:))?.title
    }

    /// A penalty: whole amounts without decimals, others as they are.
    public static func amount(_ value: Double) -> String {
        SelfieRequestText.number(value)
    }

    /// `05 Dec 2026` and `02:30 PM` in the company's time.
    static func day(_ date: Date?, pattern: String, clock: CompanyClock, languageCode: String) -> String {
        guard let date else { return dash }
        return clock.text(date, pattern: pattern, languageCode: languageCode)
    }

    // MARK: Manual entry requests

    public static func manualStatus(_ status: Int?) -> RequestBadge {
        switch status.flatMap(ManualEntryStatus.init(rawValue:)) {
        case .applied?: return RequestBadge(title: .attendanceApprovalApproved, tint: .hex(TaskColors.green))
        case .rejected?: return RequestBadge(title: .attendanceApprovalRejected, tint: .danger)
        case .cancelled?: return RequestBadge(title: .cancelled, tint: .muted)
        case .superseded?: return RequestBadge(title: .replaced, tint: .hex(TaskColors.yellow))
        case .revoked?: return RequestBadge(title: .penaltyStatusRevoked, tint: .hex(TaskColors.yellow))
        case .pending?, nil: return RequestBadge(title: .attendanceApprovalPending, tint: .hex(TaskColors.yellow))
        }
    }

    /// A manual entry's action: "Deduct penalty from salary (KWD 5)", "Half Day", "Absent",
    /// "Delete attendance", "Attendance edited", or "Check-in / Check-out" for times only.
    public static func manualAction(_ action: Int?, penalty: Double?) -> DisplayText {
        switch action.flatMap(ManualEntryAction.init(rawValue:)) {
        case .penalty?:
            guard let penalty else { return .key(.attendanceDeductPenalty) }
            return .key(.manualEntryActionPenaltyAmount, [amount(penalty)])
        case .halfDay?: return .key(.attendanceApprovalHalfDay)
        case .absent?: return .key(.attendanceApprovalAbsent)
        case .deleteAttendance?: return .key(.manualEntryActionDelete)
        case .editAttendance?: return .key(.manualEntryAttendanceEdited)
        case nil: return .key(.manualEntryActionTimes)
        }
    }

    /// The action as a history group or a day's request names it.
    static func manualActionTitle(_ action: Int?) -> LKey {
        switch action.flatMap(ManualEntryAction.init(rawValue:)) {
        case .penalty?: return .attendanceApprovalPenaltyDeduction
        case .halfDay?: return .attendanceApprovalHalfDay
        case .absent?: return .attendanceApprovalAbsent
        case .deleteAttendance?: return .manualEntryActionDelete
        case .editAttendance?: return .manualEntryAttendanceEdited
        case nil: return .manualEntryActionTimes
        }
    }

    /// "08:00 - 16:00", or the one time there is; nil for an absence or without times.
    public static func sessionTimes(checkIn: String?, checkOut: String?) -> String? {
        let start = SelfieRequestText.filled(checkIn)
        let end = SelfieRequestText.filled(checkOut)
        switch (start, end) {
        case let (start?, end?): return "\(start) - \(end)"
        case let (start?, nil): return start
        case let (nil, end?): return end
        case (nil, nil): return nil
        }
    }

    /// "Morning (08:00 - 16:00)".
    static func shift(_ shift: SelfieRequestShift?) -> String? {
        SelfieRequestText.shift(shift)
    }

    // MARK: History

    /// `AttendanceShiftHistoryEventType.ACTION_REVOKED`.
    static let revokeEvent = 4

    static func isRevoke(_ entry: ApprovalHistoryEntry) -> Bool {
        entry.eventType == revokeEvent || entry.newActionLabel == "Revoked"
    }

    /// What one change did: the action before it, when there was a different one, and the
    /// action after it (`formatHistoryActionTakenLabel`).
    public static func change(_ entry: ApprovalHistoryEntry) -> (previous: DisplayText?, next: DisplayText) {
        let fromServer: (String?) -> DisplayText? = { (label: String?) -> DisplayText? in
            guard let label, !label.isEmpty, label != dash else { return nil }
            return SelfieRequestText.legacyLabel(label)
        }
        let previous = fromServer(entry.previousActionLabel) ?? previousAction(entry)
        let next = fromServer(entry.newActionLabel) ?? nextAction(entry)
        guard previous != .verbatim(dash), previous != next else { return (nil, next) }
        return (previous, next)
    }

    private static func previousAction(_ entry: ApprovalHistoryEntry) -> DisplayText {
        if entry.previousStatus == AttendanceApprovalStatus.approved.rawValue { return .key(.attendanceApprovalApproved) }
        if let type = entry.previousRejectionActionType {
            return SelfieRequestText.rejection(type, amount: entry.previousPenaltyAmount)
        }
        if entry.previousStatus == AttendanceApprovalStatus.pending.rawValue { return .key(.attendanceApprovalPending) }
        return SelfieRequestText.legacyLabel(entry.previousActionLabel)
    }

    private static func nextAction(_ entry: ApprovalHistoryEntry) -> DisplayText {
        if isRevoke(entry) { return .key(.approvalActionRevoked) }
        if entry.newStatus == AttendanceApprovalStatus.approved.rawValue { return .key(.attendanceApprovalApproved) }
        if let type = entry.newRejectionActionType {
            return SelfieRequestText.rejection(type, amount: entry.newPenaltyAmount)
        }
        if entry.newStatus == AttendanceApprovalStatus.rejected.rawValue { return .key(.attendanceApprovalRejected) }
        return SelfieRequestText.legacyLabel(entry.newActionLabel)
    }
}

public extension AttendanceRejectionAction {
    var title: LKey {
        switch self {
        case .fullDayAbsent: return .attendanceApprovalFullDayAbsent
        case .halfDayLeave: return .attendanceApprovalHalfDayLeave
        case .penalty: return .attendanceApprovalPenaltyDeduction
        }
    }
}

public extension AttendanceApprovalType {
    var title: LKey { AttendanceRequestText.approvalType(rawValue) }
}

public extension AttendanceApprovalStatus {
    var title: LKey { AttendanceRequestText.approvalStatus(rawValue).title }
}

public extension ManualEntryStatus {
    var title: LKey { AttendanceRequestText.manualStatus(rawValue).title }
}

public extension ManualEntryAction {
    /// The action as the forms offer it.
    var choiceTitle: LKey {
        switch self {
        case .penalty: return .attendanceApprovalPenaltyDeduction
        case .halfDay: return .attendanceApprovalHalfDayLeave
        case .absent: return .attendanceApprovalFullDayAbsent
        case .deleteAttendance: return .manualEntryActionDelete
        case .editAttendance: return .manualEntryAttendanceEdited
        }
    }
}
