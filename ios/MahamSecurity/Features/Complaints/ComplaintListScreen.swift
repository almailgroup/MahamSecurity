import MahamCore
import MahamFeatures
import SwiftUI

/// "Complaint List" from the menus and notifications: a guard's own complaints, or for
/// the owner, company staff and site supervisors the kinds of complaint to choose from.
struct ComplaintsScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: ComplaintCategoriesModel?

    var body: some View {
        Group {
            if let model {
                if model.showsCategories {
                    ComplaintCategoriesContent(model: model)
                        .navigationTitle(localizer(.complaintList))
                        .navigationBarTitleDisplayMode(.inline)
                } else {
                    ComplaintListScreen()
                }
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .task {
            if model == nil {
                model = app.makeComplaintCategoriesModel()
            }
        }
    }
}

private struct ComplaintCategoriesContent: View {
    let model: ComplaintCategoriesModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer

    var body: some View {
        if model.canView {
            MahamScreen {
                Text(localizer(.complaintList))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                    .accessibilityAddTraits(.isHeader)
                MahamCard(padding: MahamSpacing.medium) {
                    rows
                }
            }
            .onAppear {
                Task {
                    await model.appeared()
                }
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var rows: some View {
        VStack(spacing: 0) {
            ForEach(model.categories) { (category: ComplaintCategory) in
                Button {
                    model.open(category)
                } label: {
                    MahamListRow(localizer(category.title), badge: BadgeCount.text(for: category.badge ?? 0))
                }
                .buttonStyle(.plain)
                if category.id != model.categories.last?.id {
                    MahamRowDivider()
                }
            }
        }
    }
}

/// The complaints of one kind, of one site, or a guard's own: search, filter, export,
/// raise, and each complaint's card with the steps the viewer may take.
struct ComplaintListScreen: View {
    var arguments: ComplaintListArguments?
    var initialSite: SiteOption?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: ComplaintListModel?

    var body: some View {
        Group {
            if let model {
                ComplaintListContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.complaintList))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeComplaintListModel(arguments: arguments, initialSite: initialSite)
            }
        }
    }
}

/// What the complaint filter sheet is opened with.
struct ComplaintFilterRequest: Identifiable {
    let id = UUID()
    let draft: ComplaintFilterDraft
}

/// The complaint the approval sheet is open for.
struct ComplaintApprovalRequest: Identifiable {
    let id = UUID()
    let complaint: Complaint
    let isReassignment: Bool
}

private struct ComplaintListContent: View {
    let model: ComplaintListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: ComplaintFilterRequest?
    @State private var approval: ComplaintApprovalRequest?
    @State private var confirmation: ConfirmationRequest?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canAdd else { return nil }
        return EmptyStateAction(title: localizer(.addComplaint), systemImage: "plus", perform: { model.add() })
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
                        ComplaintListToolbar(model: model, onFilter: openFilter)
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canAdd {
                        BottomActionButton(title: localizer(.addComplaint), systemImage: "plus", size: .key) {
                            model.add()
                        }
                    }
                }
                .overlay {
                    if model.busyComplaintID != nil {
                        BlockingLoaderView()
                    }
                }
                .mahamConfirmation($confirmation)
                .sheet(item: $filter) { (request: ComplaintFilterRequest) in
                    ComplaintFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
                }
                .sheet(item: $approval) { (request: ComplaintApprovalRequest) in
                    ComplaintAssignSheet(complaint: request.complaint, isReassignment: request.isReassignment) {
                        Task {
                            await model.approved()
                        }
                    }
                }
                .sheet(item: exportedFile) { (file: ExportedFile) in
                    ShareSheet(items: [file.url])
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
            if model.showsKindTabs {
                CountedTabBar(
                    tabs: model.kindTabs,
                    selection: model.selectedKind,
                    title: { (kind: ComplaintKind) in localizer(kind.complaintTabTitle) },
                    count: { (kind: ComplaintKind) in model.badge(for: kind) },
                    onSelect: { (kind: ComplaintKind) in
                        Task {
                            await model.selectKind(kind)
                        }
                    }
                )
            }
            list
        }
    }

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.noComplaintListFound),
            emptyMessage: localizer(.noComplaintListFoundDesc),
            emptySystemImage: "exclamationmark.bubble",
            emptyAction: emptyListAction,
            filtering: listFiltering
        ) { (complaint: Complaint) in
            ComplaintCardView(
                card: model.card(for: complaint),
                onOpen: { model.open(complaint) },
                onApprove: { approve(complaint) },
                onReply: { model.reply(to: complaint) },
                onEdit: { model.edit(complaint) },
                onDelete: { askToDelete(complaint) }
            )
        }
    }

    private var exportedFile: Binding<ExportedFile?> {
        Binding(
            get: { model.exportedFile },
            set: { (file: ExportedFile?) in model.exportedFile = file }
        )
    }

    private func openFilter() {
        filter = ComplaintFilterRequest(draft: model.makeFilterDraft())
    }

    private func approve(_ complaint: Complaint) {
        approval = ComplaintApprovalRequest(complaint: complaint, isReassignment: model.approvalIsReassignment(complaint))
    }

    private func askToDelete(_ complaint: Complaint) {
        confirmation = ConfirmationRequest(
            title: localizer(.delete),
            message: localizer(.deleteDesc),
            confirmTitle: localizer(.delete),
            isDestructive: true
        ) {
            Task {
                await model.delete(complaint)
            }
        }
    }

    private func apply(_ draft: ComplaintFilterDraft) {
        filter = nil
        Task {
            await model.apply(draft)
        }
    }

    private func clear() {
        filter = nil
        searchText = ""
        Task {
            await model.clearFilters()
        }
    }
}

