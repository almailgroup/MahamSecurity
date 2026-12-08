import MahamCore
import MahamFeatures
import SwiftUI

/// Sending a notification from Settings: who it goes to, the roles or people of that
/// audience, and a title and a text in each of the four languages.
struct NotificationBroadcastFormScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: NotificationBroadcastFormModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.sendNotification))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeNotificationBroadcastFormModel()
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            NotificationBroadcastFormContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct NotificationBroadcastFormContent: View {
    let model: NotificationBroadcastFormModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.mayOpen {
            NotificationBroadcastForm(model: model)
                .task {
                    await model.start()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }
}

private struct NotificationBroadcastForm: View {
    let model: NotificationBroadcastFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                BroadcastTargetField(model: model)
                BroadcastChoiceField(model: model)
                BroadcastContentFields(model: model)
            }
            .padding(MahamSpacing.normal)
            .frame(maxWidth: MahamSize.readableWidth)
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .safeAreaInset(edge: .bottom) {
            MahamButton(localizer(.send), systemImage: "paperplane.fill", size: .key, isLoading: model.isSending) {
                KeyboardControl.dismiss()
                Task {
                    await model.send()
                }
            }
            .disabled(!model.canSend)
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
            .frame(maxWidth: MahamSize.readableWidth)
        }
        .overlay {
            if model.isSending {
                BlockingLoaderView()
            }
        }
    }
}

/// "Visible To": the audience.
private struct BroadcastTargetField: View {
    let model: NotificationBroadcastFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.visibleToRequired)) {
            MahamMenuPicker(localizer(.visibleToRequired), selection: target, options: NotificationBroadcastFormModel.targets) { (option: BroadcastTarget) in
                localizer(option.title)
            }
        }
    }

    private var target: Binding<BroadcastTarget> {
        Binding(
            get: { model.target },
            set: { (chosen: BroadcastTarget) in
                Task {
                    await model.selectTarget(chosen)
                }
            }
        )
    }
}

/// The roles, sites, supervisors or employees of the audience, chosen in a sheet.
private struct BroadcastChoiceField: View {
    let model: NotificationBroadcastFormModel

    @Environment(Localizer.self) private var localizer
    @State private var picker: BroadcastPickerRequest?

    var body: some View {
        LabeledField(label) {
            Button {
                picker = BroadcastPickerRequest(state: model.pickerState())
            } label: {
                HStack(spacing: MahamSpacing.small) {
                    FieldValueLabel(text: model.selectionSummary, placeholder: localizer(model.choicePrompt), systemImage: "chevron.down")
                    if model.isLoadingChoices {
                        ProgressView()
                    }
                }
            }
            .buttonStyle(.plain)
            .disabled(model.isLoadingChoices)
        }
        .sheet(item: $picker) { (request: BroadcastPickerRequest) in
            BroadcastPickerSheet(
                title: localizer(model.choicePrompt),
                emptyText: localizer(model.noChoicesText),
                choices: model.choices,
                initial: request.state
            ) { (chosen: [String]) in
                model.setSelection(chosen)
                picker = nil
            }
        }
    }

    private var label: String {
        let title = localizer(model.choiceFieldTitle)
        return model.choiceFieldIsMarkedRequired ? title + " *" : title
    }
}

/// The picker sheet, opened with the ticks the field holds. The email form uses it too.
struct BroadcastPickerRequest: Identifiable {
    let id = UUID()
    let state: BroadcastPickerState
}

/// The choices to tick, "Select All" above them and "Apply" below. The email form uses it
/// too.
struct BroadcastPickerSheet: View {
    let title: String
    let emptyText: String
    let choices: [BroadcastChoice]
    let onApply: ([String]) -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer
    @State private var state: BroadcastPickerState

