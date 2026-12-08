import MahamCore
import MahamFeatures
import SwiftUI

/// "Task Penalties": the decisions about days that were not done, by workforce, with a
/// search, a filter and, for reviewers, the revoke of an applied penalty.
struct TaskPenaltiesScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: TaskPenaltiesModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.taskPenalties))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeTaskPenaltiesModel()
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            TaskPenaltiesContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

/// What the task penalty filter sheet is opened with.
private struct TaskPenaltyFilterRequest: Identifiable {
    let id = UUID()
    let draft: TaskPenaltyFilterDraft
}

private struct TaskPenaltiesContent: View {
    let model: TaskPenaltiesModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: TaskPenaltyFilterRequest?
    @State private var revoke: TaskPenaltyRevokeRequest?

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
                .task {
                    await model.start()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var list: some View {
        VStack(spacing: 0) {
            workforcePicker
            PaginatedListView(
                model.list,
                emptyTitle: localizer(.noTaskPenaltiesFound),
                emptySystemImage: "exclamationmark.triangle",
                filtering: listFiltering
            ) { (entry: TaskPenaltyEntry) in
                TaskPenaltyCardView(
                    card: model.card(for: entry),
                    onOpen: { model.open(entry) },
                    onRevoke: { revoke = TaskPenaltyRevokeRequest(id: entry.id) }
                )
            }
        }
        .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
        .autocorrectionDisabled()
        .task(id: searchText) {
            await model.search(searchText)
        }
        .toolbar {
            ToolbarItemGroup(placement: .topBarTrailing) {
                if model.isFilterApplied {
                    Button(localizer(.clearFilters)) {
                        Task {
                            await model.clearFilters()
                        }
                    }
                }
                ListFilterButton(isApplied: model.isFilterApplied) {
                    filter = TaskPenaltyFilterRequest(draft: model.makeFilterDraft())
                }
            }
        }
        .overlay {
            if model.busyID != nil {
                BlockingLoaderView()
            }
        }
        .sheet(item: $filter) { (request: TaskPenaltyFilterRequest) in
            TaskPenaltyFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
        }
        .sheet(item: $revoke) { (request: TaskPenaltyRevokeRequest) in
            TaskPenaltyRevokeSheet { (reason: String) in
                revokePenalty(id: request.id, reason: reason)
            }
        }
    }

    private var workforcePicker: some View {
        MahamSegmentedPicker(localizer(.taskPenalties), selection: workforce, options: [Workforce.employees, Workforce.siteSupervisors]) { (option: Workforce) in
            option == Workforce.employees ? localizer(.employees) : localizer(.siteSupervisors)
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.vertical, MahamSpacing.small)
    }

    private var workforce: Binding<Workforce> {
        Binding(
            get: { model.workforce },
            set: { (chosen: Workforce) in
                Task {
                    await model.selectWorkforce(chosen)
                }
            }
        )
    }

    private func revokePenalty(id: String, reason: String) {
        revoke = nil
        guard let entry = model.list.items.first(where: { (item: TaskPenaltyEntry) in item.id == id }) else { return }
        Task {
            await model.revoke(entry, reason: reason)
        }
    }

    private func apply(_ draft: TaskPenaltyFilterDraft) {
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

/// One decision: the person, the task, the decision, amount and comments, and "Revoke".
/// The payroll month's penalty list shows the same card.
struct TaskPenaltyCardView: View {
    let card: TaskPenaltyCard
    let onOpen: () -> Void
    let onRevoke: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Button(action: onOpen) {
                details
            }
            .buttonStyle(.plain)
            if card.canRevoke {
                TaskActionBar(actions: [
                    TaskActionItem(id: "revoke", title: localizer(.revoke).uppercased(), tint: .danger, perform: onRevoke),
                ])
            }
        }
    }

    private var details: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                HStack(alignment: .top, spacing: MahamSpacing.medium) {
                    AvatarView(name: card.personName, size: MahamSize.avatarSmall)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(card.personName)
                            .font(MahamFont.bodyStrong)
                            .foregroundStyle(MahamColor.textPrimary)
                        Text(card.taskTitle)
                            .font(MahamFont.caption)
                            .foregroundStyle(MahamColor.textSecondary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    TaskBadge(text: localizer(card.decisionTitle), tint: card.decisionTint)
                }
                MahamRowDivider()
                InfoRow(localizer(.penaltyAmountLabel), value: card.amountText)
                InfoRow(localizer(.decidedByLabel), value: card.decidedBy)
                if let comments = card.comments {
                    InfoRow(localizer(.commentsLabel), value: comments)
                }
                InfoRow(localizer(.tasksTitle), value: card.taskDayText)
                if let decidedAt = card.decidedAtText {
                    Text(decidedAt)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
            }
        }
    }
}

/// The filter of the task penalties: the decision and the days it was taken.
private struct TaskPenaltyFilterSheet: View {
    let onApply: (TaskPenaltyFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: TaskPenaltyFilterDraft

    @Environment(Localizer.self) private var localizer

    init(draft: TaskPenaltyFilterDraft, onApply: @escaping (TaskPenaltyFilterDraft) -> Void, onClear: @escaping () -> Void) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.penalties) + " " + localizer(.filter))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                TaskMenuPicker(
                    localizer(.status),
                    selection: $draft.decision,
                    choices: TaskPenaltyFilters.decisions,
                    allTitle: localizer(.all)
                ) { (decision: TaskPenaltyDecision) in localizer(decision.title) }
                TaskDateRangeFields(dates: $draft.dates)
                FilterSheetActions(canClear: draft.dates.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }
}

/// The reason of a revoke, which must contain a Latin letter.
struct TaskPenaltyRevokeSheet: View {
    let onSubmit: (String) -> Void

    @State private var draft: TaskPenaltyRevokeDraft = TaskPenaltyRevokeDraft()

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(.revokePenalty)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.revokePenaltyConfirm))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                MahamTextArea(
                    localizer(.revokeReason),
                    text: $draft.reason,
                    prompt: localizer(.enterRevokeReason),
                    error: localizer.text(draft.reasonError),
                    isRequired: true
                )
                .formField(TaskPenaltyRevokeDraft.Field.reason)
                VStack(spacing: MahamSpacing.betweenButtons) {
                    MahamButton(localizer(.revoke), systemImage: "arrow.uturn.backward", size: .key, role: .destructive, action: submit)
                    MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                        dismiss()
                    }
                }
            }
            .formCheckFeedback(draft.check)
        }
    }

    private func submit() {
        guard let reason = draft.validate() else { return }
        onSubmit(reason)
    }
}
