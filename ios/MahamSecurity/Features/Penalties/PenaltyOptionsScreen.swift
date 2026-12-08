import MahamCore
import MahamFeatures
import SwiftUI

/// "Penalty Options": the company's reasons for a penalty, each with a title in four
/// languages and an optional preset amount.
struct PenaltyOptionsScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: PenaltyOptionListModel?

    var body: some View {
        Group {
            if let model {
                PenaltyOptionsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.penaltyOptions))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makePenaltyOptionListModel()
            }
        }
    }
}

/// The status filter sheet, opened with the applied status.
private struct PenaltyOptionFilterRequest: Identifiable {
    let id = UUID()
    let status: ActiveStatusFilter
}

private struct PenaltyOptionsContent: View {
    let model: PenaltyOptionListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: PenaltyOptionFilterRequest?
    @State private var confirmation: ConfirmationRequest?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canAdd else { return nil }
        return EmptyStateAction(title: localizer(.addPenaltyOption), systemImage: "plus", perform: { model.add() })
    }

    /// An empty list says when the filter or the search empties it, and offers "Clear".
    private var listFiltering: ListFiltering {
        ListFiltering(isFilterApplied: model.isFilterApplied, searchText: searchText, clear: { clearFiltersAndSearch() })
    }

    private func clearFiltersAndSearch() {
        searchText = ""
        if model.isFilterApplied {
            Task {
                await model.selectStatus(.all)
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
                        ListFilterButton(isApplied: model.isFilterApplied) {
                            filter = PenaltyOptionFilterRequest(status: model.statusFilter)
                        }
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canAdd {
                        BottomActionButton(title: localizer(.addPenaltyOption), systemImage: "plus") {
                            model.add()
                        }
                    }
                }
                .overlay {
                    if model.busyOptionID != nil {
                        BlockingLoaderView()
                    }
                }
                .mahamConfirmation($confirmation)
                .sheet(item: $filter) { (request: PenaltyOptionFilterRequest) in
                    ActiveStatusFilterSheet(subtitle: localizer(.penaltyOptions), applied: request.status) { (chosen: ActiveStatusFilter) in
                        filter = nil
                        Task {
                            await model.selectStatus(chosen)
                        }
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

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.noPenaltyOptionsFound),
            emptyMessage: localizer(.noPenaltyOptionsFoundDesc),
            emptySystemImage: "list.bullet.rectangle",
            emptyAction: emptyListAction,
            filtering: listFiltering
        ) { (option: PenaltyOption) in
            PenaltyOptionCardView(
                card: model.card(for: option, languageCode: localizer.language.code),
                onOpen: { model.open(option) },
                onToggle: { askToToggle(option) },
                onEdit: { model.edit(option) }
            )
        }
    }

    private func askToToggle(_ option: PenaltyOption) {
        let question: ActiveToggleQuestion = model.toggleQuestion(for: option)
        confirmation = ConfirmationRequest(
            title: localizer(question.title),
            message: localizer(question.message),
            confirmTitle: localizer(question.confirmTitle),
            isDestructive: option.isActiveStatus
        ) {
            Task {
                await model.toggle(option)
            }
        }
    }
}

/// One option: its title in the user's language, the preset amount, whether it is active,
/// and its actions.
private struct PenaltyOptionCardView: View {
    let card: PenaltyOptionCard
    let onOpen: () -> Void
    let onToggle: () -> Void
    let onEdit: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                Button(action: onOpen) {
                    summary
                }
                .buttonStyle(.plain)
                TaskActionBar(actions: actions)
            }
        }
    }

    private var summary: some View {
        HStack(spacing: MahamSpacing.medium) {
            MahamSymbolTile("banknote", fill: MahamColor.brand.opacity(0.1), size: 40)
            VStack(alignment: .leading, spacing: 2) {
                Text(card.title)
                    .font(MahamFont.heading)
                    .foregroundStyle(MahamColor.textPrimary)
                Text(localizer(.penaltyOptionAmount) + ": " + card.amountText)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            StatusChip(localizer(card.statusTitle), tone: card.isActive ? .success : .danger)
        }
        .contentShape(Rectangle())
    }

    private var actions: [TaskActionItem] {
        var items: [TaskActionItem] = []
        if card.showsToggle {
            items.append(TaskActionItem(
                id: "toggle",
                title: localizer(card.toggleTitle),
                tint: card.isActive ? .danger : .hex(TaskColors.green),
                perform: onToggle
            ))
        } else {
            items.append(TaskActionItem(id: "view", title: localizer(.viewDetails), tint: .brand, perform: onOpen))
        }
        if card.showsEdit {
            items.append(TaskActionItem(id: "edit", title: localizer(.edit), tint: .brand, perform: onEdit))
        }
        return items
    }
}

/// "All", "Active" or "Inactive", for the lists that can be filtered by status.
struct ActiveStatusFilterSheet: View {
    let subtitle: String
    let onApply: (ActiveStatusFilter) -> Void

    @State private var status: ActiveStatusFilter
    private let canClear: Bool

    @Environment(Localizer.self) private var localizer

    init(subtitle: String, applied: ActiveStatusFilter, onApply: @escaping (ActiveStatusFilter) -> Void) {
        self.subtitle = subtitle
        self.onApply = onApply
        canClear = applied != .all
        _status = State(initialValue: applied)
    }

    var body: some View {
        MahamSheet(localizer(.filter)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(subtitle)
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                LabeledField(localizer(.status)) {
                    MahamSegmentedPicker(localizer(.status), selection: $status, options: ActiveStatusFilter.allCases) { (option: ActiveStatusFilter) in
                        localizer(option.title)
                    }
                }
                FilterSheetActions(
                    canClear: canClear,
                    onApply: { onApply(status) },
                    onClear: { onApply(.all) }
                )
            }
        }
    }
}
