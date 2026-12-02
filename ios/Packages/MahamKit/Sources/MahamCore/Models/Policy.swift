import Foundation

/// Text the company writes once per language of the app. The server stores an object with
/// `en`, `hi`, `ar` and `ur`; older records hold a single text that stands for every
/// language.
public struct LocalizedText: Sendable, Hashable, Decodable {
    /// By lower-case language code.
    public var values: [String: String]
    /// The single text of an older record.
    public var single: String?

    /// The server's order of the four languages, which is also the order a missing language
    /// falls back through after English.
    public static let languageCodes = ["en", "hi", "ar", "ur"]

    public init(_ values: [String: String] = [:], single: String? = nil) {
        self.values = Dictionary(values.map { ($0.key.lowercased(), $0.value) }, uniquingKeysWith: { first, _ in first })
        self.single = single
    }

    public init(from decoder: any Decoder) throws {
        if let text = try? FlexibleString(from: decoder).value {
            self.init(single: text.trimmingCharacters(in: .whitespacesAndNewlines))
            return
        }
        let container = try decoder.container(keyedBy: AnyKey.self)
        var values: [String: String] = [:]
        for key in container.allKeys {
            if let text = container.lenientString(key) {
                values[key.stringValue.lowercased()] = text
            }
        }
        self.init(values)
    }

    /// The text in one language. A language left empty shows the English text, then the
    /// first language that has one, as the Flutter app does (`resolveLang`).
    public func text(for languageCode: String) -> String {
        let code = languageCode.lowercased()
        if let own = Self.filled(values[code]) { return own }
        if let english = Self.filled(values["en"]) { return english }
        for other in Self.languageCodes {
            if let found = Self.filled(values[other]) { return found }
        }
        for key in values.keys.sorted() {
            if let found = Self.filled(values[key]) { return found }
        }
        return single ?? ""
    }

    /// The text stored for exactly this language, without falling back to another one.
    public func storedText(for languageCode: String) -> String? {
        if values.isEmpty { return languageCode.lowercased() == "en" ? single : nil }
        return values[languageCode.lowercased()]
    }

    public var isEmpty: Bool { text(for: "en").isEmpty }

    private static func filled(_ text: String?) -> String? {
        guard let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else { return nil }
        return trimmed
    }

    private struct AnyKey: CodingKey {
        let stringValue: String
        let intValue: Int? = nil

        init?(stringValue: String) {
            self.stringValue = stringValue
        }

        init?(intValue: Int) {
            return nil
        }
    }
}

/// Who a policy is written for. The raw value is the server's `targetType`, which is the
/// account type of the readers.
public enum PolicyAudience: Int, Sendable, Hashable, CaseIterable, Identifiable {
    case company = 3
    case siteManagement = 6
    case siteSupervisor = 8
    case employee = 5

    public var id: Int { rawValue }

    /// Reads a `targetType`, including the older numbers the Flutter app still accepts
    /// (1 for the company, 2 for site supervisors, 7 for employees). Nil for anything else.
    public init?(targetType: Int?) {
        switch targetType {
        case 1, 3: self = .company
        case 6: self = .siteManagement
        case 2, 8: self = .siteSupervisor
        case 5, 7: self = .employee
        default: return nil
        }
    }
}

/// A file attached to a policy (on the web panel; the app attaches none).
public struct PolicyDocument: Sendable, Hashable, Decodable {
    public var id: String?
    public var name: String?
    /// A path in the media bucket, or a complete address.
    public var fileURL: String?
    public var fileType: String?

    public init(id: String? = nil, name: String? = nil, fileURL: String? = nil, fileType: String? = nil) {
        self.id = id
        self.name = name
        self.fileURL = fileURL
        self.fileType = fileType
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, fileUrl, path, url, fileType
    }

