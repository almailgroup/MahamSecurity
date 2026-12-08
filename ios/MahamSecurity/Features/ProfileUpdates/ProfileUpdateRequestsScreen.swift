import MahamCore
import MahamFeatures
import SwiftUI

/// "Profile Update Requests": the employees' requests the signed-in user reviews, with a
/// search and a filter by step, site and days. A row opens the request in full.
struct ProfileUpdateRequestsScreen: View {
    /// Opened from a count: the list starts on the requests that wait for the viewer.
    var opensOnPending = false

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: ProfileUpdateListModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.profileUpdateRequests))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeProfileUpdateListModel(opensOnPending: opensOnPending)
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            ProfileUpdateListContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

/// What the filter sheet is opened with.
private struct ProfileUpdateFilterRequest: Identifiable {
    let id = UUID()
    let draft: ProfileUpdateFilterDraft
}

private struct ProfileUpdateListContent: View {
    let model: ProfileUpdateListModel

    @Environment(AppEnvironment.self) private var app
    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: ProfileUpdateFilterRequest?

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
                .searchable(
                    text: $searchText,
                    placement: .navigationBarDrawer(displayMode: .always),
                    prompt: Text(localizer(.search))
                )
                .autocorrectionDisabled()
                .task(id: searchText) {
                    await model.search(searchText)
                }
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        ListFilterButton(isApplied: model.isFilterApplied) {
                            filter = ProfileUpdateFilterRequest(draft: model.filterDraft())
                        }
                    }
                }
                .sheet(item: $filter) { (request: ProfileUpdateFilterRequest) in
                    ProfileUpdateFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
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
        VStack(spacing: 0) {
            if let status = model.statusFilterTitle {
                AppliedFilterBar(title: localizer(status), clear: clear)
            }
            items
        }
    }

    private var items: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.noRequestsFoundTitle),
            emptyMessage: localizer(.noRequestsFoundDescription),
            emptySystemImage: "person.crop.circle.badge.questionmark",
            filtering: listFiltering
        ) { (entry: ProfileUpdateEntry) in
            ProfileUpdateCardView(
                card: model.card(for: entry),
                imageURL: app.configuration.mediaURL(forPath: model.card(for: entry).imagePath)
            ) {
                model.open(entry)
            }
        }
    }

    private func apply(_ draft: ProfileUpdateFilterDraft) {
        filter = nil
        Task {
            await model.apply(draft.selection)
        }
    }

    private func clear() {
        filter = nil
        Task {
            await model.clearFilters()
        }
    }
}

/// One request: the employee, the site, and how the site's and the company's steps stand.
private struct ProfileUpdateCardView: View {
    let card: ProfileUpdateCard
    let imageURL: URL?
    let onOpen: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button(action: onOpen) {
            MahamCard {
                VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                    HStack(spacing: MahamSpacing.medium) {
                        AvatarView(name: card.name, imageURL: imageURL)
                        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                            Text(card.name)
                                .font(MahamFont.heading)
                                .foregroundStyle(MahamColor.textPrimary)
                                .multilineTextAlignment(.leading)
                            Label(card.siteName, systemImage: "mappin.and.ellipse")
                                .font(MahamFont.caption)
                                .foregroundStyle(MahamColor.textSecondary)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        Image(systemName: "chevron.forward")
                            .font(MahamFont.caption)
                            .foregroundStyle(MahamColor.textSecondary)
                            .accessibilityHidden(true)
                    }
                    ProfileUpdateStatusRow(siteStatus: card.siteStatus, companyStatus: card.companyStatus)
                }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

/// The site's and the company's step, side by side; one above the other when the text is
/// too large.
struct ProfileUpdateStatusRow: View {
    let siteStatus: ProfileUpdateStepStatus
    let companyStatus: ProfileUpdateStepStatus

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .top, spacing: MahamSpacing.small) {
                tiles
            }
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                tiles
            }
        }
    }

    @ViewBuilder
    private var tiles: some View {
        tile(localizer(.siteStatus), status: siteStatus)
        tile(localizer(.companyStatus), status: companyStatus)
    }

    private func tile(_ label: String, status: ProfileUpdateStepStatus) -> some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(label)
                .font(MahamFont.caption.weight(.semibold))
                .foregroundStyle(MahamColor.textSecondary)
            StatusChip(localizer(status.title), tone: Self.tone(of: status))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    static func tone(of status: ProfileUpdateStepStatus) -> StatusTone {
        switch status {
        case .pending: return .pending
        case .approved: return .success
        case .rejected: return .danger
        case .escalated: return .info
        }
    }
}

/// The filter of the request list: the days, the company's step, the site's step and,
/// for the company, a site. Nothing reaches the list until "Apply".
private struct ProfileUpdateFilterSheet: View {
    let onApply: (ProfileUpdateFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: ProfileUpdateFilterDraft

    @Environment(Localizer.self) private var localizer

    init(draft: ProfileUpdateFilterDraft, onApply: @escaping (ProfileUpdateFilterDraft) -> Void, onClear: @escaping () -> Void) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.profileUpdateRequests))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                TaskDateRangeFields(dates: $draft.dates)
                companyStatusPicker
                siteStatusPicker
                if draft.showsSiteFilter {
                    sitePicker
                }
                FilterSheetActions(canClear: draft.dates.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }

    private var companyStatusPicker: some View {
        LabeledField(localizer(.companyStatus)) {
            Menu {
                Button(localizer(.all)) {
                    draft.companyStatus = nil
                }
                ForEach(ProfileUpdateFilterDraft.companyStatuses, id: \.self) { (status: Int) in
                    Button(localizer(ProfileUpdateFilterDraft.companyTitle(status))) {
                        draft.companyStatus = status
                    }
                }
            } label: {
                FieldValueLabel(
                    text: localizer(draft.companyStatus.map(ProfileUpdateFilterDraft.companyTitle) ?? LKey.all),
                    placeholder: localizer(.selectCompanyStatus),
                    systemImage: "chevron.up.chevron.down"
                )
            }
            .buttonStyle(.plain)
        }
    }

    private var siteStatusPicker: some View {
        LabeledField(localizer(.siteStatus)) {
            Menu {
                Button(localizer(.all)) {
                    draft.siteStatus = nil
                }
                ForEach(ProfileUpdateFilterDraft.siteStatuses, id: \.self) { (status: Int) in
                    Button(localizer(ProfileUpdateFilterDraft.siteTitle(status))) {
                        draft.siteStatus = status
                    }
                }
            } label: {
                FieldValueLabel(
                    text: localizer(draft.siteStatus.map(ProfileUpdateFilterDraft.siteTitle) ?? LKey.all),
                    placeholder: localizer(.selectSiteStatus),
                    systemImage: "chevron.up.chevron.down"
                )
            }
            .buttonStyle(.plain)
        }
    }

    private var sitePicker: some View {
        LabeledField(localizer(.site)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.selectSite),
                    options: draft.sites.map { (site: SiteOption) in OptionChoice(id: site.id, label: site.label) },
                    selectedID: draft.site?.id,
                    emptyTitle: localizer(.noSiteAvailable),
                    allowsClearing: true
                ) { (id: String?) in
                    draft.selectSite(draft.sites.first { (site: SiteOption) in site.id == id })
                }
            } label: {
                FieldValueLabel(text: draft.site?.label ?? localizer(.all), placeholder: localizer(.selectSite))
            }
            .buttonStyle(.plain)
        }
    }
}
