import Foundation

/// A person a note names: its author, or the employee it was written by.
public struct NotePerson: Sendable, Hashable, Decodable {
    public var id: String?
    public var name: String?
    /// The server's `userType`; see `AccountType`.
    public var userType: Int?

    public init(id: String? = nil, name: String? = nil, userType: Int? = nil) {
        self.id = id
        self.name = name
        self.userType = userType
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, userType
    }

    public init(from decoder: any Decoder) throws {
        if let reference = try? FlexibleString(from: decoder).value {
            self.init(id: reference)
            return
        }
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            id: container.lenientID(.id),
            name: container.lenientString(.name),
            userType: container.lenientInt(.userType)
        )
    }
}

/// A note (`GET /note/get-notes`): a title, a text and files, written by the company, a
/// site supervisor or an employee.
public struct Note: Sendable, Hashable, Decodable {
    public var id: String?
    public var title: String?
    public var description: String?
    public var createdBy: NotePerson?
    /// The older name of the author.
    public var user: NotePerson?
    public var createdByType: Int?
    /// The employee a note of an employee belongs to.
    public var employee: NotePerson?
    /// The site, where the server sends it under `siteId`.
    public var site: NotePerson?
    public var date: Date?
    public var createdAt: Date?
    public var userType: Int?
    public var employeeName: String?
    public var siteName: String?
    /// The author's name as the list adds it.
    public var companyName: String?
    public var documents: [TaskDocument]

    public init(
        id: String? = nil,
        title: String? = nil,
        description: String? = nil,
        createdBy: NotePerson? = nil,
        user: NotePerson? = nil,
        createdByType: Int? = nil,
        employee: NotePerson? = nil,
        site: NotePerson? = nil,
        date: Date? = nil,
        createdAt: Date? = nil,
        userType: Int? = nil,
        employeeName: String? = nil,
        siteName: String? = nil,
        companyName: String? = nil,
        documents: [TaskDocument] = []
    ) {
        self.id = id
        self.title = title
        self.description = description
        self.createdBy = createdBy
        self.user = user
        self.createdByType = createdByType
        self.employee = employee
        self.site = site
        self.date = date
        self.createdAt = createdAt
        self.userType = userType
        self.employeeName = employeeName
        self.siteName = siteName
        self.companyName = companyName
        self.documents = documents
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case title, description, createdBy, userId, createdByType, guardId, siteId, date, createdAt, userType
        case guardName, siteName, companyName, document
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            id: container.lenientID(.id),
            title: container.lenientString(.title),
            description: container.lenientString(.description),
            createdBy: container.lenient(NotePerson.self, .createdBy),
            user: container.lenient(NotePerson.self, .userId),
            createdByType: container.lenientInt(.createdByType),
            employee: container.lenient(NotePerson.self, .guardId),
            site: container.lenient(NotePerson.self, .siteId),
            date: container.lenientDate(.date),
            createdAt: container.lenientDate(.createdAt),
            userType: container.lenientInt(.userType),
            employeeName: container.lenientString(.guardName),
            siteName: container.lenientString(.siteName),
            companyName: container.lenientString(.companyName),
            documents: container.lenientList(of: TaskDocument.self, .document)
        )
    }

    /// Who wrote the note; the server allows a change or a deletion to the author only.
    public var authorID: String? { createdBy?.id ?? user?.id }
}

/// One page of notes, with the size of the whole list (`meta.total`).
public struct NotePage: Sendable, Hashable {
    public var notes: [Note]
    public var total: Int?

    public init(notes: [Note] = [], total: Int? = nil) {
        self.notes = notes
        self.total = total
    }
}

/// Which notes a list asks for: those of one kind of author.
public struct NoteListQuery: Sendable, Hashable {
    public var authorType: AccountType
    public var search: String?
    /// Only the notes written at this site, when the list is opened from a site.
    public var siteID: String?

    public init(authorType: AccountType, search: String? = nil, siteID: String? = nil) {
        self.authorType = authorType
        self.search = search
        self.siteID = siteID
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["page": page, "limit": limit]
        if let search, !search.isEmpty {
            parameters.set("search", search)
        }
        parameters.set("userType", authorType.serverValue)
        parameters.set("siteId", siteID)
        return parameters
    }
}

/// A file of a note as the form sends it: kept from the note, or stored just now (Flutter
/// `UploadFileResponse`).
public struct NoteFile: Sendable, Hashable {
    /// The stored path.
    public var path: String
    public var name: String
    public var size: Int
    public var type: String?
    public var thumbnail: String?

    public init(path: String, name: String, size: Int = 0, type: String? = nil, thumbnail: String? = nil) {
        self.path = path
        self.name = name
        self.size = size
        self.type = type
        self.thumbnail = thumbnail
    }

    var json: JSONValue {
        var object: [String: JSONValue] = [
            "path": .string(path),
            "fileUrl": .string(path),
            "name": .string(name),
            "size": .int(size),
        ]
        if let type { object["type"] = .string(type) }
        if let thumbnail { object["thumbnail"] = .string(thumbnail) }
        return .object(object)
    }
}

/// What the note form sends (`POST /note/note-add-update`).
public struct NoteDraft: Sendable, Hashable {
    /// Nil for a new note.
    public var id: String?
    public var title: String
    public var description: String
    /// An ISO 8601 instant; the server keeps its calendar day in the company's zone.
    public var date: String
    /// Every file the note keeps. The server deletes the stored files left out.
    public var files: [NoteFile]

    public init(id: String? = nil, title: String, description: String, date: String, files: [NoteFile] = []) {
        self.id = id
        self.title = title
        self.description = description
        self.date = date
        self.files = files
    }

    var body: JSONValue {
        var object: [String: JSONValue] = [
            "title": .string(title),
            "description": .string(description),
            "date": .string(date),
            "document": .array(files.map(\.json)),
        ]
        if let id, !id.isEmpty {
            object["noteId"] = .string(id)
        }
        return .object(object)
    }

    /// An instant in UTC with milliseconds, as Dart's `toIso8601String` writes it.
    public static func dateText(_ date: Date) -> String {
        date.formatted(Date.ISO8601FormatStyle(includingFractionalSeconds: true))
    }
}
