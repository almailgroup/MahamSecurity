import Foundation

/// One field an employee asked to change, with the value they have and the one they want,
/// each as text.
public struct ProfileUpdateChange: Sendable, Hashable {
    /// The server's name of the field, for example `dateOfBirth`.
    public var field: String
    public var currentValue: String?
    public var requestedValue: String?

    public init(field: String, currentValue: String? = nil, requestedValue: String? = nil) {
        self.field = field
        self.currentValue = currentValue
        self.requestedValue = requestedValue
    }
}

/// The employee or the site a request names.
public struct ProfileUpdateParty: Sendable, Hashable, Decodable {
    public var id: String?
    public var name: String?
    public var profileImage: String?

    public init(id: String? = nil, name: String? = nil, profileImage: String? = nil) {
        self.id = id
        self.name = name
        self.profileImage = profileImage
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, profileImage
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
            profileImage: container.lenientString(.profileImage)
        )
    }
}

/// An employee's request to change their profile (`GET /profile-update-requests`), which
/// the site supervisor and then the company approve or reject.
public struct ProfileUpdateRequest: Sendable, Hashable, Decodable {
    /// 0 pending, 1 approved, 2 rejected, and for the site's step 3 escalated.
    public static let pendingStatus = 0
    public static let approvedStatus = 1
    public static let rejectedStatus = 2
    public static let escalatedStatus = 3

    public var id: String?
    public var employee: ProfileUpdateParty?
    public var site: ProfileUpdateParty?
    public var status: Int?
    public var companyStatus: Int?
    public var siteStatus: Int?
    public var changes: [ProfileUpdateChange]
    public var rejectionReason: String?
    public var createdAt: Date?

    public init(
        id: String? = nil,
        employee: ProfileUpdateParty? = nil,
        site: ProfileUpdateParty? = nil,
        status: Int? = nil,
        companyStatus: Int? = nil,
        siteStatus: Int? = nil,
        changes: [ProfileUpdateChange] = [],
        rejectionReason: String? = nil,
        createdAt: Date? = nil
    ) {
        self.id = id
        self.employee = employee
        self.site = site
        self.status = status
        self.companyStatus = companyStatus
        self.siteStatus = siteStatus
        self.changes = changes
        self.rejectionReason = rejectionReason
        self.createdAt = createdAt
    }

    /// The members that are not a changed field (Flutter `baseFields`), plus `siteActionBy`,
    /// the reviewing supervisor, which the list populates and the Flutter app wrongly
    /// listed as a change.
    static let baseFields: Set<String> = [
        "_id", "guardId", "companyId", "siteId", "siteManagementId", "siteSupervisorId", "previousSiteManagementId",
        "siteStatus", "siteActionedAt", "siteActionBy", "companyStatus", "companyApprovedBy", "companyActionedAt",
        "status", "rejectionReason", "escalatedAt", "previousSiteId", "isSiteTransfer", "isSiteTransferAt",
        "createdAt", "updatedAt", "__v", "v", "employee", "site", "changes",
    ]

    /// The order the changes are listed in: the order of the server's model. Fields it does
    /// not know follow in alphabetical order.
    static let fieldOrder: [String] = [
        "name", "email", "mobile", "profileImage", "gender", "dateOfBirth", "height", "weight", "nationality",
        "civilId", "civilIdExpiryDate", "passportNumber", "passportExpiryDate", "drivingLicence",
        "drivingLicenceExpiryDate", "presentAddress", "permanentAddress", "qualification", "experience",
    ]

    private struct AnyKey: CodingKey {
        let stringValue: String
        let intValue: Int? = nil

        init(_ name: String) {
            stringValue = name
        }

        init?(stringValue: String) {
            self.stringValue = stringValue
        }

        init?(intValue: Int) {
            return nil
        }
    }

    private struct StoredChange: Decodable, Sendable {
        let field: String?
        let currentValue: String?
        let requestedValue: String?

        private enum CodingKeys: String, CodingKey {
            case field, currentValue, requestedValue
        }

