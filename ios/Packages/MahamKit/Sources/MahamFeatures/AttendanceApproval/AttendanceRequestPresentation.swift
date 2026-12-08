import Foundation
import MahamCore

/// What one late check-in or early check-out request shows on its card.
public struct AttendanceApprovalCard: Sendable, Hashable {
    public let employeeName: String?
    public let email: String?
    public let profileImage: String?
    public let type: LKey
    /// The details add the day of the shift and the grace period.
    public let day: String?
    public let grace: String?
    public let scheduledDay: String
    public let scheduledTime: String
    public let actualDay: String
    public let actualTime: String
    /// "arrived 20m late".
    public let deviation: DisplayText?
    /// "Again check-in", "Again check-out".
    public let entryBadges: [LKey]
    public let siteStatus: RequestBadge
    public let companyStatus: RequestBadge
    public let ownership: DayFinalOwnership?
    /// What the rejection did, once the company rejected.
    public let outcome: ApprovalOutcome?
    public let canAnswer: Bool
    public let canRevoke: Bool
}

/// The rejection of a request: its action, its penalty and its reason.
public struct ApprovalOutcome: Sendable, Hashable {
    public let action: LKey?
    public let penaltyAmount: String?
    public let reason: String?
}

/// The request in short, above an approve or a reject (Flutter
/// `attendance_request_details_box.dart`).
public struct ApprovalRequestSummary: Sendable, Hashable {
    public let type: LKey
    public let employeeName: String
    public let shift: String
    public let scheduled: String
    public let actual: String
}

/// Whose shift and which day the other actions belong to.
public struct ShiftContextHeader: Sendable, Hashable {
    public let employee: String
    public let day: String
    public let shift: String
}

/// One change in a request's history.
public struct ApprovalHistoryLine: Sendable, Hashable, Identifiable {
    public let id: String
    public let time: String
    /// The action before the change, when it was another one.
    public let previous: DisplayText?
    public let change: DisplayText
    public let remark: String?
    /// The remark of a revoke is its reason; of any other change, the rejection reason.
    public let isRevoke: Bool
    public let actorName: String
    public let actorRole: LKey?
}

/// The history of one request of the shift.
public struct ApprovalHistoryGroupRow: Sendable, Hashable, Identifiable {
    public let id: String
    /// The request's number with a space after it, or nothing.
    public let number: String
    public let type: LKey
    public let updateCount: String
    public let status: RequestBadge?
    /// A newer request replaced this one.
    public let isReplaced: Bool
    /// The request on screen, whose group opens expanded.
    public let isCurrent: Bool
    public let lines: [ApprovalHistoryLine]
}

/// What one manual entry request shows on its card.
public struct ManualEntryCard: Sendable, Hashable {
    public let employeeName: String?
    public let email: String?
    public let profileImage: String?
    public let status: RequestBadge
    public let ownership: DayFinalOwnership?
    /// On the company side only.
    public let siteName: String?
    public let day: String
    public let requestedAt: String
    public let shift: String
    public let session: ManualSession
    public let action: DisplayText
    /// The details write the times after the action.
    public let actionTimes: String?
    public let canAnswer: Bool
    public let canCancel: Bool
    public let canRevoke: Bool
}

/// The times a manual entry request is about.
public enum ManualSession: Sendable, Hashable {
    case none
    /// "08:00 - 16:00", or the one time there is.
    case times(String)
    /// The visit a deletion is about, which has no check-out.
    case withoutCheckOut(checkIn: String)
}

/// The site's request against the company's decision, and the reason.
public struct ManualEntryComparison: Sendable, Hashable {
    /// Shown when the company applied another action than the site asked for.
    public let siteAction: DisplayText?
    public let siteTimes: String?
    public let companyAction: DisplayText?
    public let companyTimes: String?
    /// "No reason" when the request gave none.
    public let reason: String?
}

/// One manual entry request of the same day.
public struct ManualDayRequestRow: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: LKey
    public let status: RequestBadge
    public let action: DisplayText
    public let times: String?
    public let actorName: String
    public let actorRole: LKey?
    public let performedAt: String
}

