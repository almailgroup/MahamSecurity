import Foundation
import MahamCore

/// The company's amount while an approval is typed (Flutter `showApprovePenaltyDialog`):
/// it starts on the amount the penalty was raised with.
public struct PenaltyApprovalDraft: Sendable, Hashable {
    public private(set) var amount: String
    public private(set) var hasTriedToSubmit = false

    public init(penalty: Penalty) {
        amount = SelfieRequestText.number(penalty.amount ?? 0)
    }

    /// Keeps digits with at most one point and two decimals.
    public mutating func setAmount(_ text: String) {
        guard let accepted = PenaltyAmountRule.accepted(text) else { return }
        amount = accepted
    }

    public var amountError: DisplayText? {
        guard hasTriedToSubmit else { return nil }
        return PenaltyAmountRule.failure(of: amount, emptyMessage: .required)
    }

    /// Marks the form as submitted; the amount when it may be sent.
    public mutating func validate() -> Double? {
        hasTriedToSubmit = true
        guard amountError == nil else { return nil }
        return Double(amount.trimmingCharacters(in: .whitespacesAndNewlines))
    }
}

/// The reason of a rejection while it is typed (Flutter `showRejectPenaltyDialog`).
public struct PenaltyRejectionDraft: Sendable, Hashable {
    public var reason: String = ""
    public private(set) var hasTriedToSubmit = false

    public init() {}

    public var reasonError: DisplayText? {
        guard hasTriedToSubmit else { return nil }
        return reason.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? .key(.rejectionReasonEmptyError) : nil
    }

    /// Marks the form as submitted; the trimmed reason when it may be sent.
    public mutating func validate() -> String? {
        hasTriedToSubmit = true
        guard reasonError == nil else { return nil }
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
