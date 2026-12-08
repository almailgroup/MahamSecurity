import MahamCore
import MahamFeatures
import SwiftUI

/// "Peer Verification" from the menus and notifications: a guard's checks to answer, or the
/// reviewers' list for the owner, staff and site supervisors.
struct PeerVerificationScreen: View {
    @Environment(SessionStore.self) private var session
    @Environment(Localizer.self) private var localizer

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.peerVerification))
            .navigationBarTitleDisplayMode(.inline)
    }

    @ViewBuilder
    private var content: some View {
        if session.accountType == .guard {
            AssignedPeerVerificationsScreen()
        } else {
            PeerVerificationReviewScreen()
        }
    }
}

// MARK: - Reviewers

private struct PeerVerificationReviewScreen: View {
    @Environment(AppEnvironment.self) private var app
    @State private var model: PeerVerificationListModel?

    var body: some View {
        Group {
            if let model {
                PeerVerificationReviewList(model: model)
            } else {
                LoadingStateView()
            }
        }
        .task {
            if model == nil {
                model = app.makePeerVerificationListModel()
            }
        }
    }
}

/// What the filter sheet is opened with.
private struct PeerVerificationFilterRequest: Identifiable {
    let id = UUID()
    let draft: PeerVerificationFilterDraft
}

private struct PeerVerificationReviewList: View {
    let model: PeerVerificationListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: PeerVerificationFilterRequest?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canAssign else { return nil }
        return EmptyStateAction(title: localizer(.assignPeerVerification), systemImage: "person.badge.plus", perform: { model.add() })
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
            list
                .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
                .autocorrectionDisabled()
                .task(id: searchText) {
                    await model.search(searchText)
                }
                .toolbar {
                    ToolbarItemGroup(placement: .topBarTrailing) {
                        toolbarItems
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canAssign {
                        BottomActionButton(title: localizer(.assignPeerVerification), systemImage: "person.badge.plus", size: .key) {
                            model.add()
                        }
                    }
                }
                .sheet(item: $filter) { (request: PeerVerificationFilterRequest) in
                    PeerVerificationFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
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
                .task {
                    await model.start()
                }
        }
    }

    @ViewBuilder
    private var toolbarItems: some View {
        if model.isFilterApplied {
            MahamToolbarButton(localizer(.clearFilters), systemImage: "xmark.circle") {
                Task {
                    await model.clearFilters()
                }
            }
        }
        ListFilterButton(isApplied: model.isFilterApplied) {
            filter = PeerVerificationFilterRequest(draft: model.makeFilterDraft())
        }
    }

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.noPeerVerificationsFound),
            emptySystemImage: "person.2.badge.gearshape",
            emptyAction: emptyListAction,
            filtering: listFiltering
        ) { (record: PeerVerification) in
            Button {
                model.open(record)
            } label: {
                PeerVerificationCardView(card: model.card(for: record, languageCode: localizer.language.code))
            }
            .buttonStyle(.plain)
            .accessibilityHint(localizer(.viewDetails))
        }
    }

    private func apply(_ draft: PeerVerificationFilterDraft) {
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

/// The status, the site and the days. Nothing reaches the list until "Apply".
private struct PeerVerificationFilterSheet: View {
    let onApply: (PeerVerificationFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: PeerVerificationFilterDraft

    @Environment(Localizer.self) private var localizer

    init(
        draft: PeerVerificationFilterDraft,
        onApply: @escaping (PeerVerificationFilterDraft) -> Void,
        onClear: @escaping () -> Void
    ) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.peerVerification))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                TaskMenuPicker(
                    localizer(.status),
                    selection: $draft.status,
                    choices: PeerVerificationFilterDraft.statuses,
                    allTitle: localizer(.peerVerificationAllStatuses)
                ) { (status: PeerVerificationStatus) in
                    localizer(status.title)
                }
                if draft.showsSiteFilter {
                    sitePicker
                }
                TaskDateRangeFields(dates: $draft.dates)
                FilterSheetActions(canClear: draft.dates.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }

    private var sitePicker: some View {
        LabeledField(localizer(.siteName)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.peerVerificationSelectSite),
                    options: draft.sites.map { (site: SiteOption) in OptionChoice(id: site.id, label: site.label) },
                    selectedID: draft.siteID,
                    emptyTitle: localizer(.noSiteAvailable),
                    allowsClearing: true
                ) { (id: String?) in
                    draft.siteID = id
                }
            } label: {
                FieldValueLabel(text: selectedSiteLabel, placeholder: localizer(.peerVerificationAllSites))
            }
            .buttonStyle(.plain)
        }
    }

    private var selectedSiteLabel: String? {
        guard let id = draft.siteID else { return nil }
        return draft.sites.first { (site: SiteOption) in site.id == id }?.label
    }
}

