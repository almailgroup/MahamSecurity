import MahamCore
import MahamFeatures
import SwiftUI

/// "Payroll List": the wage and bank settings of the company's employees or site
/// supervisors, searched by name. Each card opens the person's bank details, wage history,
/// the wage form and their payslips; the toolbar opens the month dashboard.
struct PayrollListScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: PayrollListModel?

    var body: some View {
        Group {
            if let model {
                PayrollListContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.payrollList))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makePayrollListModel()
            }
        }
    }
}

private struct PayrollListContent: View {
    let model: PayrollListModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @Environment(NavigationState.self) private var navigation
    @State private var searchText: String = ""
    @State private var bankCard: PayrollSettingCard?

    /// An empty list says when the search empties it, and offers "Clear".
    private var listFiltering: ListFiltering {
        ListFiltering(isFilterApplied: false, searchText: searchText, clear: { searchText = "" })
    }

    var body: some View {
        if model.canView {
            content
                .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
                .autocorrectionDisabled()
                .task(id: searchText) {
                    await model.search(searchText)
                }
                .toolbar {
                    if model.canManagePayslips {
                        ToolbarItem(placement: .topBarTrailing) {
                            MahamToolbarButton(localizer(.managePayslips), systemImage: "list.bullet.rectangle") {
                                model.openManagePayslips()
                            }
                        }
                    }
                }
                .mahamDialog($bankCard) { (card: PayrollSettingCard) in
                    MahamDialogContent(
                        title: localizer(.bankDetails),
                        message: bankMessage(for: card),
                        actions: [MahamDialogAction(localizer(.close))]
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
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var content: some View {
        VStack(spacing: 0) {
            MahamChipBar(
                tabs: Workforce.allCases,
                selection: model.workforce,
                title: { (tab: Workforce) in localizer(tab.tabTitle) },
                onSelect: { (tab: Workforce) in
                    Task {
                        await model.select(tab)
                    }
                }
            )
            PaginatedListView(
                model.list,
                emptyTitle: localizer(.noDataFound),
                emptySystemImage: "banknote",
                filtering: listFiltering
            ) { (setting: PayrollSetting) in
                let card: PayrollSettingCard = model.card(for: setting)
                PayrollSettingCardView(
                    card: card,
                    imageURL: app.configuration.mediaURL(forPath: card.profileImage)
                ) { (action: PayrollRowAction) in
                    if action == .bankDetails {
                        bankCard = card
                    } else {
                        model.perform(action, on: setting)
                    }
                }
            }
        }
    }

    /// One "label: value" line per detail, as the Flutter dialog lists them.
    private func bankMessage(for card: PayrollSettingCard) -> String {
        card.bankLines
            .map { (line: PayrollBankLine) in localizer(line.title) + ": " + line.value }
            .joined(separator: "\n")
    }
}

/// One person's wages: who they are, the three wages, then the card's actions.
private struct PayrollSettingCardView: View {
    let card: PayrollSettingCard
    let imageURL: URL?
    let onAction: (PayrollRowAction) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                PayrollPersonHeader(name: card.name, detail: card.email, imageURL: imageURL)
                wages
                if !card.actions.isEmpty {
                    MahamCardActions(items: card.actions.map(item))
                }
            }
        }
    }

    @ViewBuilder
    private var wages: some View {
        let figures: [PayrollFigureItem] = [
            PayrollFigureItem(title: localizer(.basicWage), value: card.basicWage),
            PayrollFigureItem(title: localizer(.grossWage), value: card.grossWage),
            PayrollFigureItem(title: localizer(.netWage), value: card.netWage),
        ].filter { (figure: PayrollFigureItem) in figure.value != nil }
        if !figures.isEmpty {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .top, spacing: MahamSpacing.medium) {
                    figureViews(figures)
                }
                VStack(alignment: .leading, spacing: MahamSpacing.small) {
                    figureViews(figures)
                }
            }
        }
    }

    private func figureViews(_ figures: [PayrollFigureItem]) -> some View {
        ForEach(figures) { (figure: PayrollFigureItem) in
            PayrollFigure(title: figure.title, value: figure.value ?? "")
        }
    }

    private func item(_ action: PayrollRowAction) -> MahamActionItem {
        switch action {
        case .bankDetails:
            return MahamActionItem(id: action.id, title: localizer(.bankDetails), systemImage: "building.columns", perform: { onAction(action) })
        case .history:
            return MahamActionItem(id: action.id, title: localizer(.payrollHistory), systemImage: "clock.arrow.circlepath", perform: { onAction(action) })
        case .edit:
            return MahamActionItem(id: action.id, title: localizer(.edit), systemImage: "pencil", perform: { onAction(action) })
        case .payslips:
            return MahamActionItem(id: action.id, title: localizer(.payslips), systemImage: "doc.text", perform: { onAction(action) })
        }
    }
}

/// A wage of the card; one never set is left out.
private struct PayrollFigureItem: Identifiable {
    let title: String
    let value: String?

    var id: String { title }
}

/// A figure's title with its value underneath.
struct PayrollFigure: View {
    let title: String
    let value: String

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(title)
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
            Text(value)
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

/// A person's picture, name and one line under it, as the payroll cards start.
struct PayrollPersonHeader: View {
    let name: String
    let detail: String?
    let imageURL: URL?
    var trailing: String? = nil

    var body: some View {
        HStack(alignment: .center, spacing: MahamSpacing.medium) {
            AvatarView(name: name, imageURL: imageURL)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Text(name)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .multilineTextAlignment(.leading)
                if let detail, !detail.isEmpty {
                    Text(detail)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                        .multilineTextAlignment(.leading)
                }
                if let trailing {
                    Text(trailing)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .combine)
    }
}
