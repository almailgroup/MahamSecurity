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
                    ToolbarItemGroup(placement: .topBarTrailing) {
                        ListFilterButton(isApplied: model.isFilterApplied, action: openFilter)
                        if model.canAdd {
                            Button {
                                model.add()
                            } label: {
                                Image(systemName: "plus")
                            }
                            .accessibilityLabel(localizer(.addPolicy))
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
            emptySystemImage: "doc.text.magnifyingglass"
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
            Picker(localizer(.visibleTo), selection: $filters.audience) {
                Text(localizer(.all)).tag(PolicyAudience?.none)
                ForEach(PolicyAudience.formOrder) { (audience: PolicyAudience) in
                    Text(localizer(audience.title)).tag(PolicyAudience?.some(audience))
                }
            }
            .pickerStyle(.menu)
            .frame(maxWidth: .infinity, alignment: .leading)
            .frame(minHeight: MahamSize.control)
            .padding(.horizontal, MahamSpacing.small)
            .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        }
    }

    private var statusPicker: some View {
        LabeledField(localizer(.status)) {
            Picker(localizer(.status), selection: $filters.status) {
                Text(localizer(.all)).tag(Int?.none)
                ForEach(PolicyFilters.statuses, id: \.self) { (status: Int) in
                    Text(localizer(PolicyFilters.title(ofStatus: status))).tag(Int?.some(status))
                }
            }
            .pickerStyle(.menu)
            .frame(maxWidth: .infinity, alignment: .leading)
            .frame(minHeight: MahamSize.control)
            .padding(.horizontal, MahamSpacing.small)
            .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        }
    }

    private var actions: some View {
        VStack(spacing: MahamSpacing.small) {
            MahamButton(localizer(.apply)) {
                onApply(filters)
            }
            if canClear {
                MahamButton(localizer(.clear), kind: .secondary, action: onClear)
            }
        }
        .padding(.top, MahamSpacing.small)
    }
}
