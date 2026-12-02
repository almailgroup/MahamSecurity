import Foundation

/// Where an asset is (`AssetStatus` on the server).
public enum AssetHolding: Int, Sendable, Hashable, CaseIterable {
    /// In the company pool.
    case available = 1
    /// With a site supervisor, at one site.
    case withSite = 3
    /// With an employee, at the employee's site.
    case withEmployee = 4
}

/// The state an asset is in.
public enum AssetCondition: Int, Sendable, Hashable, CaseIterable {
    case good = 1
    case fair = 2
    case damaged = 3
    case lost = 4
}

/// Which step of the chain an assignment is.
public enum AssetAssignmentLevel: Int, Sendable, Hashable, CaseIterable {
    /// The company gives assets to a site supervisor at a site.
    case companyToSite = 1
    /// The company or a site supervisor gives assets to an employee.
    case siteToEmployee = 2
}

/// The state of the assignment an asset is held under.
public enum AssetAssignmentBatchStatus: Int, Sendable, Hashable, CaseIterable {
    case pendingHandover = 1
    case active = 2
    case partiallyReturned = 3
    case returned = 4
    case cancelled = 5

    public var isReturnable: Bool { self == .active || self == .partiallyReturned }
}

/// Where a guard sends an asset back to.
public enum AssetReturnDestination: String, Sendable, Hashable, CaseIterable {
    case company
    case site
}

/// A company category of assets (`GET /assets/categories`).
public struct AssetCategory: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var title: String?
    /// 1 active, 2 inactive.
    public var isActive: Int?

    public init(id: String, title: String? = nil, isActive: Int? = nil) {
        self.id = id
        self.title = title
        self.isActive = isActive
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case otherID = "id"
        case title, isActive
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) ?? container.lenientID(.otherID) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A category needs an id.")
        }
        self.id = id
        title = container.lenientString(.title)
        isActive = container.lenientInt(.isActive)
    }

    public var isActiveStatus: Bool { isActive == 1 }

    /// The title, or a dash when it is empty.
    public var displayTitle: String {
        let text = title?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return text.isEmpty ? "\u{2014}" : text
    }
}

/// One page of asset categories.
public struct AssetCategoryPage: Sendable, Hashable {
    public var categories: [AssetCategory]
    public var total: Int?

    public init(categories: [AssetCategory] = [], total: Int? = nil) {
        self.categories = categories
        self.total = total
    }
}

/// The assignment an asset is held under now (`activeAssignment`).
public struct AssetActiveAssignment: Sendable, Hashable, Decodable {
    public var batchID: String
    public var lineID: String?
    /// See `AssetAssignmentLevel`.
    public var level: Int?
    /// See `AssetAssignmentBatchStatus`.
    public var batchStatus: Int?

    public init(batchID: String, lineID: String? = nil, level: Int? = nil, batchStatus: Int? = nil) {
        self.batchID = batchID
        self.lineID = lineID
        self.level = level
        self.batchStatus = batchStatus
    }

    private enum CodingKeys: String, CodingKey {
        case batchId, lineId, level, batchStatus
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        batchID = container.lenientID(.batchId) ?? ""
        lineID = container.lenientID(.lineId)
        level = container.lenientInt(.level)
        batchStatus = container.lenientInt(.batchStatus)
    }

    /// An assignment can be returned while it is active or partly returned; a status the
    /// app does not know does not stop it, as in the Flutter model.
    public var isReturnable: Bool {
        guard !batchID.isEmpty else { return false }
        return batchStatus.flatMap(AssetAssignmentBatchStatus.init(rawValue:))?.isReturnable ?? true
    }
}

