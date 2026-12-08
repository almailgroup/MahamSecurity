import MahamCore
import MahamFeatures
import SwiftUI

/// "Categories" of assets: searched, filtered by status, added, renamed and switched on or
/// off as the role allows.
struct AssetCategoriesScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: AssetCategoryListModel?

    var body: some View {
        Group {
            if let model {
                AssetCategoriesContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.assetCategories))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeAssetCategoryListModel()
            }
        }
    }
}

/// The category form, for a new category (nil) or one to rename.
private struct AssetCategoryFormRequest: Identifiable {
    let id = UUID()
    let category: AssetCategory?
}

/// The status filter sheet, opened with the applied status.
private struct AssetCategoryFilterRequest: Identifiable {
    let id = UUID()
    let status: ActiveStatusFilter
}

private struct AssetCategoriesContent: View {
    let model: AssetCategoryListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var form: AssetCategoryFormRequest?
    @State private var filter: AssetCategoryFilterRequest?
    @State private var confirmation: ConfirmationRequest?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canAdd else { return nil }
        return EmptyStateAction(title: localizer(.addAssetCategory), systemImage: "plus", perform: { form = AssetCategoryFormRequest(category: nil) })
    }

    /// An empty list says when the filter or the search empties it, and offers "Clear".
    private var listFiltering: ListFiltering {
        ListFiltering(isFilterApplied: model.isFilterApplied, searchText: searchText, clear: { clearFiltersAndSearch() })
    }

    private func clearFiltersAndSearch() {
        searchText = ""
        if model.isFilterApplied {
            Task {
                await model.selectStatus(.all)
            }
        }
    }

    var body: some View {
        if model.canView {
            list
                .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
                .autocorrectionDisabled()
                .task(id: searchText) {
                    await model.search(searchText)
                }
                .toolbar {
                    ToolbarItemGroup(placement: .topBarTrailing) {
                        ListFilterButton(isApplied: model.isFilterApplied) {
                            filter = AssetCategoryFilterRequest(status: model.statusFilter)
                        }
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canAdd {
                        BottomActionButton(title: localizer(.addAssetCategory), systemImage: "plus") {
                            form = AssetCategoryFormRequest(category: nil)
                        }
                    }
                }
                .overlay {
                    if model.busyCategoryID != nil {
                        BlockingLoaderView()
                    }
                }
                .mahamConfirmation($confirmation)
                .sheet(item: $form) { (request: AssetCategoryFormRequest) in
                    AssetCategoryFormSheet(category: request.category) {
                        form = nil
                        Task {
                            await model.saved()
                        }
                    }
                }
                .sheet(item: $filter) { (request: AssetCategoryFilterRequest) in
                    ActiveStatusFilterSheet(subtitle: localizer(.assetCategories), applied: request.status) { (chosen: ActiveStatusFilter) in
                        filter = nil
                        Task {
                            await model.selectStatus(chosen)
                        }
                    }
                }
                .task {
                    await model.start()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.noAssetCategoriesFound),
            emptyMessage: localizer(.noAssetCategoriesFoundDesc),
            emptySystemImage: "square.grid.2x2",
            emptyAction: emptyListAction,
            filtering: listFiltering
        ) { (category: AssetCategory) in
            AssetCategoryCardView(
                card: model.card(for: category),
                onToggle: { askToToggle(category) },
                onEdit: { form = AssetCategoryFormRequest(category: category) }
            )
        }
    }

    private func askToToggle(_ category: AssetCategory) {
        let question: ActiveToggleQuestion = model.toggleQuestion(for: category)
        confirmation = ConfirmationRequest(
            title: localizer(question.title),
            message: localizer(question.message),
            confirmTitle: localizer(question.confirmTitle),
            isDestructive: category.isActiveStatus
        ) {
            Task {
                await model.toggle(category)
            }
        }
    }
}

/// One category: its title, whether it is active, and the actions.
private struct AssetCategoryCardView: View {
    let card: AssetCategoryCard
    let onToggle: () -> Void
    let onEdit: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                HStack(spacing: MahamSpacing.medium) {
                    MahamSymbolTile("square.grid.2x2", fill: MahamColor.brand.opacity(0.1), size: 40)
                    Text(card.title)
                        .font(MahamFont.heading)
                        .foregroundStyle(MahamColor.textPrimary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    StatusChip(localizer(card.statusTitle), tone: card.isActive ? .success : .danger)
                }
                if card.hasActions {
                    TaskActionBar(actions: actions)
                }
            }
        }
    }

    private var actions: [TaskActionItem] {
        var items: [TaskActionItem] = []
        if card.showsToggle {
            items.append(TaskActionItem(
                id: "toggle",
                title: localizer(card.toggleTitle),
                tint: card.isActive ? .danger : .hex(TaskColors.green),
                perform: onToggle
            ))
        }
        if card.showsEdit {
            items.append(TaskActionItem(id: "edit", title: localizer(.edit), tint: .brand, perform: onEdit))
        }
        return items
    }
}

/// The category form: its name.
private struct AssetCategoryFormSheet: View {
    let category: AssetCategory?
    let onSaved: () -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: AssetCategoryFormModel?

    var body: some View {
        MahamSheet(localizer(category == nil ? .addAssetCategory : .editAssetCategory)) {
            if let model {
                AssetCategoryForm(model: model, onSaved: onSaved)
            } else {
                LoadingStateView()
            }
        }
        .task {
            if model == nil {
                model = app.makeAssetCategoryFormModel(category: category)
            }
        }
    }
}

private struct AssetCategoryForm: View {
    let model: AssetCategoryFormModel
    let onSaved: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            MahamTextField(
                localizer(.assetCategory) + " *",
                text: title,
                prompt: localizer(.enterAssetCategoryName),
                error: localizer.text(model.titleError)
            )
            .submitLabel(.done)
            .onSubmit {
                Task {
                    await model.save()
                }
            }
            MahamButton(localizer(model.saveTitle), systemImage: "checkmark", size: .key, isLoading: model.isSaving) {
                Task {
                    await model.save()
                }
            }
            .padding(.top, MahamSpacing.small)
        }
        .interactiveDismissDisabled(model.isSaving)
        .onChange(of: model.isSaved) { _, isSaved in
            if isSaved {
                onSaved()
            }
        }
    }

    private var title: Binding<String> {
        Binding(get: { model.title }, set: { (text: String) in model.title = text })
    }
}
