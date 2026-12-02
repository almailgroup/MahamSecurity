import Foundation
import MahamCore

/// A file the user picked on the device and has not sent yet: a photo, a picture from the
/// library or a document from Files.
public struct PickedFile: Sendable, Hashable, Identifiable {
    public let id: UUID
    public let fileName: String
    /// The media type, for example `image/jpeg`.
    public let contentType: String
    public let data: Data

    public init(id: UUID = UUID(), fileName: String, contentType: String, data: Data) {
        self.id = id
        self.fileName = fileName
        self.contentType = contentType
        self.data = data
    }

    /// Lower case, without the dot; empty when the name has none.
    public var fileExtension: String {
        let parts = fileName.split(separator: ".")
        guard parts.count >= 2, let last = parts.last else { return "" }
        return last.lowercased()
    }

    public var isImage: Bool {
        ["png", "jpeg", "jpg", "webp"].contains(fileExtension)
    }
}

/// What a form accepts when files are picked (Flutter `pickFiles`): some extensions, a
/// size per file, and a number of files in all.
public struct FilePickRules: Sendable, Hashable {
    public let extensions: Set<String>
    public let maxCount: Int
    public let maxMegabytes: Int

    public init(extensions: Set<String>, maxCount: Int, maxMegabytes: Int) {
        self.extensions = extensions
        self.maxCount = maxCount
        self.maxMegabytes = maxMegabytes
    }

    public static let images: Set<String> = ["jpeg", "jpg", "png", "webp"]
    public static let imagesAndPDF: Set<String> = ["pdf", "jpeg", "jpg", "png", "webp"]

    /// Whether documents may be picked at all; pictures always may.
    public var allowsPDF: Bool { extensions.contains("pdf") }

    /// What is kept of a pick, and what the user is told about the rest.
    public struct Outcome: Sendable, Hashable {
        public let accepted: [PickedFile]
        public let messages: [DisplayText]
    }

    /// Drops files of another type and files that are too large, then keeps as many as
    /// still fit, with one message for each reason something was left out.
    public func admit(_ picked: [PickedFile], currentCount: Int) -> Outcome {
        var messages: [DisplayText] = []
        let supported = picked.filter { extensions.contains($0.fileExtension) }
        if supported.count < picked.count {
            messages.append(.key(.filesUnsupportedTypeDesc))
        }
        let limit = maxMegabytes * 1024 * 1024
        let fitting = supported.filter { $0.data.count <= limit }
        if fitting.count < supported.count {
            messages.append(.key(.fileSizeLimit, [String(maxMegabytes)]))
        }
        let room = max(0, maxCount - currentCount)
        var accepted = fitting
        if accepted.count > room {
            accepted = Array(accepted.prefix(room))
            messages.append(Self.countLimit(maxCount))
        }
        return Outcome(accepted: accepted, messages: messages)
    }

    /// "You can select a maximum of 6 files."
    public static func countLimit(_ count: Int) -> DisplayText {
        .key(.fileCountLimit, [String(count)])
    }
}

/// Sends picked files to storage for a task, the way the Flutter forms do (folder
/// `document`).
enum TaskUploads {
    static let folder = "document"

    static func upload(_ files: [PickedFile], with uploads: any UploadRepository) async throws -> [TaskFileUpload] {
        var stored: [TaskFileUpload] = []
        for file in files {
            let saved = try await uploads.upload(
                file.data,
                fileName: file.fileName,
                contentType: file.contentType,
                folder: folder
            )
            stored.append(TaskFileUpload(
                path: saved.key,
                name: file.fileName,
                size: file.data.count,
                type: file.contentType,
                thumbnail: saved.thumbnailKey
            ))
        }
        return stored
    }
}
