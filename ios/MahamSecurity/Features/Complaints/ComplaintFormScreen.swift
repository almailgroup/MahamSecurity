import MahamCore
import MahamFeatures
import SwiftUI

/// Raising a complaint, or changing one that waits for review.
struct ComplaintFormScreen: View {
    let complaint: Complaint?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: ComplaintFormModel?

    var body: some View {
        Group {
            if let model {
                ComplaintForm(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(complaint == nil ? .complaints : .updateComplaint))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeComplaintFormModel(complaint: complaint)
            }
        }
    }
}

private struct ComplaintForm: View {
    let model: ComplaintFormModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @Environment(MessageCenter.self) private var messages
    @State private var pickRequest: FilePickRequest?

    var body: some View {
        MahamScreen {
            MahamTextField(
                localizer(.title),
                text: subject,
                prompt: localizer(.pleaseEnterTitle),
                error: localizer.text(model.subjectError)
            )
            .formField(ComplaintFormField.subject)
            MahamTextArea(
                localizer(.description),
                text: description,
                prompt: localizer(.pleaseEnterDescription),
                error: localizer.text(model.descriptionError),
                maxLength: ComplaintFormModel.descriptionLimit
            )
            .formField(ComplaintFormField.description)
            ComplaintRoleField(model: model)
                .formField(ComplaintFormField.role)
            ComplaintPriorityField(model: model)
            DocumentFilesField(
                title: localizer(.documents),
                storedFiles: storedFiles,
                pickedFiles: model.newFiles,
                onRemoveStored: { (index: Int) in model.removeStoredDocument(at: index) },
                onRemovePicked: { (id: PickedFile.ID) in model.removeNewFile(id: id) },
                onAdd: askForFiles
            )
        }
        .formCheckFeedback(model.check)
        .safeAreaInset(edge: .bottom) {
            BottomActionButton(title: localizer(model.saveTitle), systemImage: "checkmark", size: .key, isLoading: model.isSaving) {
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
        .filePicker($pickRequest) { (files: [PickedFile]) in
            model.addFiles(files)
        }
        .task {
            await model.start()
        }
    }

    private var storedFiles: [StoredFileItem] {
        StoredFileItem.items(model.storedDocuments, configuration: app.configuration)
    }

    private var subject: Binding<String> {
        Binding(
            get: { model.subject },
            set: { (text: String) in model.setSubject(text) }
        )
    }

    private var description: Binding<String> {
        Binding(
            get: { model.description },
            set: { (text: String) in model.setDescription(text) }
        )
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

/// "Assign To": the role the complaint is meant for.
private struct ComplaintRoleField: View {
    let model: ComplaintFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.assignTo), error: localizer.text(model.roleError)) {
            if model.isLoadingRoles {
                ProgressView()
                    .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                    .accessibilityLabel(localizer(.loading))
            } else if model.isRoleFixed {
                FixedFieldValue(text: model.selectedRole?.roleName ?? "")
            } else {
                NavigationLink {
                    OptionListScreen(
                        title: localizer(.selectRole),
                        options: choices,
                        selectedID: model.selectedRole?.id,
                        emptyTitle: localizer(.noDataFound)
                    ) { (id: String?) in
                        guard let id else { return }
                        model.selectRole(id: id)
                    }
                } label: {
                    FieldValueLabel(text: model.selectedRole?.roleName, placeholder: localizer(.selectRole))
                }
                .buttonStyle(.plain)
            }
        }
    }

    private var choices: [OptionChoice] {
        model.roles.map { (role: AssignableRole) in OptionChoice(id: role.id, label: role.roleName ?? "") }
    }
}

/// Low, medium, high or urgent.
private struct ComplaintPriorityField: View {
    let model: ComplaintFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.priority)) {
            Menu {
                ForEach(TaskPriority.allCases, id: \.self) { (priority: TaskPriority) in
                    Button(localizer(priority.title)) {
                        model.selectPriority(priority)
                    }
                }
            } label: {
                FieldValueLabel(
                    text: localizer(model.priority.title),
                    placeholder: localizer(.selectPriority),
                    systemImage: "chevron.up.chevron.down"
                )
            }
            .buttonStyle(.plain)
        }
    }
}

/// "Reply Complaint": the assignee's status, answer and files.
struct ComplaintReplyScreen: View {
    let complaint: Complaint

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: ComplaintReplyModel?

    var body: some View {
        Group {
            if let model {
                ComplaintReplyContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.replyComplaint))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeComplaintReplyModel(complaint: complaint)
            }
        }
    }
}

private struct ComplaintReplyContent: View {
    let model: ComplaintReplyModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canUse {
            ComplaintReplyForm(model: model)
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }
}

private struct ComplaintReplyForm: View {
    let model: ComplaintReplyModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @Environment(MessageCenter.self) private var messages
    @State private var pickRequest: FilePickRequest?

    var body: some View {
        MahamScreen {
            statusField
            MahamTextArea(
                localizer(.reply),
                text: reply,
                prompt: localizer(.pleaseEnterYourReply),
                error: localizer.text(model.replyError),
                maxLength: ComplaintReplyModel.replyLimit
            )
            .formField(ComplaintReplyField.reply)
            DocumentFilesField(
                title: localizer(.documents),
                storedFiles: storedFiles,
                pickedFiles: model.newFiles,
                onRemoveStored: { (index: Int) in model.removeStoredDocument(at: index) },
                onRemovePicked: { (id: PickedFile.ID) in model.removeNewFile(id: id) },
                onAdd: askForFiles
            )
        }
        .formCheckFeedback(model.check)
        .safeAreaInset(edge: .bottom) {
            BottomActionButton(title: localizer(.update), systemImage: "checkmark", size: .key, isLoading: model.isSaving) {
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
        .filePicker($pickRequest) { (files: [PickedFile]) in
            model.addFiles(files)
        }
    }

    private var statusField: some View {
        LabeledField(localizer(.complaintStatus)) {
            Menu {
                ForEach(model.statusChoices, id: \.self) { (status: ComplaintStatus) in
                    Button(localizer(status.title)) {
                        model.selectStatus(status)
                    }
                }
            } label: {
                FieldValueLabel(
                    text: localizer(model.status.title),
                    placeholder: localizer(.updateStatus),
                    systemImage: "chevron.up.chevron.down"
                )
            }
            .buttonStyle(.plain)
        }
    }

    private var storedFiles: [StoredFileItem] {
        StoredFileItem.items(model.storedDocuments, configuration: app.configuration)
    }

    private var reply: Binding<String> {
        Binding(
            get: { model.reply },
            set: { (text: String) in model.setReply(text) }
        )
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
