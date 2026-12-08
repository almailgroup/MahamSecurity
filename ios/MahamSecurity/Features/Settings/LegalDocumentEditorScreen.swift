import MahamCore
import MahamFeatures
import SwiftUI

/// The editor of one legal page: its rich text in each of the four languages, behind
/// language tabs, saved together with "Save". Opened with "Edit" on the page.
struct LegalDocumentEditorScreen: View {
    let type: LegalDocumentType

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: LegalDocumentEditorModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(type.title))
            .navigationBarTitleDisplayMode(.inline)
            // No way back while the texts are on their way.
            .navigationBarBackButtonHidden(model?.isSaving ?? false)
            .task {
                let current: LegalDocumentEditorModel = model ?? app.makeLegalDocumentEditorModel(type: type)
                model = current
                await current.start()
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            LegalDocumentEditorContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct LegalDocumentEditorContent: View {
    let model: LegalDocumentEditorModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer

    var body: some View {
        if model.canEdit {
            phaseContent
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    @ViewBuilder
    private var phaseContent: some View {
        switch model.phase {
        case .idle, .loading:
            LoadingStateView()
        case .failed(let summary):
            ErrorStateView(summary) {
                Task {
                    await model.load()
                }
            }
        case .loaded:
            form
        }
    }

    private var form: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                header
                MahamSegmentedPicker(
                    localizer(.contentByLanguage),
                    selection: language,
                    options: LegalDocumentEditorModel.languages
                ) { (option: AppLanguage) in
                    model.hasError(in: option) ? option.nativeName + " !" : option.nativeName + " *"
                }
                // The language is also the scroll target of an unfinished "Save", which
                // brings the first language with a mistake to the front.
                LegalLanguageEditor(model: model, language: model.language)
                    .id(model.language)
            }
            .padding(MahamSpacing.normal)
            .frame(maxWidth: MahamSize.readableWidth)
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .formCheckFeedback(model.check)
        .safeAreaInset(edge: .bottom) {
            MahamButton(localizer(.save), systemImage: "checkmark", size: .key, isLoading: model.isSaving) {
                save()
            }
            .disabled(!model.canSave)
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
            .frame(maxWidth: MahamSize.readableWidth)
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(localizer(.contentByLanguage) + " *")
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            Text(localizer(.allLanguagesRequiredHint))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private var language: Binding<AppLanguage> {
        Binding(
            get: { model.language },
            set: { (chosen: AppLanguage) in model.language = chosen }
        )
    }

    private func save() {
        KeyboardControl.dismiss()
        Task {
            await model.save()
        }
    }
}

/// One language's rich text editor, written in that language's direction.
private struct LegalLanguageEditor: View {
    let model: LegalDocumentEditorModel
    let language: AppLanguage

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(localizer(.describeYourLegalData) + " *")
                .font(MahamFont.fieldLabel)
                .foregroundStyle(MahamColor.textPrimary)
            RichTextEditor(
                document: model.document(for: language),
                revision: model.revision,
                isRightToLeft: language.isRightToLeft,
                labels: labels,
                onChange: { (document: RichTextDocument) in
                    model.setDocument(document, for: language)
                }
            )
            .frame(height: 320)
            .overlay(alignment: .topLeading) {
                if !model.document(for: language).hasText {
                    Text(localizer(.pleaseEnterYourTitle, localizer(model.type.title)))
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
                    .strokeBorder(error == nil ? MahamColor.outline : MahamColor.error, lineWidth: 1)
            }
            .disabled(model.isSaving)
            .accessibilityLabel(localizer(.describeYourLegalData))
            if let error {
                Text(error)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.error)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    private var error: String? {
        localizer.text(model.error(for: language))
    }

    private var direction: LayoutDirection {
        language.isRightToLeft ? .rightToLeft : .leftToRight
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
