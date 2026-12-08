import MahamCore
import MahamFeatures
import SwiftUI

/// A list of news or announcements: the company's own ("Create News", "Create
/// Announcement"), with a filter and the actions the role's permissions allow, or the
/// user's own ("My News", "My Announcements"), to read. A staff member without the list
/// permission sees the access-denied view.
struct BulletinListScreen: View {
    let kind: BulletinKind
    let scope: BulletinListQuery.Scope

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: BulletinListModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(scope == .created ? kind.manageTitle : kind.ownTitle))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeBulletinListModel(kind: kind, scope: scope)
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            BulletinListContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

/// The items addressed to the user, news and announcements, as one screen with a tab for
/// each. "My News" and "My Announcements" open it on their own tab; each tab keeps its
/// loaded list while the screen is open.
struct BulletinReaderScreen: View {
    let initial: BulletinKind

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var selected: BulletinKind?
    @State private var models: [BulletinKind: BulletinListModel] = [:]

    var body: some View {
        let shown: BulletinKind = selected ?? initial
        return VStack(spacing: 0) {
            MahamSegmentedPicker(localizer(shown.ownTitle), selection: selection, options: BulletinReader.tabs) { (kind: BulletinKind) in
                localizer(kind.tabTitle)
            }
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
            .frame(maxWidth: MahamSize.readableWidth)
            if let model = models[shown] {
                BulletinListContent(model: model)
                    .id(shown)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(shown.ownTitle))
        .navigationBarTitleDisplayMode(.inline)
        .task(id: shown) {
            if models[shown] == nil {
                models[shown] = app.makeBulletinListModel(kind: shown, scope: .assigned)
            }
        }
    }

    private var selection: Binding<BulletinKind> {
        Binding(
            get: { selected ?? initial },
            set: { (kind: BulletinKind) in selected = kind }
        )
    }
}

/// What the filter sheet is opened with.
private struct BulletinFilterRequest: Identifiable {
    let id = UUID()
    let filters: BulletinFilters
    let canClear: Bool
}

private struct BulletinListContent: View {
    let model: BulletinListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: BulletinFilterRequest?
    @State private var details: BulletinDetails?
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
        guarded
            .mahamConfirmation($confirmation)
            .overlay {
                if model.busyID != nil {
                    BlockingLoaderView()
                }
            }
            .sheet(item: $filter) { (request: BulletinFilterRequest) in
                BulletinFilterSheet(kind: model.kind, filters: request.filters, canClear: request.canClear, onApply: apply, onClear: clear)
            }
            .sheet(item: $details) { (shown: BulletinDetails) in
                BulletinDetailsSheet(details: shown)
            }
            .task {
                await model.start()
            }
            .onAppear {
                Task {
                    await model.reappeared()
                }
            }
    }

    @ViewBuilder
    private var guarded: some View {
        if model.canView {
            list
                .searchable(
                    text: $searchText,
                    placement: .navigationBarDrawer(displayMode: .always),
                    prompt: Text(localizer(.search))
                )
                .autocorrectionDisabled()
                .task(id: searchText) {
                    await model.search(searchText)
                }
                .toolbar {
                    if model.hasFilter {
                        ToolbarItem(placement: .topBarTrailing) {
                            ListFilterButton(isApplied: model.isFilterApplied, action: openFilter)
                        }
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canAdd {
                        BottomActionButton(title: localizer(model.kind.formTitle(isEditing: false)), systemImage: "plus") {
                            model.add()
                        }
                    }
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(model.kind.emptyTitle),
            emptySystemImage: "bell.slash",
            filtering: listFiltering
        ) { (entry: BulletinEntry) in
            BulletinCardView(
                card: model.card(for: entry, language: localizer.language),
                actions: model.showsActions ? actions(for: entry) : nil
            ) {
                details = model.details(for: entry)
            }
        }
    }

    private func actions(for entry: BulletinEntry) -> BulletinCardActions {
        BulletinCardActions(
            showsStatus: model.canChangeStatus,
            showsEdit: model.canEdit,
            showsDelete: model.canDelete,
            onToggleStatus: { askToToggle(entry) },
            onEdit: { model.edit(entry) },
            onDelete: { askToDelete(entry) }
        )
    }

    private func askToToggle(_ entry: BulletinEntry) {
        let isActive: Bool = entry.bulletin.isActive
        let target: String = localizer(isActive ? .inActive : .active)
        confirmation = ConfirmationRequest(
            title: target,
            message: localizer(model.kind.statusQuestion(isActive: isActive)),
            confirmTitle: target
        ) {
            Task {
                await model.toggleStatus(of: entry)
            }
        }
    }

    private func askToDelete(_ entry: BulletinEntry) {
        confirmation = ConfirmationRequest(
            title: localizer(.delete),
            message: localizer(.deleteDesc),
            confirmTitle: localizer(.delete),
            isDestructive: true
        ) {
            Task {
                await model.delete(entry)
            }
        }
    }

    private func openFilter() {
        filter = BulletinFilterRequest(filters: model.filters, canClear: model.isFilterApplied)
    }

    private func apply(_ filters: BulletinFilters) {
        filter = nil
        Task {
            await model.apply(filters)
        }
    }

    private func clear() {
        filter = nil
        Task {
            await model.clearFilters()
        }
    }
}
