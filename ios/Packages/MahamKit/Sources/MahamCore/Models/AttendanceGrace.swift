import Foundation

/// Whose grace rules a request is about (`assigneeUserType`): employees and site
/// supervisors each have their own company default, site overrides and groups.
public enum GraceWorkforce: Int, Sendable, Hashable, CaseIterable {
    case employees = 5
    case siteSupervisors = 8
}

/// The level a grace rule applies at (`scopeType`). The most specific one wins: a person,
/// then their group, then the site of their schedule, then the company default.
public enum GraceScope: String, Sendable, Hashable, CaseIterable {
    case company = "COMPANY"
    case site = "SITE"
    case group = "GROUP"
    /// One employee or one site supervisor, whose user id is sent as `guardId`.
    case person = "GUARD"
}

/// One stored grace rule (`GET /grace-config`, and `graceConfig` of a group). The targets
/// arrive as ids or as the populated documents.
public struct GraceConfig: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    /// The raw `scopeType`; an unknown value is kept as sent.
    public var scopeType: String
    public var lateCheckInTime: Int
    public var earlyCheckOutTime: Int
    public var personID: String?
    public var groupID: String?
    public var siteID: String?

    public init(
        id: String,
        scope: GraceScope,
        lateCheckInTime: Int,
        earlyCheckOutTime: Int,
        personID: String? = nil,
        groupID: String? = nil,
        siteID: String? = nil
    ) {
        self.id = id
        self.scopeType = scope.rawValue
        self.lateCheckInTime = lateCheckInTime
        self.earlyCheckOutTime = earlyCheckOutTime
        self.personID = personID
        self.groupID = groupID
        self.siteID = siteID
    }

    public var scope: GraceScope? { GraceScope(rawValue: scopeType) }

    private enum CodingKeys: String, CodingKey {
        case mongoID = "_id"
        case id
        case scopeType, lateCheckInTime, earlyCheckOutTime
        case personID = "guardId"
        case groupID = "guardGroupId"
        case siteID = "siteManagmentId"
        case legacySiteID = "siteId"
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.mongoID) ?? container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .mongoID, in: container, debugDescription: "A grace rule needs an id.")
        }
        self.id = id
        scopeType = container.lenientString(.scopeType) ?? ""
        lateCheckInTime = container.lenientInt(.lateCheckInTime) ?? 0
        earlyCheckOutTime = container.lenientInt(.earlyCheckOutTime) ?? 0
        personID = container.lenientID(.personID)
        groupID = container.lenientID(.groupID)
        siteID = container.lenientID(.siteID) ?? container.lenientID(.legacySiteID)
    }
}

/// The company default of one workforce (`GET /grace-config/baseline`). Without a saved
/// company rule the minutes are those the server would use, and `configID` is nil.
public struct CompanyGraceBaseline: Sendable, Hashable, Decodable {
    /// The minutes the Flutter model falls back to when the server leaves them out.
    public static let fallbackMinutes = 15

    public var configID: String?
    public var lateCheckInTime: Int
    public var earlyCheckOutTime: Int
    /// `COMPANY`, `LEGACY_SETTING` or `DEFAULT`.
    public var sourceType: String

    public init(
        configID: String? = nil,
        lateCheckInTime: Int = CompanyGraceBaseline.fallbackMinutes,
        earlyCheckOutTime: Int = CompanyGraceBaseline.fallbackMinutes,
        sourceType: String = ""
    ) {
        self.configID = configID
        self.lateCheckInTime = lateCheckInTime
        self.earlyCheckOutTime = earlyCheckOutTime
        self.sourceType = sourceType
    }

    private enum CodingKeys: String, CodingKey {
        case configID = "configId"
        case lateCheckInTime, earlyCheckOutTime, sourceType
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        configID = container.lenientID(.configID)
        lateCheckInTime = container.lenientInt(.lateCheckInTime) ?? Self.fallbackMinutes
        earlyCheckOutTime = container.lenientInt(.earlyCheckOutTime) ?? Self.fallbackMinutes
        sourceType = container.lenientString(.sourceType) ?? ""
    }
}