/// One event in the life of an asset (`history` of `GET /assets/<id>`).
public struct AssetHistoryEntry: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    /// `CREATED`, `ASSIGN`, `RETURN` and so on.
    public var action: String?
    public var createdAt: Date?
    public var actorName: String?
    public var fromGuardName: String?
    public var fromSupervisorName: String?
    public var fromSiteName: String?
    public var toGuardName: String?
    public var toSupervisorName: String?
    public var toSiteName: String?
    /// See `AssetHolding`.
    public var fromStatus: Int?
    public var toStatus: Int?
    public var notes: String?

    public init(
        id: String,
        action: String? = nil,
        createdAt: Date? = nil,
        actorName: String? = nil,
        fromGuardName: String? = nil,
        fromSupervisorName: String? = nil,
        fromSiteName: String? = nil,
        toGuardName: String? = nil,
        toSupervisorName: String? = nil,
        toSiteName: String? = nil,
        fromStatus: Int? = nil,
        toStatus: Int? = nil,
        notes: String? = nil
    ) {
        self.id = id
        self.action = action
        self.createdAt = createdAt
        self.actorName = actorName
        self.fromGuardName = fromGuardName
        self.fromSupervisorName = fromSupervisorName
        self.fromSiteName = fromSiteName
        self.toGuardName = toGuardName
        self.toSupervisorName = toSupervisorName
        self.toSiteName = toSiteName
        self.fromStatus = fromStatus
        self.toStatus = toStatus
        self.notes = notes
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case otherID = "id"
        case action, createdAt, actorName, actorId
        case fromGuardName, fromGuardId, fromSupervisorName, fromSupervisorId, fromSiteName, fromSiteId
        case toGuardName, toGuardId, toSupervisorName, toSupervisorId, toSiteName, toSiteId
        case fromStatus, toStatus, notes
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id) ?? container.lenientID(.otherID) ?? ""
        action = Self.text(container, .action)
        createdAt = container.lenientDate(.createdAt)
        // The name fields are filled from the populated people; an older entry may carry
        // only the reference, which the Flutter app shows as it is.
        actorName = Self.text(container, .actorName) ?? Self.text(container, .actorId)
        fromGuardName = Self.text(container, .fromGuardName) ?? Self.text(container, .fromGuardId)
        fromSupervisorName = Self.text(container, .fromSupervisorName) ?? Self.text(container, .fromSupervisorId)
        fromSiteName = Self.text(container, .fromSiteName) ?? Self.text(container, .fromSiteId)
        toGuardName = Self.text(container, .toGuardName) ?? Self.text(container, .toGuardId)
        toSupervisorName = Self.text(container, .toSupervisorName) ?? Self.text(container, .toSupervisorId)
        toSiteName = Self.text(container, .toSiteName) ?? Self.text(container, .toSiteId)
        fromStatus = container.lenientInt(.fromStatus)
        toStatus = container.lenientInt(.toStatus)
        notes = Self.text(container, .notes)
    }

    private static func text(_ container: KeyedDecodingContainer<CodingKeys>, _ key: CodingKeys) -> String? {
        guard let value = container.lenient(NamedText.self, key)?.value else { return nil }
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? nil : trimmed
    }

    /// The side an asset left: the employee, else the supervisor, else the site.
    public var fromParty: String {
        Self.party(fromGuardName, fromSupervisorName, fromSiteName)
    }

    /// The side an asset went to.
    public var toParty: String {
        Self.party(toGuardName, toSupervisorName, toSiteName)
    }

    /// "From → To", or whichever side there is, as the web timeline shows a change of
    /// holder.
    public var movement: String {
        let from = fromParty
        let to = toParty
        if !from.isEmpty && !to.isEmpty { return "\(from) \u{2192} \(to)" }
        if !to.isEmpty { return to }
        return from
    }

    private static func party(_ guardName: String?, _ supervisorName: String?, _ siteName: String?) -> String {
        for name in [guardName, supervisorName, siteName] {
            let trimmed = name?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            if !trimmed.isEmpty { return trimmed }
        }
        return ""
    }
}

/// Text sent as a string, or as a document with a `name` or a `title`.
private struct NamedText: Decodable, Sendable {
    let value: String?

    private enum CodingKeys: String, CodingKey {
        case name, title
    }

    init(from decoder: any Decoder) throws {
        if let text = try? FlexibleString(from: decoder) {
            value = text.value
            return
        }
        let container = try decoder.container(keyedBy: CodingKeys.self)
        value = container.lenientString(.name) ?? container.lenientString(.title)
    }
}

