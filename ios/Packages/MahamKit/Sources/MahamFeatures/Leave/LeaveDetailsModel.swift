import Foundation
import Observation
import MahamCore

/// One step of a leave's activity.
public struct LeaveTimelineStep: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: LKey
    /// Some catalog words are lower case ("approved"); the Flutter tile capitalises them.
    public let capitalizesTitle: Bool
    public let lines: [DisplayText]
    public let tint: TaskTint
    public let symbol: String
}

/// The site step and the company step of a leave.
public struct LeaveSteps: Sendable, Hashable {
    public let site: LeaveStepStatus
    public let company: LeaveStepStatus
}

/// What the leave details show (Flutter `LeaveDetailsScreen`).
public struct LeaveDetails: Sendable, Hashable {
    public let personName: String?
    public let personEmail: String?
    public let status: LeaveStatus
    /// The two steps under the status; nil for a cancelled leave, whose steps were
    /// rewritten to rejected.
    public let steps: LeaveSteps?
    public let siteName: String?
    public let typeName: DisplayText
    public let typeCode: String?
    public let appliedBy: String
    public let appliedByRole: LKey
    /// The first day's duration.
    public let duration: LeaveDuration
    public let dayCount: LeaveDayCount
    /// `1 Dec 2026`, or a dash.
    public let appliedOn: String
    /// `1 Dec 2026 - 3 Dec 2026`, or a dash.
    public let leaveDates: String
    /// The reason, or a dash.
    public let reason: String
    public let timeline: [LeaveTimelineStep]

    init(record: LeaveRecord, clock: CompanyClock) {
        let name = LeaveText.trimmed(record.person?.name)
        personName = record.person == nil ? nil : (name ?? "-")
        personEmail = record.person == nil ? nil : (LeaveText.trimmed(record.person?.email) ?? "-")
        let status = record.status ?? .pending
        self.status = status
        // The details read the steps as the server sent them.
        steps = record.isCancelledLeave
            ? nil
            : LeaveSteps(site: record.siteStatus ?? .pending, company: record.companyStatus ?? .pending)
        siteName = LeaveText.trimmed(record.siteName)
        typeName = LeaveText.typeName(of: record)
        typeCode = LeaveText.trimmed(record.leaveCode)
        appliedBy = LeaveText.trimmed(record.appliedBy?.name) ?? name ?? "-"
        appliedByRole = Self.role(of: record.appliedByType)
        duration = record.days.first?.duration ?? .fullDay
        dayCount = LeaveDayCount(record.totalDays)
        appliedOn = record.createdAt.map { clock.text($0, pattern: "d MMM yyyy") } ?? "-"
        leaveDates = record.days.isEmpty ? "-" : LeaveText.range(of: record, pattern: "d MMM yyyy", clock: clock)
        reason = LeaveText.trimmed(record.reason) ?? "-"
        timeline = [
            Self.statusStep(record: record, status: status, clock: clock),
            LeaveTimelineStep(
                id: "raised",
                title: .leaveRequestRaised,
                capitalizesTitle: false,
                lines: [.verbatim(TaskText.moment(record.createdAt ?? clock.now(), clock: clock))],
                tint: .brand,
                symbol: "paperplane.fill"
            ),
        ]
    }

    /// The Flutter row names an employee "Employee" and every other account by its type.
    static func role(of appliedByType: Int?) -> LKey {
        switch AccountType(serverValue: appliedByType) {
        case .admin: return .admin
        case .subAdmin: return .subAdmin
        case .company: return .companyManagement
        case .companyRole: return .companyRole
        case .siteManagement: return .sitesManagement
        case .siteSupervisor: return .siteSupervisor
        case .guard, .unknown: return .employee
        }
    }

    private static func statusStep(record: LeaveRecord, status: LeaveStatus, clock: CompanyClock) -> LeaveTimelineStep {
        let approver = LeaveText.trimmed(record.approvedBy?.name).map(capitalizedFirst)
        switch status {
        case .approved:
            var lines: [DisplayText] = []
            if let approver {
                lines.append(.key(.approvedBy, [approver]))
            }
            if let approvedAt = record.approvedAt {
                lines.append(.verbatim(TaskText.moment(approvedAt, clock: clock)))
            }
            return LeaveTimelineStep(
                id: "status", title: .approved, capitalizesTitle: true, lines: lines,
                tint: .hex(LeaveColors.approved), symbol: "checkmark.circle.fill"
            )
        case .rejected:
            var lines: [DisplayText] = [approver.map { DisplayText.key(.rejectedBy, [$0]) } ?? .key(.leaveRequestRejectedDesc)]
            if let reason = LeaveText.trimmed(record.rejectionReason) {
                lines.append(.key(.reasonRejection, [reason]))
            }
            return LeaveTimelineStep(
                id: "status", title: .rejected, capitalizesTitle: true, lines: lines,
                tint: .danger, symbol: "xmark.circle.fill"
            )
        case .pending:
            return LeaveTimelineStep(
                id: "status", title: .pendingApproval, capitalizesTitle: false, lines: [.key(.awaitingReviewDesc)],
                tint: .hex(LeaveColors.pending), symbol: "clock.fill"
            )
        case .cancelled:
            return LeaveTimelineStep(
                id: "status", title: .cancelled, capitalizesTitle: false, lines: [.key(.leaveRequestCancelledDesc)],
                tint: .hex(LeaveColors.cancelled), symbol: "minus.circle.fill"
            )
        }
    }

    private static func capitalizedFirst(_ text: String) -> String {
        text.prefix(1).uppercased() + text.dropFirst()
    }
}

