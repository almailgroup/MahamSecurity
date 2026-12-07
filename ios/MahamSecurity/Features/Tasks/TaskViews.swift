import MahamCore
import MahamFeatures
import SwiftUI

extension TaskTint {
    var color: Color {
        switch self {
        case .hex(let hex): return Color(attendanceHex: hex)
        case .brand: return MahamColor.brand
        case .muted: return MahamColor.textSecondary
        case .danger: return MahamColor.error
        }
    }
}

/// A short label in a tinted capsule: a task's type, priority or state. The text keeps the
/// primary text colour, so it reads in both appearances.
struct TaskBadge: View {
    let text: String
    let tint: TaskTint

    var body: some View {
        Text(text)
            .font(MahamFont.caption.weight(.semibold))
            .foregroundStyle(MahamColor.textPrimary)
            .padding(.horizontal, MahamSpacing.small)
            .padding(.vertical, 3)
            .background(tint.color.opacity(0.16), in: Capsule())
            .overlay {
                Capsule().strokeBorder(tint.color.opacity(0.5), lineWidth: 1)
            }
    }
}

/// Badges that wrap onto a second line when they do not fit on one.
struct TaskBadgeRow: View {
    let badges: [TaskBadgeItem]

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: MahamSpacing.small) {
                ForEach(badges) { (badge: TaskBadgeItem) in
                    TaskBadge(text: badge.text, tint: badge.tint)
                }
            }
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                ForEach(badges) { (badge: TaskBadgeItem) in
                    TaskBadge(text: badge.text, tint: badge.tint)
                }
            }
        }
    }
}

struct TaskBadgeItem: Identifiable {
    let id: String
    let text: String
    let tint: TaskTint
}

/// The task's title and its assignee, with a calendar symbol.
struct TaskHeading: View {
    let title: String?
    let assigneeName: String?
    let isSiteSupervisorTask: Bool
    let badges: [TaskBadgeItem]

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            Image(systemName: "calendar")
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.brand)
                .frame(width: 44, height: 44)
                .background(MahamColor.brand.opacity(0.1), in: Circle())
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                if let title {
                    Text(title)
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.textPrimary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                if let assigneeName {
                    Label {
                        Text(assigneeName)
                    } icon: {
                        Image(systemName: isSiteSupervisorTask ? "building.2" : "person")
                    }
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                }
                if !badges.isEmpty {
                    TaskBadgeRow(badges: badges)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

/// "Start Date" and "End Date" side by side.
struct TaskDateRow: View {
    let startText: String
    let endText: String

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(spacing: MahamSpacing.medium) {
            column(title: localizer(.startDate), value: startText, alignment: .leading)
            Rectangle()
                .fill(MahamColor.outline)
                .frame(width: 1, height: 30)
                .accessibilityHidden(true)
            column(title: localizer(.endDate), value: endText, alignment: .trailing)
        }
    }

    private func column(title: String, value: String, alignment: HorizontalAlignment) -> some View {
        VStack(alignment: alignment, spacing: 2) {
            Text(title)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
            Text(value)
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textPrimary)
        }
        .frame(maxWidth: .infinity, alignment: alignment == .leading ? .leading : .trailing)
        .accessibilityElement(children: .combine)
    }
}

/// A small titled box with a coloured state and optional lines under it.
struct TaskStateTile: View {
    let title: String
    let value: String
    let tint: TaskTint
    var captions: [String] = []

    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(title)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
            HStack(spacing: MahamSpacing.xSmall) {
                Circle()
                    .fill(tint.color)
                    .frame(width: 8, height: 8)
                    .accessibilityHidden(true)
                Text(value)
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textPrimary)
            }
            ForEach(captions, id: \.self) { (caption: String) in
                Text(caption)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(MahamSpacing.small)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
        .accessibilityElement(children: .combine)
    }
}

/// "Status" and "Approval Status" of a day, side by side or, at large text sizes, one
/// above the other.
struct TaskDayStateTiles: View {
    let card: TaskDayCard

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(Localizer.self) private var localizer

