import Foundation
import Observation
import MahamCore

/// Who may do what with penalties (Flutter `penalty_list_view.dart`,
/// `penalty_detail_view.dart`, `company_attendance_hub_view.dart` and `canReviewPenalties`).
/// Only company staff are checked against permissions.
public enum PenaltyRules {
    /// The list: staff need `penalty_list`. A guard sees their own penalties.
    public static let list = AccessRule(accountTypes: [.company, .companyRole, .siteSupervisor, .guard], requirement: .key(.penaltyList))
    /// Opening one penalty: staff need `penalty_view`.
    public static let view = AccessRule(accountTypes: [.company, .companyRole, .siteSupervisor, .guard], requirement: .key(.penaltyView))
    /// Approve, reject and revoke: the owner, and staff with `penalty_review`.
    public static let review = AccessRule.company(.key(.penaltyReview))
    /// Raising a penalty: everyone but a guard; staff need `penalty_add`.
    public static let add = AccessRule.managers(.key(.penaltyAdd))
    /// Filtering by site: the owner, and staff who may list sites or site supervisors.
    public static let siteFilter = AccessRule.company(.any([.siteList, .siteSupervisorList]))
    /// The catalogue of penalty options.
    public static let optionList = AccessRule.company(.key(.penaltyOptionList))
    public static let optionAdd = AccessRule.company(.key(.penaltyOptionAdd))
    public static let optionUpdate = AccessRule.company(.key(.penaltyOptionUpdate))
}

/// The words, colours and numbers of the penalty screens.
public enum PenaltyText {
    static let dash = "\u{2014}"

    /// The badge of a status (`PenaltyStatusHelper`): approved in green, rejected in red,
    /// pending and revoked in amber.
    public static func status(_ status: Int?) -> (title: LKey, tint: TaskTint) {
        switch status.flatMap(PenaltyStatus.init(rawValue:)) {
        case .approved?: return (.penaltyStatusApproved, .hex(TaskColors.green))
        case .rejected?: return (.penaltyStatusRejected, .danger)
        case .revoked?: return (.penaltyStatusRevoked, .hex(TaskColors.yellow))
        case .pending?, nil: return (.penaltyStatusPending, .hex(TaskColors.yellow))
        }
    }

    /// An amount as the Flutter app prints a number: `5`, `5.5`; a dash for none.
    public static func amount(_ value: Double?) -> String {
        guard let value else { return dash }
        return SelfieRequestText.number(value)
    }

    /// `05 Dec 2026, 02:30 PM` in the company's time, or a dash.
    public static func moment(_ date: Date?, clock: CompanyClock) -> String {
        guard let date else { return dash }
        return clock.text(date, pattern: "dd MMM yyyy, hh:mm a")
    }

    /// `05 Dec 2026` in the company's time, or a dash.
    public static func day(_ date: Date?, clock: CompanyClock) -> String {
        guard let date else { return dash }
        return clock.text(date, pattern: "dd MMM yyyy")
    }

    /// The option's name in the user's language; nil when it has none.
    public static func optionName(_ option: PenaltyOption?, languageCode: String) -> String? {
        guard let option else { return nil }
        let name = option.displayName(languageCode: languageCode)
        return name == dash ? nil : name
    }

    static func filled(_ text: String?) -> String? {
        guard let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else { return nil }
        return trimmed
    }
}

/// The amount of a penalty as typed: required, a number with at most two decimals,
/// greater than 0 and at most 99999.99 (Flutter `add_penalty_sheet.dart` and
/// `approve_penalty_dialog.dart`).
public enum PenaltyAmountRule {
    public static let maximum = 99_999.99

    /// - Parameter emptyMessage: the sheet says "Please enter amount", the approval
    ///   "Required".
    public static func failure(of text: String, emptyMessage: LKey) -> DisplayText? {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return .key(emptyMessage) }
        let digits = trimmed.replacingOccurrences(of: ".", with: "")
        guard !digits.isEmpty, digits.allSatisfy({ $0.isASCII && $0.isNumber }), let value = Double(trimmed) else {
            return .key(.penaltyEnterValidAmount)
        }
        if value <= 0 || value > maximum { return .key(.penaltyAmountRangeError) }
        return nil
    }

    /// The typed text when it may stand: digits with at most one point and two decimals,
    /// typed with any digits the keyboard has.
    public static func accepted(_ text: String) -> String? {
        let western = westernDigits(text)
        return isAmountInput(western) ? western : nil
    }

    /// The Arabic and Urdu keyboards type their own digits and decimal sign; the amount
    /// is sent with Western ones.
    static func westernDigits(_ text: String) -> String {
        String(text.unicodeScalars.map { (scalar: Unicode.Scalar) -> Character in
            switch scalar.value {
            case 0x0660...0x0669: return Character(String(scalar.value - 0x0660))
            case 0x06F0...0x06F9: return Character(String(scalar.value - 0x06F0))
            case 0x066B, 0x002C: return "."
            default: return Character(scalar)
            }
        })
    }

    /// Digits with at most one point and two decimals (Flutter
    /// `DecimalTextInputFormatter(decimalRange: 2)`).
    static func isAmountInput(_ text: String) -> Bool {
        let parts = text.split(separator: ".", omittingEmptySubsequences: false)
        guard parts.count <= 2 else { return false }
        guard parts.allSatisfy({ part in part.allSatisfy { $0.isASCII && $0.isNumber } }) else { return false }
        return parts.count < 2 || parts[1].count <= 2
    }
}

