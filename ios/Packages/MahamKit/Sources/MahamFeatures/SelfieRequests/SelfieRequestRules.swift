import Foundation
import Observation
import MahamCore

/// Where a rejected request stands among the final actions of its day.
public enum DayFinalOwnership: Sendable, Hashable {
    /// The action that decides the day now.
    case current
    /// An older rejection that a newer final action replaced.
    case replaced
    case revoked

    public var title: LKey {
        switch self {
        case .current: return .approvalCurrentFinalAction
        case .replaced: return .approvalReplacedByNewer
        case .revoked: return .approvalActionRevoked
        }
    }

    public var tint: TaskTint {
        switch self {
        case .current: return .hex(TaskColors.green)
        case .replaced: return .muted
        case .revoked: return .hex(TaskColors.yellow)
        }
    }
}

/// The two review steps as the list reads them (`selfieReminderActorStatus`).
public struct SelfieRequestSteps: Sendable, Hashable {
    public let site: Int
    public let company: Int
}

/// The rules of the reviewers' side of selfie reminders (Flutter `selfie_reminder_flow.dart`).
public enum SelfieRequestRules {
    /// The list, the details and the review: staff need `missed_selfie_list`.
    public static let list = AccessRule.managers(.key(.missedSelfieList))
    /// Sending a reminder by hand: staff need `missed_selfie_send`.
    public static let send = AccessRule.managers(.key(.missedSelfieSend))
    /// Revoking a final action: the owner, and staff with `penalty_review`.
    public static let revoke = AccessRule.company(.key(.penaltyReview))
    /// Approve and reject reasons are at least five characters.
    public static let minimumReasonLength = 5

    private static let pending = SelfieStepStatus.pending.rawValue
    private static let approved = SelfieStepStatus.approved.rawValue
    private static let rejected = SelfieStepStatus.rejected.rawValue
    private static let escalated = SelfieStepStatus.escalated.rawValue

    /// The site step and the company step. A missing step reads as approved once somebody
    /// reviewed it; a resolved request without a company step takes its decision.
    public static func steps(of request: SelfieRequest) -> SelfieRequestSteps {
        let site = request.siteStatus ?? (Self.isFilled(request.siteReviewedBy) ? approved : pending)
        var company = request.companyStatus ?? (Self.isFilled(request.companyReviewedBy) ? approved : pending)
        if request.companyStatus == nil, request.actionStatus == 2, let decision = request.reviewDecision {
            company = decision == SelfieReviewDecision.rejected.rawValue ? rejected : approved
        }
        return SelfieRequestSteps(site: site, company: company)
    }

    /// A site supervisor recommends while both steps are pending.
    public static func siteMayReview(_ request: SelfieRequest) -> Bool {
        let steps = steps(of: request)
        return steps.site == pending && steps.company == pending
    }

    /// The company decides after the site step, or straight away once the guard gave a
    /// reason or the site step was escalated.
    public static func companyMayReview(_ request: SelfieRequest) -> Bool {
        let steps = steps(of: request)
        guard steps.company == pending else { return false }
        if request.status == SelfieRequestStatus.reasonSubmitted.rawValue { return true }
        return [approved, rejected, escalated].contains(steps.site)
    }

    /// Approve and Reject are offered on the Missed tab only.
    public static func mayReview(_ request: SelfieRequest, accountType: AccountType, listType: SelfieRequestListType) -> Bool {
        guard listType == .missed else { return false }
        switch accountType {
        case .company, .companyRole: return companyMayReview(request)
        case .siteSupervisor: return siteMayReview(request)
        default: return false
        }
    }

    /// "Site recommendation" is shown while the site step decided and the company's waits.
    public static func showsSiteRecommendation(_ steps: SelfieRequestSteps) -> Bool {
        (steps.site == approved || steps.site == rejected) && steps.company == pending
    }

    public static func isEscalatedToCompany(_ steps: SelfieRequestSteps) -> Bool {
        steps.site == escalated
    }

    static func isRevocableAction(_ action: Int?) -> Bool {
        guard let action, let known = SelfieReviewAction(rawValue: action) else { return false }
        return SelfieReviewAction.allCases.contains(known)
    }

    /// The current final action of the day, rejected with Absent, Half day or Penalty, and
    /// not revoked yet.
    public static func mayRevokeDayFinal(_ request: SelfieRequest) -> Bool {
        guard request.dayFinalRevoked != true, request.isDayFinalAttendanceAction == true else { return false }
        guard request.reviewDecision == SelfieReviewDecision.rejected.rawValue else { return false }
        return isRevocableAction(request.reviewAction)
    }

    public static func ownership(of request: SelfieRequest) -> DayFinalOwnership? {
        if request.isDayFinalAttendanceAction == true { return .current }
        guard request.reviewDecision == SelfieReviewDecision.rejected.rawValue, isRevocableAction(request.reviewAction) else {
            return nil
        }
        return request.dayFinalRevoked == true ? .revoked : .replaced
    }

    /// The company side filters the list by site.
    public static func showsSiteFilter(_ accountType: AccountType) -> Bool {
        accountType == .company || accountType == .companyRole
    }

