import Foundation
import Observation
import MahamCore

/// The filters of the asset list (Flutter `showAssetFilterDialog`).
public struct AssetFilters: Sendable, Hashable {
    public var holding: AssetHolding?
    public var categoryID: String?
    public var condition: AssetCondition?
    public var siteID: String?

    public init(holding: AssetHolding? = nil, categoryID: String? = nil, condition: AssetCondition? = nil, siteID: String? = nil) {
        self.holding = holding
        self.categoryID = categoryID
        self.condition = condition
        self.siteID = siteID
    }

    public var isApplied: Bool { holding != nil || categoryID != nil || condition != nil || siteID != nil }
}

/// The asset filter sheet while the user is still choosing, with the active categories
/// and sites to choose from.
public struct AssetFilterDraft: Sendable {
    public var holding: AssetHolding?
    public var categoryID: String?
    public var condition: AssetCondition?
    public var siteID: String?
    public let categories: [AssetCategory]
    public let sites: [SiteOption]
    public let showsSiteFilter: Bool
    public let canClear: Bool

    public init(applied: AssetFilters, categories: [AssetCategory], sites: [SiteOption], showsSiteFilter: Bool) {
        holding = applied.holding
        categoryID = applied.categoryID
        condition = applied.condition
        siteID = showsSiteFilter ? applied.siteID : nil
        self.categories = categories
        self.sites = sites
        self.showsSiteFilter = showsSiteFilter
        canClear = applied.isApplied
    }

    /// Available, With Site Supervisor and With employee.
    public static let holdings: [AssetHolding] = AssetHolding.allCases
    public static let conditions: [AssetCondition] = AssetCondition.allCases

    public var categoryTitle: String? {
        categories.first { $0.id == categoryID }?.displayTitle
    }

    public var siteTitle: String? {
        sites.first { $0.id == siteID }.map { AssetText.text($0.name, dash: "-") }
    }

    public var selection: AssetFilters {
        AssetFilters(holding: holding, categoryID: categoryID, condition: condition, siteID: showsSiteFilter ? siteID : nil)
    }
}