/// Builds what the approval and manual entry screens show from what the server sent.
enum AttendanceRequestPresenter {
    // MARK: Approval requests

    static func card(
        _ approval: AttendanceApproval,
        isDetails: Bool,
        canAnswer: Bool,
        canRevoke: Bool,
        clock: CompanyClock,
        languageCode: String
    ) -> AttendanceApprovalCard {
        let day = { (date: Date?, pattern: String) -> String in
            AttendanceRequestText.day(date, pattern: pattern, clock: clock, languageCode: languageCode)
        }
        var badges: [LKey] = []
        if approval.isRepeatCheckIn == true { badges.append(.attendanceApprovalAgainCheckIn) }
        if approval.isRepeatCheckOut == true { badges.append(.attendanceApprovalAgainCheckOut) }
        let rejected = approval.companyStatus == AttendanceApprovalStatus.rejected.rawValue
        let outcome: ApprovalOutcome? = rejected ? ApprovalOutcome(
            action: AttendanceRequestText.rejectionAction(approval.rejectionActionType),
            penaltyAmount: approval.rejectionActionType == AttendanceRejectionAction.penalty.rawValue
                ? approval.penaltyAmount.map(AttendanceRequestText.amount)
                : nil,
            reason: SelfieRequestText.filled(approval.rejectionReason)
        ) : nil
        return AttendanceApprovalCard(
            employeeName: SelfieRequestText.filled(approval.person?.name),
            email: SelfieRequestText.filled(approval.person?.email),
            profileImage: SelfieRequestText.filled(approval.person?.profileImage),
            type: AttendanceRequestText.approvalType(approval.type),
            day: isDetails ? day(approval.scheduledTime, "dd/MM/yyyy") : nil,
            grace: isDetails ? String(approval.graceMinutes ?? 0) : nil,
            scheduledDay: day(approval.scheduledTime, "MMM dd, yyyy"),
            scheduledTime: day(approval.scheduledTime, "hh:mm a"),
            actualDay: day(approval.actualTime, "MMM dd, yyyy"),
            actualTime: day(approval.actualTime, "hh:mm a"),
            deviation: AttendanceRequestText.deviation(type: approval.type, minutes: approval.minutesDeviation),
            entryBadges: badges,
            siteStatus: AttendanceRequestText.approvalStatus(approval.siteStatus),
            companyStatus: AttendanceRequestText.approvalStatus(approval.companyStatus),
            ownership: AttendanceApprovalRules.ownership(of: approval),
            outcome: outcome,
            canAnswer: canAnswer,
            canRevoke: canRevoke
        )
    }

    static func summary(
        _ approval: AttendanceApproval,
        context: ApprovalShiftContext?,
        clock: CompanyClock,
        languageCode: String
    ) -> ApprovalRequestSummary {
        let moment = { (date: Date?) -> String in
            AttendanceRequestText.day(date, pattern: "dd/MM/yyyy hh:mm a", clock: clock, languageCode: languageCode)
        }
        return ApprovalRequestSummary(
            type: AttendanceRequestText.approvalType(approval.type),
            employeeName: SelfieRequestText.filled(approval.person?.name) ?? AttendanceRequestText.dash,
            shift: SelfieRequestText.filled(context?.shiftName) ?? AttendanceRequestText.dash,
            scheduled: moment(approval.scheduledTime),
            actual: moment(approval.actualTime)
        )
    }

    static func header(
        employee: String?,
        fallbackEmployee: String?,
        day: Date?,
        shift: String?,
        clock: CompanyClock,
        languageCode: String
    ) -> ShiftContextHeader {
        ShiftContextHeader(
            employee: SelfieRequestText.filled(employee) ?? SelfieRequestText.filled(fallbackEmployee) ?? AttendanceRequestText.dash,
            day: AttendanceRequestText.day(day, pattern: "dd-MM-yyyy", clock: clock, languageCode: languageCode),
            shift: SelfieRequestText.filled(shift) ?? AttendanceRequestText.dash
        )
    }

