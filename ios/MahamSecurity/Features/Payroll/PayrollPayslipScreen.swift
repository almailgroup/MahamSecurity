import MahamCore
import MahamFeatures
import QuickLook
import SwiftUI

/// "Pay Slip" of one person: a month and a year to choose, from the month the person
/// joined up to last month, and that month's payslip once the salary was released. The
/// download button fetches the PDF and shows it, from where it can be shared or saved.
struct PayrollPayslipScreen: View {
    let arguments: PayrollPayslipArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: PayrollPayslipModel?

    var body: some View {
        Group {
            if let model {
                PayrollPayslipContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.paySlip))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makePayrollPayslipModel(arguments: arguments)
            }
        }
    }
}

private struct PayrollPayslipContent: View {
    let model: PayrollPayslipModel

    @Environment(Localizer.self) private var localizer
    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canView {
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
                await model.start()
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var loaded: some View {
        MahamScreen(onRefresh: { await model.load() }) {
            if model.showsPeriodPickers {
                periodPickers
            }
            if model.isLoadingMonth {
                ProgressView()
                    .frame(maxWidth: .infinity)
                    .padding(MahamSpacing.xLarge)
                    .accessibilityLabel(localizer(.loading))
            } else {
                switch model.content {
                case .payslip(let sheet):
                    PayrollPayslipSheetView(sheet: sheet)
                case .notice(let notice):
                    PayrollPayslipNoticeView(notice: notice)
                }
            }
        }
    }

    private var periodPickers: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                MahamMenuPicker(localizer(.selectMonth), selection: month, options: model.months) { (value: Int) in
                    CalendarMonth.title(value).map { (key: LKey) in localizer(key) } ?? String(value)
                }
                MahamMenuPicker(localizer(.selectYear), selection: year, options: model.pickableYears) { (value: Int) in
                    String(value)
                }
            }
        }
    }

    private var month: Binding<Int> {
        Binding(
            get: { model.month },
            set: { (value: Int) in
                Task {
                    await model.selectMonth(value)
                }
            }
        )
    }

    private var year: Binding<Int> {
        Binding(
            get: { model.year },
            set: { (value: Int) in
                Task {
                    await model.selectYear(value)
                }
            }
        )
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

/// The released payslip, in the Flutter layout: the company and the person, the days,
/// the earnings and deductions, and the payable salary.
private struct PayrollPayslipSheetView: View {
    let sheet: PayrollPayslipSheet

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                Text(localizer.composed(sheet.title))
                    .font(MahamFont.heading)
                    .foregroundStyle(MahamColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                if !sheet.companyName.isEmpty {
                    Text(sheet.companyName)
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.textSecondary)
                }
                MahamRowDivider()
                PayrollPayslipLines(lines: sheet.personLines)
                PayrollPayslipSection(title: localizer(.salaryDetails))
                PayrollPayslipLines(lines: sheet.dayLines)
                PayrollPayslipSection(title: localizer(.earnings))
                PayrollPayslipLines(lines: sheet.earningLines)
                MahamRowDivider()
                HStack(alignment: .firstTextBaseline, spacing: MahamSpacing.small) {
                    Text(localizer(.payableSalary) + ":")
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.textPrimary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    Text(sheet.payableSalary)
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.brandText)
                        .multilineTextAlignment(.trailing)
                }
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.vertical, MahamSpacing.small)
                .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
                .accessibilityElement(children: .combine)
                Text("*" + localizer(.note) + ": " + localizer(.allAmountsDisplayedInThisPayslipAreIn) + " KWD")
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }
}

/// "label: value" lines; the label above its value at the accessibility text sizes.
private struct PayrollPayslipLines: View {
    let lines: [PayrollPayslipLine]

    @Environment(Localizer.self) private var localizer
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            ForEach(lines) { (line: PayrollPayslipLine) in
                row(line)
                    .accessibilityElement(children: .combine)
            }
        }
    }

    @ViewBuilder
    private func row(_ line: PayrollPayslipLine) -> some View {
        if dynamicTypeSize.isAccessibilitySize {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                title(line)
                value(line)
            }
        } else {
            HStack(alignment: .firstTextBaseline, spacing: MahamSpacing.small) {
                title(line)
                    .frame(maxWidth: .infinity, alignment: .leading)
                value(line)
                    .multilineTextAlignment(.trailing)
            }
        }
    }

    private func title(_ line: PayrollPayslipLine) -> some View {
        Text(localizer(line.title) + ":")
            .font(MahamFont.label)
            .foregroundStyle(MahamColor.textSecondary)
    }

    private func value(_ line: PayrollPayslipLine) -> some View {
        // A phone number keeps its order in right-to-left languages.
        Text(line.value.isEmpty ? "-" : (line.title == .mobile ? DirectionalText.leftToRight(line.value) : line.value))
            .font(MahamFont.bodyStrong)
            .foregroundStyle(MahamColor.textPrimary)
    }
}

/// A section's title between hairlines.
private struct PayrollPayslipSection: View {
    let title: String

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            MahamRowDivider()
            Text(title)
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            MahamRowDivider()
        }
    }
}

/// Why the month has no payslip, with the person and their joining date when that is the
/// reason.
private struct PayrollPayslipNoticeView: View {
    let notice: PayrollPayslipNotice

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            EmptyStateView(
                title: localizer(notice.title),
                message: localizer.text(notice.message),
                systemImage: "doc.text.magnifyingglass"
            )
            .padding(.top, MahamSpacing.xLarge)
            if let name = notice.personName {
                MahamCard {
                    VStack(alignment: .leading, spacing: MahamSpacing.small) {
                        Text(name)
                            .font(MahamFont.bodyStrong)
                            .foregroundStyle(MahamColor.textPrimary)
                        if let email = notice.personEmail, !email.isEmpty {
                            SiteLine(text: email, systemImage: "envelope")
                        }
                        if let joinDate = notice.joinDate {
                            InfoRow(localizer(.employeeJoiningDate), value: joinDate, systemImage: "calendar")
                        }
                    }
                }
            }
        }
    }
}
