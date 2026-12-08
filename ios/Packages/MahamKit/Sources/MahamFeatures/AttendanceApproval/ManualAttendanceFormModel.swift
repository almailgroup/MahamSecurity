import Foundation
import Observation
import MahamCore

/// Adding a visit to a past day by hand, or changing a visit's times, with an optional
/// action on the day (Flutter `AddManualAttendanceView` with `addFromDay` or
/// `fromViewInfo`). Without an action the times are written at once; with one, a
/// request is filed, which the company's own entries apply straight away. The other
/// manual requests of the day are shown before anything is sent.
@MainActor
@Observable
public final class ManualAttendanceFormModel {
    public let arguments: ManualAttendanceArguments
    public private(set) var checkIn: ShiftTime?
    public private(set) var checkOut: ShiftTime?
    public private(set) var action: ManualEntryAction?
    public private(set) var shiftContext: ManualShiftContext?
    public private(set) var isLoadingContext = false
    public private(set) var isSubmitting = false
    /// The fields' messages show from the first tap on "Create" or "Update".
    public private(set) var check = FormCheck<Field>()
    private var storedAmount = ""
    private var storedReason = ""

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let approvals: any AttendanceApprovalRepository
    @ObservationIgnored private let changes: AttendanceRequestChanges
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var hasLoaded = false

    /// The form's fields that can fail, top to bottom.
    public enum Field: Hashable, Sendable {
        case times, amount, reason
    }

    public init(
        arguments: ManualAttendanceArguments,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        approvals: any AttendanceApprovalRepository,
        changes: AttendanceRequestChanges,
        timekeeper: Timekeeper = .system
    ) {
        self.arguments = arguments
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.approvals = approvals
        self.changes = changes
        self.timekeeper = timekeeper
        if arguments.purpose == .edit, let visit = Self.editedVisit(of: arguments) {
            let clock = session.companyClock(now: timekeeper.now)
            checkIn = visit.checkIn.flatMap { Self.time(of: $0, clock: clock) }
            // An automatic check-out is not a time anybody entered; it is chosen again.
            checkOut = visit.isAutoCheckedOut ? nil : visit.checkOut.flatMap { Self.time(of: $0, clock: clock) }
        }
    }

    public var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    public var day: DailyAttendance { arguments.day }

    public var isEditing: Bool { arguments.purpose == .edit }

    public var submitTitle: LKey { isEditing ? .update : .create }

    /// The owner and site supervisors; staff need `attendance_upsert_manual`.
    public var canSubmit: Bool {
        switch session.accountType {
        case .company, .siteSupervisor: return true
        case .companyRole: return session.access.allows(.attendanceUpsertManual)
        default: return false
        }
    }

    public var card: AttendanceDayCard { AttendanceDayCard(day: day, clock: clock) }

    /// The visit whose times change: the one tapped, or the day's last one.
    static func editedVisit(of arguments: ManualAttendanceArguments) -> AttendancePeriod? {
        arguments.visit ?? arguments.day.periods.last
    }

    private static func time(of date: Date, clock: CompanyClock) -> ShiftTime? {
        let parts = clock.calendar.dateComponents([.hour, .minute], from: date)
        guard let hour = parts.hour, let minute = parts.minute else { return nil }
        return ShiftTime(hour: hour, minute: minute)
    }

    // MARK: The day

    /// What is already decided or waiting about the day. A site supervisor files requests
    /// the company answers; the company's entries apply at once.
    public var dayNotice: LKey? {
        let isSiteUser = session.accountType == .siteSupervisor || session.accountType == .siteManagement
        let hasPending = !day.pendingManualEntries.isEmpty
        let hasApplied = day.hasManualEntryAction
        if hasPending, isSiteUser { return .manualEntryPendingDayNotice }
        guard hasApplied, !hasPending else { return nil }
        return isSiteUser ? .manualEntryAppliedDayNoticeSite : .manualEntryAppliedDayNoticeCompany
    }

