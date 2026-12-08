import MahamCore
import MahamFeatures
import SwiftUI

/// "Employee Availability": who is free or soon free, employees and site supervisors
/// apart, and the active sites without an employee today or without a site supervisor.
struct EmployeeAvailabilityScreen: View {
    let initialTab: AvailabilityTab

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: EmployeeAvailabilityModel?

    var body: some View {
        Group {
            if let model {
                EmployeeAvailabilityContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.employeeAvailability))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeEmployeeAvailabilityModel(initialTab: initialTab)
            }
        }
    }
}

/// The availability filter sheet, opened with the applied window.
private struct AvailabilityFilterRequest: Identifiable {
    let id = UUID()
    let window: AvailabilityWindow
}

private struct EmployeeAvailabilityContent: View {
    let model: EmployeeAvailabilityModel

    @Environment(Localizer.self) private var localizer
    @Environment(NavigationState.self) private var navigation
    @State private var searchText: String = ""
    @State private var filter: AvailabilityFilterRequest?

    /// An empty list says when the filter or the search empties it, and offers "Clear".
    private var listFiltering: ListFiltering {
        ListFiltering(isFilterApplied: model.showsFilter && model.isFilterApplied, searchText: searchText, clear: { clearFiltersAndSearch() })
    }

    private func clearFiltersAndSearch() {
        searchText = ""
        if model.showsFilter && model.isFilterApplied {
            Task {
                await model.applyWindow(.all)
            }
        }
    }

    var body: some View {
        if model.canView {
            VStack(spacing: 0) {
                CountedTabBar(
                    tabs: AvailabilityTab.allCases,
                    selection: model.tab,
                    title: { (tab: AvailabilityTab) in localizer(tab.title) },
                    count: { (_: AvailabilityTab) in nil },
                    onSelect: select
                )
                list
            }
            .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
            .autocorrectionDisabled()
            .task(id: searchText) {
                await model.search(searchText)
            }
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    if model.showsFilter {
                        ListFilterButton(isApplied: model.isFilterApplied) {
                            filter = AvailabilityFilterRequest(window: model.window)
                        }
                    }
                }
            }
            .sheet(item: $filter) { (request: AvailabilityFilterRequest) in
                AvailabilityFilterSheet(applied: request.window) { (window: AvailabilityWindow) in
                    filter = nil
                    Task {
                        await model.applyWindow(window)
                    }
                }
            }
            .task {
                await model.start()
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    /// Another tab starts with an empty search, as the Flutter screen does.
    private func select(_ tab: AvailabilityTab) {
        searchText = ""
        Task {
            await model.selectTab(tab)
        }
    }

    @ViewBuilder
    private var list: some View {
        switch model.tab {
        case .employees, .siteSupervisors:
            PaginatedListView(
                model.people,
                emptyTitle: localizer(model.emptyTitle),
                emptySystemImage: "person.2",
                filtering: listFiltering
            ) { (row: AvailabilityRow) in
                AvailabilityCardView(card: model.card(for: row, languageCode: localizer.language.code))
            }
        case .sitesWithoutEmployee:
            siteList(model.sitesWithoutEmployee)
        case .sitesWithoutSupervisor:
            siteList(model.sitesWithoutSupervisor)
        }
    }

    private func hasFailed(_ sites: PagedList<UnstaffedSite>) -> Bool {
        if case .failed = sites.phase {
            return true
        }
        return false
    }

    /// The site tabs say in words of their own when their list could not be read.
    @ViewBuilder
    private func siteList(_ sites: PagedList<UnstaffedSite>) -> some View {
        if hasFailed(sites), let failure = model.failureTitle {
            EmptyStateView(
                title: localizer(failure),
                systemImage: "exclamationmark.triangle",
                action: EmptyStateAction(title: localizer(.retry), systemImage: nil, perform: {
                    Task {
                        await sites.reload()
                    }
                })
            )
            .frame(maxHeight: .infinity)
        } else {
            PaginatedListView(
                sites,
                emptyTitle: localizer(model.emptyTitle),
                emptySystemImage: "building.2",
                filtering: listFiltering
            ) { (site: UnstaffedSite) in
                UnstaffedSiteCardView(site: site, badge: localizer(model.siteBadge))
            }
        }
    }
}

/// One person: the name, how soon they are free, the free days before their next
/// schedule, and the schedule they are on.
private struct AvailabilityCardView: View {
    let card: AvailabilityCard

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                HStack(alignment: .top, spacing: MahamSpacing.medium) {
                    MahamSymbolTile("person.fill")
                    VStack(alignment: .leading, spacing: MahamSpacing.small) {
                        Text(card.name)
                            .font(MahamFont.bodyStrong)
                            .foregroundStyle(MahamColor.textPrimary)
                            .multilineTextAlignment(.leading)
                        StatusChip(localizer.composed(card.badge), tone: card.isFree ? .success : .pending)
                        if let gapNote = localizer.text(card.gapNote) {
                            StatusChip(gapNote, tone: .pending, systemImage: "calendar.badge.exclamationmark")
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                if let siteName = card.siteName {
                    SiteLine(text: siteName, systemImage: "building.2")
                }
                if let period = card.period {
                    SiteLine(text: localizer.composed(period), systemImage: "calendar")
                }
            }
        }
        .accessibilityElement(children: .combine)
    }
}

/// One site that lacks an employee or a site supervisor.
private struct UnstaffedSiteCardView: View {
    let site: UnstaffedSite
    let badge: String

    var body: some View {
        MahamCard {
            HStack(alignment: .top, spacing: MahamSpacing.medium) {
                SiteBadge()
                VStack(alignment: .leading, spacing: MahamSpacing.small) {
                    Text(site.name ?? "")
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.textPrimary)
                        .multilineTextAlignment(.leading)
                    if let email = site.email, !email.isEmpty {
                        SiteLine(text: email, systemImage: "envelope")
                    }
                    StatusChip(badge, tone: .danger)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

/// "Availability": everyone, the free, or those whose schedule ends within some days.
private struct AvailabilityFilterSheet: View {
    let onApply: (AvailabilityWindow) -> Void

    @State private var window: AvailabilityWindow
    private let canClear: Bool

    @Environment(Localizer.self) private var localizer

    init(applied: AvailabilityWindow, onApply: @escaping (AvailabilityWindow) -> Void) {
        self.onApply = onApply
        canClear = applied != .all
        _window = State(initialValue: applied)
    }

    var body: some View {
        MahamSheet(localizer(.filter)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.availability))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                TaskMenuPicker(
                    localizer(.selectAvailability),
                    selection: selection,
                    choices: AvailabilityWindow.allCases.filter { (option: AvailabilityWindow) in option != .all },
                    allTitle: localizer(.all)
                ) { (option: AvailabilityWindow) in localizer(option.title) }
                FilterSheetActions(canClear: canClear, onApply: { onApply(window) }, onClear: { onApply(.all) })
            }
        }
    }

    private var selection: Binding<AvailabilityWindow?> {
        Binding(
            get: { window == .all ? nil : window },
            set: { (chosen: AvailabilityWindow?) in window = chosen ?? .all }
        )
    }
}
