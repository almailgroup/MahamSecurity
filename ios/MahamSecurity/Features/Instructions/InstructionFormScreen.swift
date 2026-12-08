import MahamCore
import MahamFeatures
import SwiftUI

/// "Add Instruction" and "Edit Instruction": the site, a title and the instruction as
/// rich text.
struct InstructionFormScreen: View {
    let arguments: InstructionFormArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: InstructionFormModel?

    var body: some View {
        Group {
            if let model {
                InstructionFormContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(arguments.isEditing ? .editInstruction : .addInstruction))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeInstructionFormModel(arguments: arguments)
            }
        }
    }
}

private struct InstructionFormContent: View {
    let model: InstructionFormModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canUse {
            LoadPhaseView(model.phase, retry: retry) {
                InstructionForm(model: model)
            }
            .task {
                await model.start()
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private func retry() {
        Task {
            await model.load()
        }
    }
}

private struct InstructionForm: View {
    let model: InstructionFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                if !model.missingPrerequisites.isEmpty {
                    AccountPrerequisiteBanner(
                        intro: model.prerequisiteIntro,
                        items: model.missingPrerequisites,
                        footer: model.prerequisiteFooter
                    )
                }
                ChoiceField(
                    label: localizer(.site),
                    listTitle: localizer(.selectSite),
                    value: model.siteTitle,
                    placeholder: localizer(.selectSite),
                    options: model.activeSites.map { (site: EmployeeSiteOption) in OptionChoice(id: site.id, label: site.label) },
                    selectedID: model.siteID,
                    emptyTitle: localizer(.noSiteAvailable),
                    isEnabled: model.canChooseSite,
                    error: localizer.text(model.siteError)
                ) { (id: String) in
                    model.selectSite(id: id)
                }
                .formField(InstructionFormField.site)
                MahamTextField(
                    localizer(.title),
                    text: title,
                    prompt: localizer(.pleaseEnterTitle),
                    error: localizer.text(model.titleError)
                )
                .textInputAutocapitalization(.sentences)
                .formField(InstructionFormField.title)
                detailsField
                    .formField(InstructionFormField.details)
            }
            .padding(MahamSpacing.normal)
            .frame(maxWidth: MahamSize.readableWidth)
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .formCheckFeedback(model.check)
        .safeAreaInset(edge: .bottom) {
            BottomActionButton(
                title: localizer(model.saveTitle),
                systemImage: "checkmark",
                isLoading: model.isSaving,
                isEnabled: model.isSaveAvailable
            ) {
                KeyboardControl.dismiss()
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
    }

    /// The instruction in the rich text editor of news and announcements.
    private var detailsField: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(localizer(.instruction))
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
            RichTextEditor(
                document: model.details,
                revision: 0,
                isRightToLeft: localizer.language.isRightToLeft,
                labels: labels,
                onChange: { (document: RichTextDocument) in
                    model.setDetails(document)
                }
            )
            .frame(height: 240)
            .overlay(alignment: .topLeading) {
                if !model.details.hasText {
                    Text(localizer(.pleaseEnterTheInstructions))
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textSecondary)
                        .padding(.horizontal, 13)
                        .padding(.vertical, 12)
                        .allowsHitTesting(false)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
            .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
            .overlay {
                RoundedRectangle.mahamRounded(MahamRadius.medium)
                    .strokeBorder(detailsError == nil ? MahamColor.outline : MahamColor.error, lineWidth: 1)
            }
            .accessibilityLabel(localizer(.instruction))
            if let detailsError {
                Text(detailsError)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.error)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    private var detailsError: String? {
        localizer.text(model.detailsError)
    }

    private var title: Binding<String> {
        Binding(
            get: { model.title },
            set: { (text: String) in model.setTitle(text) }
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
