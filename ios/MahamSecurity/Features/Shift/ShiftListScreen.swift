import MahamCore
import MahamFeatures
import SwiftUI

/// "Shift": the schedules of a guard or a site supervisor. It is their bottom bar
/// destination, and the screen the "schedule created" notification opens. A search, a
/// filter by dates, and a card per schedule that opens it in full.
struct ShiftListScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: ShiftListModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.shift))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeShiftListModel()
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            ShiftListContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct ShiftListContent: View {
    let model: ShiftListModel

    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var filter: DateRangeFilterRequest?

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
                    ListFilterButton(isApplied: model.isFilterApplied, action: openFilter)
                }
            }
            .sheet(item: $filter) { (request: DateRangeFilterRequest) in
                DateRangeFilterSheet(
                    draft: request.draft,
                    subtitle: localizer(.shift) + " " + localizer(.filter),
                    onApply: apply,
                    onClear: clear
                )
            }
    }

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.noShiftListFound),
            emptySystemImage: "calendar.badge.clock",
            filtering: listFiltering
        ) { (entry: ShiftListModel.Entry) in
            ShiftCardView(card: model.card(for: entry)) {
                model.open(entry)
            }
        }
    }

    private func openFilter() {
        filter = DateRangeFilterRequest(draft: model.makeFilterDraft())
    }

    private func apply(_ draft: DateRangeDraft) {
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

/// One schedule: the shift and its hours, the site with its contacts and address, and the
/// dates. "View Info" opens it in full.
private struct ShiftCardView: View {
    let card: ShiftCard
    let onViewInfo: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard(padding: 0) {
            VStack(alignment: .leading, spacing: 0) {
                details
                    .padding(MahamSpacing.normal)
                MahamRowDivider()
                viewInfoButton
            }
        }
    }

    private var details: some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            MahamSymbolTile("calendar.badge.clock", fill: MahamColor.surfaceMuted, size: MahamSize.avatarSmall)
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Text(card.shiftName.isEmpty ? localizer(.shift) : card.shiftName + " " + localizer(.shift))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                MahamRowDivider()
                rows
            }
        }
    }

    private var rows: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            InfoRow(localizer(.shift), value: card.hours)
            InfoRow(localizer(.name), value: card.siteName)
            InfoRow(localizer(.email), value: card.siteEmail)
            InfoRow(localizer(.mobile), value: DirectionalText.leftToRight(card.siteMobile))
            InfoRow(localizer(.fromDate), value: card.fromDate)
            InfoRow(localizer(.toDate), value: card.toDate)
            InfoRow(localizer(.address), value: card.address)
        }
    }

    private var viewInfoButton: some View {
        MahamButton(localizer(.viewInfo), systemImage: "info.circle", kind: .secondary, size: .compact, action: onViewInfo)
    }
}
