import Foundation
import Observation
import MahamCore

/// The sheet where a guard gives the proof of a parcel (Flutter `DeliveryFormSheet`): a
/// comment and up to five photos or files, and for a walk-in report the delivery's type.
/// The files are stored, then the report or the receipt is sent.
@MainActor
@Observable
public final class DeliveryProofModel {
    public enum Purpose: Sendable, Hashable {
        /// A parcel arrived without notice: a new walk-in delivery.
        case report
        /// The assigned guard records that an expected delivery arrived.
        case receive(deliveryID: String)
    }

    public nonisolated static let maxFiles = 5
    public nonisolated static let maxFileMegabytes = 25
    public nonisolated static let commentLimit = 2000
    public nonisolated static let fileRules = FilePickRules(
        extensions: ["png", "jpg", "jpeg", "webp", "pdf", "doc", "docx"],
        maxCount: maxFiles,
        maxMegabytes: maxFileMegabytes
    )

    public let purpose: Purpose
    public private(set) var types: [DeliveryType] = []
    public private(set) var isLoadingTypes = false
    public private(set) var typeID: String?
    public private(set) var files: [PickedFile] = []
    /// Why no further file can be added, under the files.
    public private(set) var error: DisplayText?
    /// The fields' messages show from the first tap on the main button.
    public private(set) var check = FormCheck<Field>()
    public private(set) var isSaving = false
    /// The delivery as the server answered; the sheet closes once it is set.
    public private(set) var saved: Delivery?
    private var storedComment = ""

    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let deliveries: any DeliveryRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private var hasStarted = false

    /// The sheet's fields that can fail, top to bottom.
    public enum Field: Hashable, Sendable {
        case type, comment, files
    }

    public init(
        purpose: Purpose,
        messages: MessageCenter,
        deliveries: any DeliveryRepository,
        uploads: any UploadRepository
    ) {
        self.purpose = purpose
        self.messages = messages
        self.deliveries = deliveries
        self.uploads = uploads
    }

    public var needsType: Bool { purpose == .report }

    public var titleKey: LKey { purpose == .report ? .deliveryReport : .deliveryMarkReceived }

    public var hintKey: LKey { purpose == .report ? .deliveryProofRequired : .deliveryReceivedProofHint }

    public var comment: String {
        get { storedComment }
        set { storedComment = String(newValue.prefix(Self.commentLimit)) }
    }

    /// The active types, for a report. With one type it is chosen already.
    public func start() async {
        guard needsType, !hasStarted else { return }
        hasStarted = true
        isLoadingTypes = true
        defer { isLoadingTypes = false }
        let found = (try? await deliveries.activeDeliveryTypes()) ?? []
        types = found
        typeID = found.count == 1 ? found.first?.id : nil
    }

    public func selectType(_ id: String?) {
        typeID = id
    }

    public func typeTitle(languageCode: String) -> String? {
        guard let typeID else { return nil }
        return types.first { $0.id == typeID }?.title(for: languageCode)
    }

    // MARK: Files

    /// Why no further file can be added, or nil while there is room.
    public var addFileRefusal: DisplayText? {
        files.count >= Self.maxFiles ? .key(.deliveryTooManyFiles) : nil
    }

    public var remainingFiles: Int { max(0, Self.maxFiles - files.count) }

    /// Call before the camera or the file picker opens: with five files already, the
    /// sheet says so instead.
    public func mayAddFiles() -> Bool {
        if let refusal = addFileRefusal {
            error = refusal
            return false
        }
        return true
    }

    /// Keeps the files that fit the rules and tells the user about the others.
    public func addFiles(_ picked: [PickedFile]) {
        guard mayAddFiles() else { return }
        let outcome = Self.fileRules.admit(picked, currentCount: files.count)
        for message in outcome.messages {
            messages.show(message, kind: .error)
        }
        guard !outcome.accepted.isEmpty else { return }
        files.append(contentsOf: outcome.accepted)
        error = nil
    }

    public func removeFile(id: PickedFile.ID) {
        files.removeAll { $0.id == id }
    }

    // MARK: Errors, shown once the main button was tapped

    public var typeError: DisplayText? { check.shows(typeFailure) }

    public var commentError: DisplayText? { check.shows(commentFailure) }

    public var filesError: DisplayText? { check.shows(filesFailure) }

    private var typeFailure: DisplayText? {
        needsType && (typeID ?? "").isEmpty ? .key(.deliveryTypeRequired) : nil
    }

    private var commentFailure: DisplayText? {
        storedComment.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? .key(.deliveryCommentRequired) : nil
    }

    private var filesFailure: DisplayText? {
        files.isEmpty ? .key(.deliveryAttachmentRequired) : nil
    }

    // MARK: Saving

    /// Checks the type, the comment and the files, each saying under it what is missing,
    /// then stores the files and sends the proof.
    public func save() async {
        guard !isSaving, saved == nil else { return }
        let text = storedComment.trimmingCharacters(in: .whitespacesAndNewlines)
        let invalid = FormCheck<Field>.failing(
            (.type, typeFailure != nil),
            (.comment, commentFailure != nil),
            (.files, filesFailure != nil)
        )
        guard check.attempt(invalid) else { return }
        error = nil
        isSaving = true
        defer { isSaving = false }
        do {
            let documents = try await store(files)
            switch purpose {
            case .report:
                saved = try await deliveries.createDelivery(typeID: typeID ?? "", comment: text, documents: documents)
            case .receive(let deliveryID):
                saved = try await deliveries.markReceived(id: deliveryID, comment: text, documents: documents)
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// Stores the files in the `document` folder and names each as the server keeps it.
    private func store(_ files: [PickedFile]) async throws -> [DeliveryDocument] {
        var documents: [DeliveryDocument] = []
        for file in files where !file.data.isEmpty {
            let saved = try await uploads.upload(file.data, fileName: file.fileName, contentType: file.contentType, folder: "document")
            var key = saved.key.replacingOccurrences(of: "\\", with: "/")
            while key.hasPrefix("/") { key.removeFirst() }
            guard !key.isEmpty else { continue }
            documents.append(DeliveryDocument(fileURL: key, name: file.fileName, type: file.contentType, size: file.data.count))
        }
        return documents
    }
}
