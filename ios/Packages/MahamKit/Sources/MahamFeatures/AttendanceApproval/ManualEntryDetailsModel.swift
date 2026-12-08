import Foundation
import Observation
import MahamCore

/// One manual entry request in full (Flutter `ManualEntryDetailScreen`): the request, the
/// site's request against the company's decision, then the other manual requests of the
/// day and the history of the shift's requests. The company approves or rejects a pending
/// request, a site supervisor withdraws it, and the company revokes the request that
/// decides the day.
@MainActor
@Observable
public final class ManualEntryDetailsModel {
    public typealias Tab = AttendanceApprovalDetailsModel.Tab

    public private(set) var request: ManualEntryRequest
    public private(set) var detail: ManualEntryDetail?
    public private(set) var phase: LoadPhase = .idle
    public var tab: Tab = .shiftActions
    public private(set) var isCancelling = false

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let approvals: any AttendanceApprovalRepository
    @ObservationIgnored private let changes: AttendanceRequestChanges
    @ObservationIgnored private let timekeeper: Timekeeper
    /// The list's row, whose own fields the detail does not repeat.
    @ObservationIgnored private let row: ManualEntryRequest

    public init(
        request: ManualEntryRequest,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        approvals: any AttendanceApprovalRepository,
        changes: AttendanceRequestChanges,
        timekeeper: Timekeeper = .system
    ) {
        self.request = request
        self.row = request
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.approvals = approvals
        self.changes = changes
        self.timekeeper = timekeeper
    }

    private var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    public var canView: Bool { session.access.allows(ManualEntryRules.list) }

    public var canAnswer: Bool {
        ManualEntryRules.isPending(request) && session.access.allows(ManualEntryRules.answer)
    }

    public var canCancel: Bool {
        ManualEntryRules.isPending(request) && session.access.allows(ManualEntryRules.cancel)
    }

    public var canRevoke: Bool {
        session.access.allows(ManualEntryRules.revoke) && ManualEntryRules.mayRevokeDayFinal(request)
    }

    // MARK: Loading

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
            let fresh = try await approvals.manualEntryDetail(id: request.id)
            request = fresh.request.keepingListFields(of: row)
            detail = fresh
            phase = .loaded
        } catch is CancellationError {
            phase = .idle
        } catch {
            phase = .failed(((error as? APIError) ?? .transport(String(describing: type(of: error)))).summary)
        }
    }

    // MARK: Presentation

    public func card(languageCode: String) -> ManualEntryCard {
        AttendanceRequestPresenter.manualCard(
            request,
            showsSite: ManualEntryRules.showsSite(session.accountType),
            isDetails: true,
            canAnswer: canAnswer,
            canCancel: canCancel,
            canRevoke: canRevoke,
            clock: clock,
            languageCode: languageCode
        )
    }

    public var comparison: ManualEntryComparison {
        AttendanceRequestPresenter.comparison(request)
    }

    public func shiftHeader(languageCode: String) -> ShiftContextHeader? {
        guard let context = detail?.shiftContext else { return nil }
        return AttendanceRequestPresenter.header(
            employee: context.guardName,
            fallbackEmployee: request.person?.name,
            day: context.shiftDate,
            shift: context.shiftName,
            clock: clock,
            languageCode: languageCode
        )
    }

    public func dayRequests(languageCode: String) -> [ManualDayRequestRow] {
        AttendanceRequestPresenter.dayRequests(detail?.shiftContext?.dayRequests ?? [], clock: clock, languageCode: languageCode)
    }

    public func requestHistory(languageCode: String) -> [ApprovalHistoryLine] {
        AttendanceRequestPresenter.lines(detail?.requestHistory ?? [], prefix: "request", clock: clock, languageCode: languageCode)
    }

    public func historyGroups(languageCode: String) -> [ApprovalHistoryGroupRow] {
        AttendanceRequestPresenter.groups(detail?.historyGroups ?? [], currentID: request.id, clock: clock, languageCode: languageCode)
    }

    public var hasShiftHistory: Bool { !(detail?.historyGroups.isEmpty ?? true) }

    // MARK: Actions

    public func makeApproveModel() -> ManualEntryApproveModel {
        ManualEntryApproveModel(
            request: request,
            session: session,
            messages: messages,
            approvals: approvals,
            changes: changes,
            timekeeper: timekeeper
        )
    }

    public func makeRejectModel() -> ManualEntryRejectModel {
        ManualEntryRejectModel(request: request, session: session, messages: messages, approvals: approvals, changes: changes)
    }

    public func makeRevokeModel() -> PenaltyRevokeModel {
        PenaltyRevokeModel(manualEntry: request, approvals: approvals, changes: changes, messages: messages)
    }

    /// Withdraws the request once the user confirmed it, then goes back to the list.
    public func cancel() async {
        guard canCancel, !isCancelling else { return }
        isCancelling = true
        defer { isCancelling = false }
        do {
            try await approvals.cancelManualEntry(id: request.id)
        } catch {
            TaskErrors.report(error, to: messages)
            return
        }
        messages.showSuccess(.key(.manualEntryCancelledSuccess))
        await changes.record()
        navigation.pop()
    }

    /// After an answer or a revoke the list loads again and this screen goes back to it.
    public func finished() {
        navigation.pop()
    }
}

