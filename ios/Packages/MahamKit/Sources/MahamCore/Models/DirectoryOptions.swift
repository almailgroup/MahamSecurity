import Foundation

/// A site as a choice in a filter or a form: enough to show it and to send its id.
public struct SiteOption: Sendable, Hashable, Identifiable, Decodable {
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
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A site needs an id.")
        }
        self.id = id
        name = container.lenientString(.name)
        email = container.lenientString(.email)
    }

    public var label: String { DirectoryLabel.nameWithEmail(name: name, email: email) }
}

/// An employee as a choice in a filter or a form.
public struct EmployeeOption: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var name: String?
    public var email: String?
    /// The site the employee belongs to, wherever the record names it.
    public var siteID: String?
    /// 1 active, 2 inactive.
    public var isActive: Int?

    public init(id: String, name: String? = nil, email: String? = nil, siteID: String? = nil, isActive: Int? = nil) {
        self.id = id
        self.name = name
        self.email = email
        self.siteID = siteID
        self.isActive = isActive
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, email, siteId, siteDetails, isActive
        case details = "guard"
    }

    private struct Details: Decodable, Sendable {
        let siteID: String?

        private enum CodingKeys: String, CodingKey {
            case siteId
        }

        init(from decoder: any Decoder) throws {
            siteID = try decoder.container(keyedBy: CodingKeys.self).lenientID(.siteId)
        }
    }

    private struct SiteReference: Decodable, Sendable {
        let id: String?

        private enum CodingKeys: String, CodingKey {
            case id = "_id"
        }

        init(from decoder: any Decoder) throws {
            id = try decoder.container(keyedBy: CodingKeys.self).lenientID(.id)
        }
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(
                forKey: .id, in: container, debugDescription: "An employee needs an id."
            )
        }
        self.id = id
        name = container.lenientString(.name)
        email = container.lenientString(.email)
        siteID = container.lenientID(.siteId)
            ?? container.lenient(Details.self, .details)?.siteID
            ?? container.lenient(SiteReference.self, .siteDetails)?.id
        isActive = container.lenientInt(.isActive)
    }

    public var label: String { DirectoryLabel.nameWithEmail(name: name, email: email) }

    public var isActiveEmployee: Bool { isActive == 1 }
}

/// A site supervisor as a choice in a form.
public struct SiteSupervisorOption: Sendable, Hashable, Identifiable, Decodable {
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
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(
                forKey: .id, in: container, debugDescription: "A site supervisor needs an id."
            )
        }
        self.id = id
        name = container.lenientString(.name)
        email = container.lenientString(.email)
    }

    public var label: String { DirectoryLabel.nameWithEmail(name: name, email: email) }
}

enum DirectoryLabel {
    /// "Name (email)", or whichever of the two there is.
    static func nameWithEmail(name: String?, email: String?) -> String {
        let name = name?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let email = email?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        if !name.isEmpty, !email.isEmpty { return "\(name) (\(email))" }
        return name.isEmpty ? email : name
    }
}
