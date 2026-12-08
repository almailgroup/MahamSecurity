import Foundation
import Observation
import MahamCore

/// Everything a request's own screen shows above its history.
public struct SelfieRequestDetails: Sendable, Hashable {
    public let employeeName: String?
    public let status: Int?
    public let siteName: String?
    public let shift: String?
    public let sentBy: DisplayText
    public let sentAt: String
    public let deadline: String
    /// The two steps; an answered request has none.
    public let steps: SelfieRequestSteps?
    public let isEscalatedToCompany: Bool
    /// The site supervisor's recommendation while the company's step waits.
    public let siteRecommendation: SelfieRecommendation?
    public let siteReviewNotes: String?
    public let guardReason: String?
    public let selfiePath: String?
    /// The decision, once there is one.
    public let decision: SelfieDecisionLines?
}

/// The site supervisor's recommendation.
public struct SelfieRecommendation: Sendable, Hashable {
    public let decision: DisplayText
    /// Only for a rejection.
    public let action: DisplayText?
}

/// The decision taken on a request.
public struct SelfieDecisionLines: Sendable, Hashable {
    public let decision: DisplayText
    /// Only for a rejection.
    public let action: DisplayText?
    public let ownership: DayFinalOwnership?
    public let penaltyAmount: String?
    public let companyReason: String?
    public let reviewedAt: String
}

/// One change in the request's history.
public struct SelfieHistoryLine: Sendable, Hashable, Identifiable {
    public let id: String
    public let time: String
    public let event: DisplayText
    /// The action of a rejection, after the event.
    public let action: LKey?
    public let penaltyAmount: String?
    public let remark: String?
    public let changedBy: String?
}

/// Another request of the same shift that already has an action.
public struct SelfieExistingActionRow: Sendable, Hashable, Identifiable {
    public let id: String
    public let number: String
    public let requestType: LKey
    public let scheduledTime: String
    public let actualTimeLabel: LKey
    public let actualTime: String
    public let action: DisplayText
    public let actorName: String
    public let actorRole: LKey?
    public let performedAt: String
}

/// One requested selfie in full (Flutter `MissedSelfieActionDetailScreen`): the request,
/// the steps, the reasons, the selfie, the decision and its history, and the other actions
/// of the shift. The company may revoke the day's final action here.
@MainActor
@Observable
public final class SelfieRequestDetailsModel {
    public let request: SelfieRequest
    public private(set) var history: SelfieRequestHistory?
    public private(set) var isLoadingHistory = true

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let requests: any SelfieRequestRepository
    @ObservationIgnored private let changes: SelfieRequestChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var hasLoaded = false

    public init(
        request: SelfieRequest,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        requests: any SelfieRequestRepository,
        changes: SelfieRequestChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.request = request
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.requests = requests
        self.changes = changes
        self.timekeeper = timekeeper
    }

    private var clock: CompanyClock { session.companyClock(now: timekeeper.now) }

    public var canView: Bool { session.access.allows(SelfieRequestRules.list) }

    public var canRevoke: Bool {
        session.access.allows(SelfieRequestRules.revoke) && SelfieRequestRules.mayRevokeDayFinal(request)
    }

    /// The panel of other actions is shown while it loads and when there are any.
    public var showsExistingActions: Bool {
        isLoadingHistory || !(history?.existingActions.isEmpty ?? true)
    }

    /// The panel's explanation, for one action or for several.
    public var existingActionsWarning: LKey {
        history?.warningMessageKey == "attendance.Shift_action_warning_multiple"
            ? .selfieExistingActionWarningMultiple
            : .selfieExistingActionWarningSingle
    }

