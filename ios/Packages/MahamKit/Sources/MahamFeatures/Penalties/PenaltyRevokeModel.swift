import Foundation
import Observation
import MahamCore

/// The reason of a revoke: required, and with at least one Latin letter, because the
/// server refuses a reason written only in another script (`[A-Za-z]`).
public enum RevokeReasonRule {
    public static func failure(of text: String) -> DisplayText? {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return .key(.revokeReasonRequired) }
        let hasLatinLetter = trimmed.unicodeScalars.contains { (scalar: Unicode.Scalar) in
            (65...90).contains(scalar.value) || (97...122).contains(scalar.value)
        }
        return hasLatinLetter ? nil : .key(.revokeReasonInvalid)
    }
}

/// Revoking an approved penalty, or the final action of a day (Flutter
/// `showRevokePenaltyDialog`, which the selfie requests reuse): the reason and, when the
/// action decides the day's attendance, whether the attendance is approved or the action
/// before it is kept.
@MainActor
@Observable
public final class PenaltyRevokeModel {
    public typealias Send = @MainActor (_ reason: String, _ attendance: PenaltyRevokeAttendance?) async throws -> Void

    /// The attendance choice is asked only for an action that decides its day.
    public let requiresAttendance: Bool
    /// Without an earlier final action the day can only be approved.
    public let approvesOnly: Bool
    /// The earlier final action, named after "Keep previous attendance action"; nil when
    /// the record names none.
    public let previousActionLabel: DisplayText?
    /// The text of the button that revokes.
    public let submitTitle: LKey
    public private(set) var attendance: PenaltyRevokeAttendance?
    public private(set) var isSubmitting = false
    /// The fields' messages show from the first tap on the revoke button.
    public private(set) var check = FormCheck<Field>()
    private var storedReason = ""

    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let successMessage: LKey
    @ObservationIgnored private let send: Send

    /// The sheet's fields, top to bottom.
    public enum Field: Hashable, Sendable {
        case attendance, reason
    }

    public init(
        requiresAttendance: Bool,
        hasPreviousAction: Bool,
        previousActionLabel: DisplayText?,
        submitTitle: LKey,
        successMessage: LKey,
        messages: MessageCenter,
        send: @escaping Send
    ) {
        self.requiresAttendance = requiresAttendance
        self.approvesOnly = requiresAttendance && !hasPreviousAction
        self.previousActionLabel = previousActionLabel
        self.submitTitle = submitTitle
        self.successMessage = successMessage
        self.messages = messages
        self.send = send
        if approvesOnly {
            attendance = .approve
        }
    }

    /// The earlier action of the day, by its rejection type or the server's English label
    /// (Flutter `_resolvedPreviousLabel`).
    public static func previousAction(rejectionType: Int?, amount: Double?, label: String?) -> DisplayText? {
        if let rejectionType {
            return SelfieRequestText.rejection(rejectionType, amount: amount)
        }
        if let label = SelfieRequestText.filled(label) {
            return SelfieRequestText.legacyLabel(label)
        }
        return nil
    }

    public var question: LKey { approvesOnly ? .attendanceApproveOnlyQuestion : .attendanceFollowupQuestion }

    public func choose(_ attendance: PenaltyRevokeAttendance) {
        guard requiresAttendance, !approvesOnly || attendance == .approve else { return }
        self.attendance = attendance
    }

    public var reason: String {
        get { storedReason }
        set { storedReason = newValue }
    }

    public var reasonError: DisplayText? { check.shows(RevokeReasonRule.failure(of: storedReason)) }

    public var attendanceError: DisplayText? { check.shows(attendanceFailure) }

    private var attendanceFailure: DisplayText? {
        guard requiresAttendance, attendance == nil else { return nil }
        return .key(.attendanceActionRequired)
    }

    /// Checks the reason and the choice, then revokes. Returns true once the revoke was
    /// accepted.
    public func submit() async -> Bool {
        guard !isSubmitting else { return false }
        let invalid = FormCheck<Field>.failing(
            (.attendance, attendanceFailure != nil),
            (.reason, RevokeReasonRule.failure(of: storedReason) != nil)
        )
        guard check.attempt(invalid) else { return false }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            try await send(
                storedReason.trimmingCharacters(in: .whitespacesAndNewlines),
                requiresAttendance ? attendance : nil
            )
            messages.showSuccess(.key(successMessage))
            return true
        } catch {
            TaskErrors.report(error, to: messages)
            return false
        }
    }
}

public extension PenaltyRevokeModel {
    /// The revoke of an approved penalty, with the attendance choice when the penalty
    /// decides its day.
    convenience init(penalty: Penalty, penalties: any PenaltyRepository, messages: MessageCenter) {
        let id = penalty.id
        self.init(
            requiresAttendance: penalty.isDayFinalAttendanceAction == true,
            hasPreviousAction: penalty.hasPreviousDayFinalAction == true,
            previousActionLabel: PenaltyRevokeModel.previousAction(
                rejectionType: penalty.previousDayFinalRejectionActionType,
                amount: penalty.previousDayFinalPenaltyAmount,
                label: penalty.previousDayFinalActionLabel
            ),
            submitTitle: .revoke,
            successMessage: .penaltyRevokedSuccessfully,
            messages: messages,
            send: { (reason: String, attendance: PenaltyRevokeAttendance?) in
                try await penalties.revokePenalty(id: id, reason: reason, attendance: attendance)
            }
        )
    }
}
