import Foundation
import Observation
import MahamCore

/// What an answer to a request changes elsewhere: the request lists, the attendance
/// screens that show the day, and the menu's waiting counts.
@MainActor
public struct AttendanceRequestChanges {
    let approvals: ApprovalChangeLog
    let attendance: AttendanceChangeLog
    let counts: PendingCounts

    public init(approvals: ApprovalChangeLog, attendance: AttendanceChangeLog, counts: PendingCounts) {
        self.approvals = approvals
        self.attendance = attendance
        self.counts = counts
    }

    func record() async {
        approvals.recordChange()
        attendance.recordChange()
        await counts.refresh()
    }
}

/// Approving or rejecting one late check-in or early check-out request (Flutter
/// `approve_attendance_dialog.dart` and `reject_attendance_dialog.dart`), from the list,
/// the request's details, or the day the request belongs to. The request's shift is
/// fetched first, so the other actions on it are shown before anything is decided. A
/// rejection says what happens to the day: absent, half day, or a penalty with its option
/// and amount.
@MainActor
@Observable
public final class AttendanceApprovalDecisionModel {
    public let requestID: String
    public let approves: Bool
    public private(set) var approval: AttendanceApproval?
    public private(set) var shiftContext: ApprovalShiftContext?
    public private(set) var phase: LoadPhase = .idle
    public private(set) var action: AttendanceRejectionAction = .fullDayAbsent
    public private(set) var penaltyOptions: [PenaltyOption] = []
    public private(set) var penaltyOption: PenaltyOption?
    public private(set) var isLoadingOptions = false
    public private(set) var isSubmitting = false
    /// A rejection's messages show from the first tap on "Reject".
    public private(set) var check = FormCheck<Field>()
    private var storedReason = ""
    private var storedAmount = ""

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let approvals: any AttendanceApprovalRepository
    @ObservationIgnored private let changes: AttendanceRequestChanges
    @ObservationIgnored private let timekeeper: Timekeeper
    /// The screen of its own closes once the answer was taken; a sheet closes itself.
    @ObservationIgnored private let closesScreen: Bool

    /// A rejection's fields that can fail, top to bottom.
    public enum Field: Hashable, Sendable {
        case option, amount, reason
    }

    public init(
        requestID: String,
        approval: AttendanceApproval? = nil,
        approves: Bool,
        closesScreen: Bool = false,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        approvals: any AttendanceApprovalRepository,
        changes: AttendanceRequestChanges,
        timekeeper: Timekeeper = .system
    ) {
        self.requestID = requestID
        self.approval = approval
        self.approves = approves
        self.closesScreen = closesScreen
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.approvals = approvals
        self.changes = changes
        self.timekeeper = timekeeper
    }

    private var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    public var title: LKey { approves ? .attendanceApprovalApproveTitle : .rejectionReason }

    /// The viewer may answer, and it is their turn.
    public var canAnswer: Bool {
        guard session.access.allows(AttendanceApprovalRules.answer), let approval else { return false }
        return AttendanceApprovalRules.isOpen(approval, for: session.accountType)
    }

    // MARK: Loading

    /// Fetches the request with its shift. Without the request there is nothing to answer;
    /// the error is shown in its place.
    public func load() async {
        guard phase != .loading, phase != .loaded else { return }
        phase = .loading
        do {
            let detail = try await approvals.approvalDetail(id: requestID)
            var fresh = detail.approval
            if fresh.person == nil {
                fresh.person = approval?.person
            }
            approval = fresh
            shiftContext = detail.shiftContext
            phase = .loaded
        } catch is CancellationError {
            phase = .idle
        } catch {
            phase = .failed(((error as? APIError) ?? .transport(String(describing: type(of: error)))).summary)
        }
    }

    // MARK: The request

    public func summary(languageCode: String) -> ApprovalRequestSummary? {
        approval.map { AttendanceRequestPresenter.summary($0, context: shiftContext, clock: clock, languageCode: languageCode) }
    }

    public func existingActionRows(languageCode: String) -> [SelfieExistingActionRow] {
        SelfieExistingActionRow.rows(
            shiftContext?.existingActions ?? [],
            clock: clock,
            languageCode: languageCode,
            readsRequestType: true
        )
    }

    /// A rejection also reaches the shift's earlier requests when there are any.
    public var showsScopeNote: Bool {
        !(shiftContext?.existingActions.isEmpty ?? true)
    }

    // MARK: Rejection

