import MahamCore
import MahamFeatures
import SwiftUI

/// The company's own policies ("Create Policy"): a list with a search and a filter by
/// audience and status, where policies are added, edited, switched on or off and deleted,
/// each as the role's permissions allow. A staff member without a policy list permission
/// sees the access-denied view.
struct CompanyPolicyScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: CompanyPolicyModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.createPolicy))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeCompanyPolicyModel()
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            CompanyPolicyContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

/// What the filter sheet is opened with.
private struct PolicyFilterRequest: Identifiable {
    let id = UUID()
    let filters: PolicyFilters
    let canClear: Bool
}

private struct CompanyPolicyContent: View {
    let model: CompanyPolicyModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: PolicyFilterRequest?
    @State private var details: PolicyDetails?
    @State private var confirmation: ConfirmationRequest?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canAdd else { return nil }
        return EmptyStateAction(title: localizer(.addPolicy), systemImage: "plus", perform: { model.add() })
    }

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
                if model.busyPolicyID != nil {
                    BlockingLoaderView()
                }
            }
            .sheet(item: $filter) { (request: PolicyFilterRequest) in
                PolicyFilterSheet(filters: request.filters, canClear: request.canClear, onApply: apply, onClear: clear)
            }
            .sheet(item: $details) { (shown: PolicyDetails) in
                PolicyDetailsSheet(details: shown)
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
                    ToolbarItem(placement: .topBarTrailing) {
                        ListFilterButton(isApplied: model.isFilterApplied, action: openFilter)
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canAdd {
                        BottomActionButton(title: localizer(.addPolicy), systemImage: "plus") {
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
            emptyTitle: localizer(.noPolicyFound),
            emptySystemImage: "doc.text.magnifyingglass",
            emptyAction: emptyListAction,
            filtering: listFiltering
        ) { (entry: PolicyEntry) in
            PolicyCardView(
                card: model.card(for: entry, language: localizer.language),
                actions: actions(for: entry)
            ) {
                details = model.details(for: entry, language: localizer.language)
            }
        }
    }

    private func actions(for entry: PolicyEntry) -> PolicyCardActions {
        PolicyCardActions(
            showsStatus: model.canChangeStatus,
            showsEdit: model.canEdit,
            showsDelete: model.canDelete,
            onToggleStatus: { askToToggle(entry) },
            onEdit: { model.edit(entry) },
            onDelete: { askToDelete(entry) }
        )
    }

    private func askToToggle(_ entry: PolicyEntry) {
        let target: String = localizer(entry.policy.isActive ? .inActive : .active)
        confirmation = ConfirmationRequest(title: localizer(.areYouSure), message: target, confirmTitle: target) {
            Task {
                await model.toggleStatus(of: entry)
            }
        }
    }

    private func askToDelete(_ entry: PolicyEntry) {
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
        filter = PolicyFilterRequest(filters: model.filters, canClear: model.isFilterApplied)
    }

    private func apply(_ filters: PolicyFilters) {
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

/// The filter of the company's policies: who sees them, and their status. Nothing reaches
/// the list until "Apply".
private struct PolicyFilterSheet: View {
    let canClear: Bool
    let onApply: (PolicyFilters) -> Void
    let onClear: () -> Void

    @State private var filters: PolicyFilters

    @Environment(Localizer.self) private var localizer

    init(
        filters: PolicyFilters,
        canClear: Bool,
        onApply: @escaping (PolicyFilters) -> Void,
        onClear: @escaping () -> Void
    ) {
        self.canClear = canClear
        self.onApply = onApply
        self.onClear = onClear
        _filters = State(initialValue: filters)
    }

    var body: some View {
        MahamSheet(localizer(.filter)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.policy) + " " + localizer(.filter))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                audiencePicker
                statusPicker
                actions
            }
        }
    }

    private var audiencePicker: some View {
        LabeledField(localizer(.visibleTo)) {
            MahamMenuPicker(
                localizer(.visibleTo),
                selection: $filters.audience,
                options: [PolicyAudience?.none] + PolicyAudience.formOrder.map { (audience: PolicyAudience) -> PolicyAudience? in audience }
            ) { (choice: PolicyAudience?) in
                choice.map { (audience: PolicyAudience) -> String in localizer(audience.title) } ?? localizer(.all)
            }
        }
    }

    private var statusPicker: some View {
        LabeledField(localizer(.status)) {
            MahamMenuPicker(
                localizer(.status),
                selection: $filters.status,
                options: [Int?.none] + PolicyFilters.statuses.map { (status: Int) -> Int? in status }
            ) { (choice: Int?) in
                choice.map { (status: Int) -> String in localizer(PolicyFilters.title(ofStatus: status)) } ?? localizer(.all)
            }
        }
    }

    private var actions: some View {
        VStack(spacing: MahamSpacing.betweenButtons) {
            MahamButton(localizer(.apply), systemImage: "checkmark") {
                onApply(filters)
            }
            if canClear {
                MahamButton(localizer(.clear), systemImage: "xmark", kind: .secondary, action: onClear)
            }
        }
        .padding(.top, MahamSpacing.small)
    }
}
