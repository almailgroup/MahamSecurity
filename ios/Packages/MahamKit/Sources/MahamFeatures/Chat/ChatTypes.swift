import Foundation
import MahamCore

/// The part of the chat on screen (Flutter `ChatPane`). The chat is one screen whose
/// content changes, as in the Flutter app, so that leaving a conversation, a group's
/// details or a form always returns where the Flutter app returns.
public enum ChatPane: Sendable, Hashable {
    case inbox
    /// Choosing someone to start a conversation with.
    case contacts
    case thread
    case createGroup
    /// A group's details and members.
    case groupMembers
    case addMembers
    case editGroup
}

/// Where one part of the chat is with its data.
public enum ChatSectionStatus: Sendable, Hashable {
    case loading
    case ready
    case error
}

/// The chips above the inbox.
public enum ChatInboxFilter: Sendable, Hashable, CaseIterable {
    case all
    case unread
    case groups
    case employee
    case supervisor
    case management
    case admin
    case subAdmin

    public var title: LKey {
        switch self {
        case .all: return .all
        case .unread: return .chatUnread
        case .groups: return .chatGroups
        case .employee: return .employee
        case .supervisor: return .supervisor
        case .management: return .sitesManagement
        case .admin: return .admin
        case .subAdmin: return .subAdmin
        }
    }

    /// The account type a person filter keeps; nil for the other filters.
    var peerType: AccountType? {
        switch self {
        case .employee: return .guard
        case .supervisor: return .siteSupervisor
        case .management: return .siteManagement
        case .admin: return .admin
        case .subAdmin: return .subAdmin
        case .all, .unread, .groups: return nil
        }
    }
}

/// The kind of a file waiting to be sent, which decides its size limit and the message's
/// type (Flutter's `kind` strings).
public enum ChatAttachmentKind: String, Sendable, Hashable {
    case image
    case video
    case audio
    case pdf
    case document = "doc"

    /// The message type of a message with this one file.
    var messageType: ChatMessageType {
        switch self {
        case .image: return .image
        case .video: return .video
        case .audio: return .audio
        case .pdf: return .pdf
        case .document: return .document
        }
    }

    /// Flutter's limits: 5 MB a picture, 15 MB a sound, 30 MB anything else.
    public var maxBytes: Int {
        switch self {
        case .image: return 5 * 1024 * 1024
        case .audio: return 15 * 1024 * 1024
        case .video, .pdf, .document: return 30 * 1024 * 1024
        }
    }

    /// The name a file is sent with when it has none of its own.
    var fallbackName: String {
        switch self {
        case .pdf: return "file.pdf"
        case .document: return "file.docx"
        case .video: return "file.mp4"
        case .audio: return "file.mp3"
        case .image: return "file.jpg"
        }
    }

    /// The kind of a picked file: from its media type, else from its extension.
    static func of(fileName: String, contentType: String) -> ChatAttachmentKind? {
        let type = contentType.lowercased()
        if type.hasPrefix("image/") { return .image }
        if type.hasPrefix("video/") { return .video }
        if type.hasPrefix("audio/") { return .audio }
        if type == "application/pdf" { return .pdf }
        if type == "application/msword" || type == "application/vnd.openxmlformats-officedocument.wordprocessingml.document" {
            return .document
        }
        let parts = fileName.split(separator: ".")
        guard parts.count >= 2, let last = parts.last else { return nil }
        switch last.lowercased() {
        case "jpg", "jpeg", "png", "gif", "webp", "bmp": return .image
        case "mp4", "webm", "mov", "mkv": return .video
        case "mp3", "wav", "ogg", "m4a", "aac": return .audio
        case "pdf": return .pdf
        case "doc", "docx": return .document
        default: return nil
        }
    }
}

/// Where the user picks files from in the attachment sheet.
public enum ChatAttachmentSource: Sendable, Hashable, CaseIterable {
    case photos
    case video
    case camera
    case pdf
    case document
    case location

    public var title: LKey {
        switch self {
        case .photos: return .photosPermissionLabel
        case .video: return .chatVideo
        case .camera: return .camera
        case .pdf: return .chatPdf
        case .document: return .chatDocument
        case .location: return .location
        }
    }

    /// The kind a file of this source is taken for when its type cannot be told.
    var fallbackKind: ChatAttachmentKind? {
        switch self {
        case .photos, .camera: return .image
        case .video: return .video
        case .pdf, .document, .location: return nil
        }
    }

    /// The extensions a document source accepts; nil for the others.
    var acceptedExtensions: Set<String>? {
        switch self {
        case .pdf: return ["pdf"]
        case .document: return ["doc", "docx"]
        case .photos, .video, .camera, .location: return nil
        }
    }
}

/// A file picked for the next message, stored already so that sending is immediate.
public struct PendingChatMedia: Sendable, Hashable, Identifiable {
    public let id: UUID
    public let name: String
    public let kind: ChatAttachmentKind
    /// The picture itself, for the strip above the composer.
    public let imageData: Data?
    public var uploadedPath: String?
    public var thumbnail: String?

