import MahamCore
import MahamFeatures
import SwiftUI

/// "Penalties": the penalties of employees and of site supervisors, or a guard's own, with
/// a search, a filter, the export, and for reviewers approve, reject and revoke.
struct PenaltiesScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: PenaltyListModel?

    var body: some View {
        Group {
            if let model {
                PenaltiesContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.penalties))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makePenaltyListModel()
            }
        }
    }
}

/// What the penalty filter sheet is opened with.
private struct PenaltyFilterRequest: Identifiable {
    let id = UUID()
    let draft: PenaltyFilterDraft
}

/// The add form, opened on the tab the list is on.
private struct PenaltyFormRequest: Identifiable {
    let id = UUID()
    let workforce: Workforce
}

private struct PenaltiesContent: View {
    let model: PenaltyListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: PenaltyFilterRequest?
    @State private var form: PenaltyFormRequest?
    @State private var decision: PenaltyDecisionRequest?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canAdd else { return nil }
        return EmptyStateAction(title: localizer(.addPenalty), systemImage: "plus", perform: { form = PenaltyFormRequest(workforce: model.addWorkforce) })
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
        if model.canView {
            content
                .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
                .autocorrectionDisabled()
                .task(id: searchText) {
                    await model.search(searchText)
                }
                .toolbar {
                    ToolbarItemGroup(placement: .topBarTrailing) {
                        PenaltiesToolbar(model: model) {
                            filter = PenaltyFilterRequest(draft: model.makeFilterDraft())
                        }
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canAdd {
                        BottomActionButton(title: localizer(.addPenalty), systemImage: "plus") {
                            form = PenaltyFormRequest(workforce: model.addWorkforce)
                        }
                    }
                }
                .overlay {
                    if model.busyID != nil {
                        BlockingLoaderView()
                    }
                }
                .modifier(PenaltiesSheets(model: model, filter: $filter, form: $form, decision: $decision, onClear: clear))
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
            if model.showsTabs {
                CountedTabBar(
                    tabs: Workforce.allCases,
                    selection: model.workforce,
                    title: { (tab: Workforce) in tabTitle(tab) },
                    count: { (tab: Workforce) in model.badge(for: tab) },
                    onSelect: { (tab: Workforce) in
                        Task {
                            await model.selectWorkforce(tab)
                        }
                    }
                )
            }
            PaginatedListView(
                model.list,
                emptyTitle: localizer(.noPenaltiesFound),
                emptySystemImage: "banknote",
                emptyAction: emptyListAction,
                filtering: listFiltering
            ) { (penalty: Penalty) in
                PenaltyCardView(
                    card: model.card(for: penalty, languageCode: localizer.language.code),
                    onOpen: { model.open(penalty) },
                    onDecide: { (kind: PenaltyDecisionRequest.Kind) in
                        decision = PenaltyDecisionRequest(kind: kind, penalty: penalty)
                    }
                )
            }
        }
    }

    private func tabTitle(_ tab: Workforce) -> String {
        switch tab {
        case .employees: return localizer(.employees)
        case .siteSupervisors: return localizer(.siteSupervisors)
        }
    }

    private func clear() {
        filter = nil
        Task {
            await model.clearFilters()
        }
    }
}

/// The export and the filter of the penalty list.
private struct PenaltiesToolbar: View {
    let model: PenaltyListModel
    let onFilter: () -> Void

    var body: some View {
        if model.canExport {
            TaskExportMenu(isExporting: model.isExporting) { (format: AttendanceExportFormat) in
                Task {
                    await model.export(format)
                }
            }
        }
        ListFilterButton(isApplied: model.isFilterApplied, action: onFilter)
    }
}

/// The sheets of the penalty list: the filter, the add form, the decisions and the
/// exported file.
private struct PenaltiesSheets: ViewModifier {
    let model: PenaltyListModel
    @Binding var filter: PenaltyFilterRequest?
    @Binding var form: PenaltyFormRequest?
    @Binding var decision: PenaltyDecisionRequest?
    let onClear: () -> Void

    func body(content: Content) -> some View {
        content
            .sheet(item: $filter) { (request: PenaltyFilterRequest) in
                PenaltyFilterSheet(draft: request.draft, onApply: apply, onClear: onClear)
            }
            .sheet(item: $form) { (request: PenaltyFormRequest) in
                PenaltyFormSheet(workforce: request.workforce) {
                    form = nil
                    Task {
                        await model.added()
                    }
                }
            }
            .sheet(item: $decision) { (request: PenaltyDecisionRequest) in
                PenaltyDecisionSheet(
                    request: request,
                    makeRevokeModel: { model.makeRevokeModel(for: request.penalty) },
                    onApprove: { (amount: Double) in
                        decision = nil
                        Task {
                            await model.approve(request.penalty, amount: amount)
                        }
                    },
                    onReject: { (reason: String) in
                        decision = nil
                        Task {
                            await model.reject(request.penalty, reason: reason)
                        }
                    },
                    onRevoked: {
                        decision = nil
                        Task {
                            await model.revoked(request.penalty)
                        }
                    }
                )
            }
            .sheet(item: exportedFile) { (file: ExportedFile) in
                ShareSheet(items: [file.url])
            }
    }

    private var exportedFile: Binding<ExportedFile?> {
        Binding(
            get: { model.exportedFile },
            set: { (file: ExportedFile?) in model.exportedFile = file }
        )
    }

    private func apply(_ draft: PenaltyFilterDraft) {
        filter = nil
        Task {
            await model.apply(draft)
        }
    }
}
