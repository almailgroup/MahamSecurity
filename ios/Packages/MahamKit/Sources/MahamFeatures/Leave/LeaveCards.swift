import Foundation
import MahamCore

/// What the two approval steps of a leave show on the company's card.
public enum LeaveStepTiles: Sendable, Hashable {
    /// A cancelled leave shows one "Cancelled" label instead of the steps: cancelling
    /// rewrites both steps to rejected.
    case cancelled
    /// A site supervisor's leave has the company step only.
    case companyOnly(LeaveStepStatus)
    case both(site: LeaveStepStatus, company: LeaveStepStatus)
}

/// The number of days of a leave and the word after it ("1 day", "2.5 days").
public struct LeaveDayCount: Sendable, Hashable {
    public let number: String
    public let word: LKey

    init(_ value: Double?) {
        let days = value ?? 0
        number = LeaveText.days(days)
        word = days == 1 ? .day : .days
    }
}

/// Who approved or rejected a leave, as a card's last line.
public struct LeaveDecider: Sendable, Hashable {
    public let isRejection: Bool
    public let name: String

    /// "Approved by …" or "Rejected by …".
    public var text: DisplayText {
        .key(isRejection ? .rejectedBy : .approvedBy, [name])
    }
}

/// The card of a leave on the company's list and on a site supervisor's employee list
/// (Flutter `CompanyLeaveItemView`).
public struct LeaveCard: Sendable, Hashable {
    public let personName: DisplayText
    public let personEmail: String?
    /// The stored path of the person's picture.
    public let profileImagePath: String?
    public let steps: LeaveStepTiles
    public let typeName: DisplayText
    public let typeCode: String?
    public let siteName: String?
    /// `Dec 1, 2026 - Dec 3, 2026`.
    public let dateRange: String
    public let dayCount: LeaveDayCount
    /// The duration of a one-day leave, for example "First Half".
    public let singleDayDuration: LeaveDuration?
    public let attachmentCount: Int
    public let reason: String?
    /// The company's reason, when the leave was rejected.
    public let rejectionReason: String?
    /// Who applied, while the leave is pending.
    public let raisedBy: String?
    public let decider: LeaveDecider?
    public let showsEdit: Bool
    public let showsCancel: Bool
    public let showsDecision: Bool
    /// The details open for the owner, site supervisors and staff with `leave_view`.
    public let canOpen: Bool

    /// - Parameter subjectIsSiteSupervisor: the list shows site supervisors' leaves. The
    ///   list answer does not say whose a leave is; the Flutter card asks the record and,
    ///   finding nothing there, always shows both steps.
    init(record: LeaveRecord, viewer: LeaveViewer, subjectIsSiteSupervisor: Bool, clock: CompanyClock) {
        let name = LeaveText.trimmed(record.person?.name)
        personName = name.map { DisplayText.verbatim($0) } ?? .key(.unknown)
        personEmail = LeaveText.trimmed(record.person?.email)
        profileImagePath = LeaveText.trimmed(record.person?.profileImage)
        let status = record.status ?? .pending
        let site = LeaveRules.siteStep(of: record) ?? .pending
        let company = LeaveRules.companyStep(of: record) ?? .pending
        if record.isCancelledLeave {
            steps = .cancelled
        } else if subjectIsSiteSupervisor || record.person?.userType == AccountType.siteSupervisor.serverValue {
            steps = .companyOnly(company)
        } else {
            steps = .both(site: site, company: company)
        }
        typeName = LeaveText.typeName(of: record)
        typeCode = LeaveText.trimmed(record.leaveCode)
        siteName = LeaveText.trimmed(record.siteName)
        dateRange = LeaveText.range(of: record, pattern: "MMM d, yyyy", clock: clock)
        dayCount = LeaveDayCount(record.totalDays)
        let isSingleDay = LeaveCard.isSingleDay(record, clock: clock)
        singleDayDuration = isSingleDay ? record.days.first?.duration : nil
        attachmentCount = record.documents.count
        reason = LeaveText.trimmed(record.reason)
        let rejection = LeaveText.trimmed(record.companyRejectionReason ?? record.rejectionReason)
        rejectionReason = status == .rejected ? rejection : nil
        let appliedBy = LeaveText.trimmed(record.appliedBy?.name)
        raisedBy = status == .pending ? appliedBy : nil
        decider = LeaveCard.decider(of: record, status: status)

        let canUpdate = viewer.accountType == .siteSupervisor || viewer.access.allows(.leaveUpdate)
        showsEdit = canUpdate && LeaveRules.canEditFromList(record)
        showsCancel = LeaveRules.canCompanyCancel(record, viewer: viewer, clock: clock)
        let canDecide = viewer.access.allows(.leaveStatusUpdate)
        showsDecision = canDecide && LeaveRules.canDecide(record, as: viewer.accountType)
        canOpen = record.id != nil && viewer.access.allows(.leaveView)
    }

    public var hasActions: Bool { showsEdit || showsCancel || showsDecision }

    static func isSingleDay(_ record: LeaveRecord, clock: CompanyClock) -> Bool {
        guard let first = record.days.first?.date else { return true }
        let last = record.days.last?.date ?? first
        return clock.dayText(first) == clock.dayText(last)
    }

    static func decider(of record: LeaveRecord, status: LeaveStatus) -> LeaveDecider? {
        guard status == .approved || status == .rejected else { return nil }
        let name = LeaveText.trimmed(record.companyActionBy?.name) ?? LeaveText.trimmed(record.approvedBy?.name)
        return name.map { LeaveDecider(isRejection: status == .rejected, name: $0) }
    }
}

/// The card of one's own leave on the pending list and the history (Flutter
/// `LeaveBalanceItemView`).
public struct OwnLeaveCard: Sendable, Hashable {
    public let status: LeaveStatus
    public let typeName: DisplayText
    public let typeCode: String?
    /// `December 1, 2026 - December 3, 2026`.
    public let dateRange: String
    public let siteName: String?
    public let dayCount: LeaveDayCount
    public let attachmentCount: Int
    public let reason: String?
    public let rejectionReason: String?
    public let decider: LeaveDecider?
    public let showsCancel: Bool

    init(record: LeaveRecord, clock: CompanyClock) {
        let status = record.status ?? .pending
        self.status = status
        typeName = LeaveText.typeName(of: record)
        typeCode = LeaveText.trimmed(record.leaveCode)
        dateRange = LeaveText.range(of: record, pattern: "MMMM d, yyyy", clock: clock)
        siteName = LeaveText.trimmed(record.siteName)
        dayCount = LeaveDayCount(record.totalDays)
        attachmentCount = record.documents.count
        reason = LeaveText.trimmed(record.reason)
        let rejection = LeaveText.trimmed(record.companyRejectionReason ?? record.rejectionReason)
        rejectionReason = status == .rejected ? rejection : nil
        decider = LeaveCard.decider(of: record, status: status)
        showsCancel = LeaveRules.canOwnerCancel(record, clock: clock)
    }
}
