import Foundation
import Observation
import MahamCore

/// One step of a delivery's history, as the timeline shows it.
public struct DeliveryHistoryEntry: Sendable, Hashable, Identifiable {
    public let id: Int
    /// Nil for an action the app does not know: the screen says "Activity".
    public let action: DeliveryAction?
    public let comment: String?
    public let files: [TaskAttachment]
    /// `Name  | 02 Dec 2026, 02:30 PM`, with a dash for what is missing.
    public let byline: String

    public var title: LKey { action?.title ?? .deliveryActivity }

    public var tint: TaskTint { action?.tint ?? .hex(DeliveryColors.grey) }
}

/// The lines at the top of a delivery's details.
public struct DeliveryDetailsSummary: Sendable, Hashable {
    public let statusTitle: LKey
    public let originTitle: LKey
    /// "—" when the delivery has no type the app can name.
    public let typeTitle: String
    public let siteName: String
    public let guardName: String
    public let expectedAt: String?
    public let comment: String?
}

/// One delivery in full (Flutter `DeliveryDetailsView` and its cubit): what it is, where it
/// stands, its history with the proof, and the steps the guard can take: accept a delivery
/// that waits for a guard, pass an expected one on, or record that it arrived. The owner,
/// company staff and site supervisors only read.
@MainActor
@Observable
public final class DeliveryDetailsModel {
    public let deliveryID: String
    public private(set) var delivery: Delivery?
    public private(set) var phase: LoadPhase = .idle
    /// True while an action's request is under way.
    public private(set) var isWorking = false

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let deliveries: any DeliveryRepository
    @ObservationIgnored private let changes: DeliveryChangeLog
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let timekeeper: Timekeeper

    /// - Parameter initial: the list's row, shown while the delivery is fetched again.
    public init(
        deliveryID: String,
        initial: Delivery? = nil,
        session: SessionStore,
        messages: MessageCenter,
        deliveries: any DeliveryRepository,
        changes: DeliveryChangeLog,
        configuration: AppConfiguration?,
        timekeeper: Timekeeper = .system
    ) {
        self.deliveryID = deliveryID.trimmingCharacters(in: .whitespacesAndNewlines)
        self.delivery = initial
        self.session = session
        self.messages = messages
        self.deliveries = deliveries
        self.changes = changes
        self.configuration = configuration
        self.timekeeper = timekeeper
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    // MARK: Who sees and does what

    /// A staff member needs `delivery_view`.
    public var canView: Bool {
        session.access.allows(AccessRule(
            accountTypes: [.company, .companyRole, .siteSupervisor, .guard],
            requirement: .key(.deliveryView)
        ))
    }

    private var isGuard: Bool { session.accountType == .guard }

    /// The owner, company staff and site supervisors read only.
    private var isReader: Bool {
        [.company, .companyRole, .siteSupervisor].contains(session.accountType)
    }

    private var status: DeliveryStatus? { delivery?.stage }

    private var isAssignedToViewer: Bool {
        guard isGuard, let guardID = delivery?.assignedGuard?.id, let userID = session.user?.id else { return false }
        return guardID == userID
    }

    /// Any guard of the site may take a delivery that waits for a guard.
    public var canAccept: Bool { isGuard && status == .waitingForGuard }

    /// Only the assigned guard records an expected delivery's arrival.
    public var canReceive: Bool { isAssignedToViewer && status == .expected }

    /// The assigned guard may pass an expected delivery on; the server checks that their
    /// shift has ended.
    public var canTransfer: Bool { canReceive }

    public var hasActions: Bool { canAccept || canReceive || canTransfer }

    /// The lines under the summary that explain what comes next.
    public var hints: [LKey] {
        var hints: [LKey] = []
        if canAccept { hints.append(.deliveryAcceptHint) }
        if canReceive { hints.append(.deliveryReminderHint) }
        if canTransfer { hints.append(.deliveryTransferHint) }
        if isGuard && (status == .received || status == .approved) { hints.append(.deliveryClientWillClose) }
        if isReader && status != .completed { hints.append(.deliveryViewOnly) }
        return hints
    }

    // MARK: What is shown

    public func summary(languageCode: String) -> DeliveryDetailsSummary? {
        guard let delivery else { return nil }
        let type = delivery.type?.title(for: languageCode) ?? ""
        let comment = delivery.comment.trimmingCharacters(in: .whitespacesAndNewlines)
        return DeliveryDetailsSummary(
            statusTitle: delivery.statusTitle,
            originTitle: delivery.originTitle,
            typeTitle: type.isEmpty ? Self.dash : type,
            siteName: delivery.site?.displayName ?? Self.dash,
            guardName: delivery.assignedGuard?.displayName ?? Self.dash,
            expectedAt: DeliveryText.when(delivery.expectedAt, clock: clock, languageCode: languageCode),
            comment: comment.isEmpty ? nil : delivery.comment
        )
    }

    static let dash = "\u{2014}"

    /// The history from the oldest step. The first step's comment is left out when it
    /// repeats the delivery's own comment.
    public func history(languageCode: String) -> [DeliveryHistoryEntry] {
        guard let delivery else { return [] }
        let clock = clock
        let original = delivery.comment.trimmingCharacters(in: .whitespacesAndNewlines)
        let sorted = delivery.activities.enumerated().sorted { first, second in
            let firstTime = first.element.createdAt ?? Date(timeIntervalSince1970: 0)
            let secondTime = second.element.createdAt ?? Date(timeIntervalSince1970: 0)
            return firstTime == secondTime ? first.offset < second.offset : firstTime < secondTime
        }
        return sorted.map { offset, activity in
            let comment = activity.comment.trimmingCharacters(in: .whitespacesAndNewlines)
            let repeatsOriginal = activity.kind == .created && comment == original
            let actor = activity.actor?.displayName ?? "-"
            let when = DeliveryText.historyWhen(activity.createdAt, clock: clock, languageCode: languageCode) ?? "-"
            return DeliveryHistoryEntry(
                id: offset,
                action: activity.kind,
                comment: comment.isEmpty || repeatsOriginal ? nil : comment,
                files: activity.documents.enumerated().map { index, document in
                    DeliveryText.attachment(document, id: "\(offset)-\(index)", configuration: configuration)
                },
                byline: actor + "  | " + when
            )
        }
    }

    // MARK: Loading

    public func load() async {
        guard canView else { return }
        guard !deliveryID.isEmpty else {
            phase = .failed(Self.loadFailure)
            return
        }
        phase = .loading
        do {
            delivery = try await deliveries.delivery(id: deliveryID)
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                phase = delivery == nil ? .idle : .loaded
                return
            }
            if delivery == nil {
                phase = .failed((error as? APIError)?.summary ?? Self.loadFailure)
            } else {
                TaskErrors.report(error, to: messages)
                phase = .loaded
            }
        }
    }

