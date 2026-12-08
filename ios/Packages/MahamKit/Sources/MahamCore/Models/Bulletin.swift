import Foundation

/// News and announcements are the same thing on two sets of routes: a title and a rich
/// text in each language, written by the company for one audience, with files attached.
public enum BulletinKind: String, Sendable, Hashable, CaseIterable {
    case news
    case announcement

    var listPath: String {
        switch self {
        case .news: return "/news/get-news"
        case .announcement: return "/announcements/get-announcements"
        }
    }

    var savePath: String {
        switch self {
        case .news: return "/news/add-update-news"
        case .announcement: return "/announcements/add-update-announcement"
        }
    }

    var statusPath: String {
        switch self {
        case .news: return "/news/news-status"
        case .announcement: return "/announcements/announcement-status"
        }
    }

    var deletePath: String {
        switch self {
        case .news: return "/news/delete-news"
        case .announcement: return "/announcements/delete-announcement"
        }
    }

    /// The query member that names the record of a status change or a deletion.
    var idParameter: String {
        switch self {
        case .news: return "newsId"
        case .announcement: return "announcementId"
        }
    }

    /// The storage folder of the files attached on the form.
    public var uploadFolder: String {
        switch self {
        case .news: return "news"
        case .announcement: return "announcement"
        }
    }
}

/// Who wrote a news item or an announcement, as the list populates it.
public struct BulletinAuthor: Sendable, Hashable, Decodable {
    public var id: String?
    public var name: String?

    public init(id: String? = nil, name: String? = nil) {
        self.id = id
        self.name = name
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name
    }

    public init(from decoder: any Decoder) throws {
        if let reference = try? FlexibleString(from: decoder).value {
            self.init(id: reference)
            return
        }
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(id: container.lenientID(.id), name: container.lenientString(.name))
    }
}

/// One news item or announcement (`GET /news/get-news`, `GET /announcements/get-announcements`).
public struct Bulletin: Sendable, Hashable, Decodable {
    public var id: String?
    public var title: LocalizedText
    /// HTML in each language.
    public var details: LocalizedText
    /// The server's `targetType`, the account type of the readers; see `PolicyAudience`.
    public var targetType: Int?
    /// The roles of an item for the company's staff. The list answers with each role's
    /// name in place of its code, and `all` for every role.
    public var roleCodes: [String]
    public var documents: [TaskDocument]
    /// 1 active, 2 inactive. A record without one is active, as in the Flutter model.
    public var status: Int
    public var createdAt: Date?
    public var createdBy: BulletinAuthor?

    public static let activeStatus = 1
    public static let inactiveStatus = 2

    public init(
        id: String? = nil,
        title: LocalizedText = LocalizedText(),
        details: LocalizedText = LocalizedText(),
        targetType: Int? = nil,
        roleCodes: [String] = [],
        documents: [TaskDocument] = [],
        status: Int = Bulletin.activeStatus,
        createdAt: Date? = nil,
        createdBy: BulletinAuthor? = nil
    ) {
        self.id = id
        self.title = title
        self.details = details
        self.targetType = targetType
        self.roleCodes = roleCodes
        self.documents = documents
        self.status = status
        self.createdAt = createdAt
        self.createdBy = createdBy
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case title, description, targetType, roleCodes, document, status, createdAt, createdBy
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            id: container.lenientID(.id),
            title: container.lenient(LocalizedText.self, .title) ?? LocalizedText(),
            details: container.lenient(LocalizedText.self, .description) ?? LocalizedText(),
            targetType: container.lenientInt(.targetType),
            roleCodes: container.lenientList(of: FlexibleString.self, .roleCodes).map(\.value),
            documents: container.lenientList(of: TaskDocument.self, .document),
            status: container.lenientInt(.status) ?? Self.activeStatus,
            createdAt: container.lenientDate(.createdAt),
            createdBy: container.lenient(BulletinAuthor.self, .createdBy)
        )
    }

    public var isActive: Bool { status == Self.activeStatus }

    public var audience: PolicyAudience? { PolicyAudience(targetType: targetType) }
}

