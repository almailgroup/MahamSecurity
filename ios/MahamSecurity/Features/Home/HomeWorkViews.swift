import MahamCore
import MahamFeatures
import SwiftUI

/// "Pending": one row per kind of request that waits, with its count, as the menu row of
/// the same list shows it; a row opens the list on what waits. Nothing is drawn while
/// nothing waits.
struct HomePendingCard: View {
    let model: HomeModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        let rows: [PendingRow] = model.pendingRows
        if !rows.isEmpty {
            MahamCard(padding: 0) {
                VStack(alignment: .leading, spacing: 0) {
                    Text(localizer(.pending))
                        .font(MahamFont.heading)
                        .foregroundStyle(MahamColor.textPrimary)
                        .accessibilityAddTraits(.isHeader)
                        .padding(.horizontal, MahamSpacing.normal)
                        .padding(.top, MahamSpacing.normal)
                        .padding(.bottom, MahamSpacing.small)
                    ForEach(rows) { (row: PendingRow) in
                        MahamRowDivider()
                        HomePendingRow(row: row, action: { model.openPending(row) })
                    }
                }
                .padding(.bottom, MahamSpacing.small)
            }
        }
    }
}

/// One kind of waiting request: its symbol, its name and its count.
private struct HomePendingRow: View {
    let row: PendingRow
    let action: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button(action: action) {
            MahamListRow(
                localizer(row.kind.title),
                systemImage: row.kind.icon.symbolName,
                badge: BadgeCount.text(for: row.count)
            )
            .padding(.horizontal, MahamSpacing.normal)
        }
        .buttonStyle(.plain)
    }
}

/// "Today": how many employees are on time, late, absent and on leave today. A figure
/// opens the employees' attendance on today and that status. Two figures to a row, one
/// at the largest text sizes.
struct HomeTodayCard: View {
    let model: HomeModel

    @Environment(Localizer.self) private var localizer
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        if let counts = model.todayCounts {
            MahamCard {
                VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                    Text(localizer(.today))
                        .font(MahamFont.heading)
                        .foregroundStyle(MahamColor.textPrimary)
                        .accessibilityAddTraits(.isHeader)
                    LazyVGrid(columns: columns, spacing: MahamSpacing.medium) {
                        ForEach(counts) { (count: TodayCount) in
                            HomeTodayFigure(
                                count: count.count,
                                title: localizer(count.status.title),
                                action: { model.openToday(count) }
                            )
                        }
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
    }

    private var columns: [GridItem] {
        let count: Int = dynamicTypeSize.isAccessibilitySize ? 1 : 2
        return Array(repeating: GridItem(.flexible(), spacing: MahamSpacing.medium), count: count)
    }
}

/// One figure of the "Today" card: the number above its words, as one button.
private struct HomeTodayFigure: View {
    let count: Int
    let title: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Text(String(count))
                    .font(MahamFont.title)
                    .monospacedDigit()
                    .foregroundStyle(MahamColor.textPrimary)
                MahamControlLabel(title, text: .compact)
                    .foregroundStyle(MahamColor.textPrimary)
            }
            .padding(MahamSpacing.medium)
            .frame(maxWidth: .infinity, minHeight: MahamSize.listRow, alignment: .leading)
            .contentShape(Rectangle())
            .background(MahamColor.surface, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
            .overlay {
                RoundedRectangle.mahamRounded(MahamRadius.medium)
                    .strokeBorder(MahamColor.outline, lineWidth: 1)
            }
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(title)
        .accessibilityValue(String(count))
        .accessibilityAddTraits(.isButton)
    }
}