    private static func isFilled(_ text: String?) -> Bool {
        !(text?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ?? true)
    }
}

/// The words and colours of the selfie request screens.
public enum SelfieRequestText {
    static let dash = "-"

    /// The request's badge: its title and colour.
    public static func status(_ status: Int?) -> (title: LKey, tint: TaskTint) {
        switch status.flatMap(SelfieRequestStatus.init(rawValue:)) {
        case .sent?: return (.selfieReminderStatusSent, .brand)
        case .responded?: return (.selfieReminderStatusResponded, .hex(TaskColors.green))
        case .warning?: return (.selfieReminderStatusWarning, .hex(TaskColors.yellow))
        case .reasonSubmitted?: return (.selfieReminderStatusReview, .hex(TaskColors.yellow))
        case .resolved?: return (.selfieReminderStatusResolved, .hex(TaskColors.green))
        case .missed?, nil: return (.selfieReminderStatusMissed, .danger)
        }
    }

    /// A review step: pending, approved, rejected or escalated, in its colour.
    public static func step(_ status: Int) -> (title: LKey, tint: TaskTint) {
        switch SelfieStepStatus(rawValue: status) {
        case .escalated?: return (.escalated, .hex(0x3B82F6))
        case .approved?: return (.approved, .hex(TaskColors.green))
        case .rejected?: return (.rejected, .hex(0xF1023B))
        case .pending?, nil: return (.pending, .hex(TaskColors.yellow))
        }
    }

    public static func decision(_ decision: Int?) -> DisplayText {
        switch decision.flatMap(SelfieReviewDecision.init(rawValue:)) {
        case .accepted?: return .key(.approved)
        case .rejected?: return .key(.rejected)
        case nil: return .verbatim(dash)
        }
    }

    public static func action(_ action: Int?) -> DisplayText {
        guard let known = action.flatMap(SelfieReviewAction.init(rawValue:)) else { return .verbatim(dash) }
        return .key(known.title)
    }

    /// Who sent the reminder: a name, "System" for a scheduled one, or "-".
    public static func sentBy(_ request: SelfieRequest) -> DisplayText {
        if let name = filled(request.requestedBy?.name) { return .verbatim(name) }
        if request.source == 1 { return .key(.selfieReminderSentBySystem) }
        return .verbatim(dash)
    }

    /// The penalty of a rejection with Penalty, with two decimals.
    public static func penaltyAmount(_ request: SelfieRequest) -> String? {
        guard request.reviewDecision == SelfieReviewDecision.rejected.rawValue,
              request.reviewAction == SelfieReviewAction.penalty.rawValue,
              let amount = request.sitePenaltyAmount ?? request.companyPenaltyAmount,
              amount > 0
        else { return nil }
        return String(format: "%.2f", amount)
    }

    /// `05 Dec 2026, 14:30` in the company's time, or "-".
    public static func moment(_ date: Date?, clock: CompanyClock, languageCode: String) -> String {
        guard let date else { return dash }
        return clock.text(date, pattern: "dd MMM yyyy, HH:mm", languageCode: languageCode)
    }

    /// "Morning (08:00 - 16:00)".
    public static func shift(_ shift: SelfieRequestShift?) -> String? {
        guard let name = filled(shift?.name) else { return nil }
        return "\(name) (\(shift?.startTime ?? "") - \(shift?.endTime ?? ""))"
    }

    // MARK: Actions of other requests

    /// `AttendanceApprovalActionUiHelper.formatRejectionActionLabel`.
    public static func rejection(_ type: Int?, amount: Double?) -> DisplayText {
        guard let type else { return .key(.attendanceApprovalPending) }
        switch type {
        case 1: return .key(.attendanceApprovalRejectFullDayAbsent)
        case 2: return .key(.attendanceApprovalRejectHalfDayLeave)
        case 3:
            guard let amount else { return .key(.attendanceApprovalActionRejectedPenalty) }
            return .key(.attendanceApprovalActionRejectedPenaltyAmount, [number(amount)])
        case 4: return .key(.attendanceApprovalRejected)
        default: return .key(.attendanceApprovalActionUnknown)
        }
    }

    /// The server's English action labels, in the user's language (Flutter
    /// `translateLegacyApprovalActionLabel`).
    public static func legacyLabel(_ label: String?) -> DisplayText {
        guard let label, !label.isEmpty else { return .verbatim("\u{2014}") }
        let penaltyPrefix = "Rejected + Penalty "
        if label.hasPrefix(penaltyPrefix), label.count > penaltyPrefix.count {
            let amount = label.split(separator: " ").last.map(String.init) ?? ""
            return .key(.attendanceApprovalActionRejectedPenaltyAmount, [amount])
        }
        switch label {
        case "Absent": return .key(.attendanceApprovalRejectFullDayAbsent)
        case "Half Day": return .key(.attendanceApprovalRejectHalfDayLeave)
        case "Rejected": return .key(.attendanceApprovalRejected)
        case "Approved": return .key(.attendanceApprovalApproved)
        case "Pending": return .key(.attendanceApprovalPending)
        case "Rejected + Penalty": return .key(.attendanceApprovalActionRejectedPenalty)
        case "Partially Approved": return .key(.attendanceApprovalActionPartiallyApproved)
        case "Pending Early Check-out": return .key(.attendanceApprovalActionPendingEarlyCheckout)
        case "Pending Late Check-in": return .key(.attendanceApprovalActionPendingLateCheckin)
        case "Unknown": return .key(.attendanceApprovalActionUnknown)
        case "Revoked": return .key(.approvalActionRevoked)
        default: return .verbatim(label)
        }
    }

