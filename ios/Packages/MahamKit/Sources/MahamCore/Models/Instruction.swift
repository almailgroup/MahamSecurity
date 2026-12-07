import Foundation

/// The site an instruction is for, as the instruction list joins it.
public struct InstructionSite: Sendable, Hashable, Decodable {
    public var id: String?
    public var name: String?
    public var email: String?
    /// `+965 55512345`.
    public var mobile: String?
    public var address: Address?
    /// 1 active, 2 inactive.
    public var isActive: Int?
    public var isDeleted: Int?

    public init(
        id: String? = nil,
        name: String? = nil,
        email: String? = nil,
        mobile: String? = nil,
        address: Address? = nil,
        isActive: Int? = nil,
        isDeleted: Int? = nil
    ) {
        self.id = id
        self.name = name
        self.email = email
        self.mobile = mobile
        self.address = address
        self.isActive = isActive
        self.isDeleted = isDeleted
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, email, mobile, address, isActive, isDeleted
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        name = container.lenientString(.name)
        email = container.lenientString(.email)
        mobile = container.lenientString(.mobile)
        address = container.lenient(Address.self, .address)
        isActive = container.lenientInt(.isActive)
        isDeleted = container.lenientInt(.isDeleted)
    }

    public var isActiveSite: Bool { isActive == 1 }
}

/// A standing instruction for the people who work at a site
/// (`GET /instruction/get-instruction`). The text is HTML.
public struct Instruction: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var title: String?
    /// HTML, as the rich text editor wrote it.
    public var details: String?
    public var site: InstructionSite?

    public init(id: String, title: String? = nil, details: String? = nil, site: InstructionSite? = nil) {
        self.id = id
        self.title = title
        self.details = details
        self.site = site
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case title, site
        case details = "description"
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(
                forKey: .id, in: container, debugDescription: "An instruction needs an id."
            )
        }
        self.id = id
        title = container.lenientString(.title)
        details = container.lenientString(.details)
        site = container.lenient(InstructionSite.self, .site)
    }
}

/// One page of instructions.
public struct InstructionPage: Sendable, Hashable {
    public var instructions: [Instruction]
    public var total: Int?

    public init(instructions: [Instruction] = [], total: Int? = nil) {
        self.instructions = instructions
        self.total = total
    }
}

/// Which instructions to list.
public struct InstructionQuery: Sendable, Hashable {
    /// Matched by the server against the title and the site's name.
    public var search: String?
    /// Read only for the company's own accounts; a site supervisor always gets their sites'.
    public var siteID: String?

    public init(search: String? = nil, siteID: String? = nil) {
        self.search = search
        self.siteID = siteID
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["isPermission": true, "page": page, "limit": limit]
        if let search, !search.isEmpty {
            parameters.set("search", search)
        }
        if let siteID, !siteID.isEmpty {
            parameters.set("siteId", siteID)
        }
        return parameters
    }
}

/// What the instruction form sends.
public struct InstructionDraft: Sendable, Hashable {
    public var siteID: String
    public var title: String
    /// HTML.
    public var details: String

    public init(siteID: String, title: String, details: String) {
        self.siteID = siteID
        self.title = title
        self.details = details
    }

    func body(instructionID: String?) -> JSONValue {
        var body: [String: JSONValue] = [
            "site": .string(siteID),
            "title": .string(title),
            "description": .string(details),
        ]
        if let instructionID {
            body["_id"] = .string(instructionID)
        }
        return .object(body)
    }
}
