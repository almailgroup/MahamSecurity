import Foundation
import Observation
import MahamCore

/// "Reply Complaint" (Flutter `UpdateComplaintView` and `UpdateComplaintCubit`): the
/// assignee sets the status, writes the answer and attaches up to six files.
@MainActor
@Observable
public final class ComplaintReplyModel {
    public static let replyLimit = 500

    /// The answer's rule once the user has typed in it (`ExtraInput.dirty`), and of the
    /// stored answer (`ExtraInput.pure`). An empty answer never passes.
    static let replyRule = ExtraInputRule(minLength: 2, maxLength: 500, requiresLetter: true)
    static let untouchedReplyRule = ExtraInputRule.untouched

    public let complaint: Complaint
    public let statusChoices: [ComplaintStatus] = ComplaintStatus.replyChoices
    public private(set) var status: ComplaintStatus
    public private(set) var reply: String
    public private(set) var storedDocuments: [TaskDocument]
    public private(set) var newFiles: [PickedFile] = []
    public private(set) var isSaving = false

    @ObservationIgnored private var isReplyEdited = false
    @ObservationIgnored private var removedDocumentIDs: [String] = []
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let complaints: any ComplaintRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private let counts: PendingCounts
    @ObservationIgnored private let changes: ComplaintChangeLog

    public init(
        complaint: Complaint,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        complaints: any ComplaintRepository,
        uploads: any UploadRepository,
        counts: PendingCounts,
        changes: ComplaintChangeLog
    ) {
        self.complaint = complaint
        self.status = complaint.shownStatus
        self.reply = complaint.reply ?? ""
        self.storedDocuments = complaint.replyDocuments
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.complaints = complaints
        self.uploads = uploads
        self.counts = counts
        self.changes = changes
    }

    /// A staff member needs `complaint_reply`.
    public var canUse: Bool {
        session.access.allows(.key(.complaintReply))
    }

    public func selectStatus(_ status: ComplaintStatus) {
        self.status = status
    }

    public func setReply(_ text: String) {
        reply = String(text.prefix(Self.replyLimit))
        isReplyEdited = true
    }

    private var replyFailure: ExtraInputFailure? {
        (isReplyEdited ? Self.replyRule : Self.untouchedReplyRule).failure(for: reply)
    }

    public var replyError: DisplayText? {
        guard isReplyEdited, let replyFailure else { return nil }
        return Self.replyRule.message(for: replyFailure)
    }

    // MARK: Files

    public var fileCount: Int { storedDocuments.count + newFiles.count }

    /// How many more files the form takes.
    public var remainingFiles: Int { max(0, ComplaintFiles.maxFiles - fileCount) }

    public func addFilesRefusal() -> DisplayText? {
        fileCount < ComplaintFiles.maxFiles ? nil : FilePickRules.countLimit(ComplaintFiles.maxFiles)
    }

    public func addFiles(_ picked: [PickedFile]) {
        let outcome = ComplaintFiles.rules.admit(picked, currentCount: fileCount)
        newFiles.append(contentsOf: outcome.accepted)
        for message in outcome.messages {
            messages.show(message, kind: .error)
        }
    }

    public func removeNewFile(id: PickedFile.ID) {
        newFiles.removeAll { $0.id == id }
    }

    /// Takes a stored file of the answer out; it is deleted when the answer is saved.
    public func removeStoredDocument(at index: Int) {
        guard storedDocuments.indices.contains(index) else { return }
        let document = storedDocuments.remove(at: index)
        if let id = document.id {
            removedDocumentIDs.append(id)
        }
    }

    // MARK: Saving

    public var canSave: Bool {
        canUse && !isSaving && replyFailure == nil
    }

    /// Whether the answer changes anything (Flutter `isComplaintDataChanged`, which
    /// compares the texts without regard to case).
    var hasChanges: Bool {
        status != complaint.shownStatus
            || reply.lowercased() != (complaint.reply ?? "").lowercased()
            || !newFiles.isEmpty
            || storedDocuments.count != complaint.replyDocuments.count
    }

    /// Uploads the new files and sends the answer. An answer that changes nothing closes
    /// the screen without a request, as the Flutter screen does.
    public func save() async {
        guard canSave else { return }
        guard hasChanges else {
            navigation.pop()
            return
        }
        isSaving = true
        defer { isSaving = false }
        do {
            let uploaded = try await DocumentUploads.upload(newFiles, with: uploads)
            try await complaints.reply(ComplaintReplyDraft(
                complaintID: complaint.id,
                status: status,
                reply: reply.trimmingCharacters(in: .whitespacesAndNewlines),
                newDocuments: uploaded,
                removedDocumentIDs: removedDocumentIDs
            ))
            messages.showSuccess(.key(.complaintUpdatedSuccessfully))
            changes.recordChange()
            navigation.pop()
            await counts.refresh()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