    /// Choosing a penalty fetches the active penalty options once.
    public func choose(_ action: AttendanceRejectionAction) async {
        self.action = action
        guard action == .penalty, penaltyOptions.isEmpty, !isLoadingOptions else { return }
        isLoadingOptions = true
        defer { isLoadingOptions = false }
        do {
            penaltyOptions = try await approvals.activePenaltyOptions()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// An option fills the amount with its own, which stays editable.
    public func choose(_ option: PenaltyOption) {
        penaltyOption = option
        if let text = option.formattedAmount, (option.amount ?? 0) > 0 {
            storedAmount = text
        }
    }

    /// The amount is typed once an option is chosen.
    public var isAmountEnabled: Bool { penaltyOption != nil }

    /// Digits and one decimal point, in Western digits.
    public var amount: String {
        get { storedAmount }
        set {
            let western = TaskPenaltyFormModel.westernDigits(newValue)
            storedAmount = String(western.filter { $0.isASCII && ($0.isNumber || $0 == ".") })
        }
    }

    public var reason: String {
        get { storedReason }
        set { storedReason = AttendanceApprovalRules.limited(newValue) }
    }

    public var reasonError: DisplayText? { check.shows(reasonFailure) }

    /// The last reasons this person rejected with, offered above the field as one-tap
    /// choices. None for an approval.
    public var recentReasons: [String] { approves ? [] : session.recentReasons.all }

    public var optionError: DisplayText? { check.shows(optionFailure) }

    public var amountError: DisplayText? { check.shows(amountFailure) }

    private var reasonFailure: DisplayText? {
        guard !approves else { return nil }
        return AttendanceApprovalRules.reasonFailure(storedReason)
    }

    private var optionFailure: DisplayText? {
        guard !approves, action == .penalty, penaltyOption == nil else { return nil }
        return .key(.penaltyPleaseSelectOption)
    }

    private var amountFailure: DisplayText? {
        guard !approves, action == .penalty else { return nil }
        let trimmed = storedAmount.trimmingCharacters(in: .whitespaces)
        if trimmed.isEmpty { return .key(.attendanceApprovalPenaltyAmountEmptyError) }
        guard let value = Double(trimmed), value > 0 else { return .key(.attendanceApprovalEnterValidAmount) }
        return nil
    }

    var rejection: ApprovalRejectionDraft? {
        guard reasonFailure == nil, optionFailure == nil, amountFailure == nil else { return nil }
        guard action == .penalty else { return ApprovalRejectionDraft(action: action, reason: storedReason) }
        return ApprovalRejectionDraft(
            action: action,
            reason: storedReason,
            penaltyOptionID: penaltyOption?.id,
            penaltyAmount: Double(storedAmount.trimmingCharacters(in: .whitespaces))
        )
    }

    // MARK: Submit

    /// Sends the answer. Returns true once the server took it; the lists, the day and
    /// the counts then load again.
    public func submit() async -> Bool {
        guard !isSubmitting, canAnswer else { return false }
        let draft: ApprovalRejectionDraft?
        if approves {
            draft = nil
        } else {
            let invalid = FormCheck<Field>.failing(
                (.option, optionFailure != nil),
                (.amount, amountFailure != nil),
                (.reason, reasonFailure != nil)
            )
            guard check.attempt(invalid), let rejection else { return false }
            draft = rejection
        }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            if let draft {
                try await approvals.reject(approvalID: requestID, draft)
            } else {
                try await approvals.approve(approvalID: requestID)
            }
        } catch {
            TaskErrors.report(error, to: messages)
            return false
        }
        if let draft {
            session.recentReasons.remember(draft.reason)
        }
        messages.showSuccess(.key(approves ? .attendanceApprovalApprovedSuccess : .attendanceApprovalRejectedSuccess))
        await changes.record()
        if closesScreen {
            navigation.pop()
        }
        return true
    }
}

/// One late check-in or early check-out request in full (Flutter
/// `AttendanceApprovalDetailScreen`): the request, then the other actions on its shift
/// and the history of the shift's requests. The reviewer whose turn it is approves or
/// rejects; the company revokes the rejection that decides the day.
@MainActor
@Observable
public final class AttendanceApprovalDetailsModel {
    public enum Tab: Sendable, Hashable, CaseIterable {
        case shiftActions
        case history

        public var title: LKey {
            self == .shiftActions ? .attendanceApprovalShiftActions : .attendanceApprovalActionHistory
        }
    }

    public private(set) var approval: AttendanceApproval
    public private(set) var detail: AttendanceApprovalDetail?
    public private(set) var phase: LoadPhase = .idle
    public var tab: Tab = .shiftActions

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let approvals: any AttendanceApprovalRepository
    @ObservationIgnored private let changes: AttendanceRequestChanges
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(
        approval: AttendanceApproval,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        approvals: any AttendanceApprovalRepository,
        changes: AttendanceRequestChanges,
        timekeeper: Timekeeper = .system
    ) {
        self.approval = approval
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.approvals = approvals
        self.changes = changes
        self.timekeeper = timekeeper
    }

    private var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    public var canView: Bool { session.access.allows(AttendanceApprovalRules.list) }

    public var canAnswer: Bool {
        session.access.allows(AttendanceApprovalRules.answer) && AttendanceApprovalRules.isOpen(approval, for: session.accountType)
    }

    public var canRevoke: Bool {
        session.access.allows(AttendanceApprovalRules.revoke) && AttendanceApprovalRules.mayRevokeDayFinal(approval)
    }

    // MARK: Loading