    public init(
        id: UUID = UUID(),
        name: String,
        kind: ChatAttachmentKind,
        imageData: Data? = nil,
        uploadedPath: String? = nil,
        thumbnail: String? = nil
    ) {
        self.id = id
        self.name = name
        self.kind = kind
        self.imageData = imageData
        self.uploadedPath = uploadedPath
        self.thumbnail = thumbnail
    }

    /// The name the message carries: the picked name, the stored file's, or a default.
    var sentName: String {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        if !trimmed.isEmpty { return trimmed.split(separator: "/").last.map(String.init) ?? trimmed }
        let stored = (uploadedPath ?? "").trimmingCharacters(in: .whitespacesAndNewlines).split(separator: "/").last.map(String.init) ?? ""
        if !stored.isEmpty { return stored }
        return kind.fallbackName
    }
}

/// The device's position, picked to be sent (Flutter `ChatPendingLocation`).
public struct ChatPendingLocation: Sendable, Hashable {
    public let latitude: Double
    public let longitude: Double
    public let address: String
    public let accuracy: Double?

    public init(latitude: Double, longitude: Double, address: String, accuracy: Double? = nil) {
        self.latitude = latitude
        self.longitude = longitude
        self.address = address
        self.accuracy = accuracy
    }
}

/// The fields of the group forms that can fail, top to bottom.
public enum ChatGroupField: Sendable, Hashable {
    case name, members
}

/// A group form's problem, shown under its field (Flutter's error codes).
public enum ChatGroupError: Sendable, Hashable {
    case nameRequired
    case nameTooShort
    case nameTooLong
    case descriptionTooLong
    case noMembers

    public var text: LKey {
        switch self {
        case .nameRequired: return .chatGroupNameRequired
        case .nameTooShort: return .chatGroupNameMin
        case .nameTooLong: return .chatGroupNameMax
        case .descriptionTooLong: return .chatGroupDescriptionMax
        case .noMembers: return .chatGroupMinMembers
        }
    }
}

/// The chat a notification opens: the conversation of a push, and who sent it.
public struct ChatOpenArguments: Sendable, Hashable {
    public let commonID: String
    public let senderID: String?

    public init(commonID: String, senderID: String? = nil) {
        self.commonID = commonID
        self.senderID = senderID
    }
}

/// Addresses of the chat's stored files.
public enum ChatMedia {
    /// A complete address as it is; a stored path inside the media bucket.
    public static func url(_ path: String?, configuration: AppConfiguration?) -> URL? {
        guard let path = path?.trimmingCharacters(in: .whitespacesAndNewlines), !path.isEmpty else { return nil }
        let lower = path.lowercased()
        if lower.hasPrefix("http://") || lower.hasPrefix("https://") { return URL(string: path) }
        let clean = path.hasPrefix("/") ? String(path.dropFirst()) : path
        return configuration?.mediaURL(forPath: clean)
    }

    /// The server's small copy of a stored picture or video: `a/b/name.mp4` gives
    /// `a/b/thumbnail/name.webp` (Flutter `thumbnailUrlFor`). Nil for other files.
    public static func thumbnailPath(for path: String) -> String? {
        let trimmed = path.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty, !trimmed.hasPrefix("blob:"), !trimmed.hasPrefix("file:") else { return nil }
        if let components = URLComponents(string: trimmed), let scheme = components.scheme,
           scheme == "http" || scheme == "https" {
            guard let thumbnail = thumbnailOfPath(components.path) else { return nil }
            var copy = components
            copy.path = thumbnail
            return copy.string
        }
        return thumbnailOfPath(trimmed)
    }

    private static func thumbnailOfPath(_ raw: String) -> String? {
        let noQuery = raw.split(separator: "?", maxSplits: 1, omittingEmptySubsequences: false).first.map(String.init) ?? raw
        if noQuery.contains("/thumbnail/") { return nil }
        let media: Set<String> = ["jpg", "jpeg", "png", "gif", "webp", "bmp", "heic", "mp4", "webm", "mov", "mkv", "avi"]
        guard ChatMediaKind.has(noQuery, extensions: media) else { return nil }
        var parts = noQuery.split(separator: "/").map(String.init)
        guard let file = parts.popLast() else { return nil }
        let base: String
        if let dot = file.lastIndex(of: "."), dot > file.startIndex {
            base = String(file[..<dot])
        } else {
            base = file
        }
        parts.append("thumbnail")
        parts.append(base + ".webp")
        let joined = parts.joined(separator: "/")
        return noQuery.hasPrefix("/") ? "/" + joined : joined
    }
}

/// Makes a picture small enough to send. The app implements it with UIKit.
public protocol ChatImageShrinking: Sendable {
    /// A smaller JPEG of the picture, or nil when it cannot be read. The Flutter app tries
    /// three ever lower qualities, at most 1600 points on the long side, and keeps the
    /// first that fits.
    func shrink(_ data: Data, toFit maxBytes: Int) async -> Data?
}