/// Approving a manual entry request (Flutter `manual_entry_approve_dialog.dart`). A
/// request to delete or edit a visit is applied as asked. Otherwise the company keeps or
/// changes the action, with the times unless the day is an absence and with the amount of
/// a penalty; a request for times alone may be approved as it is.
@MainActor
@Observable
public final class ManualEntryApproveModel {
    public let request: ManualEntryRequest
    public private(set) var action: ManualEntryAction?
    public private(set) var checkIn: ShiftTime?
    public private(set) var checkOut: ShiftTime?
    public private(set) var isSubmitting = false
    /// The fields' messages show from the first tap on "Submit".
    public private(set) var check = FormCheck<Field>()
    private var storedAmount: String

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let approvals: any AttendanceApprovalRepository
    @ObservationIgnored private let changes: AttendanceRequestChanges
    @ObservationIgnored private let timekeeper: Timekeeper

    /// The fields that can fail, top to bottom.
    public enum Field: Hashable, Sendable {
        case times, amount
    }

    public init(
        request: ManualEntryRequest,
        session: SessionStore,
        messages: MessageCenter,
        approvals: any AttendanceApprovalRepository,
        changes: AttendanceRequestChanges,
        timekeeper: Timekeeper = .system
    ) {
        self.request = request
        self.session = session
        self.messages = messages
        self.approvals = approvals
        self.changes = changes
        self.timekeeper = timekeeper
        let requested = request.actionType.flatMap(ManualEntryAction.init(rawValue:))
        action = requested.flatMap { ManualEntryAction.dayActions.contains($0) ? $0 : nil }
        checkIn = ShiftTime(text: request.checkInTime)
        checkOut = ShiftTime(text: request.checkOutTime)
        storedAmount = request.penaltyAmount.map(AttendanceRequestText.amount) ?? ""
    }

    public var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    /// A request to delete or edit a visit is approved as asked, with nothing to choose.
    public var isConfirmationOnly: Bool {
        request.actionType == ManualEntryAction.deleteAttendance.rawValue
            || request.actionType == ManualEntryAction.editAttendance.rawValue
    }

    public var isDeleteRequest: Bool { request.actionType == ManualEntryAction.deleteAttendance.rawValue }

    /// The actions the company may apply. A request for times alone may also stay so; a
    /// request with an action keeps one.
    public var actionChoices: [ManualEntryAction?] {
        let actions: [ManualEntryAction?] = ManualEntryAction.dayActions.map { Optional($0) }
        return request.actionType == nil ? [nil] + actions : actions
    }

    public func choose(_ action: ManualEntryAction?) {
        guard actionChoices.contains(action) else { return }
        self.action = action
    }

    public var showsTimes: Bool { !isConfirmationOnly && action != .absent }

    public var showsPenalty: Bool { !isConfirmationOnly && action == .penalty }

    public func setCheckIn(_ time: ShiftTime) {
        checkIn = time
    }

    public func setCheckOut(_ time: ShiftTime) {
        checkOut = time
    }

    public var amount: String {
        get { storedAmount }
        set {
            let western = TaskPenaltyFormModel.westernDigits(newValue)
            storedAmount = String(western.filter { $0.isASCII && ($0.isNumber || $0 == ".") })
        }
    }

    public var amountError: DisplayText? { check.shows(amountFailure) }