    /// The list's row is shown at once; the request is fetched again with its shift and
    /// history.
    public func load() async {
        guard canView, phase == .idle else { return }
        await fetch()
    }

    public func retry() async {
        guard canView, phase != .loading else { return }
        await fetch()
    }

    private func fetch() async {
        phase = .loading
        do {
            let fresh = try await approvals.approvalDetail(id: approval.id)
            var request = fresh.approval
            if request.person == nil {
                request.person = approval.person
            }
            approval = request
            detail = fresh
            phase = .loaded
        } catch is CancellationError {
            phase = .idle
        } catch {
            phase = .failed(((error as? APIError) ?? .transport(String(describing: type(of: error)))).summary)
        }
    }

    // MARK: Presentation

    public func card(languageCode: String) -> AttendanceApprovalCard {
        AttendanceRequestPresenter.card(
            approval,
            isDetails: true,
            canAnswer: canAnswer,
            canRevoke: canRevoke,
            clock: clock,
            languageCode: languageCode
        )
    }

    public func shiftHeader(languageCode: String) -> ShiftContextHeader? {
        guard let context = detail?.shiftContext else { return nil }
        return AttendanceRequestPresenter.header(
            employee: context.guardName,
            fallbackEmployee: approval.person?.name,
            day: context.shiftDate,
            shift: context.shiftName,
            clock: clock,
            languageCode: languageCode
        )
    }

    public func existingActionRows(languageCode: String) -> [SelfieExistingActionRow] {
        SelfieExistingActionRow.rows(
            detail?.shiftContext?.existingActions ?? [],
            clock: clock,
            languageCode: languageCode,
            readsRequestType: true
        )
    }

    /// "This request": its own changes.
    public func requestHistory(languageCode: String) -> [ApprovalHistoryLine] {
        AttendanceRequestPresenter.lines(detail?.requestHistory ?? [], prefix: "request", clock: clock, languageCode: languageCode)
    }

    /// "Full shift history": every request of the shift that recorded a change.
    public func historyGroups(languageCode: String) -> [ApprovalHistoryGroupRow] {
        AttendanceRequestPresenter.groups(detail?.historyGroups ?? [], currentID: approval.id, clock: clock, languageCode: languageCode)
    }

    /// The shift has requests, but none recorded a change yet.
    public var hasShiftHistory: Bool { !(detail?.historyGroups.isEmpty ?? true) }

    // MARK: Actions

    public func makeDecisionModel(approves: Bool) -> AttendanceApprovalDecisionModel {
        AttendanceApprovalDecisionModel(
            requestID: approval.id,
            approval: approval,
            approves: approves,
            session: session,
            navigation: navigation,
            messages: messages,
            approvals: approvals,
            changes: changes,
            timekeeper: timekeeper
        )
    }

    public func makeRevokeModel() -> PenaltyRevokeModel {
        PenaltyRevokeModel(approval: approval, approvals: approvals, changes: changes, messages: messages)
    }

    /// After an answer or a revoke the list loads again and this screen goes back to it,
    /// as the Flutter details screen closes with its result.
    public func finished() {
        navigation.pop()
    }
}

public extension PenaltyRevokeModel {
    /// The revoke of the rejection that decides a day, always with the attendance choice.
    convenience init(
        approval: AttendanceApproval,
        approvals: any AttendanceApprovalRepository,
        changes: AttendanceRequestChanges,
        messages: MessageCenter
    ) {
        let id = approval.id
        self.init(
            requiresAttendance: true,
            hasPreviousAction: approval.hasPreviousDayFinalAction == true,
            previousActionLabel: PenaltyRevokeModel.previousAction(
                rejectionType: approval.previousDayFinalRejectionActionType,
                amount: approval.previousDayFinalPenaltyAmount,
                label: approval.previousDayFinalActionLabel
            ),
            submitTitle: .revokePenalty,
            successMessage: .actionRevokedSuccessfully,
            messages: messages,
            send: { (reason: String, attendance: PenaltyRevokeAttendance?) in
                try await approvals.revokeApproval(id: id, reason: reason, attendance: attendance)
                await changes.record()
            }
        )
    }

    /// The revoke of the manual entry that decides a day, always with the attendance choice.
    convenience init(
        manualEntry request: ManualEntryRequest,
        approvals: any AttendanceApprovalRepository,
        changes: AttendanceRequestChanges,
        messages: MessageCenter
    ) {
        let id = request.id
        self.init(
            requiresAttendance: true,
            hasPreviousAction: request.hasPreviousDayFinalAction == true,
            previousActionLabel: PenaltyRevokeModel.previousAction(
                rejectionType: request.previousDayFinalRejectionActionType,
                amount: request.previousDayFinalPenaltyAmount,
                label: request.previousDayFinalActionLabel
            ),
            submitTitle: .revokePenalty,
            successMessage: .actionRevokedSuccessfully,
            messages: messages,
            send: { (reason: String, attendance: PenaltyRevokeAttendance?) in
                try await approvals.revokeManualEntry(id: id, reason: reason, attendance: attendance)
                await changes.record()
            }
        )
    }
}
