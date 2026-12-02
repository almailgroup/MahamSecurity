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
            emptySystemImage: "calendar.badge.clock"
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
            Image(systemName: "calendar.badge.clock")
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.brand)
                .frame(width: MahamSize.avatarSmall, height: MahamSize.avatarSmall)
                .background(MahamColor.surfaceMuted, in: Circle())
                .accessibilityHidden(true)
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
            InfoRow(localizer(.mobile), value: card.siteMobile)
            InfoRow(localizer(.fromDate), value: card.fromDate)
            InfoRow(localizer(.toDate), value: card.toDate)
            InfoRow(localizer(.address), value: card.address)
        }
    }

    private var viewInfoButton: some View {
        Button(action: onViewInfo) {
            Text(localizer(.viewInfo))
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.brand)
                .frame(maxWidth: .infinity)
                .frame(minHeight: MahamSize.minimumTapTarget)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}
