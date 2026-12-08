import MahamCore
import MahamFeatures
import SwiftUI

/// "Monthly Salary Summary": every person's salary of the month with its parts. In the
/// current month the salaries can be worked out again, with the time that last happened.
struct MonthlySalarySummaryScreen: View {
    let period: PayrollMonth

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: MonthlySalarySummaryModel?

    var body: some View {
        Group {
            if let model {
                MonthlySalarySummaryContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.monthlySalarySummary))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeMonthlySalarySummaryModel(period: period)
            }
        }
    }
}

private struct MonthlySalarySummaryContent: View {
    let model: MonthlySalarySummaryModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canUse {
            VStack(spacing: 0) {
                if model.canCalculate {
                    calculation
                }
                PaginatedListView(
                    model.list,
                    emptyTitle: localizer(.noMonthlySalarySummaryFound),
                    emptyMessage: localizer(.noScheduleDesc),
                    emptySystemImage: "doc.text"
                ) { (summary: MonthlyPayrollSummary) in
                    let card: MonthlySalaryCard = model.card(for: summary)
                    MonthlySalaryCardView(card: card, imageURL: app.configuration.mediaURL(forPath: card.profileImage))
                }
            }
            .overlay {
                if model.isCalculating {
                    BlockingLoaderView()
                }
            }
            .task {
                await model.start()
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var calculation: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            MahamButton(localizer(.processPayroll), systemImage: "arrow.clockwise", isLoading: model.isCalculating) {
                Task {
                    await model.calculate()
                }
            }
            let processed: String = model.lastProcessedText(languageCode: localizer.language.code)
            if !processed.isEmpty {
                Text(localizer(.lastProcessed) + ": " + processed)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.top, MahamSpacing.small)
        .frame(maxWidth: MahamSize.readableWidth)
        .frame(maxWidth: .infinity)
    }
}

/// One person's month: who they are and whether they were paid, their bank details, their
/// department, the parts of the salary and the net salary.
private struct MonthlySalaryCardView: View {
    let card: MonthlySalaryCard
    let imageURL: URL?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                header
                MahamRowDivider()
                section(localizer(.bankDetails)) {
                    line(localizer(.account, text(card.accountNumber)))
                    line(localizer(.accountName, text(card.accountHolderName)))
                    line(localizer(.bankAccountName, text(card.bankName)))
                    line(localizer(.swift, text(card.swiftCode)))
                }
                MahamRowDivider()
                section(localizer(.department)) {
                    line(card.department)
                }
                MahamRowDivider()
                section(localizer(.salarySummary)) {
                    ForEach(card.salaryLines) { (salaryLine: PayrollPayslipLine) in
                        line(localizer(salaryLine.title, salaryLine.value))
                    }
                }
                Text(localizer(.netSalaryData, card.netSalary))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.brandText)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    private var header: some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            AvatarView(name: card.name, imageURL: imageURL)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Text(card.name)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                if !card.personNumber.isEmpty {
                    Text(card.personNumber)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
                StatusChip(
                    localizer(card.isPaid ? .paidLabel : .pending),
                    tone: card.isPaid ? .success : .danger,
                    systemImage: card.isPaid ? "checkmark.circle" : "xmark"
                )
                if !card.email.isEmpty {
                    SiteLine(text: card.email, systemImage: "envelope")
                }
                if !card.mobile.isEmpty {
                    SiteLine(text: card.mobile, systemImage: "phone")
                        .environment(\.layoutDirection, .leftToRight)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private func section<Content: View>(_ title: String, @ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(title)
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            content()
        }
    }

    private func line(_ text: String) -> some View {
        Text(text)
            .font(MahamFont.body)
            .foregroundStyle(MahamColor.textPrimary)
            .fixedSize(horizontal: false, vertical: true)
    }

    /// "N/A" for an empty detail, "-" when the person has no bank record.
    private func text(_ value: PayrollBankValue) -> String {
        switch value {
        case .value(let text): return text
        case .empty: return localizer(.notAvailable)
        case .missing: return "-"
        }
    }
}
