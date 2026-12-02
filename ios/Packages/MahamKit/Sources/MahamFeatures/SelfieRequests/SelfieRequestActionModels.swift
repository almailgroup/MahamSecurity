import Foundation
import Observation
import MahamCore

/// Approving or rejecting a missed selfie (Flutter `accept_selfie_reminder_dialog.dart` and
/// `reject_selfie_reminder_dialog.dart`). A site supervisor's answer is a recommendation;
/// the company's decides. A rejection says what happens to the day: Absent, Half day, or a
/// penalty with its option and amount.
@MainActor
@Observable
public final class SelfieReviewModel {
    public let request: SelfieRequest
    public let decision: SelfieReviewDecision
    public private(set) var action: SelfieReviewAction = .absent
    public private(set) var penaltyOptions: [PenaltyOption] = []
    public private(set) var penaltyOption: PenaltyOption?
    public private(set) var isLoadingOptions = false
    public private(set) var isSubmitting = false
    public private(set) var hasTriedToSubmit = false
    private var storedNotes = ""
    private var storedAmount = ""

    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let requests: any SelfieRequestRepository

    public init(
        request: SelfieRequest,
        decision: SelfieReviewDecision,
        messages: MessageCenter,
        requests: any SelfieRequestRepository
    ) {
        self.request = request
        self.decision = decision
        self.messages = messages
        self.requests = requests
    }

    public var title: LKey { decision == .accepted ? .approve : .reject }

    public var guardReason: String? { SelfieRequestText.filled(request.guardReason) }

    public var siteReviewNotes: String? { SelfieRequestText.filled(request.siteReviewNotes) }

    public var selfiePath: String? { SelfieRequestText.filled(request.selfiePath) }

    public var notes: String {
        get { storedNotes }
        set { storedNotes = newValue }
    }

    /// Shown once "Submit" was tried: the reason needs five characters.
    public var notesError: DisplayText? {
        guard hasTriedToSubmit, !isNotesValid else { return nil }
        return .key(decision == .accepted ? .selfieReminderApproveReasonRequired : .selfieReminderRejectReasonRequired)
    }

    private var isNotesValid: Bool {
        storedNotes.trimmingCharacters(in: .whitespacesAndNewlines).count >= SelfieRequestRules.minimumReasonLength
    }

    // MARK: Rejection

    /// Choosing Penalty fetches the active penalty options once.
    public func choose(_ action: SelfieReviewAction) async {
        self.action = action
        guard action == .penalty, penaltyOptions.isEmpty, !isLoadingOptions else { return }
        isLoadingOptions = true
        defer { isLoadingOptions = false }
        do {
            penaltyOptions = try await requests.activePenaltyOptions()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// An option with a preset amount fills the amount, which stays editable.
    public func choose(_ option: PenaltyOption) {
        penaltyOption = option
        if let amount = option.amount, amount > 0, let text = option.formattedAmount {
            storedAmount = text
        }
    }

    /// Digits and points only, as the Flutter field allows.
    public var amount: String {
        get { storedAmount }
        set {
            let western = TaskPenaltyFormModel.westernDigits(newValue)
            storedAmount = String(western.filter { $0.isASCII && ($0.isNumber || $0 == ".") })
        }
    }

    // MARK: Submit

    /// Checks the reason, then a penalty's option and amount, and sends the decision.
    /// Returns true once it was accepted.
    public func submit() async -> Bool {
        guard !isSubmitting else { return false }
        hasTriedToSubmit = true
        guard isNotesValid else { return false }
        var draft = SelfieReviewDraft(decision: decision, notes: storedNotes)
        if decision == .rejected {
            draft.action = action
            if action == .penalty {
                guard let option = penaltyOption else {
                    messages.show(.key(.selfieReminderPenaltyOptionRequired), kind: .error)
                    return false
                }
                guard let amount = Double(storedAmount.trimmingCharacters(in: .whitespaces)), amount > 0 else {
                    messages.show(.key(.selfieReminderPenaltyAmountRequired), kind: .error)
                    return false
                }
                draft.penaltyOptionID = option.id
                draft.penaltyAmount = amount
            }
        }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            try await requests.review(id: request.id, draft)
            messages.showSuccess(.key(.selfieReminderReviewedSuccessfully))
            return true
        } catch {
            TaskErrors.report(error, to: messages)
            return false
        }
    }
}

/// Revoking the day's final action of a rejected selfie (the penalties' shared revoke dialog
/// with the attendance choice): what happens to the day, and why.
@MainActor
@Observable
public final class SelfieRevokeModel {
    public let request: SelfieRequest
    public private(set) var attendance: SelfieRevokeAttendance?
    public private(set) var isSubmitting = false
    public private(set) var hasTriedToSubmit = false
    private var storedReason = ""

    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let requests: any SelfieRequestRepository