    public func load() async {
        guard canView, !hasLoaded else { return }
        hasLoaded = true
        isLoadingHistory = true
        defer { isLoadingHistory = false }
        do {
            history = try await requests.history(id: request.id)
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// The revoke sheet's model.
    public func makeRevokeModel() -> SelfieRevokeModel {
        SelfieRevokeModel(request: request, messages: messages, requests: requests)
    }

    /// After a revoke the list loads again and this screen goes back to it.
    public func revoked() {
        changes.recordChange()
        navigation.pop()
    }

    // MARK: Presentation

    public func details(languageCode: String) -> SelfieRequestDetails {
        let clock = clock
        let isAnswered = request.status == SelfieRequestStatus.responded.rawValue
        let steps = isAnswered ? nil : SelfieRequestRules.steps(of: request)
        let recommendation: SelfieRecommendation? = steps.flatMap { steps in
            guard SelfieRequestRules.showsSiteRecommendation(steps) else { return nil }
            let rejected = request.siteReviewDecision == SelfieReviewDecision.rejected.rawValue
            return SelfieRecommendation(
                decision: SelfieRequestText.decision(request.siteReviewDecision),
                action: rejected ? SelfieRequestText.action(request.siteReviewAction) : nil
            )
        }
        let decision: SelfieDecisionLines? = request.reviewDecision.map { value in
            let rejected = value == SelfieReviewDecision.rejected.rawValue
            return SelfieDecisionLines(
                decision: SelfieRequestText.decision(value),
                action: rejected ? SelfieRequestText.action(request.reviewAction) : nil,
                ownership: rejected ? SelfieRequestRules.ownership(of: request) : nil,
                penaltyAmount: SelfieRequestText.penaltyAmount(request),
                companyReason: SelfieRequestText.filled(request.reviewNotes),
                reviewedAt: SelfieRequestText.moment(request.reviewedAt, clock: clock, languageCode: languageCode)
            )
        }
        return SelfieRequestDetails(
            employeeName: request.employee?.name,
            status: request.status,
            siteName: SelfieRequestText.filled(request.site?.name),
            shift: SelfieRequestText.shift(request.shift),
            sentBy: SelfieRequestText.sentBy(request),
            sentAt: SelfieRequestText.moment(request.sentAt, clock: clock, languageCode: languageCode),
            deadline: SelfieRequestText.moment(request.graceDeadlineAt ?? request.deadlineAt, clock: clock, languageCode: languageCode),
            steps: steps,
            isEscalatedToCompany: steps.map(SelfieRequestRules.isEscalatedToCompany) ?? false,
            siteRecommendation: recommendation,
            siteReviewNotes: SelfieRequestText.filled(request.siteReviewNotes),
            guardReason: SelfieRequestText.filled(request.guardReason),
            selfiePath: SelfieRequestText.filled(request.selfiePath),
            decision: decision
        )
    }

    public func historyLines(languageCode: String) -> [SelfieHistoryLine] {
        let clock = clock
        return (history?.history ?? []).enumerated().map { index, entry in
            SelfieHistoryLine(
                id: entry.id ?? "entry-\(index)",
                time: SelfieRequestText.moment(entry.performedAt, clock: clock, languageCode: languageCode),
                event: SelfieRequestText.historyEvent(entry),
                action: SelfieRequestText.historyAction(entry),
                penaltyAmount: entry.newPenaltyAmount.flatMap { $0 > 0 ? String(format: "%.2f", $0) : nil },
                remark: SelfieRequestText.filled(entry.remark),
                changedBy: SelfieRequestText.filled(entry.performedByName)
            )
        }
    }

    public func existingActionRows(languageCode: String) -> [SelfieExistingActionRow] {
        SelfieExistingActionRow.rows(history?.existingActions ?? [], clock: clock, languageCode: languageCode)
    }

    /// `05/12/2026 02:30 PM`, as the Flutter table writes its times.
    nonisolated static func tableMoment(_ date: Date?, clock: CompanyClock, languageCode: String) -> String {
        guard let date else { return SelfieRequestText.dash }
        return clock.text(date, pattern: "dd/MM/yyyy hh:mm a", languageCode: languageCode)
    }
}

extension SelfieExistingActionRow {
    /// The rows of the other actions of a shift, in the order the server sent them.
    static func rows(
        _ actions: [SelfieExistingAction],
        clock: CompanyClock,
        languageCode: String,
        readsRequestType: Bool = false
    ) -> [SelfieExistingActionRow] {
        actions.enumerated().map { index, action in
            let actor = SelfieRequestText.actor(name: action.performedByName, accountType: action.performedByType)
            return SelfieExistingActionRow(
                id: "action-\(index)",
                number: String(action.requestNumber ?? index + 1),
                requestType: SelfieRequestText.requestType(action.type),
                scheduledTime: SelfieRequestDetailsModel.tableMoment(action.scheduledTime, clock: clock, languageCode: languageCode),
                actualTimeLabel: SelfieRequestText.actualTimeLabel(action.type),
                actualTime: SelfieRequestDetailsModel.tableMoment(action.actualTime, clock: clock, languageCode: languageCode),
                action: SelfieRequestText.existingAction(action, readsRequestType: readsRequestType),
                actorName: actor.name,
                actorRole: actor.role,
                performedAt: SelfieRequestDetailsModel.tableMoment(action.performedAt, clock: clock, languageCode: languageCode)
            )
        }
    }
}
