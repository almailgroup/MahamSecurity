import Foundation
import MahamCore

/// The company's amount while an approval is typed (Flutter `showApprovePenaltyDialog`):
/// it starts on the amount the penalty was raised with.
public struct PenaltyApprovalDraft: Sendable, Hashable {
    /// The sheet's one field.
    public enum Field: Hashable, Sendable {
        case amount
    }

    public private(set) var amount: String
    /// The amount's message shows from the first tap on "Yes".
    public private(set) var check = FormCheck<Field>()

    public init(penalty: Penalty) {
        amount = SelfieRequestText.number(penalty.amount ?? 0)
    }

    /// Keeps digits with at most one point and two decimals.
    public mutating func setAmount(_ text: String) {
        guard let accepted = PenaltyAmountRule.accepted(text) else { return }
        amount = accepted
    }

    public var amountError: DisplayText? { check.shows(amountFailure) }

    private var amountFailure: DisplayText? {
        PenaltyAmountRule.failure(of: amount, emptyMessage: .required)
    }

    /// Marks the form as submitted; the amount when it may be sent.
    public mutating func validate() -> Double? {
        guard check.attempt(FormCheck.failing((.amount, amountFailure != nil))) else { return nil }
        return Double(amount.trimmingCharacters(in: .whitespacesAndNewlines))
    }
}

/// The reason of a rejection while it is typed (Flutter `showRejectPenaltyDialog`).
public struct PenaltyRejectionDraft: Sendable, Hashable {
    /// The sheet's one field.
    public enum Field: Hashable, Sendable {
        case reason
    }

    public var reason: String = ""
    /// The reason's message shows from the first tap on "Yes".
    public private(set) var check = FormCheck<Field>()

    public init() {}

    public var reasonError: DisplayText? {
        check.shows(isReasonMissing ? DisplayText.key(.rejectionReasonEmptyError) : nil)
    }

    private var isReasonMissing: Bool {
        reason.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    /// Marks the form as submitted; the trimmed reason when it may be sent.
    public mutating func validate() -> String? {
        guard check.attempt(FormCheck.failing((.reason, isReasonMissing))) else { return nil }
        return reason.trimmingCharacters(in: .whitespacesAndNewlines)
    }
}

/// What the approve or reject sheet is opened for.
public struct PenaltyDecisionRequest: Sendable, Hashable, Identifiable {
    public enum Kind: Sendable, Hashable {
        case approve
        case reject
        case revoke
    }

    public let kind: Kind
    public let penalty: Penalty

    public var id: String { "\(kind)-\(penalty.id)" }

    // The app target creates these, and a struct's automatic initializer is internal.
    public init(kind: Kind, penalty: Penalty) {
        self.kind = kind
        self.penalty = penalty
    }
}
