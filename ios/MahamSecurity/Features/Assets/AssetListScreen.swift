import MahamCore
import MahamFeatures
import SwiftUI

/// "Assets": the company's assets, a site supervisor's site assets, or what a guard holds
/// now, with the actions the account may take.
struct AssetListScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: AssetListModel?

    var body: some View {
        Group {
            if let model {
                AssetListContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.assets))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeAssetListModel()
            }
        }
    }
}

/// What the asset filter sheet is opened with.
private struct AssetFilterRequest: Identifiable {
    let id = UUID()
    let draft: AssetFilterDraft
}

private struct AssetListContent: View {
    let model: AssetListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: AssetFilterRequest?
    @State private var sheet: AssetSheetRequest?
    @State private var confirmation: ConfirmationRequest?

    /// An empty list says when the filter or the search empties it, and offers "Clear".
    private var listFiltering: ListFiltering {
        ListFiltering(isFilterApplied: model.isFilterApplied, searchText: searchText, clear: { clearFiltersAndSearch() })
    }

    private func clearFiltersAndSearch() {
        searchText = ""
        if model.isFilterApplied {
            Task {
                await model.clearFilters()
            }
        }
    }

    var body: some View {
        if model.canView {
            content
                .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
                .autocorrectionDisabled()
                .task(id: searchText) {
                    await model.search(searchText)
                }
                .toolbar {
                    ToolbarItemGroup(placement: .topBarTrailing) {
                        AssetListToolbar(model: model, onFilter: openFilter)
                    }
                }
                .overlay {
                    if model.busyAssetID != nil || model.isPreparingFilter {
                        BlockingLoaderView()
                    }
                }
                .mahamConfirmation($confirmation)
                .sheet(item: $filter) { (request: AssetFilterRequest) in
                    AssetFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
                }
                .sheet(item: $sheet) { (request: AssetSheetRequest) in
                    AssetSheetContent(request: request, returnAsksDestination: model.returnAsksDestination) {
                        Task {
                            await model.sheetSaved()
                        }
                    }
                }
                .task {
                    await model.start()
                }
                .onAppear {
                    Task {
                        await model.reappeared()
                    }
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var content: some View {
        VStack(spacing: 0) {
            if model.canAssign || model.canAdd {
                AssetListButtons(model: model) { (request: AssetSheetRequest) in
                    sheet = request
                }
            }
            PaginatedListView(
                model.list,
                emptyTitle: localizer(.noAssetsFound),
                emptyMessage: localizer(model.emptyMessage),
                emptySystemImage: "shippingbox",
                filtering: listFiltering
            ) { (asset: Asset) in
                AssetCardView(card: model.card(for: asset)) { (action: AssetAction) in
                    perform(action, on: asset)
                }
            }
        }
    }

    private func perform(_ action: AssetAction, on asset: Asset) {
        switch action {
        case .viewDetails:
            model.openDetails(asset)
        case .history:
            sheet = .history(asset)
        case .edit:
            sheet = .form(asset)
        case .assign:
            sheet = .assign(asset, isReassignment: false)
        case .returnAsset:
            sheet = .returnAsset(asset)
        case .reassign:
            sheet = model.reassignSheet(for: asset)
        case .toggleActive:
            askToToggle(asset)
        case .delete:
            askToDelete(asset)
        }
    }

    private func askToToggle(_ asset: Asset) {
        let question: ActiveToggleQuestion = model.toggleQuestion(for: asset)
        confirmation = ConfirmationRequest(
            title: localizer(question.title),
            message: localizer(question.message),
            confirmTitle: localizer(question.confirmTitle),
            isDestructive: asset.isActiveStatus
        ) {
            Task {
                await model.toggleActive(asset)
            }
        }
    }

    private func askToDelete(_ asset: Asset) {
        confirmation = ConfirmationRequest(
            title: localizer(.assetDeleteTitle),
            message: localizer(.assetDeleteDesc),
            confirmTitle: localizer(.delete),
            isDestructive: true
        ) {
            Task {
                await model.delete(asset)
            }
        }
    }

    private func openFilter() {
        Task {
            if let draft = await model.makeFilterDraft() {
                filter = AssetFilterRequest(draft: draft)
            }
        }
    }

    private func apply(_ draft: AssetFilterDraft) {
        filter = nil
        Task {
            await model.apply(draft)
        }
    }

    private func clear() {
        filter = nil
        Task {
            await model.clearFilters()
        }
    }
}

/// The filter of the asset list, which a guard does not have.
private struct AssetListToolbar: View {
    let model: AssetListModel
    let onFilter: () -> Void

    var body: some View {
        if model.showsFilter {
            ListFilterButton(isApplied: model.isFilterApplied, action: onFilter)
        }
    }
}

/// "Assign Asset" and "Add Asset" above the list.
private struct AssetListButtons: View {
    let model: AssetListModel
    let onOpen: (AssetSheetRequest) -> Void

    @Environment(Localizer.self) private var localizer

    /// Side by side while both labels fit on one line, stacked otherwise.
    var body: some View {
        MahamButtonRow {
            buttons
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.vertical, MahamSpacing.small)
    }

    @ViewBuilder
    private var buttons: some View {
        if model.canAssign {
            MahamButton(localizer(model.assignTitle), systemImage: "person.badge.plus", kind: model.canAdd ? .secondary : .primary) {
                onOpen(.assign(nil, isReassignment: false))
            }
        }
        if model.canAdd {
            MahamButton(localizer(.addAsset), systemImage: "plus") {
                onOpen(.form(nil))
            }
        }
    }
}

/// One asset: its name and serial number, where it is, its category, condition, holder
/// and site, whether it is active, and the actions.
struct AssetCardView: View {
    let card: AssetCard
    let onAction: (AssetAction) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                AssetCardSummary(card: card)
                if let isActive = card.isActive {
                    StatusChip(localizer(isActive ? .active : .inactive), tone: isActive ? .success : .danger)
                }
                if !actions.isEmpty {
                    TaskActionBar(actions: actions)
                }
            }
        }
    }