/// The rule one person would get today (`GET /grace-config/resolve/:guardId`), and where
/// it comes from.
public struct GracePreview: Sendable, Hashable, Decodable {
    public var lateCheckInTime: Int
    public var earlyCheckOutTime: Int
    /// `GUARD`, `GROUP`, `SITE`, `COMPANY`, `LEGACY_SETTING` or `DEFAULT`.
    public var sourceType: String
    public var sourceID: String?
    /// False only for the person's own override.
    public var inherited: Bool
    /// The source in words, in the request language.
    public var sourceName: String?
    public var personName: String?
    public var siteName: String?
    public var groupName: String?
    /// How the site was found: `SCHEDULE`, `PROFILE` or `NONE`.
    public var siteSource: String?

    public init(
        lateCheckInTime: Int,
        earlyCheckOutTime: Int,
        sourceType: String,
        sourceID: String? = nil,
        inherited: Bool,
        sourceName: String? = nil,
        personName: String? = nil,
        siteName: String? = nil,
        groupName: String? = nil,
        siteSource: String? = nil
    ) {
        self.lateCheckInTime = lateCheckInTime
        self.earlyCheckOutTime = earlyCheckOutTime
        self.sourceType = sourceType
        self.sourceID = sourceID
        self.inherited = inherited
        self.sourceName = sourceName
        self.personName = personName
        self.siteName = siteName
        self.groupName = groupName
        self.siteSource = siteSource
    }

    private enum CodingKeys: String, CodingKey {
        case lateCheckInTime, earlyCheckOutTime, sourceType, inherited, sourceName, siteName, groupName, siteSource
        case sourceID = "sourceId"
        case personName = "guardName"
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        lateCheckInTime = container.lenientInt(.lateCheckInTime) ?? 0
        earlyCheckOutTime = container.lenientInt(.earlyCheckOutTime) ?? 0
        sourceType = container.lenientString(.sourceType) ?? ""
        sourceID = container.lenientID(.sourceID)
        inherited = container.lenientBool(.inherited) ?? false
        sourceName = container.lenientString(.sourceName)
        personName = container.lenientString(.personName)
        siteName = container.lenientString(.siteName)
        groupName = container.lenientString(.groupName)
        siteSource = container.lenientString(.siteSource)
    }
}

/// A group of employees or of site supervisors that shares one grace rule
/// (`GET /guard-groups`).
public struct GraceGroup: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var name: String
    public var description: String?
    public var memberCount: Int
    public var memberIDs: [String]
    /// The group's own rule; nil when the group inherits the site or company rule.
    public var graceConfig: GraceConfig?

    public init(
        id: String,
        name: String,
        description: String? = nil,
        memberCount: Int = 0,
        memberIDs: [String] = [],
        graceConfig: GraceConfig? = nil
    ) {
        self.id = id
        self.name = name
        self.description = description
        self.memberCount = memberCount
        self.memberIDs = memberIDs
        self.graceConfig = graceConfig
    }

    private enum CodingKeys: String, CodingKey {
        case mongoID = "_id"
        case id
        case name, description, memberCount, graceConfig
        case memberIDs = "guardIds"
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.mongoID) ?? container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .mongoID, in: container, debugDescription: "A group needs an id.")
        }
        self.id = id
        name = container.lenientString(.name) ?? ""
        description = container.lenientString(.description)
        memberCount = container.lenientInt(.memberCount) ?? 0
        memberIDs = container.lenientList(of: GraceReference.self, .memberIDs).map(\.id)
        graceConfig = container.lenient(GraceConfig.self, .graceConfig)
    }
}

/// One page of groups.
public struct GraceGroupPage: Sendable, Hashable {
    public var groups: [GraceGroup]
    /// Nil when the server sent no `meta.total`.
    public var total: Int?

    public init(groups: [GraceGroup] = [], total: Int? = nil) {
        self.groups = groups
        self.total = total
    }
}

