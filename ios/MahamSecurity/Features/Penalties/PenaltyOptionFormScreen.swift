import MahamCore
import MahamFeatures
import SwiftUI

/// Adding a penalty option, changing one, or reading one: the title in four languages,
/// behind language tabs, and the optional preset amount.
struct PenaltyOptionFormScreen: View {
    let arguments: PenaltyOptionFormArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: PenaltyOptionFormModel?

    var body: some View {
        Group {
            if let model {
                PenaltyOptionFormContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(title))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makePenaltyOptionFormModel(arguments: arguments)
            }
        }
    }

    private var title: LKey {
        model?.screenTitle ?? Route.penaltyOptionForm(arguments).title ?? .penaltyOptions
    }
}

private struct PenaltyOptionFormContent: View {
    let model: PenaltyOptionFormModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canUse {
            PenaltyOptionForm(model: model)
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }
}

private struct PenaltyOptionForm: View {
    let model: PenaltyOptionFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamScreen {
            header
            MahamSegmentedPicker(localizer(.penaltyOption), selection: language, options: PenaltyOptionFormModel.languages) { (option: AppLanguage) in
                option.tabLabel + " *"
            }
            // The language tabs are the scroll target: "Submit" switches to the first
            // language whose title is missing, and the tabs show which it is.
            .formField(PenaltyOptionFormModel.Field.title)
            PenaltyOptionTitleField(model: model, language: model.language)
                .id(model.language)
            MahamTextField(
                localizer(.penaltyOptionAmount),
                text: amount,
                prompt: localizer(.enterPenaltyAmount),
                error: localizer.text(model.amountError)
            )
            .keyboardType(.decimalPad)
            .disabled(model.isViewMode)
            .formField(PenaltyOptionFormModel.Field.amount)
        }
        .formCheckFeedback(model.check)
        .safeAreaInset(edge: .bottom) {
            if !model.isViewMode {
                MahamButton(localizer(model.saveTitle), systemImage: "checkmark", size: .key, isLoading: model.isSaving) {
                    Task {
                        await model.save()
                    }
                }
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.vertical, MahamSpacing.small)
                .frame(maxWidth: MahamSize.readableWidth)
            }
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(localizer(.penaltyOption) + " *")
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            Text(localizer(.allLanguagesRequiredHint))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
        }
    }

    private var language: Binding<AppLanguage> {
        Binding(
            get: { model.language },
            set: { (chosen: AppLanguage) in model.language = chosen }
        )
    }

    private var amount: Binding<String> {
        Binding(
            get: { model.amount },
            set: { (text: String) in model.setAmount(text) }
        )
    }
}

/// One language's title, written in that language's direction.
private struct PenaltyOptionTitleField: View {
    let model: PenaltyOptionFormModel
    let language: AppLanguage

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamTextField(
            localizer(.penaltyOption),
            text: title,
            prompt: localizer(.enterPenaltyOptionName, language.englishName),
            error: localizer.text(model.titleError)
        )
        .textInputAutocapitalization(.sentences)
        .environment(\.layoutDirection, language.isRightToLeft ? .rightToLeft : .leftToRight)
        .disabled(model.isViewMode)
    }

    private var title: Binding<String> {
        Binding(
            get: { model.title(for: language) },
            set: { (text: String) in model.setTitle(text, for: language) }
        )
    }
}
