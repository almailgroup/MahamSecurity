import Foundation

// The peer chat travels over the socket only (`backend/src/socket/chatHandler.ts`). These
// models read its payloads the way the Flutter app's `chat_models.dart` does: every member
// may be missing, ids are read as text, and the flags count only when they are `true`.

/// What a chat message carries (Flutter `ChatMessageType`). A number the app does not know
/// reads as text, as in the Flutter app.
public enum ChatMessageType: Int, Sendable, Hashable, CaseIterable {
    case text = 1
    case image = 2
    case video = 3
    case audio = 4
    /// Several files in one message.
    case multiple = 5
    case location = 6
    /// Written by the server: a member was added, removed or left a group.
    case system = 7
    case pdf = 8
    case document = 9

    public init(serverValue: Int?) {
        self = serverValue.flatMap(ChatMessageType.init(rawValue:)) ?? .text
    }
}

/// A file of a chat message (`messageData.media[]`).
public struct ChatMediaItem: Sendable, Hashable, Decodable {
    /// The stored path, or a complete address.
    public var media: String
    public var name: String
    public var thumbnail: String?
    public var caption: String?

    public init(media: String, name: String, thumbnail: String? = nil, caption: String? = nil) {
        self.media = media
        self.name = name
        self.thumbnail = thumbnail
        self.caption = caption
    }

    private enum CodingKeys: String, CodingKey {
        case media, name, thumbnail, caption
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            media: container.lenientString(.media) ?? "",
            name: container.lenientString(.name) ?? "",
            thumbnail: container.lenientString(.thumbnail),
            caption: container.lenientString(.caption)
        )
    }

    /// The form `chatSend` takes: no thumbnail member when there is none, and an empty
    /// caption, as the Flutter composer sends it.
    public var payload: JSONValue {
        var object: [String: JSONValue] = [
            "media": .string(media),
            "name": .string(name),
            "caption": .string(caption ?? ""),
        ]
        if let thumbnail, !thumbnail.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            object["thumbnail"] = .string(thumbnail)
        }
        return .object(object)
    }
}

/// The message a reply answers, as the server attaches it (`replyMsg`).
public struct ChatReplyPreview: Sendable, Hashable, Decodable {
    public var id: String?
    public var from: String?
    public var text: String
    public var type: ChatMessageType
    public var media: [ChatMediaItem]

    public init(id: String? = nil, from: String? = nil, text: String = "", type: ChatMessageType = .text, media: [ChatMediaItem] = []) {
        self.id = id
        self.from = from
        self.text = text
        self.type = type
        self.media = media
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case from, messageData
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let data = container.lenient(ChatMessageData.self, .messageData) ?? ChatMessageData()
        self.init(
            id: container.lenientID(.id),
            from: container.lenientID(.from),
            text: data.text,
            type: data.type,
            media: data.media
        )
    }
}

/// What a server-written group message says happened (`messageData.systemEvent`).
public struct ChatSystemEvent: Sendable, Hashable, Decodable {
    /// `member_added`, `member_removed` or `member_left`.
    public var kind: String
    public var actorID: String
    public var actorName: String
    public var targetIDs: [String]
    public var targetNames: [String]

    public init(kind: String, actorID: String, actorName: String = "", targetIDs: [String] = [], targetNames: [String] = []) {
        self.kind = kind
        self.actorID = actorID
        self.actorName = actorName
        self.targetIDs = targetIDs
        self.targetNames = targetNames
    }

    private enum CodingKeys: String, CodingKey {
        case kind, actorId, actorName, targetIds, targetNames
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            kind: container.lenientString(.kind) ?? "",
            actorID: container.lenientString(.actorId) ?? "",
            actorName: container.lenientString(.actorName) ?? "",
            targetIDs: ChatText.nonEmpty(container.lenientList(of: FlexibleString.self, .targetIds).map(\.value)),
            targetNames: ChatText.nonEmpty(container.lenientList(of: FlexibleString.self, .targetNames).map(\.value))
        )
    }
}

