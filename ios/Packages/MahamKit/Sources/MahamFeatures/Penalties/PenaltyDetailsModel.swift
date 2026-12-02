import Foundation
import Observation
import MahamCore

/// Where the address of a penalty's stored position stands.
public enum PenaltyPlaceState: Sendable, Hashable {
    /// The penalty has no position.
    case none
    case looking
    /// The address, or the coordinates when no address was found.
    case found(String)
}

/// One penalty in full (Flutter `PenaltyDetailScreen` and `PenaltyDetailCubit`): the
/// list's row at once, read again behind it; the person, the option, the site, the
/// comments, where it was raised, the files and the amounts, and the decision. Reviewers
/// approve or reject a pending penalty and revoke an approved one.
@MainActor
@Observable
public final class PenaltyDetailsModel {
    public private(set) var penalty: Penalty
    public private(set) var phase: LoadPhase = .idle
    public private(set) var place: PenaltyPlaceState = .none
    public private(set) var isWorking = false

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let penalties: any PenaltyRepository
    @ObservationIgnored private let addresses: any AddressLookup
    @ObservationIgnored private let counts: PendingCounts?
    @ObservationIgnored private let changes: PenaltyChangeLog
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var lookedUp: DevicePosition?

    public init(
        penalty: Penalty,
        session: SessionStore,
        messages: MessageCenter,
        penalties: any PenaltyRepository,
        addresses: any AddressLookup,
        counts: PendingCounts?,
        changes: PenaltyChangeLog,
        configuration: AppConfiguration?,
        timekeeper: Timekeeper = .system
    ) {
        self.penalty = penalty
        self.session = session
        self.messages = messages
        self.penalties = penalties
        self.addresses = addresses
        self.counts = counts
        self.changes = changes
        self.configuration = configuration
        self.timekeeper = timekeeper
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    // MARK: Who sees what

    /// Staff need `penalty_view`.
    public var canView: Bool { session.access.allows(PenaltyRules.view) }

    /// Approve and Reject, while the penalty waits for a decision.
    public var showsReview: Bool { session.access.allows(PenaltyRules.review) && penalty.isPending }

    /// Revoke, once the penalty is approved.
    public var showsRevoke: Bool { session.access.allows(PenaltyRules.review) && penalty.isApproved }

    // MARK: What is shown

    public var statusTitle: LKey { PenaltyText.status(penalty.status).title }

    public var statusTint: TaskTint { PenaltyText.status(penalty.status).tint }

    public var personName: String { penalty.displayPersonName }

    public var mobile: String? { PenaltyText.filled(penalty.person?.mobile) }

    public var email: String? { PenaltyText.filled(penalty.person?.email) }

    public func optionName(languageCode: String) -> String? {
        PenaltyText.optionName(penalty.option, languageCode: languageCode)
    }

    public var siteName: String { penalty.displaySiteName }

    public var createdBy: String { penalty.displayCreatedBy }

    public var createdText: String { PenaltyText.moment(penalty.createdAt, clock: clock) }

    public var comments: String { PenaltyText.filled(penalty.comments) ?? PenaltyText.dash }

    public var attachments: [TaskAttachment] {
        penalty.attachments.enumerated().compactMap { index, document in
            TaskAttachment.make(document, index: index, configuration: configuration)
        }
    }

    public var amountText: String { PenaltyText.amount(penalty.amount) }

    /// Shown once the penalty is approved, and after a revoke.
    public var approvedAmountText: String? {
        penalty.isApproved || penalty.isRevoked ? PenaltyText.amount(penalty.companyAmount) : nil
    }

    public var rejectReason: String? {
        penalty.isRejected ? PenaltyText.filled(penalty.rejectReason) : nil
    }

    /// Who revoked the penalty, when, and why.
    public var revocation: (by: String, at: String, reason: String)? {
        guard penalty.isRevoked else { return nil }
        return (
            PenaltyText.filled(penalty.actionByName) ?? PenaltyText.dash,
            PenaltyText.moment(penalty.actionAt, clock: clock),
            PenaltyText.filled(penalty.revokeReason) ?? PenaltyText.dash
        )
    }

    // MARK: Loading

    public func load() async {
        guard canView else { return }
        phase = .loading
        do {
            penalty = try await penalties.penalty(id: penalty.id)
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                phase = .loaded
                return
            }
            // The row is on screen already; a failed read only says so.
            TaskErrors.report(error, to: messages)
            phase = .loaded
        }
        await lookUpPlace()
    }

    public func loadIfNeeded() async {
        guard phase == .idle else { return }
        await load()
    }

    /// The address of the position the penalty was raised from; the coordinates when
    /// none is found.
    func lookUpPlace() async {
        guard let latitude = penalty.latitude, let longitude = penalty.longitude else {
            place = .none
            return
        }
        let position = DevicePosition(latitude: latitude, longitude: longitude)
        guard position != lookedUp else { return }
        lookedUp = position
        place = .looking
        let address = await addresses.address(at: position)?.fullAddress.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        place = .found(address.isEmpty ? "\(SelfieRequestText.number(latitude)), \(SelfieRequestText.number(longitude))" : address)
    }

    // MARK: Review

    public func approve(amount: Double) async {
        guard showsReview else { return }
        await decide { steps in await steps.approve(penalty.id, amount: amount) }
    }

    public func reject(reason: String) async {
        guard showsReview else { return }
        await decide { steps in await steps.reject(penalty.id, reason: reason) }
    }

    public func makeRevokeModel() -> PenaltyRevokeModel {
        PenaltyRevokeModel(penalty: penalty, penalties: penalties, messages: messages)
    }

    /// After the revoke sheet: the penalty is read again.
    public func revoked() async {
        await decide { steps in await steps.reread(penalty.id) }
    }

    private func decide(_ step: (PenaltyReviewSteps) async -> Penalty?) async {
        guard !isWorking else { return }
        isWorking = true
        defer { isWorking = false }
        let steps = PenaltyReviewSteps(penalties: penalties, messages: messages, counts: counts)
        guard let updated = await step(steps) else { return }
        penalty = updated
        changes.record(updated)
    }
}