/// One leave in full, with the actions the viewer may take on it: edit, cancel, approve
/// and reject (Flutter `LeaveDetailsScreen` and `LeaveDetailsBloc`).
@MainActor
@Observable
public final class LeaveDetailsModel {
    public let leaveID: String
    public private(set) var phase: LoadPhase = .idle
    public private(set) var record: LeaveRecord?
    /// A decision or a cancellation is under way.
    public private(set) var isWorking = false

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let leaves: any LeaveRepository
    @ObservationIgnored private let counts: PendingCounts
    @ObservationIgnored private let changes: LeaveChangeLog
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var seenRevision: Int

    public init(
        leaveID: String,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        leaves: any LeaveRepository,
        counts: PendingCounts,
        changes: LeaveChangeLog,
        configuration: AppConfiguration? = nil,
        timekeeper: Timekeeper = .system
    ) {
        self.leaveID = leaveID
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.leaves = leaves
        self.counts = counts
        self.changes = changes
        self.configuration = configuration
        self.timekeeper = timekeeper
        self.seenRevision = changes.revision
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    private var viewer: LeaveViewer { LeaveViewer(session: session) }

    /// A staff member needs `leave_view`, as the server asks.
    public var canView: Bool {
        session.access.allows(AccessRule(accountTypes: AccessRule.everyone.accountTypes, requirement: .key(.leaveView)))
    }

    public var details: LeaveDetails? {
        record.map { LeaveDetails(record: $0, clock: clock) }
    }

    public var attachments: [TaskAttachment] {
        guard let record else { return [] }
        return record.documents.enumerated().compactMap { index, document in
            TaskAttachment.make(document, index: index, configuration: configuration)
        }
    }

    // MARK: Loading

    public func start() async {
        guard canView, phase == .idle else { return }
        await reload()
    }

    public func reload() async {
        guard canView else { return }
        if record == nil { phase = .loading }
        do {
            record = try await leaves.leave(id: leaveID)
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                if record == nil { phase = .idle }
                return
            }
            let failure = (error as? APIError) ?? .transport(String(describing: type(of: error)))
            if record == nil {
                phase = .failed(failure.summary)
            } else {
                messages.showError(failure)
            }
        }
    }

    /// A change made on the form above loads the leave again.
    public func reappeared() async {
        guard canView, changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        await reload()
    }

    // MARK: Who may do what

    private var isGuard: Bool { session.accountType == .guard }

    private var isOwnSiteSupervisorLeave: Bool {
        record.map { LeaveRules.isOwnSiteSupervisorLeave($0, viewer: viewer) } ?? false
    }

    /// The person themselves cancels before the leave starts.
    public var showsOwnerCancel: Bool {
        guard let record, isGuard || isOwnSiteSupervisorLeave else { return false }
        return LeaveRules.canOwnerCancel(record, clock: clock)
    }

    public var showsEdit: Bool {
        guard let record else { return false }
        if isGuard { return LeaveRules.canEmployeeEdit(record, clock: clock) }
        if isOwnSiteSupervisorLeave { return LeaveRules.canSiteSupervisorEditOwn(record, clock: clock) }
        // Someone else's leave: the Flutter icon looks at the overall status only.
        return record.status == .pending || record.status == .approved
    }

    public var showsDecision: Bool {
        guard let record, !isGuard, !isOwnSiteSupervisorLeave, session.access.allows(.leaveStatusUpdate) else { return false }
        return LeaveRules.canDecide(record, as: session.accountType)
    }

    public var showsCompanyCancel: Bool {
        guard let record, !isGuard else { return false }
        return LeaveRules.canCompanyCancel(record, viewer: viewer, clock: clock)
    }

    /// The person's own Cancel takes the whole bar; otherwise the company's Cancel sits
    /// beside Reject and Approve.
    public var hasBottomActions: Bool {
        showsOwnerCancel || showsDecision || showsCompanyCancel
    }

    // MARK: Actions

    public func edit() {
        guard showsEdit, let record else { return }
        let subject: Workforce = record.person?.userType == AccountType.siteSupervisor.serverValue
            ? .siteSupervisors
            : .employees
        navigation.push(.leaveForm(.edit(record, workforce: subject)))
    }

    public func approve() async {
        guard showsDecision else { return }
        await act(.approved, reason: nil)
    }

    public func reject(reason: String) async {
        guard showsDecision else { return }
        await act(.rejected, reason: reason)
    }

    /// The last reasons this person rejected with, which the reject sheet offers as
    /// one-tap choices.
    public var recentReasons: [String] { session.recentReasons.all }

    public func cancel() async {
        guard showsOwnerCancel || showsCompanyCancel else { return }
        await act(.cancelled, reason: nil)
    }

    private func act(_ decision: LeaveDecision, reason: String?) async {
        guard !isWorking, let record else { return }
        isWorking = true
        defer { isWorking = false }
        do {
            switch decision {
            case .approved: try await leaves.decideLeave(id: leaveID, approve: true, rejectionReason: nil)
            case .rejected: try await leaves.decideLeave(id: leaveID, approve: false, rejectionReason: reason)
            case .cancelled: try await leaves.cancelLeave(id: leaveID)
            }
            var updated = LeaveRules.applying(decision, to: record, by: session.accountType)
            if decision == .rejected {
                if session.accountType == .siteSupervisor {
                    updated.siteRejectionReason = reason
                } else {
                    updated.rejectionReason = reason
                }
            }
            self.record = updated
            if decision == .rejected, let reason {
                session.recentReasons.remember(reason)
            }
            changes.recordChange()
            seenRevision = changes.revision
            messages.showSuccess(.key(LeaveListModel.successText(decision)))
            await counts.refresh()
        } catch {
            LeaveErrors.report(error, to: messages)
        }
    }
}
