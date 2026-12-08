import Foundation
import Observation
import MahamCore

/// One punch of a visit in the detail of a day.
public struct AttendancePunchLine: Sendable, Hashable {
    public let side: PunchSide
    /// `09:05 AM`; nil when the punch is missing.
    public let time: String?
    /// The server ended the visit itself. Only a check-out can say so.
    public let isAutomatic: Bool
    /// The stored path of the selfie taken with the punch.
    public let selfiePath: String?
    /// The short name of whoever entered the time by hand; nil for a real punch.
    public let enteredBy: String?
    /// The request the punch raised, while it still waits for an answer.
    public let approval: AttendanceApprovalRequest?
    /// Whether the viewer is the one who may answer that request now.
    public let canAnswerApproval: Bool

    public var title: LKey { side == .checkIn ? .checkIn : .checkOut }

    public var approvalTitle: LKey {
        side == .checkIn ? .attendanceApprovalLateCheckInTitle : .attendanceApprovalEarlyCheckOutTitle
    }
}

/// One visit in the detail of a day.
public struct AttendanceVisitRow: Sendable, Hashable, Identifiable {
    public let id: String
    public let period: AttendancePeriod
    public let checkIn: AttendancePunchLine
    public let checkOut: AttendancePunchLine
    public let canEdit: Bool
    public let canDelete: Bool
}

/// One day of one person in full ("View Attendance Info"): the day's card, the action
/// taken on it, the manual changes that wait for an answer, and every visit with its
/// selfies and approval requests.
@MainActor
@Observable
public final class AttendanceDayModel {
    public private(set) var day: DailyAttendance
    /// The quiet refresh that runs when the screen opens.
    public private(set) var isRefreshing = false
    /// A deletion or a reload the user waits for; the screen blocks input.
    public private(set) var isWorking = false

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let attendances: any AttendanceRepository
    @ObservationIgnored private let changes: AttendanceChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var hasAppeared = false
    @ObservationIgnored private var seenRevision: Int