/// One page of a list, with the size of the whole list (`meta.total`).
public struct BulletinPage: Sendable, Hashable {
    public var bulletins: [Bulletin]
    public var total: Int?

    public init(bulletins: [Bulletin] = [], total: Int? = nil) {
        self.bulletins = bulletins
        self.total = total
    }
}

/// Which items a list asks for.
public struct BulletinListQuery: Sendable, Hashable {
    public enum Scope: String, Sendable, Hashable {
        /// The company's own items, to manage.
        case created
        /// The items written for the signed-in user, to read.
        case assigned
    }

    public var scope: Scope
    public var search: String?
    public var audience: PolicyAudience?
    /// 1 active, 2 inactive; nil for both.
    public var status: Int?

    public init(scope: Scope, search: String? = nil, audience: PolicyAudience? = nil, status: Int? = nil) {
        self.scope = scope
        self.search = search
        self.audience = audience
        self.status = status
    }

    /// The Flutter request's members, plus `visibleTo`, the name the server reads the
    /// audience filter from (the Flutter app's `userType` is not read).
    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["page": page, "limit": limit, "type": scope.rawValue]
        parameters.set("status", status)
        parameters.set("userType", audience?.rawValue)
        parameters.set("visibleTo", audience?.rawValue)
        if let search, !search.isEmpty {
            parameters.set("search", search)
        }
        return parameters
    }
}

/// A file of an item as the form sends it: kept from the item, or stored just now.
public struct BulletinFile: Sendable, Hashable {
    /// The stored path.
    public var fileURL: String
    public var name: String?
    public var fileType: String?
    public var fileSize: Int?
    public var thumbnail: String?

    public init(fileURL: String, name: String? = nil, fileType: String? = nil, fileSize: Int? = nil, thumbnail: String? = nil) {
        self.fileURL = fileURL
        self.name = name
        self.fileType = fileType
        self.fileSize = fileSize
        self.thumbnail = thumbnail
    }

    /// Members without a value are left out, as in the Flutter request model. The MIME
    /// type and the byte count go under `type` and `size`: the server's validators read
    /// only those keys and drop the others.
    var json: JSONValue {
        var object: [String: JSONValue] = ["fileUrl": .string(fileURL)]
        if let name { object["name"] = .string(name) }
        if let fileType { object["type"] = .string(fileType) }
        if let fileSize { object["size"] = .int(fileSize) }
        if let thumbnail { object["thumbnail"] = .string(thumbnail) }
        return .object(object)
    }
}

/// What the form sends (`POST /news/add-update-news`, `POST /announcements/add-update-announcement`).
public struct BulletinDraft: Sendable, Hashable {
    /// Nil for a new item.
    public var id: String?
    /// By lower-case language code.
    public var titles: [String: String]
    /// HTML, by lower-case language code.
    public var descriptions: [String: String]
    public var audience: PolicyAudience
    /// Sent only for an item for the company's staff.
    public var roleCodes: [String]
    /// Every file the item keeps: the stored ones still on the form and the new ones. The
    /// server deletes the files left out.
    public var files: [BulletinFile]

    public init(
        id: String? = nil,
        titles: [String: String],
        descriptions: [String: String],
        audience: PolicyAudience,
        roleCodes: [String] = [],
        files: [BulletinFile] = []
    ) {
        self.id = id
        self.titles = titles
        self.descriptions = descriptions
        self.audience = audience
        self.roleCodes = roleCodes
        self.files = files
    }

    var body: JSONValue {
        var object: [String: JSONValue] = [
            "title": .object(titles.mapValues { JSONValue.string($0) }),
            "description": .object(descriptions.mapValues { JSONValue.string($0) }),
            "targetType": .int(audience.rawValue),
            "document": .array(files.map(\.json)),
        ]
        if let id, !id.isEmpty {
            object["_id"] = .string(id)
        }
        if audience == .company {
            object["roleCodes"] = .array(roleCodes.map { JSONValue.string($0) })
        }
        return .object(object)
    }
}