/// The `messageData` member of a message.
private struct ChatMessageData: Decodable {
    var text = ""
    var type = ChatMessageType.text
    var media: [ChatMediaItem] = []
    var latitude: Double?
    var longitude: Double?
    var systemEvent: ChatSystemEvent?

    init() {}

    private enum CodingKeys: String, CodingKey {
        case msg, msgType, media, latitude, longitude, systemEvent
    }

    init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        text = container.lenientString(.msg) ?? ""
        type = ChatMessageType(serverValue: container.lenientInt(.msgType))
        media = container.lenientList(of: ChatMediaItem.self, .media).filter { !$0.media.isEmpty }
        latitude = container.lenientDouble(.latitude).flatMap { $0.isFinite ? $0 : nil }
        longitude = container.lenientDouble(.longitude).flatMap { $0.isFinite ? $0 : nil }
        systemEvent = container.lenient(ChatSystemEvent.self, .systemEvent)
    }
}

/// One chat message (Flutter `ChatMessage`).
public struct ChatMessage: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    public var from: String
    /// The peer, or the group's id.
    public var to: String
    public var commonID: String
    public var fromName: String
    public var fromProfileImage: String?
    public var text: String
    public var type: ChatMessageType
    public var media: [ChatMediaItem]
    public var latitude: Double?
    public var longitude: Double?
    public var isDeleted: Bool
    public var createdAt: Date?
    /// Set once the text was changed.
    public var editedAt: Date?
    /// The server's own answer to "may this still be edited", when it sends one.
    public var canEdit: Bool?
    public var replyMessageID: String?
    public var reply: ChatReplyPreview?
    public var systemEvent: ChatSystemEvent?

    public init(
        id: String,
        from: String,
        to: String = "",
        commonID: String = "",
        fromName: String = "",
        fromProfileImage: String? = nil,
        text: String = "",
        type: ChatMessageType = .text,
        media: [ChatMediaItem] = [],
        latitude: Double? = nil,
        longitude: Double? = nil,
        isDeleted: Bool = false,
        createdAt: Date? = nil,
        editedAt: Date? = nil,
        canEdit: Bool? = nil,
        replyMessageID: String? = nil,
        reply: ChatReplyPreview? = nil,
        systemEvent: ChatSystemEvent? = nil
    ) {
        self.id = id
        self.from = from
        self.to = to
        self.commonID = commonID
        self.fromName = fromName
        self.fromProfileImage = fromProfileImage
        self.text = text
        self.type = type
        self.media = media
        self.latitude = latitude
        self.longitude = longitude
        self.isDeleted = isDeleted
        self.createdAt = createdAt
        self.editedAt = editedAt
        self.canEdit = canEdit
        self.replyMessageID = replyMessageID
        self.reply = reply
        self.systemEvent = systemEvent
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case from, to, commonId, fromName, fromProfileImage, messageData, isDeleted, createdAt, editAt, canEdit
        case replyMsgId, replyMsg
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let data = container.lenient(ChatMessageData.self, .messageData) ?? ChatMessageData()
        self.init(
            id: container.lenientID(.id) ?? "",
            from: container.lenientID(.from) ?? "",
            to: container.lenientID(.to) ?? "",
            commonID: container.lenientString(.commonId) ?? "",
            fromName: container.lenientString(.fromName) ?? "",
            fromProfileImage: ChatText.mediaPath(container.lenientString(.fromProfileImage)),
            text: data.text,
            type: data.type,
            media: data.media,
            latitude: data.latitude,
            longitude: data.longitude,
            isDeleted: container.strictTrue(.isDeleted),
            createdAt: container.lenientDate(.createdAt),
            editedAt: container.lenientDate(.editAt),
            canEdit: container.lenient(Bool.self, .canEdit),
            replyMessageID: container.lenientID(.replyMsgId),
            reply: container.lenient(ChatReplyPreview.self, .replyMsg),
            systemEvent: data.systemEvent
        )
    }

    public var isSystem: Bool { type == .system || systemEvent != nil }
}