    init(
        title: String,
        emptyText: String,
        choices: [BroadcastChoice],
        initial: BroadcastPickerState,
        onApply: @escaping ([String]) -> Void
    ) {
        self.title = title
        self.emptyText = emptyText
        self.choices = choices
        self.onApply = onApply
        self._state = State(initialValue: initial)
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                content
                    .padding(MahamSpacing.normal)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .safeAreaInset(edge: .bottom) {
                MahamButton(localizer(.apply), systemImage: "checkmark", size: .key) {
                    onApply(state.chosen)
                }
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.vertical, MahamSpacing.small)
                .background(.bar)
            }
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    MahamToolbarButton(localizer(.close), systemImage: "xmark") {
                        dismiss()
                    }
                }
            }
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
    }

    @ViewBuilder
    private var content: some View {
        if choices.isEmpty {
            EmptyStateView(title: emptyText, systemImage: "person.2.slash")
        } else {
            MahamCard(padding: 0) {
                VStack(spacing: 0) {
                    row(title: localizer(.selectAll), isChecked: state.isAllChosen, isHeading: true) {
                        state.toggleAll()
                    }
                    MahamRowDivider()
                    ForEach(choices) { (choice: BroadcastChoice) in
                        row(title: choice.label, isChecked: state.isChosen(choice.id), isHeading: false) {
                            state.toggle(choice.id)
                        }
                        if choice.id != choices.last?.id {
                            MahamRowDivider()
                                .padding(.leading, MahamSpacing.normal)
                        }
                    }
                }
            }
        }
    }

    private func row(title: String, isChecked: Bool, isHeading: Bool, toggle: @escaping () -> Void) -> some View {
        Button(action: toggle) {
            HStack(spacing: MahamSpacing.medium) {
                Image(systemName: isChecked ? "checkmark.square.fill" : "square")
                    .font(MahamFont.heading)
                    .foregroundStyle(isChecked ? MahamColor.brand : MahamColor.textSecondary)
                    .accessibilityHidden(true)
                Text(title)
                    .font(isHeading ? MahamFont.bodyStrong : MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .multilineTextAlignment(.leading)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.horizontal, MahamSpacing.normal)
            .frame(minHeight: 64)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isChecked ? .isSelected : [])
    }
}

/// The title and the text of the selected language, behind the language tabs.
private struct BroadcastContentFields: View {
    let model: NotificationBroadcastFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            VStack(alignment: .leading, spacing: 2) {
                Text(localizer(.contentByLanguage) + " *")
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                Text(localizer(.allLanguagesRequiredHint))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            MahamSegmentedPicker(localizer(.contentByLanguage), selection: language, options: NotificationBroadcastFormModel.languages) { (option: AppLanguage) in
                model.hasError(in: option) ? option.tabLabel + " !" : option.tabLabel + " *"
            }
            BroadcastLanguageFields(model: model, language: model.language)
                .id(model.language)
        }
    }

    private var language: Binding<AppLanguage> {
        Binding(
            get: { model.language },
            set: { (chosen: AppLanguage) in model.language = chosen }
        )
    }
}

/// One language's title and text, written in that language's direction.
private struct BroadcastLanguageFields: View {
    let model: NotificationBroadcastFormModel
    let language: AppLanguage

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            MahamTextField(
                localizer(.title) + " *",
                text: title,
                prompt: localizer(.enterTitleParam, language.englishName),
                error: localizer.text(model.titleError(for: language))
            )
            .textInputAutocapitalization(.sentences)
            MahamTextArea(
                localizer(.description),
                text: description,
                prompt: localizer(.enterDescriptionParam, language.englishName),
                error: localizer.text(model.descriptionError(for: language)),
                maxLength: NotificationBroadcastFormModel.descriptionRule.maxLength,
                isRequired: true
            )
            .textInputAutocapitalization(.sentences)
        }
        .environment(\.layoutDirection, language.isRightToLeft ? .rightToLeft : .leftToRight)
    }

    private var title: Binding<String> {
        Binding(
            get: { model.title(for: language) },
            set: { (text: String) in model.setTitle(text, for: language) }
        )
    }

    private var description: Binding<String> {
        Binding(
            get: { model.description(for: language) },
            set: { (text: String) in model.setDescription(text, for: language) }
        )
    }
}
