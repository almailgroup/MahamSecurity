import MahamCore
import MahamFeatures
import SwiftUI

/// Writing a news item or an announcement, or changing one: a title and a rich text in
/// each of the four languages, who it is sent to, the roles of an item for the company's
/// staff, and up to six files.
struct BulletinFormScreen: View {
    let arguments: BulletinFormArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: BulletinFormModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(arguments.kind.formTitle(isEditing: arguments.isEditing)))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeBulletinFormModel(arguments: arguments)
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            BulletinFormContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct BulletinFormContent: View {
    let model: BulletinFormModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.mayOpen {
            BulletinForm(model: model)
                .task {
                    await model.start()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }
}

private struct BulletinForm: View {
    let model: BulletinFormModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @Environment(MessageCenter.self) private var messages
    @State private var pickRequest: FilePickRequest?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                BulletinContentFields(model: model)
                BulletinAudienceField(model: model)
                if model.showsRoles {
                    BulletinRolesField(model: model)
                }
                DocumentFilesField(
                    title: localizer(.documents),
                    storedFiles: StoredFileItem.items(model.storedDocuments, configuration: app.configuration),
                    pickedFiles: model.newFiles,
                    onRemoveStored: { (index: Int) in model.removeStoredDocument(at: index) },
                    onRemovePicked: { (id: PickedFile.ID) in model.removeNewFile(id: id) },
                    onAdd: askForFiles
                )
            }
            .padding(MahamSpacing.normal)
            .frame(maxWidth: MahamSize.readableWidth)
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .safeAreaInset(edge: .bottom) {
            MahamButton(localizer(model.saveTitle), isLoading: model.isSaving) {
                KeyboardControl.dismiss()
                Task {
                    await model.save()
                }
            }
            .disabled(!model.canSave)
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
            .frame(maxWidth: MahamSize.readableWidth)
        }
        .overlay {
            if model.isSaving {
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

/// "Send To": who reads the item.
private struct BulletinAudienceField: View {
    let model: BulletinFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.sendTo) + " *") {
            Picker(localizer(.sendTo), selection: audience) {
                ForEach(BulletinFormModel.audiences) { (option: PolicyAudience) in
                    Text(localizer(option.title)).tag(option)
                }
            }
            .pickerStyle(.menu)
            .frame(maxWidth: .infinity, alignment: .leading)
            .frame(minHeight: MahamSize.control)
            .padding(.horizontal, MahamSpacing.small)
            .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        }
    }

    private var audience: Binding<PolicyAudience> {
        Binding(
            get: { model.audience },
            set: { (chosen: PolicyAudience) in
                Task {
                    await model.selectAudience(chosen)
                }
            }
        )
    }
}

/// "Roles": the company's staff roles the item is for, chosen in a sheet.
private struct BulletinRolesField: View {
    let model: BulletinFormModel

    @Environment(Localizer.self) private var localizer
    @State private var showsRoles: Bool = false

    var body: some View {
        LabeledField(localizer(.roles) + " *") {
            Button {
                showsRoles = true
            } label: {
                HStack(spacing: MahamSpacing.small) {
                    FieldValueLabel(text: summary, placeholder: localizer(.selectRoles), systemImage: "person.2")
                    if model.isLoadingRoles {
                        ProgressView()
                    }
                }
            }
            .buttonStyle(.plain)
        }
        .sheet(isPresented: $showsRoles) {
            BulletinRolesSheet(model: model)
        }
    }

    private var summary: String? {
        if model.hasAllRoles {
            return localizer(.all)
        }
        let names: [String] = model.selectedRoleNames
        return names.isEmpty ? nil : names.joined(separator: ", ")
    }
}

/// The list of roles to tick. "All" stands alone.
private struct BulletinRolesSheet: View {
    let model: BulletinFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(.selectRoles), detents: [.medium, .large]) {
            if model.roleOptions.count <= 1 && !model.isLoadingRoles {
                EmptyStateView(title: localizer(.noRolesAvailable), systemImage: "person.2.slash")
            } else {
                MahamCard(padding: 0) {
                    VStack(spacing: 0) {
                        ForEach(model.roleOptions) { (option: PolicyRoleOption) in
                            row(option)
                            if option.id != model.roleOptions.last?.id {
                                MahamRowDivider()
                                    .padding(.leading, MahamSpacing.normal)
                            }
                        }
                    }
                }
            }
        }
    }

    private func row(_ option: PolicyRoleOption) -> some View {
        let isSelected: Bool = model.isSelected(option)
        return Button {
            model.toggle(option)
        } label: {
            MahamListRow(option.isAll ? localizer(.all) : (option.name ?? ""), showsChevron: false) {
                Image(systemName: isSelected ? "checkmark.square.fill" : "square")
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(isSelected ? MahamColor.brand : MahamColor.textSecondary)
                    .accessibilityHidden(true)
            }
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}

/// The title and the text of the selected language, behind the language tabs.
private struct BulletinContentFields: View {
    let model: BulletinFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            header
            Picker(localizer(.contentByLanguage), selection: language) {
                ForEach(BulletinFormModel.languages) { (option: AppLanguage) in
                    Text(tabTitle(option)).tag(option)
                }
            }
            .pickerStyle(.segmented)
            BulletinLanguageFields(model: model, language: model.language)
                .id(model.language)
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
        }
    }

    /// A tab with a mistake is marked with an exclamation mark.
    private func tabTitle(_ option: AppLanguage) -> String {
        model.hasError(in: option) ? option.tabLabel + " !" : option.tabLabel + " *"
    }

    private var language: Binding<AppLanguage> {
        Binding(
            get: { model.language },
            set: { (chosen: AppLanguage) in model.language = chosen }
        )
    }
}

/// One language's title field and rich text editor, written in that language's direction.
private struct BulletinLanguageFields: View {
    let model: BulletinFormModel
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
            .environment(\.layoutDirection, direction)
            descriptionField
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

    private var title: Binding<String> {
        Binding(
            get: { model.title(for: language) },
            set: { (text: String) in model.setTitle(text, for: language) }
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