    var body: some View {
        if dynamicTypeSize.isAccessibilitySize {
            VStack(spacing: MahamSpacing.small) {
                statusTile
                approvalTile
            }
        } else {
            HStack(alignment: .top, spacing: MahamSpacing.small) {
                statusTile
                approvalTile
            }
        }
    }

    private var statusTile: some View {
        TaskStateTile(
            title: localizer(.status),
            value: card.status.title.map { (key: LKey) in localizer(key) } ?? "-",
            tint: card.status.tint,
            captions: statusCaptions
        )
    }

    private var statusCaptions: [String] {
        guard let from = card.status.rescheduledFrom else { return [] }
        if let reason = card.status.rescheduledFromReason {
            return [localizer(.taskRescheduledFromWithReason, from, localizer(reason.title))]
        }
        return [localizer(.taskRescheduledFrom, from)]
    }

    private var approvalTile: some View {
        TaskStateTile(
            title: localizer(.approvalStatus),
            value: localizer(card.approval.title),
            tint: card.approval.tint,
            captions: card.approval.captions.map { (caption: DisplayText) in localizer(caption) }
        )
    }
}

/// The decision about the penalty of a day that was not done.
struct TaskPenaltyTileView: View {
    let tile: TaskPenaltyTile
    let style: TaskDayCard.Style

    @Environment(Localizer.self) private var localizer

    var body: some View {
        switch style {
        case .manager:
            TaskStateTile(
                title: localizer(.taskPenalty),
                value: localizer(tile.isApplied ? .penaltyApplied : .penaltyWaived),
                tint: tile.isApplied ? .hex(TaskColors.red) : .muted,
                captions: tile.isApplied ? [localizer(.usd) + " " + tile.amountText] : []
            )
        case .assignee:
            TaskStateTile(
                title: localizer(.taskPenalty),
                value: tile.isApplied ? localizer(.penaltyApplied) + " (" + tile.amountText + ")" : localizer(.penaltyWaived),
                tint: tile.isApplied ? .danger : .muted
            )
        }
    }
}

/// "Attempt 1", "Attempt 2": which attempt of a moved day the card shows.
struct TaskAttemptSelector: View {
    let count: Int
    let selected: Int
    let onSelect: (Int) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(localizer(.attemptHistory).uppercased())
                .font(MahamFont.caption.weight(.semibold))
                .foregroundStyle(MahamColor.textSecondary)
                .accessibilityAddTraits(.isHeader)
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: MahamSpacing.betweenButtons) {
                    ForEach(0..<count, id: \.self) { (index: Int) in
                        MahamChip(localizer(.attemptCountItem, String(index + 1)), isSelected: index == selected) {
                            onSelect(index)
                        }
                    }
                }
                .padding(.vertical, MahamSpacing.xSmall)
            }
        }
    }
}

/// Why and when a day was moved.
struct TaskRescheduleNoteView: View {
    let note: TaskRescheduleNote

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            HStack(alignment: .firstTextBaseline) {
                Text(localizer(.rescheduledReason).uppercased())
                    .font(MahamFont.caption.weight(.bold))
                    .foregroundStyle(Color(attendanceHex: TaskColors.gold))
                Spacer(minLength: MahamSpacing.small)
                if let dateText = note.dateText {
                    Text(dateText)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
            }
            Text(note.reason)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(MahamSpacing.medium)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color(attendanceHex: TaskColors.gold).opacity(0.1), in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.medium)
                .strokeBorder(Color(attendanceHex: TaskColors.gold).opacity(0.4), lineWidth: 1)
        }
        .accessibilityElement(children: .combine)
    }
}

/// The steps of an attempt, oldest first, each with its note, time and files.
struct TaskTimelineView: View {
    let nodes: [TaskTimelineNode]
    let onOpen: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            Text(localizer(.statusHistory).uppercased())
                .font(MahamFont.caption.weight(.semibold))
                .foregroundStyle(MahamColor.textSecondary)
                .accessibilityAddTraits(.isHeader)
            VStack(alignment: .leading, spacing: 0) {
                ForEach(nodes) { (node: TaskTimelineNode) in
                    TaskTimelineStep(node: node, isLast: node.id == nodes.last?.id, onOpen: onOpen)
                }
            }
        }
    }
}