/// "Assets" (Flutter `AssetListScreen` and `AssetListBloc`): the company's assets, a site
/// supervisor's site assets, or the assets a guard holds now; searched, filtered, and
/// added, changed, given out, given back, moved on, switched on or off and deleted as the
/// account allows.
@MainActor
@Observable
public final class AssetListModel {
    public let list: PagedList<Asset>
    public private(set) var filters = AssetFilters()
    /// The asset whose status change or deletion is under way.
    public private(set) var busyAssetID: String?
    public private(set) var isPreparingFilter = false

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let assets: any AssetRepository
    @ObservationIgnored private let changes: AssetChangeLog
    @ObservationIgnored private let criteria: SharedValue<AssetQuery>
    @ObservationIgnored private let searchField: ListSearch
    @ObservationIgnored private let permissions: AssetPermissions
    @ObservationIgnored private var seenRevision: Int

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        assets: any AssetRepository,
        changes: AssetChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.assets = assets
        self.changes = changes
        self.seenRevision = changes.revision
        self.permissions = AssetPermissions(session: session)
        let criteria = SharedValue(AssetQuery())
        let remembered = session.filterMemory.recall(AssetFilters.self, in: AssetListModel.self) ?? AssetFilters()
        Self.copy(remembered, into: criteria)
        self.filters = remembered
        self.criteria = criteria
        self.searchField = ListSearch(sleep: timekeeper.sleep)
        let isGuard = session.accountType == .guard
        self.list = PagedList<Asset> { page, limit in
            if isGuard {
                let answer = try await assets.heldAssets(search: criteria.current.search, page: page, limit: limit)
                return Page(items: answer.assets, total: answer.total)
            }
            let answer = try await assets.assets(criteria.current, page: page, limit: limit)
            return Page(items: answer.assets, total: answer.total)
        }
    }

    private var isGuard: Bool { permissions.isGuard }

    private var isSiteSupervisor: Bool { permissions.isSiteSupervisor }

    // MARK: Who sees what

    public var canView: Bool { session.access.allows(AssetRules.list) }

    public var canAdd: Bool { canView && session.access.allows(AssetRules.add) }

    public var canAssign: Bool { canView && permissions.canAssign }

    /// A site supervisor's button says "Assign to Employee".
    public var assignTitle: LKey { isSiteSupervisor ? .assetAssignToEmployee : .assignAsset }

    /// A guard has no filter.
    public var showsFilter: Bool { !isGuard }

    public var isFilterApplied: Bool { filters.isApplied }

    public var emptyMessage: LKey { isGuard ? .noAssignedAssetsFoundDesc : .noAssetsFoundDesc }

    // MARK: Loading

    public func start() async {
        guard canView else { return }
        await list.loadIfNeeded()
    }

    /// Call when the screen comes back to the front: the list loads again after an
    /// asset's own screen, as in the Flutter app.
    public func reappeared() async {
        guard canView, changes.revision != seenRevision else { return }
        seenRevision = changes.revision
        await list.refresh()
    }

    public func search(_ text: String) async {
        guard canView, let query = await searchField.settle(text) else { return }
        criteria.current.search = query.isEmpty ? nil : query
        await list.reload()
    }

    // MARK: Filters

    /// Reads the active categories and, for the company side, the active sites, then
    /// opens the sheet. Without the categories the sheet still opens, with the error shown.
    public func makeFilterDraft() async -> AssetFilterDraft? {
        guard showsFilter, !isPreparingFilter else { return nil }
        isPreparingFilter = true
        defer { isPreparingFilter = false }
        let showsSiteFilter = !isSiteSupervisor
        var categories: [AssetCategory] = []
        do {
            categories = try await assets.activeCategories()
        } catch {
            TaskErrors.report(error, to: messages)
        }
        let sites = showsSiteFilter ? ((try? await assets.activeSites()) ?? []) : []
        return AssetFilterDraft(applied: filters, categories: categories, sites: sites, showsSiteFilter: showsSiteFilter)
    }

    public func apply(_ draft: AssetFilterDraft) async {
        await setFilters(draft.selection)
    }

    public func clearFilters() async {
        await setFilters(AssetFilters())
    }

    private func setFilters(_ filters: AssetFilters) async {
        self.filters = filters
        session.filterMemory.remember(filters, in: AssetListModel.self, unfiltered: AssetFilters())
        Self.copy(filters, into: criteria)
        await list.reload()
    }

    private static func copy(_ filters: AssetFilters, into criteria: SharedValue<AssetQuery>) {
        criteria.current.holding = filters.holding
        criteria.current.categoryID = filters.categoryID
        criteria.current.condition = filters.condition
        criteria.current.siteID = filters.siteID
    }

    // MARK: Rows

    public func card(for asset: Asset) -> AssetCard {
        var actions: [AssetAction] = []
        if permissions.canOpenDetails { actions.append(.viewDetails) }
        if permissions.canViewHistory { actions.append(.history) }
        if permissions.canUpdate { actions.append(.edit) }
        if permissions.mayAssign(asset) { actions.append(.assign) }
        if (permissions.canAssign || permissions.canGuardReturn) && asset.canReturn { actions.append(.returnAsset) }
        if permissions.mayReassign(asset) { actions.append(.reassign) }
        if permissions.mayDelete(asset) { actions.append(.delete) }
        let holding = AssetText.holding(asset.status)
        return AssetCard(
            id: asset.id,
            name: AssetText.text(asset.name),
            serial: AssetText.text(asset.serialNumber),
            holdingTitle: permissions.showsHolding(asset) ? holding.title : nil,
            holdingTint: holding.tint,
            category: AssetText.text(asset.categoryName),
            condition: AssetText.condition(asset.condition),
            holder: AssetText.holder(asset),
            siteName: isSiteSupervisor ? nil : AssetText.text(asset.currentSiteName, dash: "-"),
            isActive: isGuard ? nil : asset.isActiveStatus,
            canToggleActive: permissions.mayToggle(asset),
            actions: actions
        )
    }

    public func openDetails(_ asset: Asset) {
        guard permissions.canOpenDetails else { return }
        navigation.push(.assetDetails(asset))
    }

    /// What "Move" opens: a guard hands the asset to a colleague; the others choose on
    /// the assignment form.
    public func reassignSheet(for asset: Asset) -> AssetSheetRequest {
        isGuard ? .handover(asset) : .assign(asset, isReassignment: true)
    }

    /// The return asks a guard where the asset goes.
    public var returnAsksDestination: Bool { isGuard }

    /// A sheet saved its change: the list loads again.
    public func sheetSaved() async {
        await list.refresh()
    }

    public func toggleQuestion(for asset: Asset) -> ActiveToggleQuestion {
        asset.isActiveStatus
            ? ActiveToggleQuestion(title: .assetInactiveTitle, message: .assetInactiveDesc, confirmTitle: .inActive)
            : ActiveToggleQuestion(title: .assetActiveTitle, message: .assetActiveDesc, confirmTitle: .active)
    }

    /// Switches an asset on or off after the user confirmed; the row changes in place.
    public func toggleActive(_ asset: Asset) async {
        guard permissions.mayToggle(asset), busyAssetID == nil else { return }
        busyAssetID = asset.id
        defer { busyAssetID = nil }
        let next = asset.isActiveStatus ? 2 : 1
        do {
            try await assets.setAssetActive(id: asset.id, isActive: next)
            var updated = asset
            updated.isActive = next
            list.update(updated)
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// Deletes an asset after the user confirmed.
    public func delete(_ asset: Asset) async {
        guard permissions.mayDelete(asset), busyAssetID == nil else { return }
        busyAssetID = asset.id
        defer { busyAssetID = nil }
        do {
            try await assets.deleteAsset(id: asset.id)
            messages.showSuccess(.key(.assetDeletedSuccessfully))
            await list.refresh()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
