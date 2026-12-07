import Foundation

/// The site a shift belongs to, as the shift list joins it.
public struct ShiftingSite: Sendable, Hashable, Decodable {
    public var id: String?
    public var name: String?
    /// 1 active, 2 inactive.
    public var isActive: Int?
    /// 1 once the site was deleted.
    public var isDeleted: Int?

    public init(id: String? = nil, name: String? = nil, isActive: Int? = nil, isDeleted: Int? = nil) {
        self.id = id
        self.name = name
        self.isActive = isActive
        self.isDeleted = isDeleted
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, isActive, isDeleted
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        name = container.lenientString(.name)
        isActive = container.lenientInt(.isActive)
        isDeleted = container.lenientInt(.isDeleted)
    }

    public var isActiveSite: Bool { isActive == 1 }
    public var isDeletedSite: Bool { isDeleted == 1 }
}

/// A shift the company defined for a site (`GET /shifting/shift-list`): its name and its
/// hours, `HH:mm` in the company's time zone.
public struct Shifting: Sendable, Hashable, Identifiable, Decodable {
    /// The three names a shift is created with. Any other name is one the server made for
    /// a shift with its own hours (`Custom 08:00-17:00`).
    public static let standardNames = ["Morning", "Afternoon", "Evening"]

    public var id: String
    public var name: String?
    public var startTime: String?
    public var endTime: String?
    /// 1 active, 2 inactive.
    public var isActive: Int?
    public var siteID: String?
    public var site: ShiftingSite?
    public var createdAt: Date?

    public init(
        id: String,
        name: String? = nil,
        startTime: String? = nil,
        endTime: String? = nil,
        isActive: Int? = nil,
        siteID: String? = nil,
        site: ShiftingSite? = nil,
        createdAt: Date? = nil
    ) {
        self.id = id
        self.name = name
        self.startTime = startTime
        self.endTime = endTime
        self.isActive = isActive
        self.siteID = siteID
        self.site = site
        self.createdAt = createdAt
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name = "shiftName"
        case startTime, endTime, isActive, site, createdAt
        case siteID = "siteManagementId"
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A shift needs an id.")
        }
        self.id = id
        name = container.lenientString(.name)
        startTime = container.lenientString(.startTime)
        endTime = container.lenientString(.endTime)
        isActive = container.lenientInt(.isActive)
        site = container.lenient(ShiftingSite.self, .site)
        siteID = container.lenientID(.siteID) ?? site?.id
        createdAt = container.lenientDate(.createdAt)
    }

    public var isActiveShift: Bool { isActive == 1 }

    /// Morning, Afternoon or Evening; any other name is a shift with hours of its own.
    public var hasStandardName: Bool {
        Self.standardNames.contains(name?.trimmingCharacters(in: .whitespacesAndNewlines) ?? "")
    }
}

/// One page of shifts.
public struct ShiftingPage: Sendable, Hashable {
    public var shiftings: [Shifting]
    public var total: Int?

    public init(shiftings: [Shifting] = [], total: Int? = nil) {
        self.shiftings = shiftings
        self.total = total
    }
}

/// Which shifts to list (`GET /shifting/shift-list?isPermission=true`).
public struct ShiftingQuery: Sendable, Hashable {
    /// Matched by the server against the shift's and the site's names.
    public var search: String?
    /// 1 active, 2 inactive; nil lists both.
    public var activeStatus: Int?
    /// The server ignores it for a site supervisor, whose list is always their sites'.
    public var siteID: String?

    public init(search: String? = nil, activeStatus: Int? = nil, siteID: String? = nil) {
        self.search = search
        self.activeStatus = activeStatus
        self.siteID = siteID
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["isPermission": true, "page": page, "limit": limit]
        if let search, !search.isEmpty {
            parameters.set("search", search)
        }
        parameters.set("isActive", activeStatus)
        if let siteID, !siteID.isEmpty {
            parameters.set("siteId", siteID)
        }
        return parameters
    }
}

/// What the shift form sends (`POST /shifting/add-shifting`, `PUT /shifting/update-shifting`).
public struct ShiftingDraft: Sendable, Hashable {
    public var siteID: String
    public var name: String
    /// `HH:mm`.
    public var startTime: String
    public var endTime: String

    public init(siteID: String, name: String, startTime: String, endTime: String) {
        self.siteID = siteID
        self.name = name
        self.startTime = startTime
        self.endTime = endTime
    }

    func body(shiftingID: String?) -> JSONValue {
        var body: [String: JSONValue] = [
            "siteManagementId": .string(siteID),
            "shiftName": .string(name),
            "startTime": .string(startTime),
            "endTime": .string(endTime),
        ]
        if let shiftingID {
            body["shiftingId"] = .string(shiftingID)
        }
        return .object(body)
    }
}
