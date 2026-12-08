import MahamCore
import MahamFeatures
import SwiftUI

/// "Manage Payslips": a year, its months with how far their payroll got, and for the chosen
/// month the way to process and review it, its leave, bank details, bonuses and penalties,
/// and its totals. For the workforce the payroll list showed.
struct ManagePayslipsScreen: View {
    let workforce: Workforce

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: ManagePayslipsModel?

    var body: some View {
        Group {
            if let model {
                ManagePayslipsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.managePayslips))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeManagePayslipsModel(workforce: workforce)
            }
        }
    }
}

private struct ManagePayslipsContent: View {
    let model: ManagePayslipsModel

    @Environment(Localizer.self) private var localizer
    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canUse {
            LoadPhaseView(model.phase, retry: reload) {
                dashboard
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

    private var dashboard: some View {
        MahamScreen(onRefresh: { await model.refresh() }) {
            MahamMenuPicker(localizer(.selectYear), selection: year, options: model.years) { (value: Int) in
                String(value)
            }
            PayrollMonthStrip(model: model)
            VStack(spacing: MahamSpacing.betweenButtons) {
                MahamButton(localizer(.processPayroll), systemImage: "banknote", size: .key) {
                    model.processPayroll()
                }
                .disabled(!model.canProcessPayroll)
                MahamButton(localizer(model.reviewTitle), systemImage: "list.bullet.rectangle", kind: .secondary) {
                    model.reviewAll()
                }
            }
            tiles
            totals
        }
    }

    private var year: Binding<Int> {
        Binding(
            get: { model.selectedYear },
            set: { (value: Int) in
                Task {
                    await model.selectYear(value)
                }
            }
        )
    }

    private var tiles: some View {
        VStack(spacing: MahamSpacing.medium) {
            ForEach(PayrollDashboardTile.allCases) { (tile: PayrollDashboardTile) in
                Button {
                    model.open(tile)
                } label: {
                    MahamCard {
                        HStack(spacing: MahamSpacing.medium) {
                            Image(systemName: icon(of: tile))
                                .font(MahamFont.bodyStrong)
                                .foregroundStyle(MahamColor.brandText)
                                .frame(width: MahamSize.avatar, height: MahamSize.avatar)
                                .background(MahamColor.brand.opacity(0.12), in: Circle())
                                .accessibilityHidden(true)
                            Text(singleLine(localizer(tile.title)))
                                .font(MahamFont.bodyStrong)
                                .foregroundStyle(MahamColor.textPrimary)
                                .multilineTextAlignment(.leading)
                                .frame(maxWidth: .infinity, alignment: .leading)
                            Image(systemName: "chevron.forward")
                                .font(MahamFont.caption)
                                .foregroundStyle(MahamColor.textSecondary)
                                .accessibilityHidden(true)
                        }
                        .frame(minHeight: MahamSize.listRow - 2 * MahamSpacing.normal)
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(MahamPressedOpacityButtonStyle())
                .disabled(!model.isEnabled(tile))
                .opacity(model.isEnabled(tile) ? 1 : 0.5)
            }
        }
    }

    private var totals: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                CardHeading(localizer(.employeePayables), systemImage: "creditcard")
                if model.isLoadingSummary && model.summary == nil {
                    ProgressView()
                        .frame(maxWidth: .infinity)
                        .accessibilityLabel(localizer(.loading))
                } else {
                    ForEach(model.totals) { (total: PayrollTotal) in
                        InfoRow(singleLine(localizer(total.title)), value: total.value.isEmpty ? "-" : total.value)
                    }
                }
            }
        }
    }

    /// Some titles carry a line break for the Flutter tile; here they wrap by themselves.
    private func singleLine(_ text: String) -> String {
        text.replacingOccurrences(of: "\n", with: " ")
    }

    private func icon(of tile: PayrollDashboardTile) -> String {
        switch tile {
        case .leaveSummary: return "calendar.badge.clock"
        case .bankDetails: return "building.columns"
        case .bonuses: return "gift"
        case .penalties: return "exclamationmark.triangle"
        }
    }

    private func reload() {
        Task {
            await model.load()
        }
    }
}

/// The months of the chosen year side by side, the chosen one in view.
private struct PayrollMonthStrip: View {
    let model: ManagePayslipsModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ScrollViewReader { (proxy: ScrollViewProxy) in
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(alignment: .top, spacing: MahamSpacing.medium) {
                    ForEach(model.monthCards) { (card: PayrollMonthCard) in
                        monthButton(card)
                            .id(card.id)
                    }
                }
                .padding(.vertical, MahamSpacing.xSmall)
            }
            .onAppear {
                scrollToSelection(proxy)
            }
            .onChange(of: model.selectedMonth) { _, _ in
                scrollToSelection(proxy)
            }
            .onChange(of: model.monthCards.count) { _, _ in
                scrollToSelection(proxy)
            }
        }
    }

    private func monthButton(_ card: PayrollMonthCard) -> some View {
        Button {
            Task {
                await model.select(card)
            }
        } label: {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                Text(PayrollMonthText.title(month: card.month, year: card.year, localizer: localizer))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                Text(model.rangeText(of: card, languageCode: localizer.language.code))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                if let title = card.badge.title {
                    StatusChip(localizer(title), tone: tone(of: card.badge))
                }
            }
            .padding(MahamSpacing.medium)
            .frame(minWidth: MahamSize.avatarLarge * 2, minHeight: MahamSize.listRow, alignment: .topLeading)
            .background(MahamColor.surface, in: RoundedRectangle.mahamRounded(MahamRadius.normal))
            .overlay {
                RoundedRectangle.mahamRounded(MahamRadius.normal)
                    .strokeBorder(card.isSelected ? MahamColor.brand : MahamColor.outline, lineWidth: card.isSelected ? 2 : 1)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(MahamPressedOpacityButtonStyle())
        .disabled(!card.isSelectable)
        .opacity(card.isSelectable ? 1 : 0.5)
        .accessibilityAddTraits(card.isSelected ? .isSelected : [])
    }

    private func tone(of badge: PayrollMonthBadge) -> StatusTone {
        switch badge {
        case .completed: return .success
        case .partial: return .inProgress
        case .pending: return .pending
        case .current: return .info
        case .noEmployees, .upcoming, .unknown: return .neutral
        }
    }

    private func scrollToSelection(_ proxy: ScrollViewProxy) {
        guard let selected = model.monthCards.first(where: { (card: PayrollMonthCard) in card.isSelected }) else { return }
        proxy.scrollTo(selected.id, anchor: .center)
    }
}
