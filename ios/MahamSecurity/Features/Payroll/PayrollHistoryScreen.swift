import MahamCore
import MahamFeatures
import SwiftUI

/// "Payroll History": who the person is, then every revision of their wages, newest
/// first, the one in force marked "Current Salary". Opened from the payroll list and from
/// an employee's details.
struct PayrollHistoryScreen: View {
    let personID: String

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: PayrollHistoryModel?

    var body: some View {
        Group {
            if let model {
                PayrollHistoryContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.payrollHistory))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makePayrollHistoryModel(personID: personID)
            }
        }
    }
}

private struct PayrollHistoryContent: View {
    let model: PayrollHistoryModel

    @Environment(Localizer.self) private var localizer

    /// Like the Flutter screen, it asks the server without a permission check of its own:
    /// an employee's details open it for anyone who sees them.
    var body: some View {
        LoadPhaseView(model.phase, retry: reload) {
            loaded
        }
        .task {
            await model.start()
        }
    }

    @ViewBuilder
    private var loaded: some View {
        MahamScreen(onRefresh: { await model.load() }) {
            MahamCard {
                VStack(alignment: .leading, spacing: MahamSpacing.small) {
                    Text(model.name)
                        .font(MahamFont.heading)
                        .foregroundStyle(MahamColor.textPrimary)
                        .accessibilityAddTraits(.isHeader)
                    SiteLine(text: model.email, systemImage: "envelope")
                    SiteLine(text: DirectionalText.leftToRight(model.mobile), systemImage: "phone")
                        .phoneNumberLayout()
                }
            }
            if model.isEmpty {
                EmptyStateView(title: localizer(.noDataFound), systemImage: "clock.arrow.circlepath")
                    .padding(.top, MahamSpacing.xLarge)
            } else {
                ForEach(model.cards) { (card: PayrollRevisionCard) in
                    PayrollRevisionCardView(
                        card: card,
                        effectiveText: model.effectiveText(of: card, languageCode: localizer.language.code)
                    )
                }
            }
        }
    }

    private func reload() {
        Task {
            await model.load()
        }
    }
}

/// One revision: "Current Salary" or "Salary Revision", the month it took effect, and the
/// wages as BASIC WAGE + GROSS WAGE = NET WAGE.
private struct PayrollRevisionCardView: View {
    let card: PayrollRevisionCard
    let effectiveText: String?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                StatusChip(
                    localizer(card.isCurrent ? .currentSalary : .salaryRevision),
                    tone: card.isCurrent ? .success : .neutral,
                    systemImage: card.isCurrent ? "checkmark.seal" : "clock"
                )
                if let effectiveText {
                    Text(localizer(.effectiveDate) + ": " + effectiveText)
                        .font(MahamFont.label)
                        .foregroundStyle(MahamColor.textSecondary)
                }
                ViewThatFits(in: .horizontal) {
                    HStack(alignment: .center, spacing: MahamSpacing.small) {
                        figures(separated: true)
                    }
                    VStack(alignment: .leading, spacing: MahamSpacing.small) {
                        figures(separated: false)
                    }
                }
            }
        }
    }

    @ViewBuilder
    private func figures(separated: Bool) -> some View {
        PayrollFigure(title: localizer(.basicWage).uppercased(), value: amount(card.basicWage))
        if separated { operatorSign("+") }
        PayrollFigure(title: localizer(.grossWage).uppercased(), value: amount(card.grossWage))
        if separated { operatorSign("=") }
        PayrollFigure(title: localizer(.netWage).uppercased(), value: amount(card.netWage))
    }

    private func amount(_ value: String) -> String {
        localizer(.usd) + " " + value
    }

    private func operatorSign(_ sign: String) -> some View {
        Text(sign)
            .font(MahamFont.heading)
            .foregroundStyle(MahamColor.textSecondary)
            .accessibilityHidden(true)
    }
}
