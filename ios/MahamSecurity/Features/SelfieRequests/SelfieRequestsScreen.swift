import MahamCore
import MahamFeatures
import SwiftUI

/// "Selfie Request": requested selfies in four tabs, with search, the site and date filter,
/// the export, and sending a reminder by hand. Reviewers approve or reject on the Missed tab
/// and the company revokes a final action on the Resolved tab.
struct SelfieRequestsScreen: View {
    /// Opened from a count: the missed selfies without the filters used last.
    var opensOnPending = false

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: SelfieRequestListModel?

    var body: some View {
        Group {
            if let model {
                SelfieRequestList(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.missedSelfieActions))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeSelfieRequestListModel(opensOnPending: opensOnPending)
            }
        }
    }
}

/// What the filter sheet is opened with.
private struct SelfieRequestFilterRequest: Identifiable {
    let id = UUID()
    let draft: SelfieRequestFilterDraft
}

/// Which request an approve or a reject sheet is opened for.
private struct SelfieReviewRequest: Identifiable {
    let id = UUID()
    let request: SelfieRequest
    let decision: SelfieReviewDecision
}

/// Which request the revoke sheet is opened for.
struct SelfieRevokeRequest: Identifiable {
    let id = UUID()
    let request: SelfieRequest
}

private struct SelfieRequestList: View {
    let model: SelfieRequestListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: SelfieRequestFilterRequest?
    @State private var review: SelfieReviewRequest?
    @State private var revoke: SelfieRevokeRequest?
    @State private var showsSend: Bool = false
    @State private var photo: AttachmentRequest?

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
                        toolbarItems
                    }
                }
                .modifier(SelfieRequestListSheets(
                    model: model,
                    filter: $filter,
                    review: $review,
                    revoke: $revoke,
                    showsSend: $showsSend,
                    photo: $photo
                ))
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
            LeaveTabBar(items: tabs, selection: listType)
            PaginatedListView(
                model.list,
                emptyTitle: localizer(.noRecordFound),
                emptyMessage: localizer(.noMissedSelfieActionsAvailable),
                emptySystemImage: "camera.badge.ellipsis",
                filtering: listFiltering
            ) { (request: SelfieRequest) in
                SelfieRequestCardView(
                    card: model.card(for: request, languageCode: localizer.language.code),
                    onOpen: { model.open(request) },
                    onApprove: { review = SelfieReviewRequest(request: request, decision: .accepted) },
                    onReject: { review = SelfieReviewRequest(request: request, decision: .rejected) },
                    onRevoke: { revoke = SelfieRevokeRequest(request: request) },
                    onPhoto: { (attachment: TaskAttachment) in photo = AttachmentRequest(attachment: attachment) }
                )
            }
        }
    }

    @ViewBuilder
    private var toolbarItems: some View {
        if model.canSend {
            MahamToolbarButton(localizer(.selfieReminderSend), systemImage: "camera.badge.ellipsis") {
                showsSend = true
            }
        }
        if model.canExport {
            TaskExportMenu(isExporting: model.isExporting) { (format: AttendanceExportFormat) in
                Task {
                    await model.export(format)
                }
            }
        }
        ListFilterButton(isApplied: model.isFilterApplied) {
            Task {
                filter = SelfieRequestFilterRequest(draft: await model.makeFilterDraft())
            }
        }
    }

    private var tabs: [LeaveTabItem<SelfieRequestListType>] {
        SelfieRequestListType.allCases.map { (type: SelfieRequestListType) in
            LeaveTabItem(tab: type, title: localizer(type.title), count: nil)
        }
    }

    private var listType: Binding<SelfieRequestListType> {
        Binding(
            get: { model.listType },
            set: { (chosen: SelfieRequestListType) in
                Task {
                    await model.select(chosen)
                }
            }
        )
    }
}

/// The sheets of the list, kept apart so the list's body stays small.
private struct SelfieRequestListSheets: ViewModifier {
    let model: SelfieRequestListModel
    @Binding var filter: SelfieRequestFilterRequest?
    @Binding var review: SelfieReviewRequest?
    @Binding var revoke: SelfieRevokeRequest?
    @Binding var showsSend: Bool
    @Binding var photo: AttachmentRequest?

    @Environment(AppEnvironment.self) private var app

    func body(content: Content) -> some View {
        content
            .sheet(item: $filter) { (request: SelfieRequestFilterRequest) in
                SelfieRequestFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
            }
            .sheet(item: $review) { (request: SelfieReviewRequest) in
                SelfieReviewSheet(model: app.makeSelfieReviewModel(request: request.request, decision: request.decision)) {
                    review = nil
                    changed()
                }
            }
            .sheet(item: $revoke) { (request: SelfieRevokeRequest) in
                PenaltyRevokeSheet(model: app.makeSelfieRevokeModel(request: request.request)) {
                    revoke = nil
                    changed()
                }
            }
            .sheet(isPresented: $showsSend) {
                SendSelfieReminderSheet(model: app.makeSendSelfieReminderModel()) {
                    showsSend = false
                    Task {
                        await model.reminderSent()
                    }
                }
            }
            .fullScreenCover(item: $photo) { (request: AttachmentRequest) in
                AttachmentViewer(attachment: request.attachment)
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

    private func changed() {
        Task {
            await model.changed()
        }
    }

    private func apply(_ draft: SelfieRequestFilterDraft) {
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

/// The site and the days. Nothing reaches the list until "Apply".
private struct SelfieRequestFilterSheet: View {
    let onApply: (SelfieRequestFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: SelfieRequestFilterDraft

    @Environment(Localizer.self) private var localizer

    init(draft: SelfieRequestFilterDraft, onApply: @escaping (SelfieRequestFilterDraft) -> Void, onClear: @escaping () -> Void) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.missedSelfieActions) + " " + localizer(.filter))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                if draft.showsSiteFilter {
                    sitePicker
                }
                TaskDateRangeFields(dates: $draft.dates)
                FilterSheetActions(canClear: draft.dates.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }

    private var sitePicker: some View {
        LabeledField(localizer(.site)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.selectSite),
                    options: draft.sites.map { (site: SiteOption) in OptionChoice(id: site.id, label: site.label) },
                    selectedID: draft.siteID,
                    emptyTitle: localizer(.noSiteAvailable),
                    allowsClearing: true
                ) { (id: String?) in
                    draft.siteID = id
                }
            } label: {
                FieldValueLabel(text: selectedSiteLabel, placeholder: localizer(.all))
            }
            .buttonStyle(.plain)
        }
    }

    private var selectedSiteLabel: String? {
        guard let id = draft.siteID else { return nil }
        return draft.sites.first { (site: SiteOption) in site.id == id }?.label
    }
}
