import MahamCore
import MahamFeatures
import SwiftUI

/// "Payslips" for guards and site supervisors: "Payslips for <year>" with a menu of the
/// years since joining, and the months of that year, newest first. A month opens its
/// payslip.
struct PayslipsScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: PayslipsModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.payslips))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makePayslipsModel()
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            PayslipsContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct PayslipsContent: View {
    let model: PayslipsModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamScreen {
            yearMenu
            if model.months.isEmpty {
                EmptyStateView(title: localizer(.noPayslipsData), systemImage: "doc.text")
            } else {
                months
            }
        }
    }

    private var yearMenu: some View {
        Menu {
            ForEach(model.years, id: \.self) { (year: Int) in
                Button {
                    model.select(year: year)
                } label: {
                    if year == model.selectedYear {
                        Label(String(year), systemImage: "checkmark")
                    } else {
                        Text(String(year))
                    }
                }
            }
        } label: {
            HStack(spacing: MahamSpacing.xSmall) {
                Text(localizer(.payslipsFor) + " " + String(model.selectedYear))
                    .font(MahamFont.heading)
                    .foregroundStyle(MahamColor.textPrimary)
                    .multilineTextAlignment(.leading)
                Image(systemName: "chevron.down")
                    .font(MahamFont.caption.weight(.semibold))
                    .foregroundStyle(MahamColor.textSecondary)
                    .accessibilityHidden(true)
            }
            .frame(minHeight: MahamSize.minimumTapTarget)
        }
        .disabled(model.years.isEmpty)
        .accessibilityHint(localizer(.selectYear))
    }

    private var months: some View {
        MahamCard(padding: 0) {
            VStack(spacing: 0) {
                ForEach(model.months, id: \.self) { (month: Int) in
                    monthRow(month)
                    if month != model.months.last {
                        MahamRowDivider()
                            .padding(.leading, MahamSpacing.normal)
                    }
                }
            }
        }
    }

    private func monthRow(_ month: Int) -> some View {
        Button {
            model.open(month: month)
        } label: {
            MahamListRow(monthName(month), systemImage: "banknote")
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.vertical, MahamSpacing.small)
        }
        .buttonStyle(.plain)
    }

    private func monthName(_ month: Int) -> String {
        CalendarMonth.title(month).map { (key: LKey) in localizer(key) } ?? String(month)
    }
}
