import MahamCore
import MahamFeatures
import SwiftUI

/// "Manual entry": manual attendance requests of employees and of site supervisors, with a
/// search and a filter. The company approves or rejects a pending request, a site
/// supervisor withdraws one, and the company revokes the request that decides a day. A
/// day of attendance opens it searched for the day's person and on pending requests.
struct ManualEntryScreen: View {
    var arguments: ManualEntryListArguments = ManualEntryListArguments()

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: ManualEntryListModel?

    var body: some View {
        Group {
            if let model {
                ManualEntryList(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.attendanceApprovalManualEntry))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeManualEntryListModel(arguments: arguments)
            }
        }
    }
}

/// What the filter sheet is opened with.
private struct ManualEntryFilterRequest: Identifiable {
    let id = UUID()
    let draft: ManualEntryFilterDraft
}

/// Which request an approve or a reject sheet is opened for.
struct ManualEntryDecisionRequest: Identifiable {
    let id = UUID()
    let request: ManualEntryRequest
    let approves: Bool
}

/// Which request the revoke sheet is opened for.
struct ManualEntryRevokeRequest: Identifiable {
    let id = UUID()
    let request: ManualEntryRequest
}

private struct ManualEntryList: View {
    let model: ManualEntryListModel

    @Environment(AppEnvironment.self) private var app
    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String
    @State private var filter: ManualEntryFilterRequest?
    @State private var decision: ManualEntryDecisionRequest?
    @State private var revoke: ManualEntryRevokeRequest?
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

    init(model: ManualEntryListModel) {
        self.model = model
        _searchText = State(initialValue: model.initialSearch)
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
                    ToolbarItem(placement: .topBarTrailing) {
                        ListFilterButton(isApplied: model.isFilterApplied) {
                            filter = ManualEntryFilterRequest(draft: model.makeFilterDraft())
                        }
                    }
                }
                .modifier(ManualEntryListSheets(model: model, filter: $filter, decision: $decision, revoke: $revoke))
                .mahamConfirmation($confirmation)
                .overlay {
                    if model.isCancelling {
                        BlockingLoaderView()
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
            if model.showsWorkforceTabs {
                CountedTabBar(
                    tabs: Workforce.allCases,
                    selection: model.workforce,
                    title: { (tab: Workforce) in localizer(tab.tabTitle) },
                    count: { (tab: Workforce) in model.pendingCount(tab) },
                    onSelect: { (tab: Workforce) in
                        Task {
                            await model.select(tab)
                        }
                    }
                )
            }
            if let status = model.statusFilterTitle {
                AppliedFilterBar(title: localizer(status)) {
                    Task {
                        await model.clearFilters()
                    }
                }
            }
            PaginatedListView(
                model.list,
                emptyTitle: localizer(.attendanceApprovalManualEntry),
                emptyMessage: localizer(.noAttendanceApprovalsDesc),
                emptySystemImage: "calendar.badge.plus",
                filtering: listFiltering
            ) { (request: ManualEntryRequest) in
                row(request)
            }
        }
    }

    private func row(_ request: ManualEntryRequest) -> some View {
        let card: ManualEntryCard = model.card(for: request, languageCode: localizer.language.code)
        return ManualEntryCardView(
            card: card,
            imageURL: app.configuration.mediaURL(forPath: card.profileImage),
            onOpen: { model.open(request) },
            onApprove: { decision = ManualEntryDecisionRequest(request: request, approves: true) },
            onReject: { decision = ManualEntryDecisionRequest(request: request, approves: false) },
            onCancel: { confirmCancel(request) },
            onRevoke: { revoke = ManualEntryRevokeRequest(request: request) }
        )
    }

    private func confirmCancel(_ request: ManualEntryRequest) {
        confirmation = ConfirmationRequest(
            title: localizer(.cancelManualEntryRequestTitle),
            message: localizer(.cancelManualEntryRequestDesc),
            confirmTitle: localizer(.yesLabel),
            isDestructive: true
        ) {
            Task {
                await model.cancel(request)
            }
        }
    }
}

/// The sheets of the list, kept apart so the list's body stays small.
private struct ManualEntryListSheets: ViewModifier {
    let model: ManualEntryListModel
    @Binding var filter: ManualEntryFilterRequest?
    @Binding var decision: ManualEntryDecisionRequest?
    @Binding var revoke: ManualEntryRevokeRequest?

    @Environment(AppEnvironment.self) private var app

    func body(content: Content) -> some View {
        content
            .sheet(item: $filter) { (request: ManualEntryFilterRequest) in
                ManualEntryFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
            }
            .sheet(item: $decision) { (request: ManualEntryDecisionRequest) in
                decisionSheet(request)
            }
            .sheet(item: $revoke) { (request: ManualEntryRevokeRequest) in
                PenaltyRevokeSheet(model: app.makeManualEntryRevokeModel(request: request.request)) {
                    revoke = nil
                    changed()
                }
            }
    }

    @ViewBuilder
    private func decisionSheet(_ request: ManualEntryDecisionRequest) -> some View {
        if request.approves {
            ManualEntryApproveSheet(model: app.makeManualEntryApproveModel(request: request.request)) {
                decision = nil
                changed()
            }
        } else {
            ManualEntryRejectSheet(model: app.makeManualEntryRejectModel(request: request.request)) {
                decision = nil
                changed()
            }
        }
    }

    private func changed() {
        Task {
            await model.changed()
        }
    }

    private func apply(_ draft: ManualEntryFilterDraft) {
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

/// The status and the days. Nothing reaches the list until "Apply".
private struct ManualEntryFilterSheet: View {
    let onApply: (ManualEntryFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: ManualEntryFilterDraft

    @Environment(Localizer.self) private var localizer

    init(draft: ManualEntryFilterDraft, onApply: @escaping (ManualEntryFilterDraft) -> Void, onClear: @escaping () -> Void) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                TaskMenuPicker(
                    localizer(.status),
                    selection: $draft.status,
                    choices: draft.statusChoices,
                    allTitle: localizer(.all)
                ) { (status: ManualEntryStatus) in
                    localizer(status.title)
                }
                TaskDateRangeFields(dates: $draft.dates)
                FilterSheetActions(canClear: draft.dates.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }
}
