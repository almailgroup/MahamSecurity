import MahamCore
import MahamFeatures
import SwiftUI

/// A guard's "Leave": apply, the balances and history, and the pending leaves.
struct OwnLeaveScreen: View {
    @Environment(AppEnvironment.self) private var app
    @State private var model: OwnLeaveListModel?

    var body: some View {
        Group {
            if let model {
                OwnLeaveContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .task {
            if model == nil {
                model = app.makeOwnLeaveListModel(kind: .pending)
            }
        }
    }
}

/// The days left of each leave type, "Apply leave" and "Leave balances" above the pending
/// leaves. A site supervisor's "Site Supervisor Leave" tab shows the same.
struct OwnLeaveContent: View {
    let model: OwnLeaveListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer

    var body: some View {
        if model.canView {
            VStack(alignment: .leading, spacing: 0) {
                if !model.balanceLines.isEmpty {
                    LeaveBalanceLines(lines: model.balanceLines)
                }
                LeaveHomeTiles(onApply: { model.apply() }, onBalances: { model.openBalances() })
                if !model.list.items.isEmpty {
                    Text(localizer(.pendingLeaveList))
                        .font(MahamFont.heading)
                        .foregroundStyle(MahamColor.textPrimary)
                        .accessibilityAddTraits(.isHeader)
                        .padding(.horizontal, MahamSpacing.normal)
                        .padding(.top, MahamSpacing.small)
                }
                OwnLeaveList(model: model, emptyTitle: localizer(.noPendingLeaveFound))
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }
}

/// One line per leave type: its name, and "Available: 12 days" as the leave type field of
/// the form says it.
private struct LeaveBalanceLines: View {
    let lines: [OwnLeaveBalanceLine]

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                ForEach(lines) { line in
                    // Name and days side by side; at large text sizes the days wrap under
                    // the name instead of splitting a word.
                    ViewThatFits(in: .horizontal) {
                        HStack(alignment: .firstTextBaseline, spacing: MahamSpacing.small) {
                            name(line)
                                .frame(maxWidth: .infinity, alignment: .leading)
                            days(line)
                        }
                        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                            name(line)
                            days(line)
                        }
                    }
                    .accessibilityElement(children: .combine)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.top, MahamSpacing.small)
    }

    private func name(_ line: OwnLeaveBalanceLine) -> some View {
        Text(line.title)
            .font(MahamFont.body)
            .foregroundStyle(MahamColor.textPrimary)
            .fixedSize(horizontal: false, vertical: true)
    }

    private func days(_ line: OwnLeaveBalanceLine) -> some View {
        let available: String = localizer(.available)
        let unit: String = localizer(.days)
        return Text(available + ": " + line.days + " " + unit)
            .font(MahamFont.bodyStrong)
            .foregroundStyle(MahamColor.textPrimary)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// The two actions of one's own leave: "Apply Leave", a key action, full width and 64
/// points tall, and under it "Leave Balances". Each says what it does under its button.
private struct LeaveHomeTiles: View {
    let onApply: () -> Void
    let onBalances: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.betweenButtons) {
            MahamButton(localizer(.applyLeave), systemImage: "calendar.badge.plus", size: .key, action: onApply)
                .accessibilityHint(localizer(.applyForYourNextLeaveHere))
            MahamButton(localizer(.leaveBalances), systemImage: "calendar", kind: .secondary, action: onBalances)
                .accessibilityHint(localizer(.viewYourLeaveBalancesAndHistory))
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.vertical, MahamSpacing.small)
    }
}

/// One's own leaves, each with "View info" and, before it starts, "Cancel leave".
struct OwnLeaveList: View {
    let model: OwnLeaveListModel
    let emptyTitle: String

    @Environment(Localizer.self) private var localizer
    @State private var confirmation: ConfirmationRequest?

    var body: some View {
        PaginatedListView(model.list, emptyTitle: emptyTitle, emptySystemImage: "calendar") { (entry: LeaveEntry) in
            OwnLeaveCardView(
                card: model.card(for: entry),
                onOpen: { model.open(entry) },
                onCancel: { askToCancel(entry) }
            )
        }
        .task {
            await model.start()
        }
        .onAppear {
            Task {
                await model.reappeared()
            }
        }
        .mahamConfirmation($confirmation)
        .overlay {
            if model.busyLeaveID != nil {
                BlockingLoaderView()
            }
        }
    }

    private func askToCancel(_ entry: LeaveEntry) {
        confirmation = ConfirmationRequest(
            title: localizer(.cancelLeave),
            message: localizer(.areYouSureYouWantToCancelThisLeave),
            confirmTitle: localizer(.cancelLeave),
            isDestructive: true
        ) {
            Task {
                await model.cancel(entry)
            }
        }
    }
}

/// One of one's own leaves: type, status, days and notes, "Cancel leave" and "View info".
private struct OwnLeaveCardView: View {
    let card: OwnLeaveCard
    let onOpen: () -> Void
    let onCancel: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                HStack(alignment: .top, spacing: MahamSpacing.medium) {
                    MahamSymbolTile(statusSymbol, tint: card.status.tint.color, fill: card.status.tint.color.opacity(0.1), size: 44)
                    details
                }
                actions
            }
        }
    }

    private var details: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            HStack(alignment: .top, spacing: MahamSpacing.small) {
                Text(typeText)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .frame(maxWidth: .infinity, alignment: .leading)
                TaskBadge(text: localizer(card.status.title), tint: card.status.tint)
            }
            Text(card.dateRange)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
            if let siteName = card.siteName {
                Text(localizer(.siteName) + ": " + siteName)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textPrimary)
            }
            TaskBadgeRow(badges: badges)
            LeaveCardNotes(
                reason: card.reason,
                rejectionReason: card.rejectionReason,
                raisedBy: nil,
                decider: card.decider
            )
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// "View info", and apart from it in the error colour, "Cancel leave".
    private var actions: some View {
        var items: [MahamActionItem] = [
            MahamActionItem(id: "info", title: localizer(.viewInfo), systemImage: "info.circle", perform: onOpen),
        ]
        if card.showsCancel {
            items.append(MahamActionItem(id: "cancel", title: localizer(.cancelLeave), systemImage: "xmark", isDestructive: true, perform: onCancel))
        }
        return MahamCardActions(items: items)
    }

    private var typeText: String {
        let name: String = localizer(card.typeName)
        guard let code = card.typeCode else { return name }
        return name + " (" + code + ")"
    }

    private var statusSymbol: String {
        switch card.status {
        case .approved: return "checkmark.circle.fill"
        case .rejected: return "xmark.circle.fill"
        case .cancelled: return "minus.circle.fill"
        case .pending: return "clock.fill"
        }
    }

    private var badges: [TaskBadgeItem] {
        var items: [TaskBadgeItem] = [
            TaskBadgeItem(id: "days", text: card.dayCount.number + " " + localizer(card.dayCount.word), tint: .brand),
        ]
        if card.attachmentCount > 0 {
            items.append(TaskBadgeItem(
                id: "files",
                text: localizer(.attachmentCount, String(card.attachmentCount)),
                tint: .muted
            ))
        }
        return items
    }
}
