import Foundation

/// How a delivery came to exist. The raw value is the server's `origin`.
public enum DeliveryOrigin: Int, Sendable, Hashable, CaseIterable {
    /// A guard reported a parcel that arrived without notice.
    case walkIn = 1
    /// Site Management announced a parcel for the guards to watch for.
    case expected = 2
}

/// Where a delivery stands. The raw value is the server's `status`.
public enum DeliveryStatus: Int, Sendable, Hashable, CaseIterable {
    case waitingForGuard = 1
    case expected = 2
    case received = 3
    case approved = 4
    case completed = 5
}

/// What happened to a delivery, in its history. The raw value is the server's `action`.
public enum DeliveryAction: Int, Sendable, Hashable, CaseIterable {
    case created = 1
    case accepted = 2
    case reminded = 3
    case received = 4
    case approved = 5
    case completed = 6
    case assigned = 7
}

/// A file attached to a delivery or to one step of it. The server stores the size as text.
public struct DeliveryDocument: Sendable, Hashable, Decodable {
    public var name: String
    public var description: String
    /// The media type, for example `image/jpeg`.
    public var type: String
    /// The stored path, or a complete address.
    public var fileURL: String
    public var size: Int

    public init(fileURL: String, name: String = "", description: String = "", type: String = "", size: Int = 0) {
        self.fileURL = fileURL
        self.name = name
        self.description = description
        self.type = type
        self.size = size
    }

    private enum CodingKeys: String, CodingKey {
        case name, description, type, fileUrl, url, path, size
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let reference = container.lenientString(.fileUrl) ?? container.lenientString(.url) ?? container.lenientString(.path) ?? ""
        guard !reference.isEmpty else {
            throw DecodingError.dataCorruptedError(forKey: .fileUrl, in: container, debugDescription: "A document needs a path.")
        }
        self.init(
            fileURL: reference,
            name: container.lenientString(.name) ?? "",
            description: container.lenientString(.description) ?? "",
            type: container.lenientString(.type) ?? "",
            size: container.lenientInt(.size) ?? 0
        )
    }

    /// A picture by the end of its path, as the Flutter model decides.
    public var isImage: Bool {
        let path = fileURL.lowercased()
        return [".png", ".jpg", ".jpeg", ".webp", ".gif"].contains { path.hasSuffix($0) }
    }

    /// A PDF by its name or path.
    public var isPDF: Bool {
        fileURL.lowercased().hasSuffix(".pdf") || name.lowercased().hasSuffix(".pdf")
    }

    var jsonValue: JSONValue {
        [
            "name": .string(name),
            "description": .string(description),
            "type": .string(type),
            "fileUrl": .string(fileURL),
            "size": .int(size),
        ]
    }
}

/// A guard, a site or a user a delivery names: populated with the name, or the id alone.
public struct DeliveryPerson: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    public var name: String

    public init(id: String, name: String = "") {
        self.id = id
        self.name = name
    }

    private enum CodingKeys: String, CodingKey {
        case underscoreID = "_id"
        case id, name
    }

    public init(from decoder: any Decoder) throws {
        if let text = try? FlexibleString(from: decoder) {
            self.init(id: text.value)
            return
        }
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            id: container.lenientID(.underscoreID) ?? container.lenientID(.id) ?? "",
            name: container.lenientString(.name) ?? ""
        )
    }

    /// The name, or nil when there is none.
    public var displayName: String? {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? nil : trimmed
    }
}

