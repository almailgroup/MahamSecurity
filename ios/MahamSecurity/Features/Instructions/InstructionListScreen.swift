import MahamCore
import MahamFeatures
import SwiftUI

/// "Instruction": the standing instructions of the company's sites, searched and filtered
/// by site. The bottom bar's "Instruction" for the company's accounts, and a menu row for
/// site supervisors, who read their sites' instructions.
struct InstructionListScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: InstructionListModel?

    var body: some View {
        Group {
            if let model {
                InstructionListContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.instruction))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeInstructionListModel()
            }
        }
    }
}

/// The site filter sheet, opened with the applied site.
private struct InstructionFilterRequest: Identifiable {
    let id = UUID()
    let draft: InstructionFilterDraft
}

private struct InstructionListContent: View {
    let model: InstructionListModel

    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: InstructionFilterRequest?
    @State private var confirmation: ConfirmationRequest?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canAdd else { return nil }
        return EmptyStateAction(title: localizer(.addInstruction), systemImage: "plus", perform: { model.add() })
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
                        if model.showsFilter {
                            ListFilterButton(isApplied: model.isFilterApplied, action: openFilter)
                                .disabled(model.isPreparingFilter)
                        }
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canAdd {
                        BottomActionButton(title: localizer(.addInstruction), systemImage: "plus") {
                            model.add()
                        }
                    }
                }
                .overlay {
                    if model.busyInstructionID != nil || model.isPreparingFilter {
                        BlockingLoaderView()
                    }
                }
                .mahamConfirmation($confirmation)
                .sheet(item: $filter) { (request: InstructionFilterRequest) in
                    InstructionFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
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
            emptyTitle: localizer(.noInstructionText),
            emptySystemImage: "doc.text",
            emptyAction: emptyListAction,
            filtering: listFiltering
        ) { (instruction: Instruction) in
            InstructionCardView(card: model.card(for: instruction)) { (action: InstructionAction) in
                handle(action, on: instruction)
            }
        }
    }

    private func openFilter() {
        Task {
            let draft: InstructionFilterDraft = await model.makeFilterDraft()
            filter = InstructionFilterRequest(draft: draft)
        }
    }

    private func apply(_ draft: InstructionFilterDraft) {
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

    /// "Edit" opens the form; "Delete" asks first.
    private func handle(_ action: InstructionAction, on instruction: Instruction) {
        switch action {
        case .edit:
            model.edit(instruction)
        case .delete:
            let question: EmployeeQuestion = model.deleteQuestion()
            confirmation = ConfirmationRequest(
                title: localizer.composed(question.title),
                message: localizer.composed(question.message),
                confirmTitle: localizer(question.confirmTitle),
                isDestructive: question.isDestructive
            ) {
                Task {
                    await model.delete(instruction)
                }
            }
        }
    }
}

/// One instruction: its title and text, the site with its contacts, then its actions.
private struct InstructionCardView: View {
    let card: InstructionCard
    let onAction: (InstructionAction) -> Void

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
            MahamSymbolTile("doc.text.fill")
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                Text(card.title)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .multilineTextAlignment(.leading)
                if let text = card.text {
                    RichTextView(document: text, lineLimit: 6)
                }
                if let siteName = card.siteName {
                    SiteLine(text: siteName, systemImage: "building.2")
                }
                if let mobile = card.siteMobile {
                    SiteLine(text: mobile, systemImage: "phone")
                        .phoneNumberLayout()
                }
                if let email = card.siteEmail {
                    SiteLine(text: email, systemImage: "envelope")
                }
                if let address = card.siteAddress {
                    SiteLine(text: address, systemImage: "mappin.and.ellipse")
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private func item(_ action: InstructionAction) -> MahamActionItem {
        switch action {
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

/// The site filter of the instruction list. Nothing reaches the list until "Apply".
private struct InstructionFilterSheet: View {
    let onApply: (InstructionFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: InstructionFilterDraft

    @Environment(Localizer.self) private var localizer

    init(draft: InstructionFilterDraft, onApply: @escaping (InstructionFilterDraft) -> Void, onClear: @escaping () -> Void) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.instructionList))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                LabeledField(localizer(.selectSite)) {
                    NavigationLink {
                        OptionListScreen(
                            title: localizer(.selectSite),
                            options: draft.sites.map { (site: EmployeeSiteOption) in OptionChoice(id: site.id, label: site.label) },
                            selectedID: draft.siteID,
                            emptyTitle: localizer(.noSiteAvailable),
                            allowsClearing: true
                        ) { (id: String?) in
                            draft.siteID = id
                        }
                    } label: {
                        FieldValueLabel(text: draft.siteTitle, placeholder: localizer(.all))
                    }
                    .buttonStyle(.plain)
                }
                FilterSheetActions(canClear: draft.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }
}
