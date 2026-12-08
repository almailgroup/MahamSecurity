import MahamCore
import MahamFeatures
import SwiftUI

/// Sending an email from Settings: who it goes to, the roles or people of that audience, a
/// subject and a rich text in each of the four languages, and up to six files.
struct SendEmailFormScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: SendEmailFormModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.sendEmail))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeSendEmailFormModel()
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            SendEmailFormContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct SendEmailFormContent: View {
    let model: SendEmailFormModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.mayOpen {
            SendEmailForm(model: model)
                .task {
                    await model.start()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }
}

private struct SendEmailForm: View {
    let model: SendEmailFormModel

    @Environment(Localizer.self) private var localizer
    @Environment(MessageCenter.self) private var messages
    @State private var pickRequest: FilePickRequest?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                SendEmailTargetField(model: model)
                SendEmailChoiceField(model: model)
                    .formField(BroadcastFormField.audience)
                SendEmailContentFields(model: model)
                DocumentFilesField(
                    title: localizer(.attachments, String(model.files.count)),
                    storedFiles: [],
                    pickedFiles: model.files,
                    onRemoveStored: { (_: Int) in },
                    onRemovePicked: { (id: PickedFile.ID) in model.removeFile(id: id) },
                    onAdd: askForFiles
                )
            }
            .padding(MahamSpacing.normal)
            .frame(maxWidth: MahamSize.readableWidth)
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .formCheckFeedback(model.check)
        .safeAreaInset(edge: .bottom) {
            BottomActionButton(title: localizer(.send), systemImage: "paperplane.fill", size: .key, isLoading: model.isSending) {
                KeyboardControl.dismiss()
                Task {
                    await model.send()
                }
            }
        }
        .overlay {
            if model.isSending {
                BlockingLoaderView()
            }
        }
        .filePicker($pickRequest) { (files: [PickedFile]) in
            model.addFiles(files)
        }
    }

    private func askForFiles() {
        if let refusal = model.addFilesRefusal() {
            messages.show(refusal, kind: .error)
            return
        }
        pickRequest = FilePickRequest(
            sources: [.camera, .library, .files],
            allowsPDF: true,
            selectionLimit: max(1, model.remainingFiles)
        )
    }
}

/// "Visible To": the audience.
private struct SendEmailTargetField: View {
    let model: SendEmailFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.visibleToRequired)) {
            MahamMenuPicker(localizer(.visibleToRequired), selection: target, options: SendEmailFormModel.targets) { (option: BroadcastTarget) in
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
private struct SendEmailChoiceField: View {
    let model: SendEmailFormModel

    @Environment(Localizer.self) private var localizer
    @State private var picker: BroadcastPickerRequest?

    var body: some View {
        LabeledField(localizer(model.choiceFieldTitle) + " *", error: localizer.text(model.audienceError)) {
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
}

/// The subject and the text of the selected language, behind the language tabs that
/// switch both.
private struct SendEmailContentFields: View {
    let model: SendEmailFormModel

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
            MahamSegmentedPicker(localizer(.contentByLanguage), selection: language, options: SendEmailFormModel.languages) { (option: AppLanguage) in
                model.hasError(in: option) ? option.tabLabel + " !" : option.tabLabel + " *"
            }
            SendEmailLanguageFields(model: model, language: model.language)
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

/// One language's subject and rich text, written in that language's direction.
private struct SendEmailLanguageFields: View {
    let model: SendEmailFormModel
    let language: AppLanguage

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            MahamTextField(
                localizer(.subject) + " *",
                text: subject,
                prompt: localizer(.enterTitleParam, language.englishName),
                error: localizer.text(model.subjectError(for: language))
            )
            .textInputAutocapitalization(.sentences)
            .environment(\.layoutDirection, direction)
            .formField(BroadcastFormField.title)
            descriptionField
                .formField(BroadcastFormField.description)
        }
    }

    private var descriptionField: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(localizer(.description) + " *")
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
            RichTextEditor(
                document: model.description(for: language),
                revision: 0,
                isRightToLeft: language.isRightToLeft,
                labels: labels,
                onChange: { (document: RichTextDocument) in
                    model.setDescription(document, for: language)
                }
            )
            .frame(height: 240)
            .overlay(alignment: .topLeading) {
                if !model.description(for: language).hasText {
                    Text(localizer(.enterDescriptionParam, language.englishName))
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textSecondary)
                        .padding(.horizontal, 13)
                        .padding(.vertical, 12)
                        .allowsHitTesting(false)
                        .environment(\.layoutDirection, direction)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
            .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
            .overlay {
                RoundedRectangle.mahamRounded(MahamRadius.medium)
                    .strokeBorder(descriptionError == nil ? MahamColor.outline : MahamColor.error, lineWidth: 1)
            }
            .accessibilityLabel(localizer(.description))
            if let descriptionError {
                Text(descriptionError)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.error)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    private var descriptionError: String? {
        localizer.text(model.descriptionError(for: language))
    }

    private var direction: LayoutDirection {
        language.isRightToLeft ? .rightToLeft : .leftToRight
    }

    private var subject: Binding<String> {
        Binding(
            get: { model.subject(for: language) },
            set: { (text: String) in model.setSubject(text, for: language) }
        )
    }

    private var labels: RichTextEditorLabels {
        RichTextEditorLabels(
            bold: localizer(.richTextBold),
            italic: localizer(.richTextItalic),
            underline: localizer(.richTextUnderline),
            bulletedList: localizer(.richTextBulletedList),
            numberedList: localizer(.richTextNumberedList),
            insertLink: localizer(.insertURL),
            hideKeyboard: localizer(.close),
            linkText: localizer(.pleaseEnterTextForYourLink),
            linkAddress: localizer(.pleaseEnterTheLinkURL),
            invalidLink: localizer(.pleaseEnterValidLink),
            ok: localizer(.ok),
            cancel: localizer(.cancel)
        )
    }
}