/// The comments of a new penalty: required, at least five characters.
public enum PenaltyCommentsRule {
    public static let minimum = 5

    public static func failure(of text: String) -> DisplayText? {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return .key(.penaltyPleaseEnterComments) }
        if trimmed.count < minimum { return .key(.penaltyCommentsMinLength) }
        return nil
    }
}

/// What one penalty's card shows (Flutter `PenaltyListItem`).
public struct PenaltyCard: Sendable, Hashable, Identifiable {
    public let id: String
    public let personName: String
    public let siteName: String
    /// A path inside the media bucket, or nil to show the person symbol.
    public let profileImage: String?
    public let statusTitle: LKey
    public let statusTint: TaskTint
    public let createdBy: String
    public let optionName: String?
    public let amountText: String
    /// A dash unless the penalty is approved or revoked.
    public let approvedAmountText: String
    public let dateText: String
    public let createdText: String
    public let showsReview: Bool
    public let showsRevoke: Bool

    init(penalty: Penalty, canReview: Bool, languageCode: String, clock: CompanyClock) {
        id = penalty.id
        personName = penalty.displayPersonName
        siteName = penalty.displaySiteName
        profileImage = PenaltyText.filled(penalty.person?.profileImage)
        let status = PenaltyText.status(penalty.status)
        statusTitle = status.title
        statusTint = status.tint
        createdBy = penalty.displayCreatedBy
        optionName = PenaltyText.optionName(penalty.option, languageCode: languageCode)
        amountText = PenaltyText.amount(penalty.amount)
        approvedAmountText = penalty.isApproved || penalty.isRevoked ? PenaltyText.amount(penalty.companyAmount) : PenaltyText.dash
        dateText = PenaltyText.day(penalty.date, clock: clock)
        createdText = PenaltyText.day(penalty.createdAt, clock: clock)
        showsReview = canReview && penalty.isPending
        showsRevoke = canReview && penalty.isApproved
    }
}

/// Tells the penalty list that a penalty was decided on its own screen, so that the row
/// changes, or leaves a list filtered to another status, when the list is shown again.
@MainActor
@Observable
public final class PenaltyChangeLog {
    public private(set) var revision = 0
    @ObservationIgnored private var changed: [(revision: Int, penalty: Penalty)] = []

    public init() {}

    public func record(_ penalty: Penalty) {
        revision += 1
        changed.append((revision, penalty))
    }

    /// The penalties changed after a revision the caller has seen, oldest first.
    func changes(after seen: Int) -> [Penalty] {
        changed.filter { $0.revision > seen }.map(\.penalty)
    }
}

/// Tells the penalty option list that an option was saved on its form.
@MainActor
@Observable
public final class PenaltyOptionChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}

/// The review steps both the list and a penalty's own screen take: send the decision,
/// read the penalty again, refresh the badges.
@MainActor
struct PenaltyReviewSteps {
    let penalties: any PenaltyRepository
    let messages: MessageCenter
    let counts: PendingCounts?

    /// Approves with the company's amount; the penalty as it is now, or nil on failure.
    func approve(_ id: String, amount: Double) async -> Penalty? {
        await run(success: .penaltyApprovedSuccessfully, id: id) {
            try await penalties.approvePenalty(id: id, amount: amount)
        }
    }

    func reject(_ id: String, reason: String) async -> Penalty? {
        await run(success: .penaltyRejectedSuccessfully, id: id) {
            try await penalties.rejectPenalty(id: id, reason: reason)
        }
    }

    /// After a revoke the revoke sheet has told the user; the penalty is read again.
    func reread(_ id: String) async -> Penalty? {
        let updated: Penalty?
        do {
            updated = try await penalties.penalty(id: id)
        } catch {
            TaskErrors.report(error, to: messages)
            updated = nil
        }
        await counts?.refresh()
        return updated
    }

    private func run(success: LKey, id: String, action: () async throws -> Void) async -> Penalty? {
        do {
            try await action()
            let updated = try await penalties.penalty(id: id)
            messages.showSuccess(.key(success))
            await counts?.refresh()
            return updated
        } catch {
            TaskErrors.report(error, to: messages)
            return nil
        }
    }
}