/// A member of a group as `GET /guard-groups/:id` populates it. A member the server sends
/// as a bare id has no name.
public struct GraceGroupMember: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var name: String
    public var email: String?
    public var number: String?

    public init(id: String, name: String = "", email: String? = nil, number: String? = nil) {
        self.id = id
        self.name = name
        self.email = email
        self.number = number
    }

    private enum CodingKeys: String, CodingKey {
        case mongoID = "_id"
        case id
        case name, email
        case number = "guardNumber"
    }

    public init(from decoder: any Decoder) throws {
        if let reference = try? decoder.singleValueContainer().decode(String.self) {
            guard !reference.isEmpty else {
                throw DecodingError.dataCorrupted(DecodingError.Context(codingPath: decoder.codingPath, debugDescription: "An empty member id."))
            }
            self.init(id: reference)
            return
        }
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.mongoID) ?? container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .mongoID, in: container, debugDescription: "A member needs an id.")
        }
        self.init(
            id: id,
            name: container.lenientString(.name) ?? "",
            email: container.lenientString(.email),
            number: container.lenientString(.number)
        )
    }
}

/// A group with its members (`GET /guard-groups/:id`).
public struct GraceGroupDetail: Sendable, Hashable, Decodable {
    public var group: GraceGroup
    public var members: [GraceGroupMember]

    public init(group: GraceGroup, members: [GraceGroupMember] = []) {
        self.group = group
        self.members = members
    }

    private enum CodingKeys: String, CodingKey {
        case members
    }

    public init(from decoder: any Decoder) throws {
        group = try GraceGroup(from: decoder)
        let container = try decoder.container(keyedBy: CodingKeys.self)
        members = container.lenientList(of: GraceGroupMember.self, .members)
    }
}

/// Which group a person belongs to (`GET /guard-groups/assignments`): a person is in one
/// group at most.
public struct GraceGroupAssignment: Sendable, Hashable, Decodable {
    public var personID: String
    public var groupID: String
    public var groupName: String

    public init(personID: String, groupID: String, groupName: String) {
        self.personID = personID
        self.groupID = groupID
        self.groupName = groupName
    }

    private enum CodingKeys: String, CodingKey {
        case personID = "guardId"
        case groupID = "groupId"
        case groupName
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        personID = container.lenientID(.personID) ?? ""
        groupID = container.lenientID(.groupID) ?? ""
        groupName = container.lenientString(.groupName) ?? ""
    }
}

/// A new grace rule (`POST /grace-config`). Only the target of the rule's scope is sent.
public struct GraceConfigDraft: Sendable, Hashable {
    public var scope: GraceScope
    public var lateCheckInTime: Int
    public var earlyCheckOutTime: Int
    public var workforce: GraceWorkforce
    /// The site, group or person; nil for the company default.
    public var targetID: String?

    public init(scope: GraceScope, lateCheckInTime: Int, earlyCheckOutTime: Int, workforce: GraceWorkforce, targetID: String? = nil) {
        self.scope = scope
        self.lateCheckInTime = lateCheckInTime
        self.earlyCheckOutTime = earlyCheckOutTime
        self.workforce = workforce
        self.targetID = targetID
    }

    var body: JSONValue {
        var members: [String: JSONValue] = [
            "scopeType": .string(scope.rawValue),
            "lateCheckInTime": .int(lateCheckInTime),
            "earlyCheckOutTime": .int(earlyCheckOutTime),
            "assigneeUserType": .int(workforce.rawValue),
        ]
        if let targetID {
            switch scope {
            case .site: members["siteManagmentId"] = .string(targetID)
            case .group: members["guardGroupId"] = .string(targetID)
            case .person: members["guardId"] = .string(targetID)
            case .company: break
            }
        }
        return .object(members)
    }
}

/// An id sent as text or as a populated document.
struct GraceReference: Decodable, Sendable {
    let id: String

    init(from decoder: any Decoder) throws {
        let value = try FlexibleID(from: decoder).value
        guard !value.isEmpty else {
            throw DecodingError.dataCorrupted(DecodingError.Context(codingPath: decoder.codingPath, debugDescription: "An empty id."))
        }
        id = value
    }
}