    public init(
        day: DailyAttendance,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        attendances: any AttendanceRepository,
        changes: AttendanceChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.day = day
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.attendances = attendances
        self.changes = changes
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    // MARK: Loading

    /// The list's record is shown at once and fetched again behind it. A failure leaves
    /// the record as it is and is not reported.
    public func appear() async {
        guard !hasAppeared else { return }
        hasAppeared = true
        guard let id = day.id else { return }
        isRefreshing = true
        defer { isRefreshing = false }
        if let fresh = try? await attendances.attendanceDay(id: id) {
            day = fresh
        }
    }

    /// Back from a screen above: a manual entry or an answer there changed the day, which
    /// is fetched again.
    public func reappeared() async {
        guard changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        await reload()
    }

    /// Fetches the day again while the user waits, after a screen above this one may have
    /// changed it. A failure is not reported.
    public func reload() async {
        guard let id = day.id, !isWorking else { return }
        isWorking = true
        defer { isWorking = false }
        if let fresh = try? await attendances.attendanceDay(id: id) {
            day = fresh
        }
    }

    // MARK: The day

    public var card: AttendanceDayCard {
        AttendanceDayCard(day: day, clock: clock)
    }

    public var finalAction: AttendanceDayAction? {
        AttendanceDayReader.finalAction(of: day)
    }

    public var map: AttendanceMapRequest {
        AttendanceMapRequest(day: day, personName: day.person?.name, clock: clock)
    }

    // MARK: Who may do what

    private var accountType: AccountType { session.accountType }

    private var mayEnterManually: Bool {
        switch accountType {
        case .company, .siteSupervisor: return true
        case .companyRole: return session.access.allows(.attendanceUpsertManual)
        default: return false
        }
    }

    private var mayDelete: Bool {
        switch accountType {
        case .company, .siteSupervisor: return true
        case .companyRole: return session.access.allows(.attendanceDelete)
        default: return false
        }
    }

    /// A staff member needs `attendance_approval_add` to answer a request from here.
    private var mayAnswerApprovals: Bool {
        accountType != .companyRole || session.access.allows(.attendanceApprovalAdd)
    }

    /// Today's attendance is still being made and cannot be corrected by hand.
    var isToday: Bool {
        guard let date = day.date else { return false }
        let clock = clock
        return clock.calendar.isDate(date, inSameDayAs: clock.now())
    }

    private var hasPendingManualEntry: Bool { !day.pendingManualEntries.isEmpty }

    /// The "+" above the visits: a manual visit can be added to a past, scheduled day with
    /// nothing open about it.
    public var showsAddManualEntry: Bool {
        guard mayEnterManually, !isToday else { return false }
        if day.periods.contains(where: { AttendanceDayReader.backlog(of: $0).hasPending }) { return false }
        if hasPendingManualEntry, accountType == .company || accountType == .companyRole { return false }
        return !(day.scheduleID ?? "").isEmpty
    }

    /// A site supervisor may not touch a visit the company entered itself.
    private func isLockedForViewer(_ period: AttendancePeriod) -> Bool {
        accountType == .siteSupervisor && period.isManual && day.manualEntrySource == 2
    }

    private func isOpenToCorrection(_ period: AttendancePeriod) -> Bool {
        !isToday && !isLockedForViewer(period) && !hasPendingManualEntry
            && !AttendanceDayReader.backlog(of: period).hasPending
    }

    func canEdit(_ period: AttendancePeriod) -> Bool {
        mayEnterManually && isOpenToCorrection(period)
    }

    func canDelete(_ period: AttendancePeriod) -> Bool {
        mayDelete && isOpenToCorrection(period)
    }

    // MARK: Visits

    public var visits: [AttendanceVisitRow] {
        let clock = clock
        return AttendanceDayReader.sortedPeriods(of: day).enumerated().map { index, period in
            AttendanceVisitRow(
                id: period.id ?? "visit-\(index)",
                period: period,
                checkIn: line(of: period, side: .checkIn, clock: clock),
                checkOut: line(of: period, side: .checkOut, clock: clock),
                canEdit: canEdit(period),
                canDelete: canDelete(period)
            )
        }
    }

    private func line(of period: AttendancePeriod, side: PunchSide, clock: CompanyClock) -> AttendancePunchLine {
        let isCheckIn = side == .checkIn
        let date = isCheckIn ? period.checkIn : period.checkOut
        let isManual = isCheckIn ? period.isManualCheckIn : period.isManualCheckOut
        let enteredBy = (isCheckIn ? period.manualCheckInByName : period.manualCheckOutByName)
            ?? day.manualEntryRequestedByName ?? day.manualEntryAppliedByName
        let request = AttendanceDayReader.openRequest(of: period, side: side)
        let canAnswer = request.map { request in
            mayAnswerApprovals && request.id != nil && AttendanceDayReader.canAnswer(request, as: accountType)
        } ?? false
        return AttendancePunchLine(
            side: side,
            time: date.map { clock.text($0, pattern: "hh:mm a") },
            isAutomatic: !isCheckIn && period.isAutoCheckedOut && date != nil,
            selfiePath: isCheckIn ? period.checkInSelfiePath : period.checkOutSelfiePath,
            enteredBy: isManual ? AttendanceDayReader.badgeInitials(of: enteredBy) : nil,
            approval: request,
            canAnswerApproval: canAnswer
        )
    }

    // MARK: Actions

    /// Removes one visit, then fetches the day again.
    public func delete(_ visit: AttendanceVisitRow) async {
        guard visit.canDelete, let visitID = visit.period.id, !isWorking else { return }
        isWorking = true
        defer { isWorking = false }
        do {
            try await attendances.deleteVisit(id: visitID)
            changes.recordChange()
            seenRevision = changes.revision
            if let id = day.id {
                day = try await attendances.attendanceDay(id: id)
            }
            messages.showSuccess(.key(.attendanceDeletedSuccessfully))
        } catch {
            if error is CancellationError { return }
            messages.showError((error as? APIError) ?? .transport(String(describing: type(of: error))))
        }
    }

    public func addManualEntry() {
        guard showsAddManualEntry else { return }
        navigation.push(.manualAttendance(ManualAttendanceArguments(day: day, purpose: .add)))
    }

    public func edit(_ visit: AttendanceVisitRow) {
        guard visit.canEdit else { return }
        navigation.push(.manualAttendance(ManualAttendanceArguments(day: day, purpose: .edit, visit: visit.period)))
    }

    /// The manual entry list on this person's pending requests, in the tab of their kind
    /// of account, where a pending change is answered.
    public func reviewManualEntries() {
        let workforce: Workforce = day.person?.accountType == .siteSupervisor ? .siteSupervisors : .employees
        navigation.push(.manualEntryReview(ManualEntryListArguments(
            search: day.person?.name,
            status: .pending,
            workforce: workforce
        )))
    }

    public func answer(_ line: AttendancePunchLine, approve: Bool) {
        guard line.canAnswerApproval, let requestID = line.approval?.id else { return }
        navigation.push(.attendanceApprovalDecision(
            AttendanceApprovalDecisionArguments(requestID: requestID, approves: approve)
        ))
    }
}
