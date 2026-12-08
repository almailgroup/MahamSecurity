import MahamCore
import MahamFeatures
import SwiftUI

/// "Delivery" from the menus, Home and notifications: the deliveries of the sites the user
/// may see. A guard reports a parcel that arrived from here.
struct DeliveryListScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: DeliveryListModel?

    var body: some View {
        Group {
            if let model {
                DeliveryListContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.deliveryTitle))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeDeliveryListModel()
            }
        }
    }
}

/// What the delivery filter sheet is opened with.
private struct DeliveryFilterRequest: Identifiable {
    let id = UUID()
    let draft: DeliveryFilterDraft
}

/// The proof sheet of a walk-in report.
private struct DeliveryReportRequest: Identifiable {
    let id = UUID()
}

private struct DeliveryListContent: View {
    let model: DeliveryListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @Environment(MessageCenter.self) private var messages
    @State private var searchText: String = ""
    @State private var filter: DeliveryFilterRequest?
    @State private var report: DeliveryReportRequest?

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
                        filterButton
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    if model.canReport {
                        MahamButton(localizer(.deliveryReport), systemImage: "shippingbox", size: .key) {
                            report = DeliveryReportRequest()
                        }
                        .padding(.horizontal, MahamSpacing.normal)
                        .padding(.vertical, MahamSpacing.small)
                        .frame(maxWidth: MahamSize.readableWidth)
                    }
                }
                .sheet(item: $filter) { (request: DeliveryFilterRequest) in
                    DeliveryFilterSheet(draft: request.draft, onApply: apply, onClear: clear)
                }
                .sheet(item: $report) { (_: DeliveryReportRequest) in
                    DeliveryProofSheet(purpose: .report) { (_: Delivery) in
                        report = nil
                        messages.showSuccess(.key(.deliverySaved))
                        Task {
                            await model.reported()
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

    @ViewBuilder
    private var filterButton: some View {
        if model.isPreparingFilter {
            ProgressView()
                .accessibilityLabel(localizer(.loading))
        } else {
            ListFilterButton(isApplied: model.isFilterApplied) {
                openFilter()
            }
        }
    }

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.deliveryEmptyTitle),
            emptyMessage: localizer(.deliveryEmptyDesc),
            emptySystemImage: "shippingbox",
            filtering: listFiltering
        ) { (delivery: Delivery) in
            DeliveryCardView(card: model.card(for: delivery, languageCode: localizer.language.code)) {
                model.open(delivery)
            }
        }
    }

    private func openFilter() {
        let languageCode: String = localizer.language.code
        Task {
            let draft: DeliveryFilterDraft = await model.makeFilterDraft(languageCode: languageCode)
            filter = DeliveryFilterRequest(draft: draft)
        }
    }

    private func apply(_ draft: DeliveryFilterDraft) {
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

/// One delivery on the list: its type and status, where it came from, the comment, when,
/// the site and the guard.
private struct DeliveryCardView: View {
    let card: DeliveryCard
    let onOpen: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button(action: onOpen) {
            MahamCard {
                VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                    HStack(alignment: .top, spacing: MahamSpacing.small) {
                        Text(card.typeTitle ?? localizer(.deliveryTitle))
                            .font(MahamFont.bodyStrong)
                            .foregroundStyle(MahamColor.textPrimary)
                            .frame(maxWidth: .infinity, alignment: .leading)
                        TaskBadge(text: localizer(card.statusTitle), tint: card.statusTint)
                    }
                    Text(localizer(card.originTitle))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                    if let comment = card.comment {
                        Text(comment)
                            .font(MahamFont.body)
                            .foregroundStyle(MahamColor.textPrimary)
                            .lineLimit(2)
                    }
                    DeliveryCardFooter(card: card)
                }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(!card.canOpen)
        .accessibilityHint(card.canOpen ? localizer(.deliveryDetails) : "")
    }
}

private struct DeliveryCardFooter: View {
    let card: DeliveryCard

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            if let when = card.when {
                Text(when)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            if let site = card.siteName {
                Text(localizer(.deliverySite) + ": " + site)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            if let guardName = card.guardName {
                Text(localizer(.deliveryGuard) + ": " + guardName)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
        }
    }
}

/// The delivery filters: the site where sites are chosen, the type, the status and a range
/// of days. Nothing reaches the list until "Apply".
private struct DeliveryFilterSheet: View {
    let onApply: (DeliveryFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: DeliveryFilterDraft

    @Environment(Localizer.self) private var localizer

    init(draft: DeliveryFilterDraft, onApply: @escaping (DeliveryFilterDraft) -> Void, onClear: @escaping () -> Void) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.deliveryTitle))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                if draft.showsSiteFilter {
                    sitePicker
                }
                typePicker
                TaskMenuPicker(
                    localizer(.deliveryStatus),
                    selection: $draft.status,
                    choices: DeliveryFilterDraft.statuses,
                    allTitle: localizer(.deliveryAllStatuses)
                ) { (status: DeliveryStatus) in localizer(status.title) }
                TaskDateRangeFields(dates: $draft.dates)
                FilterSheetActions(canClear: draft.dates.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }

    private var sitePicker: some View {
        LabeledField(localizer(.deliverySite)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.deliverySite),
                    options: draft.sites.map { (site: SiteOption) in OptionChoice(id: site.id, label: site.name ?? "") },
                    selectedID: draft.siteID,
                    emptyTitle: localizer(.noSiteAvailable),
                    allowsClearing: true
                ) { (id: String?) in
                    draft.siteID = id
                }
            } label: {
                FieldValueLabel(
                    text: draft.siteID.map { (id: String) in draft.siteTitle(id) },
                    placeholder: localizer(.deliveryAllSites)
                )
            }
            .buttonStyle(.plain)
        }
    }

    private var typePicker: some View {
        LabeledField(localizer(.deliveryKind)) {
            NavigationLink {
                OptionListScreen(
                    title: localizer(.deliveryKind),
                    options: draft.types.map { (type: DeliveryType) in
                        OptionChoice(id: type.id, label: type.title(for: draft.languageCode))
                    },
                    selectedID: draft.typeID,
                    emptyTitle: localizer(.deliveryNoTypes),
                    allowsClearing: true
                ) { (id: String?) in
                    draft.typeID = id
                }
            } label: {
                FieldValueLabel(
                    text: draft.typeID.map { (id: String) in draft.typeTitle(id) },
                    placeholder: localizer(.deliveryAllTypes)
                )
            }
            .buttonStyle(.plain)
        }
    }
}
