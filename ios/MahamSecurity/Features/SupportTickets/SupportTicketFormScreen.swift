import MahamCore
import MahamFeatures
import SwiftUI

/// "Create New Ticket": the title, the message, for a guard or a site supervisor the role
/// it goes to, and up to five files.
struct SupportTicketFormScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: SupportTicketFormModel?

    var body: some View {
        Group {
            if let model {
                SupportTicketForm(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.createNewTicket))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeSupportTicketFormModel()
            }
        }
    }
}

private struct SupportTicketForm: View {
    let model: SupportTicketFormModel

    @Environment(Localizer.self) private var localizer
    @State private var pickRequest: FilePickRequest?

    var body: some View {
        MahamScreen {
            MahamTextField(
                localizer(.ticketTitle),
                text: title,
                prompt: localizer(.pleaseEnterTicketTitle),
                error: localizer.text(model.titleError),
                maxLength: SupportTicketFormModel.titleMaxLength
            )
            .formField(SupportTicketFormField.title)
            MahamTextArea(
                localizer(.writeMessage),
                text: message,
                prompt: localizer(.pleaseEnterMessageHere),
                error: localizer.text(model.messageError),
                maxLength: SupportTicketFormModel.messageMaxLength
            )
            .formField(SupportTicketFormField.message)
            if model.requiresRole {
                rolePicker
                    .formField(SupportTicketFormField.role)
            }
            SupportFilesField(files: model.files, canAdd: model.canAddFiles, onAdd: pickFiles) { (id: PickedFile.ID) in
                model.removeFile(id: id)
            }
            MahamButton(localizer(.submit), systemImage: "checkmark", size: .key, isLoading: model.isSubmitting) {
                Task {
                    await model.submit()
                }
            }
            .disabled(model.isSubmitting)
        }
        .formCheckFeedback(model.check)
        .filePicker($pickRequest) { (files: [PickedFile]) in
            model.addFiles(files)
        }
        .task {
            await model.start()
        }
    }

    private var title: Binding<String> {
        Binding(get: { model.title }, set: { (text: String) in model.setTitle(text) })
    }

    private var message: Binding<String> {
        Binding(get: { model.message }, set: { (text: String) in model.setMessage(text) })
    }

    private var rolePicker: some View {
        LabeledField(localizer(.assignTo), error: localizer.text(model.roleError)) {
            if model.isLoadingRoles {
                ProgressView()
                    .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                    .accessibilityLabel(localizer(.loading))
            } else if model.isRoleFixed {
                FixedFieldValue(text: model.selectedRole?.roleName ?? "")
            } else {
                Menu {
                    ForEach(model.roles) { (role: AssignableRole) in
                        Button(role.roleName ?? "") {
                            model.selectRole(id: role.id)
                        }
                    }
                } label: {
                    FieldValueLabel(
                        text: model.selectedRole?.roleName,
                        placeholder: localizer(model.roles.isEmpty ? .noDataFound : .selectRole),
                        systemImage: "chevron.up.chevron.down"
                    )
                }
                .buttonStyle(.plain)
                .disabled(model.roles.isEmpty)
            }
        }
    }

    private func pickFiles() {
        pickRequest = FilePickRequest(
            sources: [.camera, .library, .files],
            allowsPDF: true,
            selectionLimit: max(1, SupportTicketFiles.ticketRules.maxCount - model.files.count),
            allowsVideos: true
        )
    }
}

/// "Upload File" with the accepted kinds, and the files picked so far.
struct SupportFilesField: View {
    let files: [PickedFile]
    let canAdd: Bool
    let onAdd: () -> Void
    let onRemove: (PickedFile.ID) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            if canAdd {
                Button(action: onAdd) {
                    MahamListRow(
                        localizer(.uploadFile),
                        subtitle: localizer(.uploadPdfJpegPngJpgWebpMp4MovOrMkv),
                        systemImage: "square.and.arrow.up",
                        showsChevron: false
                    )
                    .padding(.horizontal, MahamSpacing.normal)
                    .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
                }
                .buttonStyle(.plain)
            }
            if !files.isEmpty {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: MahamSpacing.small) {
                        ForEach(files) { (file: PickedFile) in
                            PickedFileTile(name: file.fileName, imageData: file.isImage ? file.data : nil) {
                                onRemove(file.id)
                            }
                        }
                    }
                }
            }
        }
    }
}
