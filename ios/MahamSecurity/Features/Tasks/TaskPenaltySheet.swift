import MahamCore
import MahamFeatures
import SwiftUI

/// The penalty of a guard's day that was not done: the guard, the position the penalty is
/// given from, a penalty option, the amount and a comment.
struct TaskPenaltySheet: View {
    let request: TaskPenaltyRequest
    let onSaved: () -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: TaskPenaltyFormModel?

    var body: some View {
        MahamSheet(localizer(.addPenalty), detents: [.large]) {
            content
        }
        .task {
            if model == nil {
                model = app.makeTaskPenaltyFormModel(request: request)
            }
        }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            TaskPenaltyForm(model: model, onSaved: onSaved)
        } else {
            LoadingStateView()
        }
    }
}

private struct TaskPenaltyForm: View {
    let model: TaskPenaltyFormModel
    let onSaved: () -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            PenaltyLocationView(state: model.location)
            LabeledField(localizer(.selectEmployee) + " *") {
                FieldValueLabel(text: model.request.personName, placeholder: localizer(.selectEmployee), isEnabled: false)
            }
            optionField
                .formField(TaskPenaltyFormModel.Field.option)
            MahamTextField(
                localizer(.penaltyAmountLabel) + " *",
                text: amount,
                error: localizer.text(model.amountError)
            )
            .keyboardType(.decimalPad)
            .formField(TaskPenaltyFormModel.Field.amount)
            MahamTextArea(
                localizer(.penaltyComments),
                text: comments,
                error: localizer.text(model.commentsError),
                isRequired: true
            )
            .formField(TaskPenaltyFormModel.Field.comments)
            if let failure = localizer.text(model.failure) {
                Text(failure)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.error)
                    .fixedSize(horizontal: false, vertical: true)
            }
            MahamButton(localizer(.submit), systemImage: "checkmark", size: .key, isLoading: model.isSubmitting) {
                Task {
                    await model.submit()
                }
            }
            .padding(.top, MahamSpacing.small)
        }
        .formCheckFeedback(model.check)
        .task {
            await model.start()
        }
        .onChange(of: model.isFinished) { _, isFinished in
            guard isFinished else { return }
            onSaved()
            dismiss()
        }
    }

    private var optionField: some View {
        LabeledField(localizer(.penaltyOption) + " *") {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                if model.isLoadingOptions {
                    ProgressView()
                        .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                } else {
                    NavigationLink {
                        OptionListScreen(
                            title: localizer(.penaltyOptions),
                            options: optionChoices,
                            selectedID: model.selectedOption?.id,
                            emptyTitle: localizer(.noPenaltyOptionsFound)
                        ) { (id: String?) in
                            if let option = model.options.first(where: { (item: PenaltyOption) in item.id == id }) {
                                model.selectOption(option)
                            }
                        }
                    } label: {
                        FieldValueLabel(text: selectedOptionLabel, placeholder: localizer(.selectPenaltyOption))
                    }
                    .buttonStyle(.plain)
                }
                if let error = localizer.text(model.optionError) {
                    Text(error)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.error)
                }
            }
        }
    }

    private var optionChoices: [OptionChoice] {
        model.options.map { (option: PenaltyOption) in
            OptionChoice(id: option.id, label: model.optionLabel(option, language: localizer.language))
        }
    }

    private var selectedOptionLabel: String? {
        model.selectedOption.map { (option: PenaltyOption) in model.optionLabel(option, language: localizer.language) }
    }

    private var amount: Binding<String> {
        Binding(
            get: { model.amount },
            set: { (text: String) in model.setAmount(text) }
        )
    }

    private var comments: Binding<String> {
        Binding(
            get: { model.comments },
            set: { (text: String) in model.comments = text }
        )
    }
}

/// Where the penalty is given from: the address once found, a warning when the position
/// may not be read, a spinner while it is looked for.
private struct PenaltyLocationView: View {
    let state: PenaltyLocationState

    @Environment(Localizer.self) private var localizer

    var body: some View {
        switch state {
        case .notNeeded, .unavailable:
            EmptyView()
        case .locating:
            HStack(spacing: MahamSpacing.small) {
                ProgressView()
                Text(localizer(.locationInformation))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            .accessibilityElement(children: .combine)
        case .denied:
            Label(localizer(.incidentReportLocationWarning), systemImage: "location.slash")
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.error)
                .fixedSize(horizontal: false, vertical: true)
        case .found(let address):
            if !address.isEmpty {
                InfoRow(localizer(.locationInformation), value: address, systemImage: "location")
            }
        }
    }
}