    /// The card's actions; switching the asset on or off was a tap on its status chip and is
    /// now a button with its word, ahead of the others.
    private var actions: [TaskActionItem] {
        var items: [TaskActionItem] = []
        if card.canToggleActive, let isActive = card.isActive {
            items.append(TaskActionItem(
                id: AssetAction.toggleActive.id,
                title: localizer(AssetActionText.title(.toggleActive, isActive: isActive)),
                tint: isActive ? .danger : .hex(TaskColors.green),
                perform: { onAction(.toggleActive) }
            ))
        }
        items += card.actions.map { (action: AssetAction) in
            TaskActionItem(
                id: action.id,
                title: localizer(AssetActionText.title(action, isActive: card.isActive ?? true)),
                tint: action.isDestructive ? .danger : .brand,
                perform: { onAction(action) }
            )
        }
        return items
    }
}

private struct AssetCardSummary: View {
    let card: AssetCard

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            HStack(alignment: .top, spacing: MahamSpacing.medium) {
                MahamSymbolTile("shippingbox", fill: MahamColor.brand.opacity(0.1), size: 40)
                VStack(alignment: .leading, spacing: 2) {
                    Text(card.name)
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.textPrimary)
                    Text(localizer(.assetSerialNumber) + ": " + card.serial)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                if let holdingTitle = card.holdingTitle {
                    TaskBadge(text: localizer(holdingTitle), tint: card.holdingTint)
                }
            }
            InfoRow(localizer(.assetCategory), value: card.category)
            InfoRow(localizer(.assetCondition), value: card.condition.map { (key: LKey) in localizer(key) } ?? AssetText.dash)
            InfoRow(localizer(.assetCurrentHolder), value: card.holder ?? localizer(.assetCompanyPool))
            if let siteName = card.siteName {
                InfoRow(localizer(.site), value: siteName)
            }
        }
    }
}

/// The words of the asset actions.
enum AssetActionText {
    static func title(_ action: AssetAction, isActive: Bool) -> LKey {
        switch action {
        case .viewDetails: return .viewDetails
        case .history: return .assetHistory
        case .edit: return .edit
        case .assign: return .assetAssign
        case .returnAsset: return .returnAsset
        case .reassign: return .reassignAsset
        case .toggleActive: return isActive ? .inActive : .active
        case .delete: return .delete
        }
    }
}

/// The asset filters: where the asset is, its category, its condition and, for the
/// company, its site.
private struct AssetFilterSheet: View {
    let onApply: (AssetFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: AssetFilterDraft
    @Environment(Localizer.self) private var localizer

    init(draft: AssetFilterDraft, onApply: @escaping (AssetFilterDraft) -> Void, onClear: @escaping () -> Void) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.assets) + " " + localizer(.filter))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                TaskMenuPicker(
                    localizer(.assetAllStatuses),
                    selection: $draft.holding,
                    choices: AssetFilterDraft.holdings,
                    allTitle: localizer(.assetAllStatuses)
                ) { (holding: AssetHolding) in localizer(holding.title) }
                categoryField
                TaskMenuPicker(
                    localizer(.assetAllConditions),
                    selection: $draft.condition,
                    choices: AssetFilterDraft.conditions,
                    allTitle: localizer(.assetAllConditions)
                ) { (condition: AssetCondition) in localizer(condition.title) }
                if draft.showsSiteFilter {
                    siteField
                }
                FilterSheetActions(canClear: draft.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }

    private var categoryField: some View {
        LabeledField(localizer(.assetAllCategories)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.assetCategory),
                    options: draft.categories.map { (category: AssetCategory) in
                        OptionChoice(id: category.id, label: category.displayTitle)
                    },
                    selectedID: draft.categoryID,
                    emptyTitle: localizer(.noAssetCategoriesFound),
                    allowsClearing: true
                ) { (id: String?) in
                    draft.categoryID = id
                }
            } label: {
                FieldValueLabel(text: draft.categoryTitle ?? localizer(.assetAllCategories), placeholder: localizer(.assetAllCategories))
            }
            .buttonStyle(.plain)
        }
    }

    private var siteField: some View {
        LabeledField(localizer(.site)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.site),
                    options: draft.sites.map { (site: SiteOption) in
                        OptionChoice(id: site.id, label: AssetText.text(site.name, dash: "-"))
                    },
                    selectedID: draft.siteID,
                    emptyTitle: localizer(.noSiteAvailable),
                    allowsClearing: true
                ) { (id: String?) in
                    draft.siteID = id
                }
            } label: {
                FieldValueLabel(text: draft.siteTitle ?? localizer(.all), placeholder: localizer(.all))
            }
            .buttonStyle(.plain)
        }
    }
}
