import MahamCore
import MahamFeatures
import SwiftUI

/// "Member List": the company's staff accounts, searched and filtered by status, with the
/// actions the viewer's keys allow on each card.
struct StaffListScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: StaffListModel?

    var body: some View {
        Group {
            if let model {
                StaffListContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.supervisorsList))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeStaffListModel()
            }
        }
    }
}

/// The status filter sheet, opened with the applied status.
private struct StaffFilterRequest: Identifiable {
    let id = UUID()
    let status: ActiveStatusFilter
}

private struct StaffListContent: View {
    let model: StaffListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: StaffFilterRequest?
    @State private var confirmation: ConfirmationRequest?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canAdd else { return nil }
        return EmptyStateAction(title: localizer(.addSupervisor), systemImage: "plus", perform: { model.add() })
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
                            filter = StaffFilterRequest(status: model.status)
                        }
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canAdd {
                        BottomActionButton(title: localizer(.addSupervisor), systemImage: "plus") {
                            model.add()
                        }
                    }
                }
                .overlay {
                    if model.busyMemberID != nil || model.passwordGate.isVerifying {
                        BlockingLoaderView()
                    }
                }
                .mahamConfirmation($confirmation)
                .sheet(item: $filter) { (request: StaffFilterRequest) in
                    ActiveStatusFilterSheet(subtitle: localizer(.supervisorsList), applied: request.status) { (chosen: ActiveStatusFilter) in
                        filter = nil
                        Task {
                            await model.apply(chosen)
                        }
                    }
                }
                .accountPasswordGate(model.passwordGate)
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
            emptyTitle: localizer(.noSupervisorListFound),
            emptySystemImage: "person.2",
            emptyAction: emptyListAction,
            filtering: listFiltering
        ) { (member: StaffMember) in
            StaffCardView(
                card: model.card(for: member),
                onAction: { (action: StaffAction) in handle(action, on: member) }
            )
        }
    }

    /// An action that changes something asks first; the others open their screen.
    private func handle(_ action: StaffAction, on member: StaffMember) {
        guard let question: EmployeeQuestion = model.question(for: action, on: member) else {
            model.open(action, for: member)
            return
        }
        confirmation = ConfirmationRequest(
            title: localizer.composed(question.title),
            message: localizer.composed(question.message),
            confirmTitle: localizer(question.confirmTitle),
            isDestructive: question.isDestructive
        ) {
            Task {
                await model.perform(action, on: member)
            }
        }
    }
}

/// One account: picture, name and status, number, email address and role, then the
/// status switch and the other actions two to a row, as the Flutter card has them.
private struct StaffCardView: View {
    let card: StaffCard
    let onAction: (StaffAction) -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                summary
                if card.actions.contains(.toggleStatus) {
                    TaskActionBar(actions: [item(.toggleStatus)])
                }
                ForEach(rows.indices, id: \.self) { (index: Int) in
                    TaskActionBar(actions: rows[index])
                }
            }
        }
    }

    private var summary: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            HStack(alignment: .top, spacing: MahamSpacing.medium) {
                AvatarView(name: card.name, imageURL: app.configuration.mediaURL(forPath: card.imagePath))
                VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                    Text(card.name)
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.textPrimary)
                        .multilineTextAlignment(.leading)
                    StatusChip(localizer(card.statusTitle), tone: card.isActive ? .success : .danger)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            if let mobile = card.mobile {
                SiteLine(text: DirectionalText.leftToRight(mobile), systemImage: "phone")
                    .phoneNumberLayout()
            }
            if let email = card.email {
                SiteLine(text: email, systemImage: "envelope")
            }
            if let roleName = card.roleName {
                SiteLine(text: roleName, systemImage: "person.text.rectangle")
            }
        }
    }

    /// "Edit", "Change Password" and "Delete", two to a row.
    private var rows: [[TaskActionItem]] {
        let items: [TaskActionItem] = card.actions
            .filter { (action: StaffAction) in action != .toggleStatus }
            .map { (action: StaffAction) in item(action) }
        return stride(from: 0, to: items.count, by: 2).map { (start: Int) in
            Array(items[start..<min(start + 2, items.count)])
        }
    }

    private func item(_ action: StaffAction) -> TaskActionItem {
        TaskActionItem(
            id: action.id,
            title: localizer(StaffActionText.title(action, card: card)),
            tint: StaffActionText.tint(action, card: card),
            perform: { onAction(action) }
        )
    }
}

/// The words and colours of a staff card's actions, as the Flutter card has them.
enum StaffActionText {
    nonisolated static func title(_ action: StaffAction, card: StaffCard) -> LKey {
        switch action {
        case .toggleStatus: return card.toggleTitle
        case .edit: return .edit
        case .changePassword: return .changePassword
        case .delete: return .delete
        }
    }

    nonisolated static func tint(_ action: StaffAction, card: StaffCard) -> TaskTint {
        switch action {
        case .toggleStatus: return card.isActive ? .danger : .hex(TaskColors.green)
        case .edit, .changePassword: return .brand
        case .delete: return .danger
        }
    }
}
