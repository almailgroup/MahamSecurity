import MahamCore
import MahamFeatures
import SwiftUI

/// "Shifting List": the company's shifts, or one site's when opened from the site, searched
/// and filtered by status and site, with the actions the role allows on each card. The
/// bottom bar's "Shifting" for the company's accounts, and a menu row for site supervisors.
struct ShiftingListScreen: View {
    var initialSite: SiteOption? = nil

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: ShiftingListModel?

    var body: some View {
        Group {
            if let model {
                ShiftingListContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.shiftingList))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeShiftingListModel(initialSite: initialSite)
            }
        }
    }
}

/// The filter sheet, opened with a copy of the applied filters.
private struct ShiftingFilterRequest: Identifiable {
    let id = UUID()
    let draft: ShiftingFilterDraft
}

private struct ShiftingListContent: View {
    let model: ShiftingListModel

    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: ShiftingFilterRequest?
    @State private var confirmation: ConfirmationRequest?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canAdd else { return nil }
        return EmptyStateAction(title: localizer(.addShifting), systemImage: "plus", perform: { model.add() })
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
                    ToolbarItem(placement: .topBarTrailing) {
                        ListFilterButton(isApplied: model.isFilterApplied, action: openFilter)
                            .disabled(model.isPreparingFilter)
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canAdd {
                        BottomActionButton(title: localizer(.addShifting), systemImage: "plus") {
                            model.add()
                        }
                    }
                }
                .overlay {
                    if model.busyShiftingID != nil || model.isPreparingFilter {
                        BlockingLoaderView()
                    }
                }
                .mahamConfirmation($confirmation)
                .sheet(item: $filter) { (request: ShiftingFilterRequest) in
                    ShiftingFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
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
            PlanningAccessDenied()
        }
    }

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.noShiftingListFound),
            emptySystemImage: "clock",
            emptyAction: emptyListAction,
            filtering: listFiltering
        ) { (shifting: Shifting) in
            ShiftingCardView(card: model.card(for: shifting)) { (action: ShiftingAction) in
                handle(action, on: shifting)
            }
        }
    }

    private func openFilter() {
        Task {
            let draft: ShiftingFilterDraft = await model.makeFilterDraft()
            filter = ShiftingFilterRequest(draft: draft)
        }
    }

    private func apply(_ draft: ShiftingFilterDraft) {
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

    /// A change of status and a delete ask first; "Edit" opens the form.
    private func handle(_ action: ShiftingAction, on shifting: Shifting) {
        guard let question: EmployeeQuestion = model.question(for: action, on: shifting) else {
            model.edit(shifting)
            return
        }
        confirmation = ConfirmationRequest(
            title: localizer.composed(question.title),
            message: localizer.composed(question.message),
            confirmTitle: localizer(question.confirmTitle),
            isDestructive: question.isDestructive
        ) {
            Task {
                await model.perform(action, on: shifting)
            }
        }
    }
}

/// One shift: its name and status, its hours and its site, then its actions.
private struct ShiftingCardView: View {
    let card: ShiftingCard
    let onAction: (ShiftingAction) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                summary
                if !card.actions.isEmpty {
                    MahamCardActions(items: card.actions.map(item))
                }
            }
        }
    }

    private var summary: some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            MahamSymbolTile("clock.fill")
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                Text(card.name)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .multilineTextAlignment(.leading)
                StatusChip(localizer(card.statusTitle), tone: card.isActive ? .success : .danger)
                SiteLine(text: card.hours, systemImage: "clock")
                    .environment(\.layoutDirection, .leftToRight)
                if let siteName = card.siteName {
                    SiteLine(text: siteName, systemImage: "building.2")
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .combine)
    }

    private func item(_ action: ShiftingAction) -> MahamActionItem {
        switch action {
        case .toggleStatus:
            return MahamActionItem(
                id: action.id,
                title: localizer(card.toggleTitle),
                systemImage: card.isActive ? "pause.circle" : "checkmark.circle",
                isDestructive: card.isActive,
                perform: { onAction(action) }
            )
        case .edit:
            return MahamActionItem(id: action.id, title: localizer(.edit), systemImage: "pencil", perform: { onAction(action) })
        case .delete:
            return MahamActionItem(
                id: action.id,
                title: localizer(.delete),
                systemImage: "trash",
                isDestructive: true,
                perform: { onAction(action) }
            )
        }
    }
}

/// The filters of the shift list: the status, and the site for the company's own
/// accounts. Nothing reaches the list until "Apply".
private struct ShiftingFilterSheet: View {
    let onApply: (ShiftingFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: ShiftingFilterDraft

    @Environment(Localizer.self) private var localizer

    init(draft: ShiftingFilterDraft, onApply: @escaping (ShiftingFilterDraft) -> Void, onClear: @escaping () -> Void) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.shiftingList))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                TaskMenuPicker(
                    localizer(.selectStatus),
                    selection: status,
                    choices: [ActiveStatusFilter.active, ActiveStatusFilter.inactive],
                    allTitle: localizer(.all)
                ) { (option: ActiveStatusFilter) in localizer(option.title) }
                if draft.showsSiteFilter {
                    sitePicker
                }
                FilterSheetActions(canClear: draft.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }

    private var sitePicker: some View {
        LabeledField(localizer(.selectSite)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.selectSite),
                    options: draft.sites.map { (site: EmployeeSiteOption) in OptionChoice(id: site.id, label: site.label) },
                    selectedID: draft.filters.siteID,
                    emptyTitle: localizer(.noSiteAvailable),
                    allowsClearing: true
                ) { (id: String?) in
                    draft.filters.siteID = id
                }
            } label: {
                FieldValueLabel(text: draft.siteTitle, placeholder: localizer(.all))
            }
            .buttonStyle(.plain)
        }
    }

    private var status: Binding<ActiveStatusFilter?> {
        Binding(
            get: { draft.filters.status == .all ? nil : draft.filters.status },
            set: { (chosen: ActiveStatusFilter?) in draft.filters.status = chosen ?? .all }
        )
    }
}
