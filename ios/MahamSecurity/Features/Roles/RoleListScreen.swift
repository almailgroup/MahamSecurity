import MahamCore
import MahamFeatures
import SwiftUI

/// "Role List": the company's roles, searched and filtered by status, each with the
/// actions the viewer's keys allow. Staff never act on the role they hold themselves.
struct RoleListScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: RoleListModel?

    var body: some View {
        Group {
            if let model {
                RoleListContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.roleList))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeRoleListModel()
            }
        }
    }
}

/// The status filter sheet, opened with the applied status.
private struct RoleFilterRequest: Identifiable {
    let id = UUID()
    let status: ActiveStatusFilter
}

private struct RoleListContent: View {
    let model: RoleListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: RoleFilterRequest?
    @State private var confirmation: ConfirmationRequest?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canAdd else { return nil }
        return EmptyStateAction(title: localizer(.addRole), systemImage: "plus", perform: { model.add() })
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
                        ListFilterButton(isApplied: model.isFilterApplied) {
                            filter = RoleFilterRequest(status: model.status)
                        }
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canAdd {
                        BottomActionButton(title: localizer(.addRole), systemImage: "plus") {
                            model.add()
                        }
                    }
                }
                .overlay {
                    if model.busyRoleID != nil {
                        BlockingLoaderView()
                    }
                }
                .mahamConfirmation($confirmation)
                .sheet(item: $filter) { (request: RoleFilterRequest) in
                    ActiveStatusFilterSheet(subtitle: localizer(.roleList), applied: request.status) { (chosen: ActiveStatusFilter) in
                        filter = nil
                        Task {
                            await model.apply(chosen)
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
            emptyTitle: localizer(.noRoleListFound),
            emptySystemImage: "person.badge.key",
            emptyAction: emptyListAction,
            filtering: listFiltering
        ) { (role: CompanyRole) in
            RoleCardView(
                role: role,
                actions: model.actions(for: role),
                onAction: { (action: RoleAction) in handle(action, on: role) }
            )
        }
    }

    /// Edit opens the form; the switch and delete ask first.
    private func handle(_ action: RoleAction, on role: CompanyRole) {
        guard let question: EmployeeQuestion = model.question(for: action, on: role) else {
            model.edit(role)
            return
        }
        confirmation = ConfirmationRequest(
            title: localizer.composed(question.title),
            message: localizer.composed(question.message),
            confirmTitle: localizer(question.confirmTitle),
            isDestructive: question.isDestructive
        ) {
            Task {
                await model.perform(action, on: role)
            }
        }
    }
}

/// One role: its name and status, then the status switch, "Edit" and, set apart,
/// "Delete", as far as the viewer may use them.
private struct RoleCardView: View {
    let role: CompanyRole
    let actions: [RoleAction]
    let onAction: (RoleAction) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                summary
                if actions.contains(.toggleStatus) {
                    TaskActionBar(actions: [item(.toggleStatus)])
                }
                let others: [TaskActionItem] = actions
                    .filter { (action: RoleAction) in action != .toggleStatus }
                    .map { (action: RoleAction) in item(action) }
                if !others.isEmpty {
                    TaskActionBar(actions: others)
                }
            }
        }
    }

    private var summary: some View {
        HStack(alignment: .center, spacing: MahamSpacing.medium) {
            MahamSymbolTile("person.badge.key", tint: MahamColor.brandText, fill: MahamColor.brand.opacity(0.14), size: 48)
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Text(role.roleName ?? "")
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .multilineTextAlignment(.leading)
                StatusChip(localizer(role.isActiveStatus ? LKey.active : LKey.inactive), tone: role.isActiveStatus ? .success : .danger)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .combine)
    }

    private func item(_ action: RoleAction) -> TaskActionItem {
        TaskActionItem(
            id: action.id,
            title: localizer(RoleActionText.title(action, isActive: role.isActiveStatus)),
            tint: RoleActionText.tint(action, isActive: role.isActiveStatus),
            perform: { onAction(action) }
        )
    }
}

/// The words and colours of a role card's actions, as the Flutter card has them.
enum RoleActionText {
    nonisolated static func title(_ action: RoleAction, isActive: Bool) -> LKey {
        switch action {
        case .toggleStatus: return isActive ? .inActive : .active
        case .edit: return .edit
        case .delete: return .delete
        }
    }

    nonisolated static func tint(_ action: RoleAction, isActive: Bool) -> TaskTint {
        switch action {
        case .toggleStatus: return isActive ? .danger : .hex(TaskColors.green)
        case .edit: return .brand
        case .delete: return .danger
        }
    }
}