/// A person one can chat with (Flutter `ChatContact`): a contact, a conversation's peer or
/// a group member.
public struct ChatContact: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    public var name: String
    public var email: String?
    public var mobile: String?
    public var profileImage: String?
    /// The server's `userType`; 0 when it is missing.
    public var userType: Int
    /// The site management a contact belongs to, shown when members are picked.
    public var siteManagementName: String?
    /// The group's creator, in a member list.
    public var isAdmin: Bool

    public init(
        id: String,
        name: String,
        email: String? = nil,
        mobile: String? = nil,
        profileImage: String? = nil,
        userType: Int = 0,
        siteManagementName: String? = nil,
        isAdmin: Bool = false
    ) {
        self.id = id
        self.name = name
        self.email = email
        self.mobile = mobile
        self.profileImage = profileImage
        self.userType = userType
        self.siteManagementName = siteManagementName
        self.isAdmin = isAdmin
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, email, mobile, profileImage, userType, siteManagementName, isAdmin
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            id: container.lenientID(.id) ?? "",
            name: container.lenientString(.name) ?? "",
            email: container.lenientString(.email),
            mobile: container.lenientString(.mobile),
            profileImage: ChatText.mediaPath(container.lenientString(.profileImage)),
            userType: container.lenientInt(.userType) ?? 0,
            siteManagementName: container.lenientString(.siteManagementName),
            isAdmin: container.strictTrue(.isAdmin)
        )
    }
}

/// A group conversation (Flutter `ChatGroup`).
public struct ChatGroup: Sendable, Hashable, Decodable {
    public var id: String
    public var name: String
    public var image: String?
    public var description: String?
    /// The creator, who is the group's admin.
    public var createdBy: String
    public var companyID: String?
    public var commonID: String
    public var memberCount: Int
    public var memberIDs: [String]

    public init(
        id: String,
        name: String,
        image: String? = nil,
        description: String? = nil,
        createdBy: String = "",
        companyID: String? = nil,
        commonID: String = "",
        memberCount: Int = 0,
        memberIDs: [String] = []
    ) {
        self.id = id
        self.name = name
        self.image = image
        self.description = description
        self.createdBy = createdBy
        self.companyID = companyID
        self.commonID = commonID
        self.memberCount = memberCount
        self.memberIDs = memberIDs
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, image, description, createdBy, companyId, commonId, memberCount, memberIds
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let members = ChatText.nonEmpty(container.lenientList(of: FlexibleString.self, .memberIds).map(\.value))
        self.init(
            id: container.lenientID(.id) ?? "",
            name: container.lenientString(.name) ?? "",
            image: ChatText.mediaPath(container.lenientString(.image)),
            description: container.lenientString(.description),
            createdBy: container.lenientID(.createdBy) ?? "",
            companyID: container.lenientID(.companyId),
            commonID: container.lenientString(.commonId) ?? "",
            memberCount: container.lenientInt(.memberCount) ?? members.count,
            memberIDs: members
        )
    }
}

/// One row of the chat inbox (Flutter `ChatThread`): a one-to-one conversation or a group.
public struct ChatThread: Sendable, Hashable, Decodable, Identifiable {
    public var commonID: String
    /// `direct` or `group`.
    public var conversationType: String
    public var unreadCount: Int
    /// A one-to-one conversation the server has closed, for example because the guard
    /// moved to another site.
    public var isStopped: Bool
    public var stopReason: String?
    public var peer: ChatContact?
    public var group: ChatGroup?
    public var isGroupAdmin: Bool
    public var lastMessage: ChatMessage?
    public var updatedAt: Date?

    public init(
        commonID: String,
        conversationType: String? = nil,
        unreadCount: Int = 0,
        isStopped: Bool = false,
        stopReason: String? = nil,
        peer: ChatContact? = nil,
        group: ChatGroup? = nil,
        isGroupAdmin: Bool = false,
        lastMessage: ChatMessage? = nil,
        updatedAt: Date? = nil
    ) {
        self.commonID = commonID
        self.conversationType = conversationType ?? (ChatText.isGroupCommonID(commonID) ? "group" : "direct")
        self.unreadCount = unreadCount
        self.isStopped = isStopped
        self.stopReason = stopReason
        self.peer = peer
        self.group = group
        self.isGroupAdmin = isGroupAdmin
        self.lastMessage = lastMessage
        self.updatedAt = updatedAt
    }

