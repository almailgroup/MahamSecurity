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

/// "Apply leave" and "Leave balances" above the pending leaves. A site supervisor's "Site
/// Supervisor Leave" tab shows the same.
struct OwnLeaveContent: View {
    let model: OwnLeaveListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer

    var body: some View {
        if model.canView {
            VStack(alignment: .leading, spacing: 0) {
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

/// The two tiles of one's own leave.
private struct LeaveHomeTiles: View {
    let onApply: () -> Void
    let onBalances: () -> Void

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(Localizer.self) private var localizer

    var body: some View {
        Group {
            if dynamicTypeSize.isAccessibilitySize {
                VStack(spacing: MahamSpacing.medium) {
                    tiles
                }
            } else {
                HStack(alignment: .top, spacing: MahamSpacing.medium) {
                    tiles
                }
            }
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.vertical, MahamSpacing.small)
    }

    @ViewBuilder
    private var tiles: some View {
        LeaveHomeTile(
            title: localizer(.applyLeave),
            subtitle: localizer(.applyForYourNextLeaveHere),
            systemImage: "calendar.badge.plus",
            action: onApply
        )
        LeaveHomeTile(
            title: localizer(.leaveBalances),
            subtitle: localizer(.viewYourLeaveBalancesAndHistory),
            systemImage: "calendar",
            action: onBalances
        )
    }
}

private struct LeaveHomeTile: View {
    let title: String
    let subtitle: String
    let systemImage: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                Image(systemName: systemImage)
                    .font(MahamFont.heading)
                    .foregroundStyle(MahamColor.brand)
                    .frame(width: 44, height: 44)
                    .background(MahamColor.brand.opacity(0.1), in: Circle())
                    .accessibilityHidden(true)
                Text(title)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .multilineTextAlignment(.leading)
                Text(subtitle)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(MahamSpacing.normal)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(MahamColor.surface, in: RoundedRectangle.mahamRounded(MahamRadius.normal))
            .overlay {
                RoundedRectangle.mahamRounded(MahamRadius.normal)
                    .strokeBorder(MahamColor.outline, lineWidth: 1)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isButton)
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
                    Image(systemName: statusSymbol)
                        .font(MahamFont.heading)
                        .foregroundStyle(card.status.tint.color)
                        .frame(width: 44, height: 44)
                        .background(card.status.tint.color.opacity(0.1), in: Circle())
                        .accessibilityHidden(true)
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

    private var actions: some View {
        HStack(spacing: MahamSpacing.small) {
            if card.showsCancel {
                MahamButton(localizer(.cancelLeave), systemImage: "xmark", kind: .secondary, role: .destructive, action: onCancel)
            }
            MahamButton(localizer(.viewInfo), systemImage: "info.circle", kind: card.showsCancel ? .secondary : .primary, action: onOpen)
        }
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