    // MARK: History

    static func lines(_ entries: [ApprovalHistoryEntry], prefix: String, clock: CompanyClock, languageCode: String) -> [ApprovalHistoryLine] {
        entries.enumerated().map { index, entry in
            let change = AttendanceRequestText.change(entry)
            let actor = SelfieRequestText.actor(name: entry.performedByName, accountType: entry.performedByType)
            return ApprovalHistoryLine(
                id: entry.id ?? "\(prefix)-\(index)",
                time: AttendanceRequestText.day(entry.performedAt, pattern: "hh:mm a", clock: clock, languageCode: languageCode),
                previous: change.previous,
                change: change.next,
                remark: SelfieRequestText.filled(entry.remark),
                isRevoke: AttendanceRequestText.isRevoke(entry),
                actorName: actor.name,
                actorRole: actor.role
            )
        }
    }

    /// The groups that recorded any change, the current request's group opening expanded.
    static func groups(
        _ groups: [ApprovalHistoryGroup],
        currentID: String,
        clock: CompanyClock,
        languageCode: String
    ) -> [ApprovalHistoryGroupRow] {
        groups.enumerated().compactMap { index, group in
            guard !group.entries.isEmpty else { return nil }
            let isManual = group.isManualEntry || group.actionType != nil
            let id = group.requestID ?? "group-\(index)"
            let status: RequestBadge? = group.status.map { (status: Int) -> RequestBadge in
                isManual ? AttendanceRequestText.manualStatus(status) : AttendanceRequestText.approvalStatus(status)
            }
            return ApprovalHistoryGroupRow(
                id: id,
                number: group.requestNumber.map { "\($0) " } ?? "",
                type: isManual
                    ? AttendanceRequestText.manualActionTitle(group.actionType)
                    : AttendanceRequestText.approvalTypeTitle(group.requestType),
                updateCount: String(group.entries.count),
                status: status,
                isReplaced: group.supersededByRequestNumber != nil,
                isCurrent: group.requestID == currentID,
                lines: lines(group.entries, prefix: id, clock: clock, languageCode: languageCode)
            )
        }
    }

    // MARK: Manual entry requests

    static func manualCard(
        _ request: ManualEntryRequest,
        showsSite: Bool,
        isDetails: Bool,
        canAnswer: Bool,
        canCancel: Bool,
        canRevoke: Bool,
        clock: CompanyClock,
        languageCode: String
    ) -> ManualEntryCard {
        let action = effectiveAction(of: request)
        let actionTimes = action == ManualEntryAction.absent.rawValue
            ? nil
            : AttendanceRequestText.sessionTimes(checkIn: request.checkInTime, checkOut: request.checkOutTime)
        return ManualEntryCard(
            employeeName: SelfieRequestText.filled(request.person?.name),
            email: SelfieRequestText.filled(request.person?.email),
            profileImage: SelfieRequestText.filled(request.person?.profileImage),
            status: AttendanceRequestText.manualStatus(request.status),
            ownership: ManualEntryRules.ownership(of: request),
            siteName: showsSite ? SelfieRequestText.filled(request.siteName) : nil,
            day: AttendanceRequestText.day(request.date, pattern: "dd-MM-yyyy", clock: clock, languageCode: languageCode),
            requestedAt: AttendanceRequestText.day(
                request.createdAt ?? request.appliedAt,
                pattern: "dd/MM/yyyy hh:mm a",
                clock: clock,
                languageCode: languageCode
            ),
            shift: AttendanceRequestText.shift(request.shift) ?? AttendanceRequestText.dash,
            session: session(of: request, clock: clock, languageCode: languageCode),
            action: isDetails
                ? AttendanceRequestText.manualAction(request.actionType, penalty: request.penaltyAmount)
                : AttendanceRequestText.manualAction(action, penalty: effectivePenalty(of: request)),
            actionTimes: isDetails ? actionTimes : nil,
            canAnswer: canAnswer,
            canCancel: canCancel,
            canRevoke: canRevoke
        )
    }