/// A company item: a uniform, a device, a vehicle (`GET /assets`, `GET /gaurd/assets`,
/// `GET /assets/<id>`).
public struct Asset: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var name: String?
    public var serialNumber: String?
    public var categoryID: String?
    public var categoryName: String?
    /// See `AssetCondition`.
    public var condition: Int?
    public var description: String?
    public var photos: [TaskDocument]
    /// See `AssetHolding`.
    public var status: Int?
    public var currentGuardID: String?
    public var currentGuardName: String?
    public var currentSupervisorID: String?
    public var currentSupervisorName: String?
    public var currentSiteID: String?
    public var currentSiteName: String?
    /// 1 active, 2 inactive.
    public var isActive: Int?
    public var addedByName: String?
    public var createdAt: Date?
    public var activeAssignment: AssetActiveAssignment?
    /// Only the details carry the history.
    public var history: [AssetHistoryEntry]
    /// The server's own answer for a guard: whether the guard may give this asset back.
    public var serverCanReturn: Bool?

    public init(
        id: String,
        name: String? = nil,
        serialNumber: String? = nil,
        categoryID: String? = nil,
        categoryName: String? = nil,
        condition: Int? = nil,
        description: String? = nil,
        photos: [TaskDocument] = [],
        status: Int? = nil,
        currentGuardID: String? = nil,
        currentGuardName: String? = nil,
        currentSupervisorID: String? = nil,
        currentSupervisorName: String? = nil,
        currentSiteID: String? = nil,
        currentSiteName: String? = nil,
        isActive: Int? = nil,
        addedByName: String? = nil,
        createdAt: Date? = nil,
        activeAssignment: AssetActiveAssignment? = nil,
        history: [AssetHistoryEntry] = [],
        serverCanReturn: Bool? = nil
    ) {
        self.id = id
        self.name = name
        self.serialNumber = serialNumber
        self.categoryID = categoryID
        self.categoryName = categoryName
        self.condition = condition
        self.description = description
        self.photos = photos
        self.status = status
        self.currentGuardID = currentGuardID
        self.currentGuardName = currentGuardName
        self.currentSupervisorID = currentSupervisorID
        self.currentSupervisorName = currentSupervisorName
        self.currentSiteID = currentSiteID
        self.currentSiteName = currentSiteName
        self.isActive = isActive
        self.addedByName = addedByName
        self.createdAt = createdAt
        self.activeAssignment = activeAssignment
        self.history = history
        self.serverCanReturn = serverCanReturn
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case otherID = "id"
        case name, serialNumber, category, categoryName, condition, description, photos, status
        case currentGuardId, currentGuardName, currentSupervisorId, currentSupervisorName
        case currentSiteId, currentSiteIds, currentSiteName
        case isActive, addedByName, createdAt, activeAssignment, history, canReturn
    }

    private struct CategoryReference: Decodable, Sendable {
        let id: String?
        let title: String?

        private enum CodingKeys: String, CodingKey {
            case id = "_id"
            case otherID = "id"
            case title
        }

        init(from decoder: any Decoder) throws {
            if let text = try? FlexibleString(from: decoder) {
                id = text.value
                title = nil
                return
            }
            let container = try decoder.container(keyedBy: CodingKeys.self)
            id = container.lenientID(.id) ?? container.lenientID(.otherID)
            title = container.lenientString(.title)
        }
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) ?? container.lenientID(.otherID) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "An asset needs an id.")
        }
        self.id = id
        name = container.lenientString(.name)
        serialNumber = container.lenientString(.serialNumber)
        let category = container.lenient(CategoryReference.self, .category)
        categoryID = category?.id
        categoryName = container.lenientString(.categoryName) ?? category?.title
        condition = container.lenientInt(.condition)
        description = container.lenientString(.description)
        photos = container.lenientList(of: TaskDocument.self, .photos)
        status = container.lenientInt(.status)
        currentGuardID = Self.reference(container, .currentGuardId)
        currentGuardName = container.lenientString(.currentGuardName)
        currentSupervisorID = Self.reference(container, .currentSupervisorId)
        currentSupervisorName = container.lenientString(.currentSupervisorName)
        currentSiteID = Self.reference(container, .currentSiteId)
            ?? container.lenientList(of: FlexibleID.self, .currentSiteIds).first.flatMap { Self.filled($0.value) }
        currentSiteName = container.lenientString(.currentSiteName)
        isActive = container.lenientInt(.isActive)
        addedByName = container.lenientString(.addedByName)
        createdAt = container.lenientDate(.createdAt)
        activeAssignment = container.lenient(AssetActiveAssignment.self, .activeAssignment)
        history = container.lenientList(of: AssetHistoryEntry.self, .history)
        serverCanReturn = container.lenientBool(.canReturn)
    }

    /// An id, with an empty one and the text "null" read as none.
    private static func reference(_ container: KeyedDecodingContainer<CodingKeys>, _ key: CodingKeys) -> String? {
        filled(container.lenientID(key))
    }

    private static func filled(_ text: String?) -> String? {
        guard let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty, trimmed != "null" else {
            return nil
        }
        return trimmed
    }

    // MARK: State

    public var holding: AssetHolding? { status.flatMap(AssetHolding.init(rawValue:)) }

    public var isActiveStatus: Bool { isActive == 1 }

    public var isAvailable: Bool { status == AssetHolding.available.rawValue }

    public var isWithSite: Bool { status == AssetHolding.withSite.rawValue }

    public var isWithEmployee: Bool { status == AssetHolding.withEmployee.rawValue }

    /// Available and held by nobody, at no site.
    public var isInCompanyPool: Bool {
        isAvailable && currentGuardID == nil && currentSupervisorID == nil && currentSiteID == nil
    }

    /// Whether the asset can be moved to someone else: the company moves an asset held at
    /// a site or by an employee, a site supervisor only one held by an employee, and a
    /// guard hands over their own.
    public func showsReassign(isSiteActor: Bool, isCompanyActor: Bool) -> Bool {
        guard isActiveStatus else { return false }
        if isSiteActor { return isWithEmployee }
        if isCompanyActor { return isWithSite || isWithEmployee }
        return isWithEmployee
    }

    /// Whether the asset can be given back: as the server says for a guard, otherwise
    /// from where it is and the assignment it is held under.
    public var canReturn: Bool {
        if let serverCanReturn { return serverCanReturn }
        if isWithSite {
            if activeAssignment?.isReturnable == true {
                return activeAssignment?.level == AssetAssignmentLevel.companyToSite.rawValue
            }
            return currentSiteID != nil
        }
        if isWithEmployee {
            return activeAssignment?.isReturnable == true
                && activeAssignment?.level == AssetAssignmentLevel.siteToEmployee.rawValue
        }
        return false
    }
}