extension ComplaintKind {
    /// The title of the kind's tab.
    var complaintTabTitle: LKey {
        switch self {
        case .siteManagement: return .siteComplaint
        case .siteSupervisor: return .siteSupervisorComplaint
        case .employee: return .employeeComplaint
        }
    }
}

/// The export and the filter of the complaint list.
private struct ComplaintListToolbar: View {
    let model: ComplaintListModel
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

/// The complaint filters: a range of days, a status and, on the owner's site management
/// list, a site.
private struct ComplaintFilterSheet: View {
    let onApply: (ComplaintFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: ComplaintFilterDraft

    @Environment(Localizer.self) private var localizer

    init(draft: ComplaintFilterDraft, onApply: @escaping (ComplaintFilterDraft) -> Void, onClear: @escaping () -> Void) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.complaintList))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                TaskDateRangeFields(dates: $draft.dates)
                statusPicker
                if draft.showsSiteFilter {
                    sitePicker
                }
                FilterSheetActions(canClear: draft.dates.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }

    private var statusPicker: some View {
        LabeledField(localizer(.selectStatus)) {
            Menu {
                Button(localizer(.all)) {
                    draft.status = nil
                }
                ForEach(draft.statusChoices, id: \.self) { (status: ComplaintStatus) in
                    Button(localizer(status.title)) {
                        draft.status = status
                    }
                }
            } label: {
                FieldValueLabel(
                    text: localizer(draft.status?.title ?? .all),
                    placeholder: localizer(.all),
                    systemImage: "chevron.up.chevron.down"
                )
            }
            .buttonStyle(.plain)
        }
    }

    private var sitePicker: some View {
        LabeledField(localizer(.selectSite)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.selectSite),
                    options: draft.sites.map { (site: SiteOption) in OptionChoice(id: site.id, label: site.label) },
                    selectedID: draft.site?.id,
                    emptyTitle: localizer(.noSiteAvailable),
                    allowsClearing: true
                ) { (id: String?) in
                    draft.selectSite(draft.sites.first { (site: SiteOption) in site.id == id })
                }
            } label: {
                FieldValueLabel(text: draft.site?.label ?? localizer(.all), placeholder: localizer(.selectSite))
            }
            .buttonStyle(.plain)
        }
    }
}
