import MahamCore
import MahamFeatures
import SwiftUI

/// One report on the list: the subject and statuses, the kind, the site, the assignee,
/// what happened, the dates, the number of files, and the actions the viewer may take.
struct IncidentReportCardView: View {
    let card: IncidentReportCard
    let onAction: (IncidentCardAction) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                IncidentReportCardSummary(card: card)
                VStack(spacing: MahamSpacing.xSmall) {
                    ForEach(card.actionRows.indices, id: \.self) { (index: Int) in
                        TaskActionBar(actions: items(card.actionRows[index]))
                    }
                }
            }
        }
    }

    private func items(_ row: [IncidentCardAction]) -> [TaskActionItem] {
        row.map { (action: IncidentCardAction) -> TaskActionItem in
            TaskActionItem(id: action.id, title: localizer(action.title), tint: tint(of: action), perform: { onAction(action) })
        }
    }

    private func tint(of action: IncidentCardAction) -> TaskTint {
        switch action {
        case .delete: return .danger
        case .viewDetails, .edit, .history: return .muted
        case .respond, .assign: return .brand
        }
    }
}

private struct IncidentReportCardSummary: View {
    let card: IncidentReportCard

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            heading
            if !card.statusTiles.isEmpty {
                IncidentStatusTiles(tiles: card.statusTiles)
            }
            lines
            Text(card.summary)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .lineLimit(2)
            dates
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var heading: some View {
        HStack(alignment: .top, spacing: MahamSpacing.small) {
            Text(card.subject)
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .frame(maxWidth: .infinity, alignment: .leading)
                .fixedSize(horizontal: false, vertical: true)
            if let chip = card.companyChip {
                TaskBadge(text: localizer(chip.statusText), tint: chip.tint)
            }
        }
    }

    private var lines: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            InfoRow(localizer(.incidentType), value: card.typeName, systemImage: "tag")
            if let siteName = card.siteName {
                InfoRow(localizer(.site), value: siteName, systemImage: "building.2")
            }
            if let assignedTo = card.assignedTo {
                InfoRow(localizer(.assignedToLabel), value: localizer.composed(assignedTo), systemImage: "person.badge.shield.checkmark")
            }
        }
    }

    private var dates: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            if let incidentDateText = card.incidentDateText {
                InfoRow(localizer(.incidentDateTime), value: incidentDateText, systemImage: "calendar")
            }
            InfoRow(localizer(.createdDate), value: card.createdText, systemImage: "clock")
            Text(localizer(.attachmentCount, String(card.attachmentCount)))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
        }
    }
}

/// The site and company statuses side by side, or one above the other at large text
/// sizes.
struct IncidentStatusTiles: View {
    let tiles: [IncidentStatusTile]

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(Localizer.self) private var localizer

    var body: some View {
        if dynamicTypeSize.isAccessibilitySize {
            VStack(spacing: MahamSpacing.small) {
                tileViews
            }
        } else {
            HStack(alignment: .top, spacing: MahamSpacing.small) {
                tileViews
            }
        }
    }

    private var tileViews: some View {
        ForEach(tiles) { (tile: IncidentStatusTile) in
            TaskStateTile(title: localizer(tile.title), value: localizer(tile.statusText), tint: tile.tint)
        }
    }
}