    public init(from decoder: any Decoder) throws {
        if let address = try? FlexibleString(from: decoder).value {
            self.init(fileURL: address)
            return
        }
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            id: container.lenientID(.id),
            name: container.lenientString(.name),
            fileURL: container.lenientString(.fileUrl) ?? container.lenientString(.path) ?? container.lenientString(.url),
            fileType: container.lenientString(.fileType)
        )
    }

    /// The name to show: the stored name, or the last part of the address without its query.
    public var displayName: String {
        if let name = name?.trimmingCharacters(in: .whitespacesAndNewlines), !name.isEmpty { return name }
        let address = fileURL ?? ""
        let last = address.split(separator: "/").last.map(String.init) ?? address
        return last.split(separator: "?", omittingEmptySubsequences: false).first.map(String.init) ?? last
    }
}

/// A policy template of the platform (`GET /policy-templates/get-policies`), or the one a
/// policy was made from. A policy carries it populated with its title, or as an id alone.
public struct PolicyTemplate: Sendable, Hashable, Decodable, Identifiable {
    public var id: String?
    public var title: LocalizedText
    public var details: LocalizedText
    /// Not stored on templates today; read where the server adds it.
    public var targetType: Int?
    public var roleCodes: [String]?

    public init(
        id: String? = nil,
        title: LocalizedText = LocalizedText(),
        details: LocalizedText = LocalizedText(),
        targetType: Int? = nil,
        roleCodes: [String]? = nil
    ) {
        self.id = id
        self.title = title
        self.details = details
        self.targetType = targetType
        self.roleCodes = roleCodes
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case otherID = "id"
        case title, name, description, targetType, roleCodes
    }

    public init(from decoder: any Decoder) throws {
        if let reference = try? FlexibleString(from: decoder).value {
            self.init(id: reference.isEmpty ? nil : reference)
            return
        }
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let roles = container.lenient(LossyList<FlexibleString>.self, .roleCodes)
        self.init(
            id: container.lenientID(.id) ?? container.lenientID(.otherID),
            title: container.lenient(LocalizedText.self, .title) ?? container.lenient(LocalizedText.self, .name) ?? LocalizedText(),
            details: container.lenient(LocalizedText.self, .description) ?? LocalizedText(),
            targetType: container.lenientInt(.targetType),
            roleCodes: roles.map { (list: LossyList<FlexibleString>) in list.elements.map(\.value) }
        )
    }
}

/// A policy of the company (`GET /policies/get-policies`).
public struct Policy: Sendable, Hashable, Decodable {
    public var id: String?
    public var title: LocalizedText
    /// HTML in each language.
    public var details: LocalizedText
    /// The server's `targetType`; see `PolicyAudience`.
    public var targetType: Int?
    /// The roles of a policy for the company's staff. The list answers with each role's
    /// name in place of its code, and `all` for every role.
    public var roleCodes: [String]
    /// 1 active, 2 inactive.
    public var status: Int?
    public var template: PolicyTemplate?
    public var documents: [PolicyDocument]
    public var createdAt: Date?

    public init(
        id: String? = nil,
        title: LocalizedText = LocalizedText(),
        details: LocalizedText = LocalizedText(),
        targetType: Int? = nil,
        roleCodes: [String] = [],
        status: Int? = nil,
        template: PolicyTemplate? = nil,
        documents: [PolicyDocument] = [],
        createdAt: Date? = nil
    ) {
        self.id = id
        self.title = title
        self.details = details
        self.targetType = targetType
        self.roleCodes = roleCodes
        self.status = status
        self.template = template
        self.documents = documents
        self.createdAt = createdAt
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case otherID = "id"
        case title, description, targetType, roleCodes, status, policyTemplate, document, createdAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id) ?? container.lenientID(.otherID)
        title = container.lenient(LocalizedText.self, .title) ?? LocalizedText()
        details = container.lenient(LocalizedText.self, .description) ?? LocalizedText()
        targetType = container.lenientInt(.targetType)
        roleCodes = container.lenientList(of: FlexibleString.self, .roleCodes).map(\.value)
        status = container.lenientInt(.status)
        template = container.lenient(PolicyTemplate.self, .policyTemplate)
        documents = container.lenientList(of: PolicyDocument.self, .document)
        createdAt = container.lenientDate(.createdAt)
    }

    public static let activeStatus = 1
    public static let inactiveStatus = 2

    public var isActive: Bool { status == Self.activeStatus }

    public var audience: PolicyAudience? { PolicyAudience(targetType: targetType) }
}

