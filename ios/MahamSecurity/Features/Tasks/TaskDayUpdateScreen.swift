import MahamCore
import MahamFeatures
import SwiftUI

/// The assignee's "Update Task": the day's new status, a note and files. Opened by the
/// day's "Complete" button, it starts on Complete with the photo first.
struct TaskDayUpdateScreen: View {
    let day: TaskDay
    var completes = false

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: TaskDayUpdateModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.updateTask))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeTaskDayUpdateModel(day: day, completes: completes)
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            TaskDayUpdateForm(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct TaskDayUpdateForm: View {
    let model: TaskDayUpdateModel

    @Environment(Localizer.self) private var localizer
    @Environment(MessageCenter.self) private var messages
    @State private var pickRequest: FilePickRequest?
    /// The camera opens by itself once, when "Complete" opened the form.
    @State private var hasOpenedCamera = false

    var body: some View {
        MahamScreen {
            TaskStatusField(model: model)
            if model.opensCameraFirst {
                files
                noteField
            } else {
                noteField
                files
            }
        }
        .formCheckFeedback(model.check)
        .safeAreaInset(edge: .bottom) {
            MahamButton(localizer(.submit), systemImage: "checkmark", size: .key, isLoading: model.isSubmitting) {
                Task {
                    await model.submit()
                }
            }
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
        }
        .overlay {
            if model.isSubmitting {
                BlockingLoaderView()
            }
        }
        .filePicker($pickRequest) { (files: [PickedFile]) in
            model.addFiles(files)
        }
        .task {
            openCameraFirst()
        }
    }

    private var noteField: some View {
        MahamTextArea(
            localizer(.notes),
            text: note,
            prompt: localizer(.pleaseAddNotes),
            error: localizer.text(model.noteError),
            maxLength: TaskDayUpdateModel.noteMaximum,
            isRequired: model.requiresCompletionDetails
        )
        .formField(TaskDayUpdateModel.Field.note)
    }

    private var files: some View {
        TaskDayUpdateFiles(model: model, onAdd: askForFiles)
            .formField(TaskDayUpdateModel.Field.files)
    }

    /// "Complete" leads straight to the shutter; the library stays a tap away on the
    /// files field.
    private func openCameraFirst() {
        guard model.opensCameraFirst, !hasOpenedCamera, model.files.isEmpty else { return }
        hasOpenedCamera = true
        pickRequest = FilePickRequest(sources: [.camera], allowsPDF: false, selectionLimit: 1, asksForSource: false)
    }

    private var note: Binding<String> {
        Binding(
            get: { model.note },
            set: { (text: String) in model.setNote(text) }
        )
    }

    private func askForFiles() {
        if let refusal = model.addFilesRefusal() {
            messages.show(refusal, kind: .error)
            return
        }
        pickRequest = FilePickRequest(
            sources: [.library, .files],
            allowsPDF: model.fileRules.allowsPDF,
            selectionLimit: TaskDayUpdateModel.maxFiles - model.files.count
        )
    }
}

/// The status menu: in progress or complete; locked once the day is complete.
private struct TaskStatusField: View {
    let model: TaskDayUpdateModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.status)) {
            if model.isStatusLocked {
                FieldValueLabel(text: localizer(model.status.title), placeholder: localizer(.status), isEnabled: false)
            } else {
                Menu {
                    ForEach(model.statusChoices, id: \.self) { (status: TaskDayStatus) in
                        Button(localizer(status.title)) {
                            model.selectStatus(status)
                        }
                    }
                } label: {
                    FieldValueLabel(
                        text: model.selectedStatus.map { (status: TaskDayStatus) in localizer(status.title) },
                        placeholder: localizer(.status),
                        systemImage: "chevron.up.chevron.down"
                    )
                }
                .buttonStyle(.plain)
            }
        }
    }
}

/// The picked files, with the button that adds more and the error of a missing file.
private struct TaskDayUpdateFiles: View {
    let model: TaskDayUpdateModel
    let onAdd: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(model.requiresCompletionDetails ? localizer(.taskDocuments) + " *" : localizer(.taskDocuments)) {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                if !model.files.isEmpty {
                    PickedFilesWrap(files: model.files) { (id: PickedFile.ID) in
                        model.removeFile(id: id)
                    }
                }
                Button(action: onAdd) {
                    FieldValueLabel(text: nil, placeholder: localizer(.uploadDocuments), systemImage: "paperclip")
                }
                .buttonStyle(.plain)
                if let error = localizer.text(model.filesError) {
                    Text(error)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.error)
                }
            }
        }
    }
}

/// Picked files in rows that wrap.
struct PickedFilesWrap: View {
    let files: [PickedFile]
    let onRemove: (PickedFile.ID) -> Void

    private var columns: [GridItem] {
        [GridItem(.adaptive(minimum: 96), spacing: MahamSpacing.small, alignment: .leading)]
    }

    var body: some View {
        LazyVGrid(columns: columns, alignment: .leading, spacing: MahamSpacing.small) {
            ForEach(files) { (file: PickedFile) in
                PickedFileTile(name: file.fileName, imageData: file.isImage ? file.data : nil) {
                    onRemove(file.id)
                }
            }
        }
    }
}
