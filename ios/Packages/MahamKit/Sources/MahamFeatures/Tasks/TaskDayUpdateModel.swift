import Foundation
import Observation
import MahamCore

/// The assignee's update of a day ("Update Task"): a new status, a note and files
/// (Flutter `AttachNotesDocumentsView`). A day can only move forward: to in progress, then
/// to complete, which needs a note and at least one file picked on this screen.
///
/// Opened by the day's "Complete" button, the form starts on Complete with the photo
/// first: the camera opens by itself, and the note follows.
@MainActor
@Observable
public final class TaskDayUpdateModel {
    public static let maxFiles = 6
    public static let maxFileMegabytes = 30
    /// A note, once typed in: 2 to 255 characters, required to complete the day.
    public static let noteMinimum = 2
    public static let noteMaximum = 255

    public let day: TaskDay
    /// Opened by "Complete": the photo comes first and the camera opens by itself.
    public let opensCameraFirst: Bool
    public private(set) var status: TaskDayStatus
    public private(set) var note: String
    public private(set) var files: [PickedFile] = []
    public private(set) var isSubmitting = false
    /// Set once the note is typed in or the status changed: from then on the note's
    /// rule applies and its mistakes are shown.
    public private(set) var isNoteChecked = false
    /// A tap on "Submit" while the note or the files fail: the screen scrolls to the first
    /// and the phone gives the warning tap. Their messages show as soon as they fail.
    public private(set) var check = FormCheck<Field>()

    /// The form's fields that can fail, top to bottom.
    public enum Field: Hashable, Sendable {
        case note, files
    }

    @ObservationIgnored private let originalStatus: TaskDayStatus?
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let tasks: any TaskRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private let changes: TaskChangeLog

    public init(
        day: TaskDay,
        navigation: NavigationState,
        messages: MessageCenter,
        tasks: any TaskRepository,
        uploads: any UploadRepository,
        changes: TaskChangeLog,
        completes: Bool = false
    ) {
        self.day = day
        self.originalStatus = day.status
        let startsOnComplete = completes && day.status != .completed
        self.opensCameraFirst = startsOnComplete
        self.status = startsOnComplete ? .completed : (day.status ?? .pending)
        self.note = day.note ?? ""
        self.navigation = navigation
        self.messages = messages
        self.tasks = tasks
        self.uploads = uploads
        self.changes = changes
    }

    // MARK: Status

    /// A completed day can only stay completed; there is no way back to pending.
    public var statusChoices: [TaskDayStatus] {
        originalStatus == .completed ? [.completed] : [.inProgress, .completed]
    }

    public var isStatusLocked: Bool { originalStatus == .completed }

    /// The status the picker shows; nil while the day keeps a status it cannot be set to
    /// (pending, rescheduled).
    public var selectedStatus: TaskDayStatus? {
        statusChoices.contains(status) ? status : nil
    }

    public func selectStatus(_ status: TaskDayStatus) {
        guard !isStatusLocked, statusChoices.contains(status) else { return }
        self.status = status
        isNoteChecked = true
    }

    /// Completing needs a note and a file.
    public var requiresCompletionDetails: Bool { status == .completed }

    // MARK: Note

    public func setNote(_ text: String) {
        note = text
        isNoteChecked = true
    }

    private var noteRule: ExtraInputRule {
        ExtraInputRule(
            minLength: Self.noteMinimum,
            maxLength: Self.noteMaximum,
            requiresLetter: false,
            isRequired: isNoteChecked && requiresCompletionDetails
        )
    }

    private var noteFailure: ExtraInputFailure? {
        noteRule.failure(for: note)
    }

    public var noteError: DisplayText? {
        guard isNoteChecked, let failure = noteFailure else { return nil }
        switch failure {
        case .required: return .key(.errorExtraInputRequired)
        case .tooShort: return .key(.minimumMinlengthCharactersRequired, [String(Self.noteMinimum)])
        case .tooLong: return .key(.maximumMaxlengthCharactersOnlyAllowed, [String(Self.noteMaximum)])
        case .noLetter: return .key(.pleaseEnterAValidInput)
        }
    }

    // MARK: Files

    /// The first pick takes pictures; once there are files, documents may be added too, as
    /// in the Flutter form.
    public var fileRules: FilePickRules {
        FilePickRules(
            extensions: files.isEmpty ? FilePickRules.images : FilePickRules.imagesAndPDF,
            maxCount: Self.maxFiles,
            maxMegabytes: Self.maxFileMegabytes
        )
    }

    public var canAddFiles: Bool { files.count < Self.maxFiles }

    /// Tells the user the form is full; nil while files can still be added.
    public func addFilesRefusal() -> DisplayText? {
        canAddFiles ? nil : FilePickRules.countLimit(Self.maxFiles)
    }

    public func addFiles(_ picked: [PickedFile]) {
        let outcome = fileRules.admit(picked, currentCount: files.count)
        files.append(contentsOf: outcome.accepted)
        if let message = outcome.messages.last {
            messages.show(message, kind: .error)
        }
    }

    public func removeFile(id: PickedFile.ID) {
        files.removeAll { $0.id == id }
    }

    public var filesError: DisplayText? {
        requiresCompletionDetails && files.isEmpty ? .key(.pleaseSelectDocument) : nil
    }

    // MARK: Submitting

    /// Checks the form and sends what changed. Afterwards the day is read again and shown
    /// on the screen below; when that read fails, or nothing changed, both this form and
    /// the day close and the list loads again, as in the Flutter app.
    public func submit() async {
        guard !isSubmitting, let dayID = day.id else { return }
        isNoteChecked = true
        // A missing file is said under the file field, as every form says what is missing.
        guard check.attempt(FormCheck.failing((.note, noteFailure != nil), (.files, filesError != nil))) else {
            return
        }

        let trimmedNote = note.trimmingCharacters(in: .whitespacesAndNewlines)
        let statusChanged = status != originalStatus
        guard !trimmedNote.isEmpty || statusChanged || !files.isEmpty else {
            messages.showSuccess(.key(.taskUpdatedSuccessfully))
            changes.recordDayListChange()
            closeDay()
            return
        }

        isSubmitting = true
        defer { isSubmitting = false }
        do {
            let stored = try await TaskUploads.upload(files, with: uploads)
            let kind = Self.updateKind(
                status: status,
                statusChanged: statusChanged,
                hasNote: !trimmedNote.isEmpty || !day.notes.isEmpty,
                hasFiles: !files.isEmpty
            )
            try await tasks.updateTaskDay(TaskDayUpdate(
                dayID: dayID,
                kind: kind,
                status: kind == .notesAndFiles ? nil : status,
                note: trimmedNote.isEmpty ? nil : trimmedNote,
                files: stored
            ))
            messages.showSuccess(.key(.taskUpdatedSuccessfully))
            if let refreshed = try? await tasks.taskDay(id: dayID) {
                changes.recordUpdate(of: refreshed)
                navigation.pop()
            } else {
                changes.recordDayListChange()
                closeDay()
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// The server's update type: a new status with or without a note and files, or a
    /// note and files alone (Flutter `ScheduleTaskUpdateType`).
    static func updateKind(status: TaskDayStatus, statusChanged: Bool, hasNote: Bool, hasFiles: Bool) -> TaskDayUpdateKind {
        guard statusChanged else { return .notesAndFiles }
        switch status {
        case .completed: return .both
        case .inProgress: return hasNote || hasFiles ? .both : .status
        default: return .notesAndFiles
        }
    }

    /// Leaves the form and the day below it.
    private func closeDay() {
        navigation.pop()
        navigation.pop()
    }
}