    public var id: String { commonID }

    private enum CodingKeys: String, CodingKey {
        case commonId, conversationType, unreadCount, isStopped, stopReason, peer, group, isGroupAdmin, lastMessage, updatedAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            commonID: container.lenientString(.commonId) ?? "",
            conversationType: container.lenientString(.conversationType),
            unreadCount: container.lenientInt(.unreadCount) ?? 0,
            isStopped: container.strictTrue(.isStopped),
            stopReason: container.lenientString(.stopReason),
            peer: container.lenient(ChatContact.self, .peer),
            group: container.lenient(ChatGroup.self, .group),
            isGroupAdmin: container.strictTrue(.isGroupAdmin),
            lastMessage: container.lenient(ChatMessage.self, .lastMessage),
            updatedAt: container.lenientDate(.updatedAt)
        )
    }

    public var isGroup: Bool {
        conversationType == "group" || group != nil || ChatText.isGroupCommonID(commonID)
    }

    /// A conversation with something to show. One-to-one conversations without one stay
    /// out of the inbox and are offered as contacts instead.
    public var hasMessage: Bool {
        guard let last = lastMessage, !last.isDeleted else { return false }
        return !last.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || !last.media.isEmpty || last.isSystem
    }
}

/// The paging counters of a chat list (`meta`).
public struct ChatListMeta: Sendable, Hashable, Decodable {
    public var page: Int?
    public var limit: Int?
    public var total: Int?
    /// The unread messages of every conversation, on the inbox.
    public var unreadTotal: Int?
    /// How long after sending a message may still be edited, on a conversation's messages.
    public var editWindowMinutes: Int?

    public init(page: Int? = nil, limit: Int? = nil, total: Int? = nil, unreadTotal: Int? = nil, editWindowMinutes: Int? = nil) {
        self.page = page
        self.limit = limit
        self.total = total
        self.unreadTotal = unreadTotal
        self.editWindowMinutes = editWindowMinutes
    }

    private enum CodingKeys: String, CodingKey {
        case page, limit, total, unreadTotal, editWindowMinutes
    }

    public init(from decoder: any Decoder) throws {
        guard let container = try? decoder.container(keyedBy: CodingKeys.self) else {
            self.init()
            return
        }
        self.init(
            page: container.lenientInt(.page),
            limit: container.lenientInt(.limit),
            total: container.lenientInt(.total),
            unreadTotal: container.lenientInt(.unreadTotal),
            editWindowMinutes: container.lenientInt(.editWindowMinutes)
        )
    }
}

/// Helpers shared by the chat models and screens.
public enum ChatText {
    /// Group conversations have ids that start with `group_`.
    public static func isGroupCommonID(_ commonID: String?) -> Bool {
        commonID?.hasPrefix("group_") ?? false
    }

    /// A stored path, without the placeholders some writers leave behind.
    public static func mediaPath(_ raw: String?) -> String? {
        let value = raw?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        if value.isEmpty || value == "null" || value == "undefined" { return nil }
        return value
    }

    static func nonEmpty(_ values: [String]) -> [String] {
        values.filter { !$0.isEmpty }
    }
}

extension KeyedDecodingContainer {
    /// True only for a JSON `true`, as the Flutter chat reads its flags (`map[key] == true`).
    func strictTrue(_ key: Key) -> Bool {
        (try? decodeIfPresent(Bool.self, forKey: key)) == true
    }
}

extension JSONValue {
    /// The value read as a model, the way a response body is read; nil when it does not
    /// fit. For payloads that arrive over the socket.
    public func decoded<Value: Decodable>(as type: Value.Type) -> Value? {
        guard let data = try? serialized() else { return nil }
        return try? JSONDecoder().decode(type, from: data)
    }
}
