import MahamCore
import MahamFeatures
import SwiftUI

/// "Support" from the settings menu and notifications: a guard's own tickets, or for the
/// owner, company staff and site supervisors the kinds of ticket to choose from.
struct SupportTicketsScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: SupportTicketCategoriesModel?

    var body: some View {
        Group {
            if let model {
                if model.showsCategories {
                    SupportTicketCategoriesContent(model: model)
                        .navigationTitle(localizer(.support))
                        .navigationBarTitleDisplayMode(.inline)
                } else {
                    SupportTicketListScreen(arguments: nil)
                }
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .task {
            if model == nil {
                model = app.makeSupportTicketCategoriesModel()
            }
        }
    }
}

private struct SupportTicketCategoriesContent: View {
    let model: SupportTicketCategoriesModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamScreen {
            Text(localizer(.support))
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
                .accessibilityAddTraits(.isHeader)
            MahamCard(padding: MahamSpacing.medium) {
                VStack(spacing: 0) {
                    ForEach(model.categories) { (category: SupportTicketCategory) in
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
        .onAppear {
            Task {
                await model.appeared()
            }
        }
    }
}

/// The tickets of one kind, or a guard's own: search, filter, export, raise, and each
/// ticket's card with its approval, history and conversation.
struct SupportTicketListScreen: View {
    let arguments: SupportTicketListArguments?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: SupportTicketListModel?

    var body: some View {
        Group {
            if let model {
                SupportTicketListContent(model: model)
                    .navigationTitle(localizer.composed(model.title))
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeSupportTicketListModel(arguments: arguments)
            }
        }
    }
}

/// What the support filter sheet is opened with.
struct SupportTicketFilterRequest: Identifiable {
    let id = UUID()
    let draft: SupportTicketFilterDraft
}

/// The ticket a sheet is open for.
struct SupportTicketSheetRequest: Identifiable {
    enum Kind {
        case approve
        case history
    }

    let id = UUID()
    let ticket: SupportTicket
    let kind: Kind
}

private struct SupportTicketListContent: View {
    let model: SupportTicketListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: SupportTicketFilterRequest?
    @State private var sheet: SupportTicketSheetRequest?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canCreate else { return nil }
        return EmptyStateAction(title: localizer(.createNewTicket), systemImage: "plus", perform: { model.create() })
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
                        SupportTicketListToolbar(model: model, onFilter: openFilter)
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canCreate {
                        BottomActionButton(title: localizer(.createNewTicket), systemImage: "plus") {
                            model.create()
                        }
                    }
                }
                .sheet(item: $filter) { (request: SupportTicketFilterRequest) in
                    SupportTicketFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
                }
                .sheet(item: $sheet) { (request: SupportTicketSheetRequest) in
                    sheetContent(request)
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

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.noTicketsCreatedYet),
            emptyMessage: model.canCreate ? nil : localizer(.whenSomeoneCreatesANewSupportTicketItWillAppear),
            emptySystemImage: "ticket",
            emptyAction: emptyListAction,
            filtering: listFiltering
        ) { (ticket: SupportTicket) in
            SupportTicketCardView(
                card: model.card(for: ticket),
                onOpen: { model.open(ticket) },
                onApprove: { sheet = SupportTicketSheetRequest(ticket: ticket, kind: .approve) },
                onHistory: { sheet = SupportTicketSheetRequest(ticket: ticket, kind: .history) }
            )
        }
    }

    @ViewBuilder
    private func sheetContent(_ request: SupportTicketSheetRequest) -> some View {
        switch request.kind {
        case .approve:
            SupportTicketAssignSheet(ticket: request.ticket) {
                Task {
                    await model.approved()
                }
            }
        case .history:
            SupportTicketHistorySheet(ticket: request.ticket)
        }
    }

    private var exportedFile: Binding<ExportedFile?> {
        Binding(
            get: { model.exportedFile },
            set: { (file: ExportedFile?) in model.exportedFile = file }
        )
    }

    private func openFilter() {
        filter = SupportTicketFilterRequest(draft: model.makeFilterDraft())
    }

    private func apply(_ draft: SupportTicketFilterDraft) {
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

/// The export and the filter of a ticket list.
private struct SupportTicketListToolbar: View {
    let model: SupportTicketListModel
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

/// The ticket filters: the company's review, for the owner's managed lists, and the
/// status.
private struct SupportTicketFilterSheet: View {
    let onApply: (SupportTicketFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: SupportTicketFilterDraft

    @Environment(Localizer.self) private var localizer

    init(draft: SupportTicketFilterDraft, onApply: @escaping (SupportTicketFilterDraft) -> Void, onClear: @escaping () -> Void) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.supportTicket))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                if draft.showsReviewStatus {
                    reviewPicker
                }
                statusPicker
                FilterSheetActions(canClear: draft.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }

    private var reviewPicker: some View {
        LabeledField(localizer(.reviewStatus)) {
            Menu {
                Button(localizer(.all)) {
                    draft.reviewStatus = nil
                }
                ForEach(SupportTicketReviewStatus.allCases, id: \.self) { (status: SupportTicketReviewStatus) in
                    Button(localizer(status.title)) {
                        draft.reviewStatus = status
                    }
                }
            } label: {
                FieldValueLabel(
                    text: localizer(draft.reviewStatus?.title ?? .all),
                    placeholder: localizer(.all),
                    systemImage: "chevron.up.chevron.down"
                )
            }
            .buttonStyle(.plain)
        }
    }

    private var statusPicker: some View {
        LabeledField(localizer(.selectStatus)) {
            Menu {
                Button(localizer(.all)) {
                    draft.status = nil
                }
                ForEach(SupportTicketStatus.allCases, id: \.self) { (status: SupportTicketStatus) in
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
}
