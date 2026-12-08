import MahamCore
import MahamFeatures
import SwiftUI

/// "Site List": the company's sites, searched and filtered by status, with the actions the
/// role allows on each card.
struct SiteListScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: SiteListModel?

    var body: some View {
        Group {
            if let model {
                SiteListContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.siteList))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeSiteListModel()
            }
        }
    }
}

/// The status filter sheet, opened with the applied status.
private struct SiteFilterRequest: Identifiable {
    let id = UUID()
    let status: ActiveStatusFilter
}

private struct SiteListContent: View {
    let model: SiteListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: SiteFilterRequest?
    @State private var confirmation: ConfirmationRequest?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canAdd else { return nil }
        return EmptyStateAction(title: localizer(.addSite), systemImage: "plus", perform: { model.add() })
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
                            filter = SiteFilterRequest(status: model.status)
                        }
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canAdd {
                        BottomActionButton(title: localizer(.addSite), systemImage: "plus") {
                            model.add()
                        }
                    }
                }
                .overlay {
                    if model.busySiteID != nil || model.passwordGate.isVerifying {
                        BlockingLoaderView()
                    }
                }
                .mahamConfirmation($confirmation)
                .sheet(item: $filter) { (request: SiteFilterRequest) in
                    ActiveStatusFilterSheet(subtitle: localizer(.siteList), applied: request.status) { (chosen: ActiveStatusFilter) in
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
            emptyTitle: localizer(.noSiteYet),
            emptySystemImage: "building.2",
            emptyAction: emptyListAction,
            filtering: listFiltering
        ) { (site: Site) in
            SiteCardView(
                card: model.card(for: site),
                onOpen: { model.openDetails(site) },
                onAction: { (action: SiteAction) in handle(action, on: site) }
            )
        }
    }

    /// An action that changes something asks first; the others open their screen.
    private func handle(_ action: SiteAction, on site: Site) {
        guard let question: EmployeeQuestion = model.question(for: action, on: site) else {
            model.open(action, for: site)
            return
        }
        confirmation = ConfirmationRequest(
            title: localizer.composed(question.title),
            message: localizer.composed(question.message),
            confirmTitle: localizer(question.confirmTitle),
            isDestructive: question.isDestructive
        ) {
            Task {
                await model.perform(action, on: site)
            }
        }
    }
}

/// One site: its name and status, how to reach it, when it was added and where it is,
/// then the status switch and the other actions, as the Flutter card lays them out.
private struct SiteCardView: View {
    let card: SiteCard
    let onOpen: () -> Void
    let onAction: (SiteAction) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                if card.opensDetails {
                    Button(action: onOpen) {
                        SiteCardSummary(card: card)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityHint(localizer(.siteDetails))
                } else {
                    SiteCardSummary(card: card)
                }
                if card.actions.contains(.toggleStatus) {
                    TaskActionBar(actions: items([.toggleStatus]))
                }
                let others: [SiteAction] = card.actions.filter { (action: SiteAction) in action != .toggleStatus }
                if !others.isEmpty {
                    TaskActionBar(actions: items(others))
                }
            }
        }
    }

    private func items(_ actions: [SiteAction]) -> [TaskActionItem] {
        actions.map { (action: SiteAction) in
            TaskActionItem(
                id: action.id,
                title: localizer(SiteActionText.title(action, card: card)),
                tint: SiteActionText.tint(action, card: card),
                perform: { onAction(action) }
            )
        }
    }
}

private struct SiteCardSummary: View {
    let card: SiteCard

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            HStack(alignment: .top, spacing: MahamSpacing.medium) {
                SiteBadge()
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
            if let addedOn = card.addedOn {
                SiteLine(text: addedOn, systemImage: "clock")
            }
            if let address = card.address {
                SiteLine(text: address, systemImage: "mappin.and.ellipse")
            }
        }
    }
}

/// The round building mark that stands for a site, as the Flutter screens show it.
struct SiteBadge: View {
    var size: CGFloat = 44

    var body: some View {
        MahamSymbolTile("building.2.fill", size: size)
    }
}

/// A line of a site's card or header, with the symbol of what it is.
struct SiteLine: View {
    let text: String
    let systemImage: String

    var body: some View {
        Label {
            Text(text)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textPrimary)
                .multilineTextAlignment(.leading)
                .lineLimit(3)
        } icon: {
            Image(systemName: systemImage)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
        }
    }
}

/// The words and colours of a site card's actions, as the Flutter card has them.
enum SiteActionText {
    nonisolated static func title(_ action: SiteAction, card: SiteCard) -> LKey {
        switch action {
        case .toggleStatus: return card.toggleTitle
        case .edit: return .edit
        case .changePassword: return .changePassword
        case .delete: return .delete
        }
    }

    nonisolated static func tint(_ action: SiteAction, card: SiteCard) -> TaskTint {
        switch action {
        case .toggleStatus: return card.isActive ? .danger : .hex(TaskColors.green)
        case .edit, .changePassword: return .brand
        case .delete: return .danger
        }
    }
}