/// A kind of parcel the company names in four languages.
public struct DeliveryType: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    /// The name by language code (`en`, `ar`, `hi`, `ur`).
    public var titles: [String: String]
    /// 1 active, 2 inactive.
    public var activeStatus: Int

    public init(id: String, titles: [String: String], activeStatus: Int = 1) {
        self.id = id
        self.titles = titles
        self.activeStatus = activeStatus
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case title, isActive
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A delivery type needs an id.")
        }
        self.id = id
        titles = Self.titles(in: container)
        activeStatus = container.lenientInt(.isActive) ?? 0
    }

    private static func titles(in container: KeyedDecodingContainer<CodingKeys>) -> [String: String] {
        if let text = container.lenientString(.title) {
            let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
            return trimmed.isEmpty ? [:] : ["en": trimmed]
        }
        guard let object = try? container.nestedContainer(keyedBy: AnyKey.self, forKey: .title) else { return [:] }
        var titles: [String: String] = [:]
        for key in object.allKeys {
            titles[key.stringValue] = object.lenientString(key) ?? ""
        }
        return titles
    }

    public var isActive: Bool { activeStatus == 1 }

    /// The name in a language: that language's, else the English one, else any.
    public func title(for languageCode: String) -> String {
        let candidates = [titles[languageCode], titles[languageCode.lowercased()], titles["en"]]
        for candidate in candidates {
            if let text = candidate?.trimmingCharacters(in: .whitespacesAndNewlines), !text.isEmpty {
                return text
            }
        }
        for key in titles.keys.sorted() {
            if let text = titles[key]?.trimmingCharacters(in: .whitespacesAndNewlines), !text.isEmpty {
                return text
            }
        }
        return ""
    }
}

/// One step in a delivery's history.
public struct DeliveryActivity: Sendable, Hashable, Decodable {
    /// The server's `action` number.
    public var action: Int
    public var comment: String
    public var documents: [DeliveryDocument]
    public var createdAt: Date?
    public var actorType: AccountType?
    public var actor: DeliveryPerson?

    public init(
        action: Int,
        comment: String = "",
        documents: [DeliveryDocument] = [],
        createdAt: Date? = nil,
        actorType: AccountType? = nil,
        actor: DeliveryPerson? = nil
    ) {
        self.action = action
        self.comment = comment
        self.documents = documents
        self.createdAt = createdAt
        self.actorType = actorType
        self.actor = actor
    }

    private enum CodingKeys: String, CodingKey {
        case action, comment, documents, createdAt, actorType, actorId
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            action: container.lenientInt(.action) ?? 0,
            comment: container.lenientString(.comment) ?? "",
            documents: container.lenientList(of: DeliveryDocument.self, .documents),
            createdAt: container.lenientDate(.createdAt),
            actorType: container.lenientInt(.actorType).map { AccountType(serverValue: $0) },
            actor: Delivery.person(container.lenient(DeliveryPerson.self, .actorId))
        )
    }

    public var kind: DeliveryAction? { DeliveryAction(rawValue: action) }
}

/// One delivery: a parcel a guard reported, or one Site Management expects.
public struct Delivery: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    /// The server's `origin` number.
    public var origin: Int
    /// The server's `status` number.
    public var status: Int
    public var type: DeliveryType?
    public var comment: String
    public var expectedAt: Date?
    public var createdAt: Date?
    public var documents: [DeliveryDocument]
    public var activities: [DeliveryActivity]
    /// The guard the delivery is with.
    public var assignedGuard: DeliveryPerson?
    public var site: DeliveryPerson?
    public var createdBy: DeliveryPerson?
    public var reminderCount: Int

    public init(
        id: String,
        origin: Int = DeliveryOrigin.walkIn.rawValue,
        status: Int = DeliveryStatus.received.rawValue,
        type: DeliveryType? = nil,
        comment: String = "",
        expectedAt: Date? = nil,
        createdAt: Date? = nil,
        documents: [DeliveryDocument] = [],
        activities: [DeliveryActivity] = [],
        assignedGuard: DeliveryPerson? = nil,
        site: DeliveryPerson? = nil,
        createdBy: DeliveryPerson? = nil,
        reminderCount: Int = 0
    ) {
        self.id = id
        self.origin = origin
        self.status = status
        self.type = type
        self.comment = comment
        self.expectedAt = expectedAt
        self.createdAt = createdAt
        self.documents = documents
        self.activities = activities
        self.assignedGuard = assignedGuard
        self.site = site
        self.createdBy = createdBy
        self.reminderCount = reminderCount
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case origin, status, deliveryType, comment, expectedAt, createdAt, documents, activities
        case guardId, siteManagementId, createdById, reminderCount
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A delivery needs an id.")
        }
        self.init(
            id: id,
            origin: container.lenientInt(.origin) ?? 0,
            status: container.lenientInt(.status) ?? 0,
            // A type named only by its id has no name to show.
            type: (try? container.nestedContainer(keyedBy: AnyKey.self, forKey: .deliveryType)) == nil
                ? nil : container.lenient(DeliveryType.self, .deliveryType),
            comment: container.lenientString(.comment) ?? "",
            expectedAt: container.lenientDate(.expectedAt),
            createdAt: container.lenientDate(.createdAt),
            documents: container.lenientList(of: DeliveryDocument.self, .documents),
            activities: container.lenientList(of: DeliveryActivity.self, .activities),
            assignedGuard: Self.person(container.lenient(DeliveryPerson.self, .guardId)),
            site: Self.person(container.lenient(DeliveryPerson.self, .siteManagementId)),
            createdBy: Self.person(container.lenient(DeliveryPerson.self, .createdById)),
            reminderCount: container.lenientInt(.reminderCount) ?? 0
        )
    }

    /// A bare reference without an id ("", "null") names nobody.
    static func person(_ person: DeliveryPerson?) -> DeliveryPerson? {
        guard let person else { return nil }
        if person.name.isEmpty && (person.id.isEmpty || person.id == "null") { return nil }
        return person
    }

    public var stage: DeliveryStatus? { DeliveryStatus(rawValue: status) }

    public var isWalkIn: Bool { origin == DeliveryOrigin.walkIn.rawValue }
}

