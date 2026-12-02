import Foundation
import Observation
import MahamCore

/// A change of where an asset is, both sides named.
public struct AssetHoldingChange: Sendable, Hashable {
    public let from: LKey
    public let to: LKey
}

/// One event of an asset's history as the timeline shows it.
public struct AssetHistoryItem: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: DisplayText
    public let tint: TaskTint
    public let symbol: String
    /// "From → To", or nil.
    public let movement: String?
    /// Nil when where the asset is did not change.
    public let holdingChange: AssetHoldingChange?
    public let notes: String?
    public let actor: String
    public let dateText: String

    /// The timeline oldest first, as the Flutter app sorts it.
    static func timeline(_ entries: [AssetHistoryEntry], clock: CompanyClock) -> [AssetHistoryItem] {
        let sorted = entries.enumerated().sorted { (left, right) in
            let leftTime = left.element.createdAt ?? Date(timeIntervalSince1970: 0)
            let rightTime = right.element.createdAt ?? Date(timeIntervalSince1970: 0)
            return leftTime == rightTime ? left.offset < right.offset : leftTime < rightTime
        }
        return sorted.map { (offset: Int, entry: AssetHistoryEntry) in
            let movement = entry.movement
            let notes = AssetText.filled(entry.notes)
            var change: AssetHoldingChange?
            if let from = entry.fromStatus, let to = entry.toStatus, from != to,
               let fromTitle = AssetText.holding(from).title, let toTitle = AssetText.holding(to).title {
                change = AssetHoldingChange(from: fromTitle, to: toTitle)
            }
            return AssetHistoryItem(
                id: entry.id.isEmpty ? "event-\(offset)" : entry.id,
                title: AssetText.action(entry.action),
                tint: AssetText.actionTint(entry.action),
                symbol: AssetText.actionSymbol(entry.action),
                movement: movement.isEmpty ? nil : movement,
                holdingChange: change,
                notes: notes,
                actor: AssetText.text(entry.actorName, dash: "-"),
                dateText: AssetText.moment(entry.createdAt, clock: clock)
            )
        }
    }
}

/// One asset in full (Flutter `AssetDetailsView` and `AssetDetailsCubit`): the list's row
/// while the asset is read with its history, then the asset's facts, photos and
/// timeline, and the actions the account may take on it.
@MainActor
@Observable
public final class AssetDetailsModel {
    public private(set) var asset: Asset
    public private(set) var phase: LoadPhase = .idle
    /// True once the details call answered: the list's row is not the details.
    public private(set) var isLoaded = false
    public private(set) var isWorking = false

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let assets: any AssetRepository
    @ObservationIgnored private let changes: AssetChangeLog
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let permissions: AssetPermissions

    public init(
        asset: Asset,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        assets: any AssetRepository,
        changes: AssetChangeLog,
        configuration: AppConfiguration?,
        timekeeper: Timekeeper = .system
    ) {
        self.asset = asset
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.assets = assets
        self.changes = changes
        self.configuration = configuration
        self.timekeeper = timekeeper
        self.permissions = AssetPermissions(session: session)
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    /// Staff need `asset_view`; a guard has no details.
    public var canView: Bool { permissions.canOpenDetails }

    // MARK: What is shown

    public var name: String { AssetText.text(asset.name) }

    public var serial: String { AssetText.text(asset.serialNumber) }

    /// Nil when the badge is hidden.
    public var holdingTitle: LKey? { permissions.showsHolding(asset) ? AssetText.holding(asset.status).title : nil }

    public var holdingTint: TaskTint { AssetText.holding(asset.status).tint }

    public var category: String { AssetText.text(asset.categoryName) }

    public var condition: LKey? { AssetText.condition(asset.condition) }

    /// Nil for the company pool.
    public var holder: String? { AssetText.holder(asset) }

    public var siteName: String { AssetText.text(asset.currentSiteName, dash: "-") }

    public var addedBy: String { AssetText.text(asset.addedByName) }

    public var createdText: String { AssetText.moment(asset.createdAt, clock: clock) }

    public var description: String { AssetText.text(asset.description) }

    public var assignmentLevel: LKey? { AssetText.level(asset.activeAssignment?.level) }

    public var hasAssignmentLevel: Bool { asset.activeAssignment?.level != nil }

    public var photos: [TaskAttachment] {
        asset.photos.enumerated().compactMap { index, document in
            TaskAttachment.make(document, index: index, configuration: configuration)
        }
    }

    public var history: [AssetHistoryItem] { AssetHistoryItem.timeline(asset.history, clock: clock) }

    /// The actions under the details, once they are loaded.
    public var actions: [AssetAction] {
        guard isLoaded else { return [] }
        var actions: [AssetAction] = []
        if permissions.canViewHistory { actions.append(.history) }
        if permissions.canUpdate { actions.append(.edit) }
        if permissions.mayAssign(asset) { actions.append(.assign) }
        if permissions.canAssign && asset.canReturn { actions.append(.returnAsset) }
        if permissions.mayReassign(asset) { actions.append(.reassign) }
        if permissions.mayToggle(asset) { actions.append(.toggleActive) }
        if permissions.mayDelete(asset) { actions.append(.delete) }
        return actions
    }

    /// The text of the switch: it offers the other state.
    public var toggleTitle: LKey { asset.isActiveStatus ? .inActive : .active }

    public var toggleQuestion: ActiveToggleQuestion {
        asset.isActiveStatus
            ? ActiveToggleQuestion(title: .assetInactiveTitle, message: .assetInactiveDesc, confirmTitle: .inActive)
            : ActiveToggleQuestion(title: .assetActiveTitle, message: .assetActiveDesc, confirmTitle: .active)
    }

    public var reassignSheet: AssetSheetRequest {
        permissions.isGuard ? .handover(asset) : .assign(asset, isReassignment: true)
    }

    // MARK: Loading

    public func load() async {
        guard canView else { return }
        phase = .loading
        do {
            asset = try await assets.asset(id: asset.id)
            isLoaded = true
            phase = .loaded
        } catch {
            if error is CancellationError || (error as? APIError) == .cancelled {
                phase = isLoaded ? .loaded : .idle
                return
            }
            guard !isLoaded else {
                TaskErrors.report(error, to: messages)
                phase = .loaded
                return
            }
            phase = .failed((error as? APIError)?.summary ?? Self.loadFailure)
        }
    }

    public func loadIfNeeded() async {
        guard phase == .idle else { return }
        await load()
    }

    /// A sheet saved its change: the asset is read again and the list will load again.
    public func sheetSaved() async {
        changes.recordChange()
        await load()
    }

    // MARK: Actions

    public func toggleActive() async {
        guard permissions.mayToggle(asset), !isWorking else { return }
        isWorking = true
        defer { isWorking = false }
        do {
            try await assets.setAssetActive(id: asset.id, isActive: asset.isActiveStatus ? 2 : 1)
            changes.recordChange()
            await load()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// Deletes the asset after the user confirmed, and goes back to the list.
    public func delete() async {
        guard permissions.mayDelete(asset), !isWorking else { return }
        isWorking = true
        defer { isWorking = false }
        do {
            try await assets.deleteAsset(id: asset.id)
            messages.showSuccess(.key(.assetDeletedSuccessfully))
            changes.recordChange()
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    static let loadFailure = ErrorSummary(title: .key(.assetNotFound), message: .key(.pleaseTryAgainLater))
}
