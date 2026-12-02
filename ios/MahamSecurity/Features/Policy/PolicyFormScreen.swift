import MahamCore
import MahamFeatures
import SwiftUI

/// Adding a policy, or editing one: template, who sees it, the roles of a policy for the
/// company's staff, and a title and a rich text in each of the four languages.
struct PolicyFormScreen: View {
    let policy: Policy?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: PolicyFormModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(Route.policyForm(policy).title ?? LKey.addPolicy))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makePolicyFormModel(policy: policy)
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            PolicyFormContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct PolicyFormContent: View {
    let model: PolicyFormModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer

    var body: some View {
        if model.canSave {
            form
                .task {
                    await model.start()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var form: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                PolicyTemplateField(model: model)
                PolicyAudienceField(model: model)
                if model.showsRoles {
                    PolicyRolesField(model: model)
                }
                PolicyContentFields(model: model)
            }
            .padding(MahamSpacing.normal)
            .frame(maxWidth: MahamSize.readableWidth)
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .safeAreaInset(edge: .bottom) {
            MahamButton(localizer(model.saveTitle), isLoading: model.isSaving) {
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

/// The value of a field that opens a menu or a list, or its placeholder.
private struct PolicyFieldValue: View {
    let text: String?
    let placeholder: String
    var isLoading: Bool = false

    var body: some View {
        HStack(spacing: MahamSpacing.small) {
            Text(text ?? placeholder)
                .font(MahamFont.body)
                .foregroundStyle(text == nil ? MahamColor.textSecondary : MahamColor.textPrimary)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
            if isLoading {
                ProgressView()
            } else {
                Image(systemName: "chevron.up.chevron.down")
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .accessibilityHidden(true)
            }
        }
        .padding(.horizontal, MahamSpacing.normal)
        .frame(minHeight: MahamSize.control)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        .contentShape(Rectangle())
    }
}

/// "Policy Template": a menu of the platform's templates.
private struct PolicyTemplateField: View {
    let model: PolicyFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.policyTemplate)) {
            Menu {
                ForEach(Array(model.templates.enumerated()), id: \.offset) { (item: (offset: Int, element: PolicyTemplate)) in
                    Button(title(of: item.element)) {
                        model.selectTemplate(item.element)
                    }
                }
            } label: {
                PolicyFieldValue(
                    text: model.selectedTemplate.map { (template: PolicyTemplate) in title(of: template) },
                    placeholder: localizer(.selectPolicyTemplate),
                    isLoading: model.isLoadingTemplates
                )
            }
            .disabled(model.templates.isEmpty)
        }
    }

    private func title(of template: PolicyTemplate) -> String {
        let text: String = template.title.text(for: localizer.language.code)
        return text.isEmpty ? (template.id ?? "") : text
    }
}

/// "Visible To": who reads the policy.
private struct PolicyAudienceField: View {
    let model: PolicyFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.visibleTo) + " *") {
            Picker(localizer(.visibleTo), selection: audience) {
                ForEach(PolicyAudience.formOrder) { (option: PolicyAudience) in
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

/// "Roles": the company's staff roles the policy is for, chosen in a sheet.
private struct PolicyRolesField: View {
    let model: PolicyFormModel

    @Environment(Localizer.self) private var localizer
    @State private var showsRoles: Bool = false

    var body: some View {
        LabeledField(localizer(.roles) + " *") {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Button {
                    showsRoles = true
                } label: {
                    PolicyFieldValue(text: summary, placeholder: localizer(.selectRoles), isLoading: model.isLoadingRoles)
                }
                .buttonStyle(.plain)
                if let error = localizer.text(model.rolesError) {
                    Text(error)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.error)
                }
            }
        }
        .sheet(isPresented: $showsRoles) {
            PolicyRolesSheet(model: model)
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
private struct PolicyRolesSheet: View {
    let model: PolicyFormModel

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
private struct PolicyContentFields: View {
    let model: PolicyFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            header
            Picker(localizer(.contentByLanguage), selection: language) {
                ForEach(PolicyFormModel.languages) { (option: AppLanguage) in
                    Text(option.tabLabel + " *").tag(option)
                }
            }
            .pickerStyle(.segmented)
            PolicyLanguageFields(model: model, language: model.language)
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

    private var language: Binding<AppLanguage> {
        Binding(
            get: { model.language },
            set: { (chosen: AppLanguage) in model.language = chosen }
        )
    }
}

/// One language's title field and rich text editor, written in that language's direction.
private struct PolicyLanguageFields: View {
    let model: PolicyFormModel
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
                revision: model.descriptionRevision,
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