// MARK: - A guard's checks

private struct AssignedPeerVerificationsScreen: View {
    @Environment(AppEnvironment.self) private var app
    @State private var model: AssignedPeerVerificationsModel?

    var body: some View {
        Group {
            if let model {
                AssignedPeerVerificationsList(model: model)
            } else {
                LoadingStateView()
            }
        }
        .task {
            if model == nil {
                model = app.makeAssignedPeerVerificationsModel()
            }
        }
    }
}

private struct AssignedPeerVerificationsList: View {
    let model: AssignedPeerVerificationsModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        content
            .task {
                await model.loadIfNeeded()
            }
            .onAppear {
                Task {
                    await model.reappeared()
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        switch model.phase {
        case .idle, .loading:
            LoadingStateView()
        case .failed(let summary):
            ErrorStateView(summary, retry: retry)
                .frame(maxHeight: .infinity)
        case .loaded:
            if model.isEmpty {
                ScrollView {
                    EmptyStateView(title: localizer(.noPeerVerificationAssignments), systemImage: "person.2.badge.gearshape")
                        .padding(.top, MahamSpacing.xxxLarge)
                }
                .refreshable {
                    await runDetached { await model.load() }
                }
            } else {
                MahamScreen(spacing: MahamSpacing.medium, onRefresh: { await model.load() }) {
                    ForEach(model.records) { (record: PeerVerification) in
                        Button {
                            model.open(record)
                        } label: {
                            PeerVerificationCardView(card: model.card(for: record, languageCode: localizer.language.code))
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }
    }

    private func retry() {
        Task {
            await model.load()
        }
    }
}

// MARK: - Card

/// One check: the employee, the status with the reason of a failure, the site, the
/// colleagues, who assigned it and the deadline.
struct PeerVerificationCardView: View {
    let card: PeerVerificationCard

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                header
                VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                    if let siteName = card.siteName {
                        InfoRow(localizer(.siteName), value: siteName)
                    }
                    if let colleagues = card.colleagues {
                        InfoRow(localizer(.peerVerificationColleague), value: colleagues)
                    }
                    if let assignedBy = card.assignedBy {
                        InfoRow(localizer(.assignedBy), value: assignedBy)
                    }
                    InfoRow(localizer(.deadline), value: card.deadline)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .contentShape(Rectangle())
        }
    }

    private var header: some View {
        HStack(alignment: .top, spacing: MahamSpacing.small) {
            Text(card.employeeName)
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .frame(maxWidth: .infinity, alignment: .leading)
            if !card.isAssignedToViewer {
                PeerVerificationStatusView(status: card.status, failure: card.failure)
            }
        }
    }
}

/// The status in its colour, with the reason of a failure under it.
struct PeerVerificationStatusView: View {
    let status: PeerVerificationStatus
    let failure: PeerVerificationFailure?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .trailing, spacing: MahamSpacing.xSmall) {
            TaskBadge(text: localizer(status.title), tint: status.tint)
            if let failure {
                Text(localizer(failure.title))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .multilineTextAlignment(.trailing)
            }
        }
    }
}