    /// The applied action once the company applied one, else the requested one.
    static func effectiveAction(of request: ManualEntryRequest) -> Int? {
        if request.status == ManualEntryStatus.applied.rawValue, let applied = request.appliedActionType { return applied }
        return request.actionType ?? request.appliedActionType
    }

    static func effectivePenalty(of request: ManualEntryRequest) -> Double? {
        if request.status == ManualEntryStatus.applied.rawValue, request.appliedActionType != nil {
            return request.appliedPenaltyAmount
        }
        return request.penaltyAmount ?? request.appliedPenaltyAmount
    }

    /// The visit a deletion is about, or the times asked for; nothing for an absence.
    static func session(of request: ManualEntryRequest, clock: CompanyClock, languageCode: String) -> ManualSession {
        let action = request.actionType ?? request.appliedActionType
        if action == ManualEntryAction.deleteAttendance.rawValue {
            guard let checkIn = request.targetCheckIn else { return .none }
            let time = { (date: Date) -> String in clock.text(date, pattern: "HH:mm", languageCode: languageCode) }
            guard let checkOut = request.targetCheckOut else { return .withoutCheckOut(checkIn: time(checkIn)) }
            return .times("\(time(checkIn)) - \(time(checkOut))")
        }
        guard action != ManualEntryAction.absent.rawValue else { return .none }
        return AttendanceRequestText.sessionTimes(checkIn: request.checkInTime, checkOut: request.checkOutTime)
            .map(ManualSession.times) ?? .none
    }

    /// The site's request beside the company's decision, each with its own times: the
    /// server keeps the times the company applied apart from the requested ones.
    static func comparison(_ request: ManualEntryRequest) -> ManualEntryComparison {
        let showsCompare = ManualEntryRules.hasDifferentCompanyAction(request)
        let requested = AttendanceRequestText.sessionTimes(checkIn: request.checkInTime, checkOut: request.checkOutTime)
        let applied = AttendanceRequestText.sessionTimes(
            checkIn: request.appliedCheckInTime,
            checkOut: request.appliedCheckOutTime
        ) ?? requested
        return ManualEntryComparison(
            siteAction: showsCompare ? AttendanceRequestText.manualAction(request.actionType, penalty: request.penaltyAmount) : nil,
            siteTimes: showsCompare && request.actionType != ManualEntryAction.absent.rawValue ? requested : nil,
            companyAction: showsCompare
                ? AttendanceRequestText.manualAction(request.appliedActionType, penalty: request.appliedPenaltyAmount)
                : nil,
            companyTimes: showsCompare && request.appliedActionType != ManualEntryAction.absent.rawValue ? applied : nil,
            reason: SelfieRequestText.filled(request.reason)
        )
    }

    static func dayRequests(_ requests: [ManualDayRequest], clock: CompanyClock, languageCode: String) -> [ManualDayRequestRow] {
        requests.enumerated().map { index, request in
            let actor = SelfieRequestText.actor(name: request.performedByName, accountType: request.performedByType)
            let times = request.actionType == ManualEntryAction.absent.rawValue
                ? nil
                : AttendanceRequestText.sessionTimes(checkIn: request.checkInTime, checkOut: request.checkOutTime)
            let date = request.performedAt.map { (moment: Date) -> String in
                clock.text(moment, pattern: "dd-MM-yyyy hh:mm a", languageCode: languageCode)
            }
            return ManualDayRequestRow(
                id: request.requestID ?? "day-request-\(index)",
                title: AttendanceRequestText.manualActionTitle(request.actionType),
                status: AttendanceRequestText.manualStatus(request.status),
                action: AttendanceRequestText.manualAction(request.actionType, penalty: request.penaltyAmount),
                times: times,
                actorName: actor.name,
                actorRole: actor.role,
                performedAt: date ?? ""
            )
        }
    }
}