    public func loadIfNeeded() async {
        guard phase == .idle else { return }
        await load()
    }

    /// What the screen says when there is no delivery to show.
    static let loadFailure = ErrorSummary(title: .key(.unknownErrorTitle), message: .key(.deliveryEmptyTitle))

    // MARK: Actions

    /// Takes a delivery that waits for a guard, with an optional comment.
    public func accept(comment: String) async {
        guard canAccept else { return }
        let text = comment.trimmingCharacters(in: .whitespacesAndNewlines)
        await perform(success: .deliveryAcceptedMessage) { [deliveries, deliveryID] in
            try await deliveries.acceptDelivery(id: deliveryID, comment: text)
        }
    }

    /// The answer of the receipt sheet.
    public func received(_ updated: Delivery) {
        apply(updated, success: .deliveryReceivedMessage)
    }

    /// The answer of the transfer sheet.
    public func transferred(_ updated: Delivery) {
        apply(updated, success: .deliveryTransferredMessage)
    }

    private func perform(success: LKey, _ request: @escaping @Sendable () async throws -> Delivery) async {
        guard !isWorking else { return }
        isWorking = true
        defer { isWorking = false }
        do {
            apply(try await request(), success: success)
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    private func apply(_ updated: Delivery, success: LKey) {
        delivery = updated
        phase = .loaded
        changes.recordChange()
        messages.showSuccess(.key(success))
    }
}

/// The one field of the transfer sheet that can be missing.
public enum DeliveryTransferField: Sendable, Hashable {
    case person
}

/// Passing an expected delivery to another guard of the site (Flutter
/// `DeliveryAssignSheet`): the guards to choose from, a guard, and an optional comment.
@MainActor
@Observable
public final class DeliveryTransferModel {
    public nonisolated static let commentLimit = 2000

    public let deliveryID: String
    public private(set) var guards: [DeliveryPerson] = []
    public private(set) var isLoading = false
    public private(set) var selectedGuardID: String?
    public private(set) var error: DisplayText?
    /// A tap without a guard goes back to the field with a warning tap.
    public private(set) var check = FormCheck<DeliveryTransferField>()
    public private(set) var isSaving = false
    /// The delivery as the server answered; the sheet closes once it is set.
    public private(set) var saved: Delivery?
    private var storedComment = ""

    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let deliveries: any DeliveryRepository
    @ObservationIgnored private var hasStarted = false

    public init(deliveryID: String, messages: MessageCenter, deliveries: any DeliveryRepository) {
        self.deliveryID = deliveryID
        self.messages = messages
        self.deliveries = deliveries
    }

    public var comment: String {
        get { storedComment }
        set { storedComment = String(newValue.prefix(Self.commentLimit)) }
    }

    /// A list that cannot be fetched is offered empty, as in the Flutter sheet.
    public func start() async {
        guard !hasStarted else { return }
        hasStarted = true
        isLoading = true
        defer { isLoading = false }
        guards = (try? await deliveries.assignableGuards(deliveryID: deliveryID)) ?? []
    }

    public var canSubmit: Bool { !guards.isEmpty && !isSaving }

    public var selectedGuardName: String? {
        guard let selectedGuardID else { return nil }
        return guards.first { $0.id == selectedGuardID }?.name
    }

    public func selectGuard(_ id: String?) {
        selectedGuardID = id
        error = nil
    }

    public func submit() async {
        guard canSubmit, saved == nil else { return }
        let hasGuard = !(selectedGuardID ?? "").isEmpty
        guard check.attempt(hasGuard ? [] : [.person]), let guardID = selectedGuardID else {
            error = .key(.deliveryTransferGuardRequired)
            return
        }
        isSaving = true
        defer { isSaving = false }
        do {
            saved = try await deliveries.assignDelivery(id: deliveryID, toGuardID: guardID, comment: storedComment)
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