private struct TaskTimelineStep: View {
    let node: TaskTimelineNode
    let isLast: Bool
    let onOpen: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.small) {
            marker
            details
                .padding(.bottom, isLast ? 0 : MahamSpacing.medium)
        }
    }

    private var marker: some View {
        VStack(spacing: 0) {
            Circle()
                .strokeBorder(node.tint.color, lineWidth: 2.5)
                .background(Circle().fill(MahamColor.surface))
                .frame(width: 14, height: 14)
                .padding(.top, 2)
            if !isLast {
                Rectangle()
                    .fill(MahamColor.textPrimary.opacity(0.15))
                    .frame(width: 2)
                    .frame(maxHeight: .infinity)
            }
        }
        .frame(width: 24)
        .accessibilityHidden(true)
    }

    private var details: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(title)
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
            if let note = node.note, !note.isEmpty {
                Text(note)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textPrimary.opacity(0.8))
                    .fixedSize(horizontal: false, vertical: true)
            }
            if let dateText = node.dateText {
                Text(dateText)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            if !node.files.isEmpty {
                AttachmentStrip(attachments: node.files, onOpen: onOpen)
                    .padding(.top, MahamSpacing.xSmall)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var title: String {
        guard let suffix = node.titleSuffix else { return localizer(node.title) }
        return localizer(node.title) + " " + suffix
    }
}

/// The card of one day: what every list shows, and in full what the detail and the
/// creator's list show.
struct TaskDayCardView: View {
    let card: TaskDayCard
    let style: TaskDayCard.Style
    /// Description, attempts, reschedule reason and history inside the card.
    let showsHistory: Bool
    var onSelectAttempt: ((Int) -> Void)?
    var onOpenFile: ((TaskAttachment) -> Void)?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                TaskHeading(
                    title: card.title,
                    assigneeName: card.assigneeName,
                    isSiteSupervisorTask: card.isSiteSupervisorTask,
                    badges: badges
                )
                MahamRowDivider()
                TaskDateRow(startText: card.startText, endText: card.endText)
                MahamRowDivider()
                if showsHistory, let description = card.description {
                    TaskDescriptionView(text: description)
                    MahamRowDivider()
                }
                TaskDayStateTiles(card: card)
                if let penalty = card.penalty {
                    TaskPenaltyTileView(tile: penalty, style: style)
                }
                if showsHistory {
                    TaskDayHistoryView(card: card, onSelectAttempt: onSelectAttempt, onOpenFile: onOpenFile)
                }
            }
        }
    }

    private var badges: [TaskBadgeItem] {
        var items: [TaskBadgeItem] = []
        if let kind = card.kind {
            items.append(TaskBadgeItem(id: "kind", text: localizer(kind.title), tint: .brand))
        }
        if let priority = card.priority {
            items.append(TaskBadgeItem(id: "priority", text: localizer(priority.title), tint: priority.tint))
        }
        if style == .assignee, card.status.isOverlay, let title = card.status.title {
            items.append(TaskBadgeItem(id: "overlay", text: localizer(title), tint: card.status.tint))
        }
        if let badge = card.pendingApprovalBadge {
            items.append(TaskBadgeItem(id: "waiting", text: badge, tint: .danger))
        }
        return items
    }
}

/// The task's description under a small title.
struct TaskDescriptionView: View {
    let text: String

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(localizer(.description))
                .font(MahamFont.caption.weight(.semibold))
                .foregroundStyle(MahamColor.textSecondary)
            Text(text)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

/// The attempts, the reason of a reschedule and the status history of a day.
struct TaskDayHistoryView: View {
    let card: TaskDayCard
    var onSelectAttempt: ((Int) -> Void)?
    var onOpenFile: ((TaskAttachment) -> Void)?

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            if card.showsAttempts {
                TaskAttemptSelector(count: card.attemptCount, selected: card.selectedAttempt) { (index: Int) in
                    onSelectAttempt?(index)
                }
            }
            if let note = card.rescheduleNote {
                TaskRescheduleNoteView(note: note)
            }
            if !card.timeline.isEmpty {
                TaskTimelineView(nodes: card.timeline) { (attachment: TaskAttachment) in
                    onOpenFile?(attachment)
                }
            }
        }
    }
}

