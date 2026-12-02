import Foundation

/// Which asset categories to list (`GET /assets/categories`).
public struct AssetCategoryQuery: Sendable, Hashable {
    public var search: String?
    /// 1 active, 2 inactive; nil lists both.
    public var activeStatus: Int?

    public init(search: String? = nil, activeStatus: Int? = nil) {
        self.search = search
        self.activeStatus = activeStatus
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["page": page, "limit": limit]
        if let search, !search.isEmpty {
            parameters.set("search", search)
        }
        parameters.set("isActive", activeStatus)
        return parameters
    }
}

/// Which assets to list (`GET /assets`).
public struct AssetQuery: Sendable, Hashable {
    public var search: String?
    public var holding: AssetHolding?
    public var categoryID: String?
    public var condition: AssetCondition?
    public var siteID: String?
    /// 1 active, 2 inactive; nil lists both.
    public var activeStatus: Int?

    public init(
        search: String? = nil,
        holding: AssetHolding? = nil,
        categoryID: String? = nil,
        condition: AssetCondition? = nil,
        siteID: String? = nil,
        activeStatus: Int? = nil
    ) {
        self.search = search
        self.holding = holding
        self.categoryID = categoryID
        self.condition = condition
        self.siteID = siteID
        self.activeStatus = activeStatus
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["page": page, "limit": limit]
        if let search, !search.isEmpty {
            parameters.set("search", search)
        }
        parameters.set("status", holding?.rawValue)
        if let categoryID, !categoryID.isEmpty {
            parameters.set("category", categoryID)
        }
        parameters.set("condition", condition?.rawValue)
        if let siteID, !siteID.isEmpty {
            parameters.set("siteId", siteID)
        }
        parameters.set("isActive", activeStatus)
        return parameters
    }
}

/// A photo of an asset as the server stores it: one kept from before, or one just
/// uploaded.
public struct AssetPhotoFile: Sendable, Hashable {
    public var name: String
    /// The stored path.
    public var fileURL: String
    /// The media type, for example `image/jpeg`.
    public var fileType: String?
    public var fileSize: Int?
    public var thumbnail: String?

    public init(name: String, fileURL: String, fileType: String? = nil, fileSize: Int? = nil, thumbnail: String? = nil) {
        self.name = name
        self.fileURL = fileURL
        self.fileType = fileType
        self.fileSize = fileSize
        self.thumbnail = thumbnail
    }

    /// A stored photo as it goes back to the server; nil when it has no path.
    public init?(stored document: TaskDocument) {
        guard let path = document.fileURL?.trimmingCharacters(in: .whitespacesAndNewlines), !path.isEmpty else { return nil }
        self.init(
            name: document.name?.trimmingCharacters(in: .whitespacesAndNewlines) ?? "",
            fileURL: path,
            fileType: document.fileType,
            fileSize: document.fileSize,
            thumbnail: document.thumbnail
        )
    }

    var json: JSONValue {
        var object: [String: JSONValue] = [
            "name": .string(name),
            "fileUrl": .string(fileURL),
            "fileType": fileType.map(JSONValue.string) ?? .null,
            "fileSize": fileSize.map(JSONValue.int) ?? .null,
        ]
        if let thumbnail {
            object["thumbnail"] = .string(thumbnail)
        }
        return .object(object)
    }
}

/// A new asset, or the changed fields of one (`POST /assets`, `PUT /assets/<id>`).
public struct AssetDraft: Sendable, Hashable {
    public var name: String
    public var serialNumber: String
    public var categoryID: String
    /// See `AssetCondition`.
    public var condition: Int
    /// Nil when the description is empty.
    public var description: String?
    /// Every photo the asset keeps: the server keeps exactly the ones it is sent.
    public var photos: [AssetPhotoFile]

    public init(
        name: String,
        serialNumber: String,
        categoryID: String,
        condition: Int,
        description: String? = nil,
        photos: [AssetPhotoFile] = []
    ) {
        self.name = name
        self.serialNumber = serialNumber
        self.categoryID = categoryID
        self.condition = condition
        self.description = description
        self.photos = photos
    }

    var body: JSONValue {
        [
            "name": .string(name),
            "serialNumber": .string(serialNumber),
            "category": .string(categoryID),
            "condition": .int(condition),
            "description": description.map(JSONValue.string) ?? .null,
            "photos": .array(photos.map(\.json)),
        ]
    }
}

/// Giving assets to a site supervisor or an employee, or moving one to someone else
/// (`POST /assets/assignments`).
public struct AssetAssignmentDraft: Sendable, Hashable {
    public var assetIDs: [String]
    public var level: AssetAssignmentLevel
    /// The site, when the assets go to a site supervisor.
    public var siteID: String?
    public var recipientID: String
    public var notes: String?
    /// Moving an asset that is already held to someone else.
    public var isReassignment: Bool

    public init(
        assetIDs: [String],
        level: AssetAssignmentLevel,
        siteID: String? = nil,
        recipientID: String,
        notes: String? = nil,
        isReassignment: Bool = false
    ) {
        self.assetIDs = assetIDs
        self.level = level
        self.siteID = siteID
        self.recipientID = recipientID
        self.notes = notes
        self.isReassignment = isReassignment
    }

    var body: JSONValue {
        var object: [String: JSONValue] = [
            "level": .int(level.rawValue),
            "assetIds": .array(assetIDs.map(JSONValue.string)),
        ]
        if let siteID, !siteID.isEmpty {
            object["toSiteId"] = .string(siteID)
        }
        if !recipientID.isEmpty {
            object["toUserId"] = .string(recipientID)
        }
        if let notes {
            object["notes"] = .string(notes)
        }
        if isReassignment {
            object["reassign"] = true
        }
        return .object(object)
    }
}