    public var timesError: DisplayText? { check.shows(timesFailure) }

    private var amountFailure: DisplayText? {
        guard showsPenalty else { return nil }
        let trimmed = storedAmount.trimmingCharacters(in: .whitespaces)
        if trimmed.isEmpty { return .key(.attendanceApprovalPenaltyAmountEmptyError) }
        guard let value = Double(trimmed), value > 0 else { return .key(.attendanceApprovalEnterValidAmount) }
        return nil
    }

    private var timesFailure: DisplayText? {
        guard showsTimes, checkIn == nil || checkOut == nil else { return nil }
        return .key(.pleaseSelectBothCheckInAndCheckOutTimes)
    }

    /// The employee, the day, the shift and what the site asked for.
    public func summary(languageCode: String) -> (employee: String, day: String, shift: String, siteAction: DisplayText) {
        (
            employee: SelfieRequestText.filled(request.person?.name) ?? AttendanceRequestText.dash,
            day: AttendanceRequestText.day(request.date, pattern: "dd-MM-yyyy", clock: clock, languageCode: languageCode),
            shift: AttendanceRequestText.shift(request.shift) ?? AttendanceRequestText.dash,
            siteAction: AttendanceRequestText.manualAction(request.actionType, penalty: request.penaltyAmount)
        )
    }

    var draft: ManualEntryApprovalDraft? {
        if isConfirmationOnly { return ManualEntryApprovalDraft() }
        guard timesFailure == nil, amountFailure == nil else { return nil }
        return ManualEntryApprovalDraft(
            action: action,
            checkInTime: showsTimes ? checkIn?.text : nil,
            checkOutTime: showsTimes ? checkOut?.text : nil,
            penaltyAmount: showsPenalty ? Double(storedAmount.trimmingCharacters(in: .whitespaces)) : nil
        )
    }

    /// Returns true once the request was applied.
    public func submit() async -> Bool {
        guard !isSubmitting, ManualEntryRules.isPending(request), session.access.allows(ManualEntryRules.answer) else {
            return false
        }
        if !isConfirmationOnly {
            guard check.attempt(FormCheck.failing((.times, timesFailure != nil), (.amount, amountFailure != nil))) else {
                return false
            }
        }
        guard let draft else { return false }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            try await approvals.approveManualEntry(id: request.id, draft)
        } catch {
            TaskErrors.report(error, to: messages)
            return false
        }
        messages.showSuccess(.key(.attendanceApprovalApprovedSuccess))
        await changes.record()
        return true
    }
}

/// Rejecting a manual entry request with a reason (Flutter
/// `manual_entry_reject_dialog.dart`).
@MainActor
@Observable
public final class ManualEntryRejectModel {
    public let request: ManualEntryRequest
    public private(set) var isSubmitting = false
    /// The reason's message shows from the first tap on "Reject".
    public private(set) var check = FormCheck<Field>()
    private var storedReason = ""

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let approvals: any AttendanceApprovalRepository
    @ObservationIgnored private let changes: AttendanceRequestChanges

    /// The sheet's one field.
    public enum Field: Hashable, Sendable {
        case reason
    }

    public init(
        request: ManualEntryRequest,
        session: SessionStore,
        messages: MessageCenter,
        approvals: any AttendanceApprovalRepository,
        changes: AttendanceRequestChanges
    ) {
        self.request = request
        self.session = session
        self.messages = messages
        self.approvals = approvals
        self.changes = changes
    }

    public var reason: String {
        get { storedReason }
        set { storedReason = AttendanceApprovalRules.limited(newValue) }
    }

    public var reasonError: DisplayText? {
        check.shows(AttendanceApprovalRules.reasonFailure(storedReason))
    }

    /// Returns true once the request was rejected.
    public func submit() async -> Bool {
        guard !isSubmitting, ManualEntryRules.isPending(request), session.access.allows(ManualEntryRules.answer) else {
            return false
        }
        guard check.attempt(FormCheck.failing((.reason, AttendanceApprovalRules.reasonFailure(storedReason) != nil))) else {
            return false
        }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            try await approvals.rejectManualEntry(id: request.id, reason: storedReason)
        } catch {
            TaskErrors.report(error, to: messages)
            return false
        }
        messages.showSuccess(.key(.attendanceApprovalRejectedSuccess))
        await changes.record()
        return true
    }
}