/// One page of policies, with the size of the whole list (`meta.total`).
public struct PolicyPage: Sendable, Hashable {
    public var policies: [Policy]
    public var total: Int?

    public init(policies: [Policy] = [], total: Int? = nil) {
        self.policies = policies
        self.total = total
    }
}

/// A role of the platform that a policy for the company's staff can name
/// (`GET /role/role-templates`).
public struct PolicyRole: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    public var name: String?
    public var code: String?

    public init(id: String, name: String? = nil, code: String? = nil) {
        self.id = id
        self.name = name
        self.code = code
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case roleName, defaultName, roleCode
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id) ?? ""
        // `role/role-templates` names the role `defaultName`; other lists say `roleName`.
        name = container.lenientString(.roleName) ?? container.lenientString(.defaultName)
        code = container.lenientString(.roleCode)
    }
}

/// Which policies a list asks for.
public struct PolicyListQuery: Sendable, Hashable {
    public enum Scope: String, Sendable, Hashable {
        /// The company's own policies, to manage.
        case created
        /// The policies written for the signed-in user, to read.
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
        var parameters: QueryParameters = [
            "page": page,
            "limit": limit,
            "status": status.map(String.init) ?? "all",
            "type": scope.rawValue,
            "userType": audience.map { String($0.rawValue) } ?? "all",
        ]
        parameters.set("visibleTo", audience?.rawValue)
        if let search, !search.isEmpty {
            parameters.set("search", search)
        }
        return parameters
    }
}

/// What the policy form sends (`POST /policies/add-update-policy`).
public struct PolicyDraft: Sendable, Hashable {
    /// Nil for a new policy.
    public var id: String?
    /// By lower-case language code.
    public var titles: [String: String]
    /// HTML, by lower-case language code.
    public var descriptions: [String: String]
    public var audience: PolicyAudience
    public var roleCodes: [String]
    /// Empty when the policy is not made from a template.
    public var templateID: String

    public init(
        id: String? = nil,
        titles: [String: String],
        descriptions: [String: String],
        audience: PolicyAudience,
        roleCodes: [String] = [],
        templateID: String = ""
    ) {
        self.id = id
        self.titles = titles
        self.descriptions = descriptions
        self.audience = audience
        self.roleCodes = roleCodes
        self.templateID = templateID
    }

    /// `document` is left out: the server replaces a policy's attachments with the list it
    /// is sent, and the app has no way to show or keep them, so sending an empty list on an
    /// update would delete the files the web panel attached.
    var body: JSONValue {
        let roles: [JSONValue] = audience == .company ? roleCodes.map { JSONValue.string($0) } : []
        return .object([
            "_id": .string(id ?? ""),
            "title": Self.languageMap(titles),
            "description": Self.languageMap(descriptions),
            "targetType": .int(audience.rawValue),
            "roleCodes": .array(roles),
            "policyTemplate": .string(templateID),
        ])
    }

    /// Every language trimmed; an empty one takes the English text, or the first one that
    /// has text, as the Flutter request model does.
    static func languageMap(_ texts: [String: String]) -> JSONValue {
        let trimmed = Dictionary(
            texts.map { ($0.key.lowercased(), $0.value.trimmingCharacters(in: .whitespacesAndNewlines)) },
            uniquingKeysWith: { first, _ in first }
        )
        let fallback = (["en", "hi", "ar", "ur"].compactMap { trimmed[$0] } + trimmed.keys.sorted().compactMap { trimmed[$0] })
            .first { !$0.isEmpty } ?? ""
        var object: [String: JSONValue] = [:]
        for code in ["en", "hi", "ar", "ur"] {
            let text = trimmed[code] ?? ""
            object[code] = .string(text.isEmpty ? fallback : text)
        }
        return .object(object)
    }
}