/// The download button with its two formats. While a file is being fetched it shows a
/// spinner and takes no taps.
struct TaskExportMenu: View {
    let isExporting: Bool
    let onExport: (AttendanceExportFormat) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        if isExporting {
            ProgressView()
                .frame(minWidth: MahamSize.minimumTapTarget, minHeight: 44)
                .accessibilityLabel(localizer(.loading))
        } else {
            Menu {
                ForEach(AttendanceExportFormat.allCases, id: \.self) { (format: AttendanceExportFormat) in
                    Button {
                        onExport(format)
                    } label: {
                        Label(format.title, systemImage: format == .excel ? "tablecells" : "doc.richtext")
                    }
                }
            } label: {
                MahamToolbarLabel(title: localizer(.download), systemImage: "arrow.down.to.line")
            }
            .accessibilityLabel(localizer(.download))
        }
    }
}

/// The actions under a card: their words in tinted capsules, at least 56 points tall and
/// 12 points apart. The safe ones come first; the destructive ones (the error tint: delete,
/// reject, cancel, revoke) sit apart below a hairline. In each group up to three sit side by
/// side while their words fit on one line; more, or longer words, stack. A key action
/// (approve, reject) is 64 points tall and takes the full width.
struct TaskActionBar: View {
    let actions: [TaskActionItem]

    var body: some View {
        let safe: [TaskActionItem] = actions.filter { (action: TaskActionItem) in !action.isDestructive }
        let destructive: [TaskActionItem] = actions.filter { (action: TaskActionItem) in action.isDestructive }
        VStack(spacing: MahamSpacing.medium) {
            if !safe.isEmpty {
                group(safe)
            }
            if !safe.isEmpty && !destructive.isEmpty {
                MahamRowDivider()
            }
            if !destructive.isEmpty {
                group(destructive)
            }
        }
    }

    @ViewBuilder
    private func group(_ items: [TaskActionItem]) -> some View {
        if items.count > 3 || items.contains(where: { (item: TaskActionItem) in item.isKey }) {
            column(items)
        } else {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: MahamSpacing.betweenButtons) {
                    buttons(items)
                }
                column(items)
            }
        }
    }

    private func column(_ items: [TaskActionItem]) -> some View {
        VStack(spacing: MahamSpacing.betweenButtons) {
            buttons(items)
        }
    }

    private func buttons(_ items: [TaskActionItem]) -> some View {
        ForEach(items) { (action: TaskActionItem) in
            TaskActionButton(action: action)
        }
    }
}

/// One action of `TaskActionBar`. The capsule carries the action's colour; the words keep a
/// text colour that reads on it in both appearances.
private struct TaskActionButton: View {
    let action: TaskActionItem

    var body: some View {
        Button(action: action.perform) {
            Text(action.title)
                .font(MahamFont.button)
                .dynamicTypeSize(DynamicTypeSize.large...)
                .foregroundStyle(textColor)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.vertical, MahamSpacing.small)
                .frame(maxWidth: .infinity, minHeight: action.isKey ? MahamSize.keyAction : MahamSize.control)
                .background(action.tint.color.opacity(0.14), in: Capsule())
                .overlay {
                    Capsule()
                        .strokeBorder(action.tint.color.opacity(0.5), lineWidth: 1)
                }
                .contentShape(Capsule())
        }
        .buttonStyle(MahamPressedOpacityButtonStyle())
    }

    private var textColor: Color {
        switch action.tint {
        case .brand: return MahamColor.brandText
        case .danger: return MahamColor.errorText
        case .muted, .hex: return MahamColor.textPrimary
        }
    }
}

struct TaskActionItem: Identifiable {
    let id: String
    let title: String
    let tint: TaskTint
    /// A key decision (approve, reject): 64 points tall and the full width.
    var isKey: Bool = false
    let perform: () -> Void

    /// The error tint marks a destructive action, which `TaskActionBar` sets apart.
    var isDestructive: Bool {
        tint == TaskTint.danger
    }
}
