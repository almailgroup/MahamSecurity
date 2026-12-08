import Foundation

/// Who a notification sent from Settings goes to (`targetType`).
public enum BroadcastTarget: String, Sendable, Hashable, CaseIterable, Identifiable {
    /// The company's staff, chosen by role.
    case company
    /// Site accounts, chosen one by one.
    case siteManagement = "site_management"
    /// Site supervisors, chosen one by one. Their ids travel under `siteIds` as well.
    case siteSupervisor = "site_supervisor"
    /// Employees, chosen one by one.
    case employee = "guard"

    public var id: String { rawValue }

    /// Reads a stored `targetType`. The server still keeps older records as `site`, which
    /// it treats as site supervisors (`normalizeSendTargetType`). Nil for anything else.
    public init?(serverValue: String?) {
        switch serverValue {
        case "site": self = .siteSupervisor
        case let value?: self.init(rawValue: value)
        case nil: return nil
        }
    }

    /// Whether the chosen people go under `siteIds`.
    public var sendsSiteIDs: Bool { self == .siteManagement || self == .siteSupervisor }
}

/// One person or site account a broadcast can be sent to: a site from `/site/site-list`,
/// a supervisor from `/site-supervisor/list` or an employee from `/gaurd/guard-list`.
public struct BroadcastOption: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var name: String?
    public var email: String?

    public init(id: String, name: String? = nil, email: String? = nil) {
        self.id = id
        self.name = name
        self.email = email
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, email
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id) ?? ""
        name = container.lenientString(.name)
        email = container.lenientString(.email)
    }
}

/// One group or person a sent broadcast named (`selectedTargets`).
public struct BroadcastTargetName: Sendable, Hashable, Decodable {
    public var id: String?
    public var name: String?

    public init(id: String? = nil, name: String? = nil) {
        self.id = id
        self.name = name
    }

    private enum CodingKeys: String, CodingKey {
        case id, name
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        name = container.lenientString(.name)
    }
}

/// One person a broadcast reached.
public struct BroadcastRecipient: Sendable, Hashable, Decodable {
    public var id: String?
    public var name: String?
    public var email: String?
    public var userType: Int?

    public init(id: String? = nil, name: String? = nil, email: String? = nil, userType: Int? = nil) {
        self.id = id
        self.name = name
        self.email = email
        self.userType = userType
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, email, userType
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        name = container.lenientString(.name)
        email = container.lenientString(.email)
        userType = container.lenientInt(.userType)
    }
}

/// A notification's title and text in one language.
public struct BroadcastNotificationContent: Sendable, Hashable, Decodable {
    public var title: String?
    public var description: String?

    public init(title: String? = nil, description: String? = nil) {
        self.title = title
        self.description = description
    }

    private enum CodingKeys: String, CodingKey {
        case title, description
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        title = container.lenientString(.title)
        description = container.lenientString(.description)
    }
}

/// A notification sent from Settings (`GET /send-notification/list`).
public struct SentNotification: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var targetType: String?
    /// The English title, kept beside the languages for older records.
    public var title: String?
    public var description: String?
    public var selectedTargets: [BroadcastTargetName]
    public var recipients: [BroadcastRecipient]
    public var recipientCount: Int
    /// By language code.
    public var contents: [String: BroadcastNotificationContent]
    public var createdAt: Date?

    public init(
        id: String,
        targetType: String? = nil,
        title: String? = nil,
        description: String? = nil,
        selectedTargets: [BroadcastTargetName] = [],
        recipients: [BroadcastRecipient] = [],
        recipientCount: Int = 0,
        contents: [String: BroadcastNotificationContent] = [:],
        createdAt: Date? = nil
    ) {
        self.id = id
        self.targetType = targetType
        self.title = title
        self.description = description
        self.selectedTargets = selectedTargets
        self.recipients = recipients
        self.recipientCount = recipientCount
        self.contents = contents
        self.createdAt = createdAt
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case targetType, title, description, selectedTargets, recipients, recipientCount, contents, createdAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id) ?? ""
        targetType = container.lenientString(.targetType)
        title = container.lenientString(.title)
        description = container.lenientString(.description)
        selectedTargets = container.lenientList(of: BroadcastTargetName.self, .selectedTargets)
        recipients = container.lenientList(of: BroadcastRecipient.self, .recipients)
        recipientCount = container.lenientInt(.recipientCount) ?? 0
        contents = container.lenient([String: BroadcastNotificationContent].self, .contents) ?? [:]
        createdAt = container.lenientDate(.createdAt)
    }

    public var target: BroadcastTarget? { BroadcastTarget(serverValue: targetType) }

    /// The title in a language, else the English one the record keeps (Flutter
    /// `resolvedTitle`).
    public func title(languageCode: String) -> String {
        contents[languageCode]?.title ?? title ?? ""
    }

    public func description(languageCode: String) -> String {
        contents[languageCode]?.description ?? description ?? ""
    }
}

/// One page of sent notifications, newest first.
public struct SentNotificationPage: Sendable, Hashable {
    public var notifications: [SentNotification]
    public var total: Int?

    public init(notifications: [SentNotification] = [], total: Int? = nil) {
        self.notifications = notifications
        self.total = total
    }
}

/// What "Send" posts to `/send-notification/send`.
public struct BroadcastNotificationDraft: Sendable, Hashable {
    public var target: BroadcastTarget
    /// The chosen roles' codes, for the company's staff.
    public var roleCodes: [String]
    /// The chosen sites or supervisors.
    public var siteIDs: [String]
    /// The chosen employees.
    public var employeeIDs: [String]
    /// By language code, trimmed.
    public var contents: [String: BroadcastNotificationContent]

    public init(
        target: BroadcastTarget,
        roleCodes: [String] = [],
        siteIDs: [String] = [],
        employeeIDs: [String] = [],
        contents: [String: BroadcastNotificationContent]
    ) {
        self.target = target
        self.roleCodes = roleCodes
        self.siteIDs = siteIDs
        self.employeeIDs = employeeIDs
        self.contents = contents
    }

    /// The request body. Only the list that belongs to the target is sent, as the Flutter
    /// request leaves the others out.
    public var body: JSONValue {
        var object: [String: JSONValue] = ["targetType": .string(target.rawValue)]
        switch target {
        case .company:
            object["roleIds"] = .array(roleCodes.map(JSONValue.string))
        case .siteManagement, .siteSupervisor:
            object["siteIds"] = .array(siteIDs.map(JSONValue.string))
        case .employee:
            object["guardIds"] = .array(employeeIDs.map(JSONValue.string))
        }
        var languages: [String: JSONValue] = [:]
        for (code, content) in contents {
            languages[code] = .object([
                "title": content.title.map(JSONValue.string) ?? .null,
                "description": content.description.map(JSONValue.string) ?? .null,
            ])
        }
        object["contents"] = .object(languages)
        return .object(object)
    }
}