    /// The manual requests already filed for the day, fetched when a visit is added.
    public func load() async {
        guard !hasLoaded, !isEditing else { return }
        hasLoaded = true
        guard let guardID = day.person?.id, let scheduleID = day.scheduleID, let date = day.date else { return }
        isLoadingContext = true
        defer { isLoadingContext = false }
        do {
            shiftContext = try await approvals.manualShiftContext(guardID: guardID, schedulingID: scheduleID, date: clock.dayText(date))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    public func dayRequests(languageCode: String) -> [ManualDayRequestRow] {
        AttendanceRequestPresenter.dayRequests(shiftContext?.dayRequests ?? [], clock: clock, languageCode: languageCode)
    }

    /// An action also reaches the day's earlier requests when there are any.
    public var showsScopeNote: Bool { !(shiftContext?.dayRequests.isEmpty ?? true) }

    // MARK: The entry

    /// Times alone, or one of the day's actions.
    public let actionChoices: [ManualEntryAction?] = [nil] + ManualEntryAction.dayActions.map { Optional($0) }

    public func choose(_ action: ManualEntryAction?) {
        self.action = action
    }

    /// An absence has no times.
    public var showsTimes: Bool { action != .absent }

    public var showsPenalty: Bool { action == .penalty }

    /// An action needs a reason.
    public var showsReason: Bool { action != nil }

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

    public var reason: String {
        get { storedReason }
        set { storedReason = AttendanceApprovalRules.limited(newValue) }
    }

    public var timesError: DisplayText? { check.shows(timesFailure) }

    public var amountError: DisplayText? { check.shows(amountFailure) }

    public var reasonError: DisplayText? { check.shows(reasonFailure) }

    private var timesFailure: DisplayText? {
        guard showsTimes, checkIn == nil || checkOut == nil else { return nil }
        return .key(.pleaseSelectBothCheckInAndCheckOutTimes)
    }

    private var amountFailure: DisplayText? {
        guard showsPenalty else { return nil }
        let trimmed = storedAmount.trimmingCharacters(in: .whitespaces)
        if trimmed.isEmpty { return .key(.attendanceApprovalPenaltyAmountEmptyError) }
        guard let value = Double(trimmed), value > 0 else { return .key(.attendanceApprovalEnterValidAmount) }
        return nil
    }

    private var reasonFailure: DisplayText? {
        guard showsReason else { return nil }
        return AttendanceApprovalRules.reasonFailure(storedReason)
    }

    // MARK: Submit

    /// What the form sends, once everything it needs is there.
    enum Submission: Equatable {
        /// `POST /attendance/manual/times`: a new visit.
        case visit(ManualVisitDraft)
        /// `POST /attendance/manual/update`, once for each side.
        case times([ManualTimeChange])
        /// `POST /attendance/manual/create`.
        case request(ManualEntryCreateDraft)
    }

    var submission: Submission? {
        guard timesFailure == nil, amountFailure == nil, reasonFailure == nil else { return nil }
        guard let guardID = day.person?.id, let scheduleID = day.scheduleID, !scheduleID.isEmpty, let date = day.date else {
            return nil
        }
        let dayText = clock.dayText(date)
        let editedVisitID = isEditing ? Self.editedVisit(of: arguments)?.id : nil
        guard let action else {
            guard let checkIn, let checkOut else { return nil }
            guard isEditing else {
                return .visit(ManualVisitDraft(
                    guardID: guardID,
                    schedulingID: scheduleID,
                    date: dayText,
                    checkInTime: checkIn.text,
                    checkOutTime: checkOut.text
                ))
            }
            guard let editedVisitID else { return nil }
            return .times([
                ManualTimeChange(attendanceID: editedVisitID, side: .checkIn, date: dayText, time: checkIn.text),
                ManualTimeChange(attendanceID: editedVisitID, side: .checkOut, date: dayText, time: checkOut.text),
            ])
        }
        return .request(ManualEntryCreateDraft(
            guardID: guardID,
            schedulingID: scheduleID,
            date: dayText,
            action: action,
            checkInTime: showsTimes ? checkIn?.text : nil,
            checkOutTime: showsTimes ? checkOut?.text : nil,
            penaltyAmount: showsPenalty ? Double(storedAmount.trimmingCharacters(in: .whitespaces)) : nil,
            reason: storedReason,
            attendanceID: editedVisitID
        ))
    }

    /// Checks the form and sends it. Changed times are written one side after the other,
    /// and the second is not sent when the first failed. On success the day and the
    /// request lists load again and the form closes.
    public func submit() async {
        guard canSubmit, !isSubmitting else { return }
        let invalid = FormCheck<Field>.failing(
            (.times, timesFailure != nil),
            (.amount, amountFailure != nil),
            (.reason, reasonFailure != nil)
        )
        guard check.attempt(invalid) else { return }
        guard let submission else {
            messages.show(.key(.selectEmployeeFirst), kind: .error)
            return
        }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            switch submission {
            case .visit(let draft):
                try await approvals.addManualVisit(draft)
            case .times(let updates):
                for update in updates {
                    try await approvals.changeManualTime(update)
                }
            case .request(let draft):
                try await approvals.createManualEntry(draft)
            }
        } catch {
            TaskErrors.report(error, to: messages)
            return
        }
        if case .times = submission {
            messages.showSuccess(.key(.attendanceUpdatedSuccessfully))
        } else {
            messages.showSuccess(.key(.manualAttendanceCreatedSuccessfully))
        }
        await changes.record()
        navigation.pop()
    }
}
