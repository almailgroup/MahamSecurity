import MahamCore
import MahamFeatures
import SwiftUI

/// "Company Settings": the company's name, address, zip code, time zone and logo. Without
/// the update key the form is shown read only and has no "Update" button.
struct CompanySettingsScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: CompanySettingsModel?

    var body: some View {
        Group {
            if let model {
                CompanySettingsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.companySettings))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeCompanySettingsModel()
            }
        }
    }
}

private struct CompanySettingsContent: View {
    let model: CompanySettingsModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canView {
            LoadPhaseView(model.phase, retry: retry) {
                CompanySettingsForm(model: model)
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

private struct CompanySettingsForm: View {
    @Bindable var model: CompanySettingsModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamScreen(spacing: MahamSpacing.normal) {
            Group {
                MahamTextField(
                    localizer(.companyName),
                    text: $model.name,
                    prompt: localizer(.pleaseEnterCompanyName),
                    error: localizer.text(model.error(for: .name))
                )
                .textContentType(.organizationName)
                .formField(CompanySettingsModel.Field.name)
                MahamTextField(
                    localizer(.addressLabel),
                    text: $model.addressLine,
                    prompt: localizer(.pleaseEnterAddress),
                    error: localizer.text(model.error(for: .address))
                )
                .textContentType(.fullStreetAddress)
                .formField(CompanySettingsModel.Field.address)
            }
            .disabled(!model.canUpdate)
            PlaceAddressFields(model: model)
                .formField(CompanySettingsModel.Field.places)
            MahamTextField(
                localizer(.zipCode),
                text: $model.zipCode,
                prompt: localizer(.pleaseEnterZipcode),
                error: localizer.text(model.error(for: .zipCode))
            )
            .textContentType(.postalCode)
            .disabled(!model.canUpdate)
            .formField(CompanySettingsModel.Field.zipCode)
            CompanyTimezoneField(model: model)
                .formField(CompanySettingsModel.Field.timezone)
            CompanyLogoField(model: model)
        }
        .scrollDismissesKeyboard(.interactively)
        .formCheckFeedback(model.check)
        .safeAreaInset(edge: .bottom) {
            if model.canUpdate {
                MahamButton(localizer(.update), systemImage: "checkmark", size: .key, isLoading: model.isSaving) {
                    KeyboardControl.dismiss()
                    Task {
                        await model.save()
                    }
                }
                .disabled(!model.isSaveAvailable)
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.vertical, MahamSpacing.small)
                .frame(maxWidth: MahamSize.readableWidth)
            }
        }
        .overlay {
            if model.isSaving {
                BlockingLoaderView()
            }
        }
    }
}

/// The attendance time zone, shown as stored: it is set elsewhere, not on this form.
private struct CompanyTimezoneField: View {
    let model: CompanySettingsModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.timezone), error: localizer.text(model.error(for: .timezone))) {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                FieldValueLabel(
                    text: model.timezone.isEmpty ? nil : model.timezone,
                    placeholder: localizer(.pleaseSelectTimezone),
                    isEnabled: false
                )
                if let error = localizer.text(model.error(for: .timezone)) {
                    Text(error)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.error)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
    }
}

/// The one SVG logo: the stored one or one picked now, which replaces it on "Update".
private struct CompanyLogoField: View {
    let model: CompanySettingsModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var pickRequest: FilePickRequest?
    @State private var viewer: AttachmentRequest?

    var body: some View {
        Group {
            if model.canUpdate {
                DocumentFilesField(
                    title: localizer(.companyLogo),
                    storedFiles: storedFiles,
                    pickedFiles: model.newLogo.map { (file: PickedFile) in [file] } ?? [],
                    onRemoveStored: { (_: Int) in model.removeStoredLogo() },
                    onRemovePicked: { (_: PickedFile.ID) in model.removeNewLogo() },
                    onAdd: askForLogo,
                    allowsAdding: !model.hasLogo
                )
            } else {
                LabeledField(localizer(.companyLogo)) {
                    if let attachment = storedLogo {
                        AttachmentGrid(attachments: [attachment]) { (opened: TaskAttachment) in
                            viewer = AttachmentRequest(attachment: opened)
                        }
                    } else {
                        Text("-")
                            .font(MahamFont.body)
                            .foregroundStyle(MahamColor.textPrimary)
                    }
                }
            }
        }
        .filePicker($pickRequest) { (files: [PickedFile]) in
            model.addLogo(files)
        }
        .fullScreenCover(item: $viewer) { (request: AttachmentRequest) in
            AttachmentViewer(attachment: request.attachment)
        }
    }

    private var storedLogo: TaskAttachment? {
        model.storedLogoAttachment(configuration: app.configuration)
    }

    private var storedFiles: [StoredFileItem] {
        storedLogo.map { (attachment: TaskAttachment) in [StoredFileItem(index: 0, attachment: attachment)] } ?? []
    }

    private func askForLogo() {
        KeyboardControl.dismiss()
        pickRequest = FilePickRequest(
            sources: [.files],
            allowsPDF: false,
            selectionLimit: 1,
            allowsImages: false,
            allowsSVG: true,
            asksForSource: false
        )
    }
}