        init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            field = container.lenientString(.field)
            currentValue = container.lenientString(.currentValue)
            requestedValue = container.lenientString(.requestedValue)
        }
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: AnyKey.self)
        let employee = container.lenient(ProfileUpdateParty.self, AnyKey("employee"))
            ?? container.lenient(ProfileUpdateParty.self, AnyKey("guardId"))
        let site = container.lenient(ProfileUpdateParty.self, AnyKey("site"))
            ?? container.lenient(ProfileUpdateParty.self, AnyKey("siteManagementId"))
            ?? container.lenient(ProfileUpdateParty.self, AnyKey("siteId"))
        let changes: [ProfileUpdateChange]
        if container.contains(AnyKey("changes")) {
            changes = container.lenientList(of: StoredChange.self, AnyKey("changes")).compactMap { stored in
                stored.field.map { ProfileUpdateChange(field: $0, currentValue: stored.currentValue, requestedValue: stored.requestedValue) }
            }
        } else {
            changes = Self.changes(in: container)
        }
        self.init(
            id: container.lenientID(AnyKey("_id")),
            employee: employee,
            site: site,
            status: container.lenientInt(AnyKey("status")),
            companyStatus: container.lenientInt(AnyKey("companyStatus")),
            siteStatus: container.lenientInt(AnyKey("siteStatus")),
            changes: changes,
            rejectionReason: container.lenientString(AnyKey("rejectionReason")),
            createdAt: container.lenientDate(AnyKey("createdAt"))
        )
    }

    /// Every other member is a changed field: an object with the current and the requested
    /// value, or the requested value alone (Flutter `ProfileUpdateRequestModel.fromJson`).
    private static func changes(in container: KeyedDecodingContainer<AnyKey>) -> [ProfileUpdateChange] {
        var found: [ProfileUpdateChange] = []
        for key in container.allKeys {
            let name = key.stringValue
            guard !baseFields.contains(name), !name.hasSuffix("Id"),
                  let value = try? container.decode(JSONValue.self, forKey: key), !value.isNull
            else { continue }
            if case .object(let members) = value, members["requestedValue"] != nil || members["currentValue"] != nil {
                found.append(ProfileUpdateChange(
                    field: name,
                    currentValue: text(of: members["currentValue"]),
                    requestedValue: text(of: members["requestedValue"])
                ))
            } else {
                found.append(ProfileUpdateChange(field: name, requestedValue: text(of: value)))
            }
        }
        return found.sorted { first, second in
            let firstIndex = fieldOrder.firstIndex(of: first.field) ?? fieldOrder.count
            let secondIndex = fieldOrder.firstIndex(of: second.field) ?? fieldOrder.count
            if firstIndex != secondIndex { return firstIndex < secondIndex }
            return first.field < second.field
        }
    }

    /// A value as text: an address by its full address, another object by its values
    /// joined with commas, a number as Dart writes it.
    static func text(of value: JSONValue?) -> String? {
        guard let value else { return nil }
        switch value {
        case .null:
            return nil
        case .string(let text):
            return text
        case .bool(let flag):
            return flag ? "true" : "false"
        case .int(let number):
            return String(number)
        case .double(let number):
            return String(number)
        case .array(let items):
            return "[" + items.map { text(of: $0) ?? "null" }.joined(separator: ", ") + "]"
        case .object(let members):
            if let address = members["fullAddress"] {
                return text(of: address)
            }
            return members.keys.sorted().compactMap { text(of: members[$0]) }.filter { !$0.isEmpty }.joined(separator: ", ")
        }
    }
}

/// One page of requests, with the size of the whole list (`meta.total`).
public struct ProfileUpdatePage: Sendable, Hashable {
    public var requests: [ProfileUpdateRequest]
    public var total: Int?

    public init(requests: [ProfileUpdateRequest] = [], total: Int? = nil) {
        self.requests = requests
        self.total = total
    }
}

/// Which requests a list asks for.
public struct ProfileUpdateQuery: Sendable, Hashable {
    public var search: String?
    /// 0 pending, 1 approved, 2 rejected; nil for all.
    public var companyStatus: Int?
    /// 1 approved, 3 escalated; nil for all.
    public var siteStatus: Int?
    public var siteID: String?
    /// `yyyy-MM-dd`.
    public var fromDate: String?
    /// `yyyy-MM-dd`.
    public var toDate: String?

    public init(
        search: String? = nil,
        companyStatus: Int? = nil,
        siteStatus: Int? = nil,
        siteID: String? = nil,
        fromDate: String? = nil,
        toDate: String? = nil
    ) {
        self.search = search
        self.companyStatus = companyStatus
        self.siteStatus = siteStatus
        self.siteID = siteID
        self.fromDate = fromDate
        self.toDate = toDate
    }

    /// The Flutter request's members, plus `startDate` and `endDate`, the names the server
    /// reads the days from (the Flutter app's `fromDate` and `toDate` are not read).
    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["page": page, "limit": limit]
        parameters.set("companyStatus", companyStatus)
        parameters.set("siteStatus", siteStatus)
        if let siteID, !siteID.isEmpty { parameters.set("siteId", siteID) }
        if let search, !search.isEmpty { parameters.set("search", search) }
        if let fromDate, !fromDate.isEmpty {
            parameters.set("fromDate", fromDate)
            parameters.set("startDate", fromDate)
        }
        if let toDate, !toDate.isEmpty {
            parameters.set("toDate", toDate)
            parameters.set("endDate", toDate)
        }
        return parameters
    }
}

/// The answer to a request (`PUT /profile-update-requests/{id}/action`).
public enum ProfileUpdateDecision: Sendable, Hashable {
    case approve
    case reject(reason: String)

    var body: JSONValue {
        switch self {
        case .approve:
            return .object(["action": .int(1)])
        case .reject(let reason):
            return .object(["action": .int(2), "rejectionReason": .string(reason)])
        }
    }
}
