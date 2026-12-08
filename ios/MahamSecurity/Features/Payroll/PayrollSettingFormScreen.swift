import MahamCore
import MahamFeatures
import SwiftUI

/// "Edit Payroll": the month the wages take effect from, the basic, gross and net wage,
/// and the bank account the salary is paid into. The person cannot be changed here.
struct PayrollSettingFormScreen: View {
    let setting: PayrollSetting

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: PayrollSettingFormModel?

    var body: some View {
        Group {
            if let model {
                PayrollSettingFormContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.editPayroll))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makePayrollSettingFormModel(setting: setting)
            }
        }
    }
}

/// Whether the month picker is open.
private struct PayrollMonthPickerRequest: Identifiable {
    let id = UUID()
}

private struct PayrollSettingFormContent: View {
    let model: PayrollSettingFormModel

    @Environment(Localizer.self) private var localizer
    @Environment(NavigationState.self) private var navigation
    @State private var monthPicker: PayrollMonthPickerRequest?

    var body: some View {
        if model.canUse {
            form
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var form: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                LabeledField(localizer(model.personTitle)) {
                    FieldValueLabel(text: model.personName, placeholder: localizer(model.personTitle), isEnabled: false)
                }
                effectiveMonthField
                    .formField(PayrollSettingFormPart.effectiveMonth)
                ForEach(PayrollSettingField.allCases) { (field: PayrollSettingField) in
                    textField(field)
                        .formField(PayrollSettingFormPart.field(field))
                }
            }
            .padding(MahamSpacing.normal)
            .frame(maxWidth: MahamSize.readableWidth)
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .formCheckFeedback(model.check)
        .safeAreaInset(edge: .bottom) {
            BottomActionButton(
                title: localizer(.update),
                systemImage: "checkmark",
                isLoading: model.isSaving,
                isEnabled: model.isSaveAvailable
            ) {
                Task {
                    await model.save()
                }
            }
        }
        .overlay {
            if model.isSaving {
                BlockingLoaderView()
            }
        }
        .sheet(item: $monthPicker) { (_: PayrollMonthPickerRequest) in
            PayrollMonthPickerSheet(model: model) {
                monthPicker = nil
            }
        }
    }

    private var effectiveMonthField: some View {
        LabeledField(localizer(.effectiveDate), error: localizer.text(model.effectiveMonthError)) {
            Button {
                monthPicker = PayrollMonthPickerRequest()
            } label: {
                FieldValueLabel(
                    text: effectiveMonthText,
                    placeholder: localizer(.selectEffectiveDate),
                    systemImage: "calendar"
                )
            }
            .buttonStyle(.plain)
            .accessibilityLabel(localizer(.effectiveDate))
            .accessibilityValue(effectiveMonthText ?? localizer(.selectEffectiveDate))
        }
    }

    private var effectiveMonthText: String? {
        guard let parts = model.effectiveMonthParts else { return nil }
        return PayrollMonthText.title(month: parts.month, year: parts.year, localizer: localizer)
    }

    @ViewBuilder
    private func textField(_ field: PayrollSettingField) -> some View {
        let binding: Binding<String> = Binding(
            get: { model.text(field) },
            set: { (text: String) in model.setText(text, for: field) }
        )
        let input = MahamTextField(
            localizer(field.title),
            text: binding,
            prompt: localizer(field.hint),
            error: localizer.text(model.error(for: field)),
            maxLength: field.maxLength
        )
        if field.isWage {
            input.keyboardType(.decimalPad)
        } else if field.isNumeric {
            input.keyboardType(.numberPad)
        } else {
            input
                .textInputAutocapitalization(field == .swiftCode ? .characters : .words)
                .autocorrectionDisabled()
        }
    }
}

/// A month's name and its year, in the app's language: "March 2026".
enum PayrollMonthText {
    @MainActor
    static func title(month: Int, year: Int, localizer: Localizer) -> String {
        let name: String = CalendarMonth.title(month).map { (key: LKey) in localizer(key) } ?? String(month)
        return name + " " + String(year)
    }
}

/// The month the wages take effect from: a year, then one of its months from the current
/// one on.
private struct PayrollMonthPickerSheet: View {
    let model: PayrollSettingFormModel
    let onDone: () -> Void

    @Environment(Localizer.self) private var localizer
    @State private var year: Int
    @State private var month: Int

    init(model: PayrollSettingFormModel, onDone: @escaping () -> Void) {
        self.model = model
        self.onDone = onDone
        let start: (month: Int, year: Int) = model.pickerStart
        _year = State(initialValue: start.year)
        _month = State(initialValue: start.month)
    }

    var body: some View {
        MahamSheet(localizer(.selectMonth)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                MahamMenuPicker(localizer(.year), selection: $year, options: model.years) { (value: Int) in
                    String(value)
                }
                MahamMenuPicker(localizer(.month), selection: $month, options: model.months(in: year)) { (value: Int) in
                    CalendarMonth.title(value).map { (key: LKey) in localizer(key) } ?? String(value)
                }
                VStack(spacing: MahamSpacing.betweenButtons) {
                    MahamButton(localizer(.select), systemImage: "checkmark") {
                        model.selectEffectiveMonth(month: month, year: year)
                        onDone()
                    }
                    MahamButton(localizer(.cancel), kind: .secondary) {
                        onDone()
                    }
                }
            }
        }
        .onChange(of: year) { _, newYear in
            let months: [Int] = model.months(in: newYear)
            if !months.contains(month), let first = months.first {
                month = first
            }
        }
    }
}