    public init(request: SelfieRequest, messages: MessageCenter, requests: any SelfieRequestRepository) {
        self.request = request
        self.messages = messages
        self.requests = requests
        if Self.approvesOnly(request) {
            attendance = .approve
        }
    }

    /// Without an earlier final action the day can only be approved.
    public var approvesOnly: Bool { Self.approvesOnly(request) }

    private static func approvesOnly(_ request: SelfieRequest) -> Bool {
        request.hasPreviousDayFinalAction != true
    }

    public var question: LKey { approvesOnly ? .attendanceApproveOnlyQuestion : .attendanceFollowupQuestion }

    /// The earlier final action, by its rejection type or the server's label; nil when
    /// the request names none. "Keep previous attendance action" carries it in brackets.
    public var previousActionLabel: DisplayText? {
        if let type = request.previousDayFinalRejectionActionType {
            return SelfieRequestText.rejection(type, amount: request.previousDayFinalPenaltyAmount)
        }
        if let label = SelfieRequestText.filled(request.previousDayFinalActionLabel) {
            return SelfieRequestText.legacyLabel(label)
        }
        return nil
    }

    public func choose(_ attendance: SelfieRevokeAttendance) {
        guard !approvesOnly || attendance == .approve else { return }
        self.attendance = attendance
    }

    public var reason: String {
        get { storedReason }
        set { storedReason = newValue }
    }

    public var reasonError: DisplayText? {
        guard hasTriedToSubmit else { return nil }
        let trimmed = storedReason.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return .key(.revokeReasonRequired) }
        // The server refuses a reason without a Latin letter.
        if !trimmed.unicodeScalars.contains(where: { ("a"..."z").contains($0) || ("A"..."Z").contains($0) }) {
            return .key(.revokeReasonInvalid)
        }
        return nil
    }

    public var attendanceError: DisplayText? {
        guard hasTriedToSubmit, attendance == nil else { return nil }
        return .key(.attendanceActionRequired)
    }

    /// Returns true once the revoke was accepted.
    public func submit() async -> Bool {
        guard !isSubmitting else { return false }
        hasTriedToSubmit = true
        guard reasonError == nil, attendanceError == nil else { return false }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            try await requests.revoke(
                id: request.id,
                reason: storedReason.trimmingCharacters(in: .whitespacesAndNewlines),
                attendance: attendance
            )
            messages.showSuccess(.key(.actionRevokedSuccessfully))
            return true
        } catch {
            TaskErrors.report(error, to: messages)
            return false
        }
    }
}

/// Whom a reminder goes to, as the sheet offers it.
public enum SelfieReminderTargetKind: Int, Sendable, Hashable, CaseIterable {
    case employee = 1
    /// A hand-picked group of employees who are checked in.
    case employeeGroup = 2
    case site = 3
    case sites = 4

