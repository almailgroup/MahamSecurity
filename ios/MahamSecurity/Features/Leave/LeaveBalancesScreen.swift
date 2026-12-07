import MahamCore
import MahamFeatures
import SwiftUI

/// "Leave balance & history": one tile per leave type of the user's policy, and every leave
/// the user has applied for.
struct LeaveBalancesScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var balances: LeaveBalancesModel?
    @State private var history: OwnLeaveListModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.leaveBalanceAndHistory))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if balances == nil {
                    balances = app.makeLeaveBalancesModel()
                    history = app.makeOwnLeaveListModel(kind: .history)
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let balances, let history {
            LeaveBalancesContent(balances: balances, history: history)
        } else {
            LoadingStateView()
        }
    }
}

private enum LeaveBalanceTab: Hashable {
    case balance
    case history
}

private struct LeaveBalancesContent: View {
    let balances: LeaveBalancesModel
    let history: OwnLeaveListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var tab: LeaveBalanceTab = .balance

    var body: some View {
        if balances.canView {
            VStack(spacing: 0) {
                MahamSegmentedPicker(localizer(.leaveBalanceAndHistory), selection: $tab, options: [LeaveBalanceTab.balance, LeaveBalanceTab.history]) { (option: LeaveBalanceTab) in
                    option == LeaveBalanceTab.balance ? localizer(.leaveBalance) : localizer(.leaveHistory)
                }
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.vertical, MahamSpacing.small)
                if tab == .balance {
                    LeaveBalanceList(model: balances)
                } else {
                    OwnLeaveList(model: history, emptyTitle: localizer(.noLeaveHistoryFound))
                }
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }
}

/// The balance of each leave type; a tap shows it in full with "Apply leave".
private struct LeaveBalanceList: View {
    let model: LeaveBalancesModel

    @Environment(Localizer.self) private var localizer
    @State private var selected: LeaveBalanceRow?

    var body: some View {
        LoadPhaseView(model.phase, retry: reload) {
            rows
        }
        .task {
            await model.start()
        }
        .sheet(item: $selected) { (row: LeaveBalanceRow) in
            LeaveBalanceDetailSheet(row: row) {
                selected = nil
                model.apply()
            }
        }
    }

    @ViewBuilder
    private var rows: some View {
        if model.rows.isEmpty {
            ScrollView {
                EmptyStateView(title: localizer(.noLeaveTypesFound), systemImage: "calendar")
                    .padding(.top, MahamSpacing.xxxLarge)
            }
            .refreshable {
                await runDetached { await model.reload() }
            }
        } else {
            ScrollView {
                LazyVStack(spacing: MahamSpacing.medium) {
                    ForEach(model.rows) { (row: LeaveBalanceRow) in
                        Button {
                            selected = row
                        } label: {
                            LeaveBalanceTileView(row: row)
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(MahamSpacing.normal)
                .frame(maxWidth: MahamSize.readableWidth)
                .frame(maxWidth: .infinity)
            }
            .refreshable {
                await runDetached { await model.reload() }
            }
        }
    }

    private func reload() {
        Task {
            await model.reload()
        }
    }
}

/// One leave type: consumed, available and the annual quota.
private struct LeaveBalanceTileView: View {
    let row: LeaveBalanceRow

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                HStack {
                    Text(row.title)
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.textPrimary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    Image(systemName: "chevron.forward")
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                        .accessibilityHidden(true)
                }
                figures
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isButton)
    }

    @ViewBuilder
    private var figures: some View {
        if dynamicTypeSize.isAccessibilitySize {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                figureColumns
            }
        } else {
            HStack(alignment: .top, spacing: MahamSpacing.small) {
                figureColumns
            }
        }
    }

    @ViewBuilder
    private var figureColumns: some View {
        LeaveBalanceFigure(title: localizer(.available), value: row.available)
        LeaveBalanceFigure(title: localizer(.consumedTitle), value: row.consumed)
        LeaveBalanceFigure(title: localizer(.annualQuota), value: row.annualQuota)
    }
}

private struct LeaveBalanceFigure: View {
    let title: String
    let value: String

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
            Text(value)
                .font(MahamFont.heading)
                .monospacedDigit()
                .foregroundStyle(MahamColor.textPrimary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

/// One leave type in full: a ring of what is left, the figures, and "Apply leave".
private struct LeaveBalanceDetailSheet: View {
    let row: LeaveBalanceRow
    let onApply: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(.leaveTypeBalance, row.title)) {
            VStack(spacing: MahamSpacing.large) {
                ring
                HStack(alignment: .top, spacing: MahamSpacing.medium) {
                    LeaveBalanceFigure(title: localizer(.consumedTitle), value: row.consumed)
                    LeaveBalanceFigure(title: localizer(.annualQuota), value: row.annualQuota)
                }
                MahamButton(localizer(.applyLeave), systemImage: "calendar.badge.plus", size: .key, action: onApply)
            }
            .frame(maxWidth: .infinity)
        }
    }

    private var ring: some View {
        ZStack {
            Circle()
                .stroke(MahamColor.outline, lineWidth: 12)
            Circle()
                .trim(from: 0, to: CGFloat(row.availableShare))
                .stroke(MahamColor.brand, style: StrokeStyle(lineWidth: 12, lineCap: .round))
                .rotationEffect(.degrees(-90))
            VStack(spacing: 2) {
                Text(row.available)
                    .font(MahamFont.display)
                    .monospacedDigit()
                    .foregroundStyle(MahamColor.textPrimary)
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                Text(HomeShortcuts.singleLine(localizer(.daynavailable)))
                    .font(MahamFont.caption.weight(.semibold))
                    .foregroundStyle(MahamColor.textSecondary)
                    .multilineTextAlignment(.center)
                    .lineLimit(2)
                    .minimumScaleFactor(0.6)
            }
            .padding(MahamSpacing.large)
        }
        .frame(width: 180, height: 180)
        .accessibilityElement(children: .combine)
    }
}
