import MahamCore
import MahamFeatures
import SwiftUI

/// "Site Supervisor List": the company's site supervisors, searched and filtered by status,
/// with the actions the role allows on each card.
struct SiteSupervisorListScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: SiteSupervisorListModel?

    var body: some View {
        Group {
            if let model {
                SiteSupervisorListContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.siteSupervisorList))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeSiteSupervisorListModel()
            }
        }
    }
}

/// The status filter sheet, opened with the applied status.
private struct SiteSupervisorFilterRequest: Identifiable {
    let id = UUID()
    let status: ActiveStatusFilter
}

private struct SiteSupervisorListContent: View {
    let model: SiteSupervisorListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: SiteSupervisorFilterRequest?
    @State private var confirmation: ConfirmationRequest?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canAdd else { return nil }
        return EmptyStateAction(title: localizer(.addSiteSupervisor), systemImage: "plus", perform: { model.add() })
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
                            filter = SiteSupervisorFilterRequest(status: model.status)
                        }
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canAdd {
                        BottomActionButton(title: localizer(.addSiteSupervisor), systemImage: "plus") {
                            model.add()
                        }
                    }
                }
                .overlay {
                    if model.busySupervisorID != nil || model.passwordGate.isVerifying {
                        BlockingLoaderView()
                    }
                }
                .mahamConfirmation($confirmation)
                .sheet(item: $filter) { (request: SiteSupervisorFilterRequest) in
                    ActiveStatusFilterSheet(subtitle: localizer(.siteSupervisorList), applied: request.status) { (chosen: ActiveStatusFilter) in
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
            emptyTitle: localizer(.noSiteSupervisorListFound),
            emptyMessage: model.canAdd ? localizer(.noSiteSupervisorDesc) : nil,
            emptySystemImage: "person.2",
            emptyAction: emptyListAction,
            filtering: listFiltering
        ) { (supervisor: SiteSupervisor) in
            SiteSupervisorCardView(
                card: model.card(for: supervisor),
                onOpen: { model.openDetails(supervisor) },
                onAction: { (action: SiteSupervisorAction) in handle(action, on: supervisor) }
            )
        }
    }

    /// An action that changes something asks first; the others open their screen.
    private func handle(_ action: SiteSupervisorAction, on supervisor: SiteSupervisor) {
        guard let question: EmployeeQuestion = model.question(for: action, on: supervisor) else {
            model.open(action, for: supervisor)
            return
        }
        confirmation = ConfirmationRequest(
            title: localizer.composed(question.title),
            message: localizer.composed(question.message),
            confirmTitle: localizer(question.confirmTitle),
            isDestructive: question.isDestructive
        ) {
            Task {
                await model.perform(action, on: supervisor)
            }
        }
    }
}

/// One supervisor: picture, name and status, number, how to reach them and their sites,
/// then the status switch and the other actions two to a row, as the Flutter card has them.
private struct SiteSupervisorCardView: View {
    let card: SiteSupervisorCard
    let onOpen: () -> Void
    let onAction: (SiteSupervisorAction) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                SiteSupervisorCardSummary(card: card)
                if card.actions.contains(.toggleStatus) {
                    TaskActionBar(actions: [item(.toggleStatus)])
                }
                ForEach(rows.indices, id: \.self) { (index: Int) in
                    TaskActionBar(actions: rows[index])
                }
            }
        }
    }

    /// "View Details", "Edit", "Change Password" and "Delete", two to a row.
    private var rows: [[TaskActionItem]] {
        var items: [TaskActionItem] = []
        if card.opensDetails {
            items.append(TaskActionItem(id: "viewDetails", title: localizer(.viewDetails), tint: .brand, perform: onOpen))
        }
        items += card.actions
            .filter { (action: SiteSupervisorAction) in action != .toggleStatus }
            .map { (action: SiteSupervisorAction) in item(action) }
        return stride(from: 0, to: items.count, by: 2).map { (start: Int) in
            Array(items[start..<min(start + 2, items.count)])
        }
    }

    private func item(_ action: SiteSupervisorAction) -> TaskActionItem {
        TaskActionItem(
            id: action.id,
            title: localizer(SiteSupervisorActionText.title(action, card: card)),
            tint: SiteSupervisorActionText.tint(action, card: card),
            perform: { onAction(action) }
        )
    }
}

private struct SiteSupervisorCardSummary: View {
    let card: SiteSupervisorCard

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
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
            if let number = card.supervisorNumber {
                SiteLine(text: localizer(.siteSupervisorId) + ": " + number, systemImage: "person.text.rectangle")
            }
            if let mobile = card.mobile {
                SiteLine(text: DirectionalText.leftToRight(mobile), systemImage: "phone")
                    .phoneNumberLayout()
            }
            if let email = card.email {
                SiteLine(text: email, systemImage: "envelope")
            }
            if let sites = card.sites {
                SiteLine(text: sites, systemImage: "building.2")
            }
        }
    }
}

/// The words and colours of a supervisor card's actions, as the Flutter card has them.
enum SiteSupervisorActionText {
    nonisolated static func title(_ action: SiteSupervisorAction, card: SiteSupervisorCard) -> LKey {
        switch action {
        case .toggleStatus: return card.toggleTitle
        case .edit: return .edit
        case .changePassword: return .changePassword
        case .delete: return .delete
        }
    }

    nonisolated static func tint(_ action: SiteSupervisorAction, card: SiteSupervisorCard) -> TaskTint {
        switch action {
        case .toggleStatus: return card.isActive ? .danger : .hex(TaskColors.green)
        case .edit, .changePassword: return .brand
        case .delete: return .danger
        }
    }
}