/// The filters of the delivery list.
public struct DeliveryQuery: Sendable, Hashable {
    public var search: String?
    public var status: DeliveryStatus?
    public var typeID: String?
    public var siteID: String?
    /// Calendar days, `yyyy-MM-dd`, of the day a delivery was created.
    public var fromDate: String?
    public var toDate: String?

    public init(
        search: String? = nil,
        status: DeliveryStatus? = nil,
        typeID: String? = nil,
        siteID: String? = nil,
        fromDate: String? = nil,
        toDate: String? = nil
    ) {
        self.search = search
        self.status = status
        self.typeID = typeID
        self.siteID = siteID
        self.fromDate = fromDate
        self.toDate = toDate
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var query: QueryParameters = ["page": page, "limit": limit]
        query.set("search", Self.filled(search))
        query.set("status", status?.rawValue)
        query.set("deliveryType", Self.filled(typeID))
        query.set("siteManagementId", Self.filled(siteID))
        query.set("fromDate", Self.filled(fromDate))
        query.set("toDate", Self.filled(toDate))
        return query
    }

    static func filled(_ text: String?) -> String? {
        guard let text, !text.isEmpty else { return nil }
        return text
    }
}

public struct DeliveryPage: Sendable, Hashable {
    public var deliveries: [Delivery]
    public var total: Int?

    public init(deliveries: [Delivery] = [], total: Int? = nil) {
        self.deliveries = deliveries
        self.total = total
    }
}

/// The filters of the delivery type list. A nil status lists both.
public struct DeliveryTypeQuery: Sendable, Hashable {
    public var search: String?
    /// 1 active, 2 inactive.
    public var activeStatus: Int?

    public init(search: String? = nil, activeStatus: Int? = nil) {
        self.search = search
        self.activeStatus = activeStatus
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var query: QueryParameters = ["page": page, "limit": limit]
        query.set("isActive", activeStatus)
        query.set("search", DeliveryQuery.filled(search))
        return query
    }
}

public struct DeliveryTypePage: Sendable, Hashable {
    public var types: [DeliveryType]
    public var total: Int?

    public init(types: [DeliveryType] = [], total: Int? = nil) {
        self.types = types
        self.total = total
    }
}

/// A coding key for objects whose keys are data, such as a name per language.
struct AnyKey: CodingKey {
    let stringValue: String
    let intValue: Int?

    init?(stringValue: String) {
        self.stringValue = stringValue
        intValue = nil
    }

    init?(intValue: Int) {
        stringValue = String(intValue)
        self.intValue = intValue
    }
}
