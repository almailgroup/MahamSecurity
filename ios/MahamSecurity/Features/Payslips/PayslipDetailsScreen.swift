import MahamCore
import MahamFeatures
import QuickLook
import SwiftUI

/// One month's payslip: the person's bank details, the days of the month, the earnings
/// and deductions, and the payable salary. The download button fetches the PDF and shows
/// it, from where it can be shared or saved.
struct PayslipDetailsScreen: View {
    let period: PayslipPeriod

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: PayslipDetailsModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.payslip))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makePayslipDetailsModel(period: period)
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            PayslipDetailsContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct PayslipDetailsContent: View {
    let model: PayslipDetailsModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LoadPhaseView(model.phase, retry: reload) {
            loaded
        }
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                downloadButton
            }
        }
        .quickLookPreview(previewURL)
        .task {
            await model.loadIfNeeded()
        }
    }

    @ViewBuilder
    private var loaded: some View {
        if let sheet = model.sheet {
            MahamScreen(onRefresh: { await model.load() }) {
                PayslipCard(sheet: sheet)
                PayslipCurrencyNote()
            }
        } else {
            ScrollView {
                EmptyStateView(
                    title: localizer(.noPayslipsData),
                    message: localizer(.thePayslipForThisMonthIsNotAvailable),
                    systemImage: "doc.text"
                )
                .padding(.top, MahamSpacing.xxxLarge)
            }
            .refreshable {
                await runDetached { await model.load() }
            }
        }
    }

    @ViewBuilder
    private var downloadButton: some View {
        if model.isDownloading {
            ProgressView()
                .accessibilityLabel(localizer(.loading))
        } else if model.canDownload {
            MahamToolbarButton(localizer(.download), systemImage: "arrow.down.to.line") {
                Task {
                    await model.download()
                }
            }
        }
    }

    private var previewURL: Binding<URL?> {
        Binding(
            get: { model.downloadedFile?.url },
            set: { (url: URL?) in
                if url == nil {
                    model.downloadedFile = nil
                }
            }
        )
    }

    private func reload() {
        Task {
            await model.load()
        }
    }
}

/// The payslip itself: the payable salary first and large, since that is what a guard
/// opens it for, then the rest in the Flutter app's order.
private struct PayslipCard: View {
    let sheet: PayslipSheet

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                Text(title)
                    .font(MahamFont.heading)
                    .foregroundStyle(MahamColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                payable
                MahamRowDivider()
                PayslipField(title: localizer(.email), value: sheet.email)
                PayslipFieldPair(
                    first: (localizer(.bankName), sheet.bankName),
                    second: (localizer(.bankSwiftCode), sheet.swiftCode)
                )
                PayslipField(title: localizer(.accountNo), value: sheet.accountNumber)
                PayslipSectionTitle(text: localizer(.salaryDetails))
                PayslipFieldPair(
                    first: (localizer(.actualPayableDays), sheet.payableDays),
                    second: (localizer(.holidays), sheet.holidays)
                )
                PayslipFieldPair(
                    first: (localizer(.totalWorkingDays), sheet.workingDays),
                    second: (localizer(.lossOfPayDays), sheet.lossOfPayDays)
                )
                PayslipSectionTitle(text: localizer(.earnings))
                earnings
            }
        }
    }

    /// "Payslip November 2026", with the month's name in the app's language.
    private var title: String {
        let month: String = CalendarMonth.title(sheet.month).map { (key: LKey) in localizer(key) } ?? String(sheet.month)
        return localizer(.payslip) + " " + month + " " + String(sheet.year)
    }

    private var earnings: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            ForEach(sheet.earnings) { (line: PayslipSheet.Line) in
                HStack(alignment: .firstTextBaseline, spacing: MahamSpacing.small) {
                    Text(localizer(line.title) + ":")
                        .font(MahamFont.label)
                        .foregroundStyle(MahamColor.textSecondary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    Text(line.value)
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.textPrimary)
                        .multilineTextAlignment(.trailing)
                }
                .accessibilityElement(children: .combine)
            }
        }
    }

    /// "Payable Salary" over the amount in the display size; stacked, so a long amount at a
    /// large text size wraps instead of being cut.
    private var payable: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(localizer(.payableSalary))
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textSecondary)
            Text(sheet.payableSalary)
                .font(MahamFont.display)
                .foregroundStyle(MahamColor.brand)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.vertical, MahamSpacing.medium)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
        .accessibilityElement(children: .combine)
    }
}

/// A section's title with a hairline under it.
private struct PayslipSectionTitle: View {
    let text: String

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            MahamRowDivider()
            Text(text)
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            MahamRowDivider()
        }
    }
}

/// A label with its value underneath.
private struct PayslipField: View {
    let title: String
    let value: String

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(title + ":")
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

/// Two fields side by side; one above the other at the accessibility text sizes.
private struct PayslipFieldPair: View {
    let first: (String, String)
    let second: (String, String)

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        if dynamicTypeSize.isAccessibilitySize {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                PayslipField(title: first.0, value: first.1)
                PayslipField(title: second.0, value: second.1)
            }
        } else {
            HStack(alignment: .top, spacing: MahamSpacing.normal) {
                PayslipField(title: first.0, value: first.1)
                PayslipField(title: second.0, value: second.1)
            }
        }
    }
}

/// "*Note: All amounts displayed in this payslip are in KWD".
private struct PayslipCurrencyNote: View {
    @Environment(Localizer.self) private var localizer

    var body: some View {
        Text(noteText)
            .font(MahamFont.label)
            .foregroundStyle(MahamColor.textSecondary)
            .fixedSize(horizontal: false, vertical: true)
    }

    private var noteText: AttributedString {
        var note: AttributedString = AttributedString("*" + localizer(.note) + ": ")
        note[AttributeScopes.FoundationAttributes.InlinePresentationIntentAttribute.self] = .stronglyEmphasized
        var currency: AttributedString = AttributedString(PayslipSheet.currency)
        currency[AttributeScopes.FoundationAttributes.InlinePresentationIntentAttribute.self] = .stronglyEmphasized
        note.append(AttributedString(localizer(.allAmountsDisplayedInThisPayslipAreIn) + " "))
        note.append(currency)
        return note
    }
}