    public var title: LKey {
        switch self {
        case .employee: return .selfieReminderTargetGuard
        case .employeeGroup: return .selfieReminderTargetGuardGroup
        case .site: return .selfieReminderTargetSite
        case .sites: return .selfieReminderTargetSites
        }
    }

    var choosesEmployees: Bool { self == .employee || self == .employeeGroup }
    var choosesSeveral: Bool { self == .employeeGroup || self == .sites }
}

/// One employee or site the sheet offers.
public struct SelfieReminderChoice: Sendable, Hashable, Identifiable {
    public let id: String
    public let label: String
}

/// Sending a selfie reminder by hand (Flutter `send_selfie_reminder_sheet.dart`): to one
/// employee or a group of the employees checked in now, or to one site or several.
@MainActor
@Observable
public final class SendSelfieReminderModel {
    public private(set) var kind: SelfieReminderTargetKind = .employee
    public private(set) var employees: [EmployeeOption] = []
    public private(set) var sites: [SiteOption] = []
    public private(set) var chosenID: String?
    public private(set) var chosenIDs: [String] = []
    public private(set) var isLoading = false
    public private(set) var isSending = false

    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let requests: any SelfieRequestRepository
    @ObservationIgnored private let directory: any DirectoryRepository
    @ObservationIgnored private var generation = 0

    public init(messages: MessageCenter, requests: any SelfieRequestRepository, directory: any DirectoryRepository) {
        self.messages = messages
        self.requests = requests
        self.directory = directory
    }

    public var choosesSeveral: Bool { kind.choosesSeveral }

    public var choosesEmployees: Bool { kind.choosesEmployees }

    /// The choices of the current kind.
    public var choices: [SelfieReminderChoice] {
        if kind.choosesEmployees {
            return employees.map { SelfieReminderChoice(id: $0.id, label: $0.name ?? "") }
        }
        return sites.map { SelfieReminderChoice(id: $0.id, label: $0.label) }
    }

    /// Loads the employees checked in now, or the sites, for the current kind.
    public func load() async {
        generation += 1
        let mine = generation
        isLoading = true
        do {
            if kind.choosesEmployees {
                let found = try await requests.checkedInEmployees()
                guard mine == generation else { return }
                employees = found
            } else {
                let found = try await directory.sites()
                guard mine == generation else { return }
                sites = found
            }
        } catch {
            guard mine == generation else { return }
            TaskErrors.report(error, to: messages)
        }
        isLoading = false
    }

    /// A new kind starts the choice again.
    public func choose(_ kind: SelfieReminderTargetKind) async {
        guard kind != self.kind else { return }
        self.kind = kind
        chosenID = nil
        chosenIDs = []
        await load()
    }

    public func pick(_ id: String) {
        chosenID = id
    }

    public func toggle(_ id: String) {
        if let index = chosenIDs.firstIndex(of: id) {
            chosenIDs.remove(at: index)
        } else {
            chosenIDs.append(id)
        }
    }

    public func isPicked(_ id: String) -> Bool {
        choosesSeveral ? chosenIDs.contains(id) : chosenID == id
    }

    var target: SelfieReminderTarget? {
        switch kind {
        case .employee: return chosenID.map(SelfieReminderTarget.employee)
        case .site: return chosenID.map(SelfieReminderTarget.site)
        case .employeeGroup: return chosenIDs.isEmpty ? nil : .employees(chosenIDs)
        case .sites: return chosenIDs.isEmpty ? nil : .sites(chosenIDs)
        }
    }

    /// Returns true once the reminder went out.
    public func send() async -> Bool {
        guard !isSending else { return false }
        guard let target else {
            messages.show(.key(.selfieReminderSelectTarget), kind: .error)
            return false
        }
        isSending = true
        defer { isSending = false }
        do {
            try await requests.sendReminder(to: target)
            messages.showSuccess(.key(.selfieReminderSentSuccessfully))
            return true
        } catch {
            TaskErrors.report(error, to: messages)
            return false
        }
    }
}