/// One page of assets.
public struct AssetPage: Sendable, Hashable {
    public var assets: [Asset]
    public var total: Int?

    public init(assets: [Asset] = [], total: Int? = nil) {
        self.assets = assets
        self.total = total
    }
}

/// A person an asset can be given to: an employee or a site supervisor, with the site
/// or the number that tells two of the same name apart.
public struct AssetRecipient: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var name: String?
    /// A site supervisor's number.
    public var supervisorNumber: String?
    /// An employee's site.
    public var siteName: String?

    public init(id: String, name: String? = nil, supervisorNumber: String? = nil, siteName: String? = nil) {
        self.id = id
        self.name = name
        self.supervisorNumber = supervisorNumber
        self.siteName = siteName
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, supervisorNumber, siteDetails
    }

    private struct SiteDetails: Decodable, Sendable {
        let name: String?

        private enum CodingKeys: String, CodingKey {
            case name
        }

        init(from decoder: any Decoder) throws {
            name = try decoder.container(keyedBy: CodingKeys.self).lenientString(.name)
        }
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A person needs an id.")
        }
        self.id = id
        name = container.lenientString(.name)
        supervisorNumber = container.lenientString(.supervisorNumber)
        siteName = container.lenient(SiteDetails.self, .siteDetails)?.name
    }
}
