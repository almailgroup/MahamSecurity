import Foundation
import MahamCore

/// Who may edit, cancel, approve or reject a leave (Flutter `LeaveApprovalActionHelper`).
/// Every day is a calendar day of the company's time zone.
public enum LeaveRules {
    // MARK: The two steps

    /// The site step, or for a leave from before the two steps the overall status.
    public static func siteStep(of record: LeaveRecord) -> LeaveStepStatus? {
        record.siteStatus ?? legacyStep(record.status)
    }

    /// The company step, or for a leave from before the two steps the overall status.
    public static func companyStep(of record: LeaveRecord) -> LeaveStepStatus? {
        record.companyStatus ?? legacyStep(record.status)
    }

    private static func legacyStep(_ status: LeaveStatus?) -> LeaveStepStatus? {
        switch status {
        case .pending?: return .pending
        case .approved?: return .approved
        case .rejected?: return .rejected
        case .cancelled?, nil: return nil
        }
    }

    /// A released salary, a changed policy, a cancellation or a rejection closes a leave.
    static func isLocked(_ record: LeaveRecord) -> Bool {
        record.isSalaryReleased == true || record.isPolicyChanged == true || record.isCancelledLeave
            || record.status == .rejected
    }

    // MARK: Company and site supervisor

    /// Edit on the company's and a site supervisor's list: open while the company step is
    /// pending or approved.
    public static func canEditFromList(_ record: LeaveRecord) -> Bool {
        guard !isLocked(record) else { return false }
        let company = companyStep(of: record)
        return company == .pending || company == .approved
    }

    /// Approve and Reject: the company while its step is pending; a site supervisor while
    /// both steps are. Never on one's own leave; the caller checks that.
    public static func canDecide(_ record: LeaveRecord, as accountType: AccountType) -> Bool {
        guard !isLocked(record) else { return false }
        switch accountType {
        case .company, .companyRole, .admin, .subAdmin:
            return companyStep(of: record) == .pending
        case .siteSupervisor:
            return siteStep(of: record) == .pending && companyStep(of: record) == .pending
        case .guard, .siteManagement, .unknown:
            return false
        }
    }

    /// Every day of the leave is on or after the first day of the previous month, as on
    /// the web panel.
    public static func isWithinCancellationWindow(_ record: LeaveRecord, clock: CompanyClock) -> Bool {
        guard !record.days.isEmpty else { return false }
        let calendar = clock.calendar
        let today = calendar.startOfDay(for: clock.now())
        let thisMonth = calendar.dateComponents([.year, .month], from: today)
        guard let monthStart = calendar.date(from: thisMonth),
              let earliest = calendar.date(byAdding: .month, value: -1, to: monthStart)
        else { return false }
        for day in record.days {
            guard let date = day.date else { return false }
            if calendar.startOfDay(for: date) < earliest { return false }
        }
        return true
    }

    /// The company's Cancel: an approved leave inside the cancellation window. A staff
    /// member also needs the leave list and leave update permissions. A pending leave is
    /// rejected instead.
    public static func canCompanyCancel(_ record: LeaveRecord, viewer: LeaveViewer, clock: CompanyClock) -> Bool {
        guard !record.isCancelledLeave, record.isPolicyChanged != true else { return false }
        guard companyStep(of: record) == .approved, isWithinCancellationWindow(record, clock: clock) else { return false }
        switch viewer.accountType {
        case .company, .admin, .subAdmin:
            return true
        case .companyRole:
            return viewer.access.allowsAll(of: [.leaveList, .leaveUpdate])
        case .guard, .siteSupervisor, .siteManagement, .unknown:
            return false
        }
    }

    // MARK: One's own leave

    /// The first day of the leave.
    public static func startDay(of record: LeaveRecord, clock: CompanyClock) -> Date? {
        let calendar = clock.calendar
        return record.days.compactMap(\.date).map { calendar.startOfDay(for: $0) }.min()
    }

    /// Today comes before the first day of the leave.
    static func isBeforeStart(_ record: LeaveRecord, clock: CompanyClock) -> Bool {
        guard let start = startDay(of: record, clock: clock) else { return false }
        return clock.calendar.startOfDay(for: clock.now()) < start
    }

    /// A guard or a site supervisor cancels their own pending or approved leave before it
    /// starts. The server also allows it later, inside the previous-month window.
    public static func canOwnerCancel(_ record: LeaveRecord, clock: CompanyClock) -> Bool {
        (record.status == .pending || record.status == .approved) && isBeforeStart(record, clock: clock)
    }

    /// A guard edits their own leave while both steps are pending and before it starts.
    public static func canEmployeeEdit(_ record: LeaveRecord, clock: CompanyClock) -> Bool {
        siteStep(of: record) == .pending && companyStep(of: record) == .pending && isBeforeStart(record, clock: clock)
    }

    /// A site supervisor's own leave skips the site step, so it stays editable while the
    /// company step is pending and before it starts.
    public static func canSiteSupervisorEditOwn(_ record: LeaveRecord, clock: CompanyClock) -> Bool {
        !isLocked(record) && companyStep(of: record) == .pending && isBeforeStart(record, clock: clock)
    }

    /// A site supervisor looking at their own leave (Flutter
    /// `isPersonalSiteSupervisorLeave`).
    public static func isOwnSiteSupervisorLeave(_ record: LeaveRecord, viewer: LeaveViewer) -> Bool {
        guard viewer.accountType == .siteSupervisor,
              let subject = LeaveText.trimmed(record.person?.id),
              let me = LeaveText.trimmed(viewer.userID)
        else { return false }
        return subject == me
    }

    // MARK: Updating a row after a decision

    /// The leave as the Flutter list shows it after a decision, until it loads again.
    static func applying(_ decision: LeaveDecision, to record: LeaveRecord, by accountType: AccountType) -> LeaveRecord {
        var updated = record
        switch decision {
        case .cancelled:
            updated.status = .cancelled
            updated.isCancelled = true
            updated.siteStatus = .rejected
            updated.companyStatus = .rejected
        case .approved, .rejected:
            let step: LeaveStepStatus = decision == .approved ? .approved : .rejected
            if accountType == .siteSupervisor {
                updated.siteStatus = step
            } else {
                updated.status = decision == .approved ? .approved : .rejected
                updated.companyStatus = step
            }
        }
        return updated
    }
}

/// What was decided about a leave.
public enum LeaveDecision: Sendable, Hashable {
    case approved
    case rejected
    case cancelled
}

/// The reason of a rejection while it is typed (Flutter `onRejectLeave`).
public struct LeaveRejectDraft: Sendable, Hashable {
    /// The sheet's one field.
    public enum Field: Hashable, Sendable {
        case reason
    }

    public var reason: String = ""
    /// The reason's message shows from the first tap on "Reject".
    public private(set) var check = FormCheck<Field>()

    public init() {}

    public var reasonError: DisplayText? {
        check.shows(isReasonMissing ? DisplayText.key(.rejectReasonCannotBeEmpty) : nil)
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

/// Shows a failed request; a cancellation is not news.
enum LeaveErrors {
    @MainActor
    static func report(_ error: any Error, to messages: MessageCenter) {
        TaskErrors.report(error, to: messages)
    }
}