    /// What another request of the shift ended with (`_existingActionLabel`). The
    /// approval screens read a pending request's type, which the server sends as `type`.
    public static func existingAction(_ action: SelfieExistingAction, readsRequestType: Bool = false) -> DisplayText {
        let status = action.companyStatus ?? action.status
        if action.rejectionActionType == 2, status == 3 {
            return .key(.selfieReminderActionHalfDay)
        }
        let hasStructure = action.rejectionActionType != nil || action.companyStatus != nil || action.siteStatus != nil
            || action.status == 2 || action.status == 3 || action.siteApprovedAt != nil
        guard hasStructure else { return legacyLabel(action.actionLabel) }
        let company = action.companyStatus ?? ((action.status == 2 || action.status == 3) ? action.status : 1)
        if company == 2 { return .key(.attendanceApprovalApproved) }
        if company == 3 {
            if action.rejectionActionType != nil { return rejection(action.rejectionActionType, amount: action.penaltyAmount) }
            if let label = action.actionLabel, !label.isEmpty { return legacyLabel(label) }
            return .key(.attendanceApprovalRejected)
        }
        if action.siteApprovedAt != nil || action.siteStatus == 2 {
            return .key(.attendanceApprovalActionPartiallyApproved)
        }
        // The selfie screens name every pending request a late check-in, as the Flutter row does.
        if readsRequestType, action.type == AttendanceApprovalType.earlyCheckOut.rawValue {
            return .key(.attendanceApprovalActionPendingEarlyCheckout)
        }
        return .key(.attendanceApprovalActionPendingLateCheckin)
    }

    public static func requestType(_ type: Int?) -> LKey {
        switch type {
        case 3: return .selfieExistingActionMissedSelfie
        case 2: return .attendanceApprovalEarlyCheckOutTitle
        case 1: return .attendanceApprovalLateCheckInTitle
        default: return .unknown
        }
    }

    /// What the actual time of another request is: the deadline of a missed selfie, the
    /// check-out of an early one, the check-in of a late one.
    public static func actualTimeLabel(_ type: Int?) -> LKey {
        switch type {
        case 3: return .deadline
        case 2: return .checkOut
        default: return .checkIn
        }
    }

    /// "Name (Company)", "Name (Site Supervisor)", or the name alone.
    public static func actor(name: String?, accountType: AccountType?) -> (name: String, role: LKey?) {
        guard let name = filled(name) else { return ("\u{2014}", nil) }
        switch accountType {
        case .company?: return (name, .companyLabel)
        case .siteSupervisor?: return (name, .siteSupervisor)
        case .admin?, .subAdmin?: return (name, .admin)
        default: return (name, nil)
        }
    }

    // MARK: History

    public static func historyEvent(_ entry: SelfieHistoryEntry) -> DisplayText {
        switch entry.eventType {
        case 5: return .key(.selfieReminderHistoryEscalated)
        case 6: return .key(.selfieReminderHistoryRevoked)
        case 1: return .key(.selfieReminderHistoryApproved)
        case 4: return .key(.selfieReminderHistorySuperseded)
        case 3: return .key(.selfieReminderHistoryUpdated)
        default:
            return .key(.selfieReminderHistoryRejected)
        }
    }

    /// The action of a rejection in the history, shown after "Rejected ·".
    public static func historyAction(_ entry: SelfieHistoryEntry) -> LKey? {
        guard [1, 3, 4, 5, 6].contains(entry.eventType ?? 0) == false else { return nil }
        return entry.newReviewAction.flatMap(SelfieReviewAction.init(rawValue:))?.title
    }

    static func number(_ value: Double) -> String {
        value == value.rounded() ? String(Int(value)) : String(value)
    }

    static func filled(_ text: String?) -> String? {
        guard let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else { return nil }
        return trimmed
    }
}

public extension SelfieReviewAction {
    var title: LKey {
        switch self {
        case .absent: return .selfieReminderActionAbsent
        case .halfDay: return .selfieReminderActionHalfDay
        case .penalty: return .selfieReminderActionPenalty
        }
    }
}

public extension SelfieRequestListType {
    var title: LKey {
        switch self {
        case .sent: return .selfieReminderTabSent
        case .responded: return .selfieReminderTabResponded
        case .missed: return .selfieReminderTabMissed
        case .resolved: return .selfieReminderTabResolved
        }
    }
}

/// Lets the selfie request list know that a request changed on a screen above it.
@MainActor
@Observable
public final class SelfieRequestChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}
