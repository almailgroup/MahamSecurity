import Foundation

// Incident reports: what happened on a site, written by a guard, a site supervisor or Site
// Management. The site side and the company side each answer it with an action and a
// response, and the company can assign it to a role or to Site Management. Names follow
// the Flutter models (`IncidentReportResponseData`, `IncidentReportResponseEntry`,
// `IncidentAssignmentHistory`); the members are read as the incident report controller of
// the server writes them.

/// The step a response records (`action`), and the status of each side. The raw value is
/// the server's.
public enum IncidentAction: String, Sendable, Hashable, CaseIterable {
    case pending
    case underInvestigation
    case close

    /// Spaces, underscores and dashes are ignored and case does not matter; `closed` is
    /// read as close.
    public init?(serverText: String?) {
        switch Self.normalized(serverText) {
        case "pending": self = .pending
        case "underinvestigation": self = .underInvestigation
        case "close", "closed": self = .close
        default: return nil
        }
    }

    /// The text without spaces, underscores and dashes, in lower case.
    public static func normalized(_ text: String?) -> String {
        (text ?? "").filter { !$0.isWhitespace && $0 != "_" && $0 != "-" }.lowercased()
    }
}

/// A kind of incident the company names in four languages (`incidentTypeId`).
public struct IncidentType: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    /// The name by language code (`en`, `ar`, `hi`, `ur`). Empty when the report names
    /// the type by id only.
    public var titles: [String: String]

    public init(id: String, titles: [String: String] = [:]) {
        self.id = id
        self.titles = titles
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case altID = "id"
        case title
    }

    public init(from decoder: any Decoder) throws {
        if let reference = try? FlexibleString(from: decoder).value {
            let trimmed = reference.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !trimmed.isEmpty else {
                throw DecodingError.dataCorrupted(.init(codingPath: decoder.codingPath, debugDescription: "An incident type needs an id."))
            }
            self.init(id: trimmed)
            return
        }
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) ?? container.lenientID(.altID) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "An incident type needs an id.")
        }
        self.init(id: id, titles: Self.titles(in: container))
    }

    private static func titles(in container: KeyedDecodingContainer<CodingKeys>) -> [String: String] {
        if let text = container.lenientString(.title) {
            let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
            return trimmed.isEmpty ? [:] : ["en": trimmed]
        }
        guard let object = try? container.nestedContainer(keyedBy: AnyKey.self, forKey: .title) else { return [:] }
        var titles: [String: String] = [:]
        for key in object.allKeys {
            if let value = object.lenientString(key) {
                titles[key.stringValue.lowercased()] = value
            }
        }
        return titles
    }

    /// The name in a language: that language's, else the English one, else any, else the
    /// id, as the Flutter model reads it.
    public func name(for languageCode: String) -> String {
        guard !titles.isEmpty else { return id }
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
        return id
    }
}

/// A user an incident report points to: its site, guard, company or site supervisor.
public struct IncidentParty: Sendable, Hashable, Decodable {
    public var id: String?
    public var name: String?

    public init(id: String? = nil, name: String? = nil) {
        self.id = id
        self.name = name
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name
    }

    public init(from decoder: any Decoder) throws {
        if let reference = try? FlexibleString(from: decoder).value {
            self.init(id: reference.isEmpty ? nil : reference)
            return
        }
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(id: container.lenientID(.id), name: container.lenientString(.name))
    }
}

/// One answer of the site side or the company side (Flutter `IncidentReportResponseEntry`).
/// Its files are stored inside the answer, with `type` and `size` instead of the document
/// record's `fileType` and `fileSize`.
public struct IncidentResponseEntry: Sendable, Hashable, Decodable {
    /// The server's text, for example `underInvestigation`.
    public var action: String?
    public var response: String?
    public var documents: [TaskDocument]
    public var createdAt: Date?
    public var updatedAt: Date?

    public init(
        action: String? = nil,
        response: String? = nil,
        documents: [TaskDocument] = [],
        createdAt: Date? = nil,
        updatedAt: Date? = nil
    ) {
        self.action = action
        self.response = response
        self.documents = documents
        self.createdAt = createdAt
        self.updatedAt = updatedAt
    }

    private enum CodingKeys: String, CodingKey {
        case action, response, document, createdAt, updatedAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            action: container.lenientString(.action),
            response: container.lenientString(.response),
            documents: container.lenientList(of: EmbeddedFile.self, .document).map(\.document),
            createdAt: container.lenientDate(.createdAt),
            updatedAt: container.lenientDate(.updatedAt)
        )
    }

    private struct EmbeddedFile: Decodable, Sendable {
        let document: TaskDocument

        private enum CodingKeys: String, CodingKey {
            case id = "_id"
            case name, fileUrl, path, url, type, fileType, size, fileSize, thumbnail
        }

        init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            let reference = container.lenientString(.fileUrl) ?? container.lenientString(.path) ?? container.lenientString(.url)
            document = TaskDocument(
                id: container.lenientID(.id),
                name: container.lenientString(.name),
                fileURL: reference,
                fileType: container.lenientString(.type) ?? container.lenientString(.fileType),
                fileSize: container.lenientInt(.size) ?? container.lenientInt(.fileSize),
                thumbnail: container.lenientString(.thumbnail)
            )
        }
    }
}

/// One incident report, as the list and the detail call return it.
public struct IncidentReport: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    public var incidentType: IncidentType?
    public var subject: String?
    public var description: String?
    public var incidentDate: Date?
    /// The company side's status.
    public var status: String?
    public var siteStatus: String?
    public var companyStatus: String?
    public var createdAt: Date?
    public var updatedAt: Date?
    public var documents: [TaskDocument]
    public var address: Address?
    public var location: GeoPoint?
    public var latitude: String?
    public var longitude: String?
    /// The site (Site Management) the report belongs to.
    public var site: IncidentParty?
    public var company: IncidentParty?
    /// The guard who wrote it.
    public var employee: IncidentParty?
    public var siteSupervisors: [IncidentParty]
    public var siteResponses: [IncidentResponseEntry]
    public var companyResponses: [IncidentResponseEntry]
    /// 4 a company role, 6 Site Management; nil until the company assigns it.
    public var assignType: Int?
    /// The account type of the writer: 5 a guard, 6 Site Management, 8 a site supervisor.
    public var createdByType: Int?
    public var assignedRoleName: String?
    public var assignedUserNames: [String]
    public var assignedUserIDs: [String]
    public var assignedRoleID: String?

    public init(
        id: String,
        incidentType: IncidentType? = nil,
        subject: String? = nil,
        description: String? = nil,
        incidentDate: Date? = nil,
        status: String? = nil,
        siteStatus: String? = nil,
        companyStatus: String? = nil,
        createdAt: Date? = nil,
        updatedAt: Date? = nil,
        documents: [TaskDocument] = [],
        address: Address? = nil,
        location: GeoPoint? = nil,
        latitude: String? = nil,
        longitude: String? = nil,
        site: IncidentParty? = nil,
        company: IncidentParty? = nil,
        employee: IncidentParty? = nil,
        siteSupervisors: [IncidentParty] = [],
        siteResponses: [IncidentResponseEntry] = [],
        companyResponses: [IncidentResponseEntry] = [],
        assignType: Int? = nil,
        createdByType: Int? = nil,
        assignedRoleName: String? = nil,
        assignedUserNames: [String] = [],
        assignedUserIDs: [String] = [],
        assignedRoleID: String? = nil
    ) {
        self.id = id
        self.incidentType = incidentType
        self.subject = subject
        self.description = description
        self.incidentDate = incidentDate
        self.status = status
        self.siteStatus = siteStatus
        self.companyStatus = companyStatus
        self.createdAt = createdAt
        self.updatedAt = updatedAt
        self.documents = documents
        self.address = address
        self.location = location
        self.latitude = latitude
        self.longitude = longitude
        self.site = site
        self.company = company
        self.employee = employee
        self.siteSupervisors = siteSupervisors
        self.siteResponses = siteResponses
        self.companyResponses = companyResponses
        self.assignType = assignType
        self.createdByType = createdByType
        self.assignedRoleName = assignedRoleName
        self.assignedUserNames = assignedUserNames
        self.assignedUserIDs = assignedUserIDs
        self.assignedRoleID = assignedRoleID
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case incidentTypeId, subject, description, incidentDate, status, siteStatus, companyStatus
        case createdAt, updatedAt, document, address, location, latitude, longitude
        case siteId, siteManagementId, companyId, guardId, siteSupervisors, siteSupervisorId
        case siteResponse, companyResponse, assignType, createdByType
        case assignedToRoleData, assignedToUsers, assignedTo, assignedToRoleId
    }

    private enum RoleKeys: String, CodingKey {
        case roleName
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "An incident report needs an id.")
        }
        let role = try? container.nestedContainer(keyedBy: RoleKeys.self, forKey: .assignedToRoleData)
        let roleName = role?.lenientString(.roleName)?.trimmingCharacters(in: .whitespacesAndNewlines)
        // The server sends the site supervisor of the report as `siteSupervisorId`; the list
        // that the Flutter model reads is used when it is there.
        var supervisors = container.lenientList(of: IncidentParty.self, .siteSupervisors)
        if supervisors.isEmpty, let supervisor = container.lenient(IncidentParty.self, .siteSupervisorId), supervisor.name != nil {
            supervisors = [supervisor]
        }
        self.init(
            id: id,
            incidentType: container.lenient(IncidentType.self, .incidentTypeId),
            subject: container.lenientString(.subject),
            description: container.lenientString(.description),
            incidentDate: container.lenientDate(.incidentDate),
            status: container.lenientString(.status),
            siteStatus: container.lenientString(.siteStatus),
            companyStatus: container.lenientString(.companyStatus),
            createdAt: container.lenientDate(.createdAt),
            updatedAt: container.lenientDate(.updatedAt),
            documents: container.lenientList(of: TaskDocument.self, .document),
            address: container.lenient(Address.self, .address),
            location: container.lenient(GeoPoint.self, .location),
            latitude: container.lenientString(.latitude),
            longitude: container.lenientString(.longitude),
            site: container.lenient(IncidentParty.self, .siteId) ?? container.lenient(IncidentParty.self, .siteManagementId),
            company: container.lenient(IncidentParty.self, .companyId),
            employee: container.lenient(IncidentParty.self, .guardId),
            siteSupervisors: supervisors,
            siteResponses: container.lenientList(of: IncidentResponseEntry.self, .siteResponse),
            companyResponses: container.lenientList(of: IncidentResponseEntry.self, .companyResponse),
            assignType: container.lenientInt(.assignType),
            createdByType: container.lenientInt(.createdByType),
            assignedRoleName: roleName?.isEmpty == false ? roleName : nil,
            assignedUserNames: container.lenientList(of: IncidentParty.self, .assignedToUsers)
                .compactMap { $0.name?.trimmingCharacters(in: .whitespacesAndNewlines) }
                .filter { !$0.isEmpty },
            assignedUserIDs: container.lenientList(of: FlexibleID.self, .assignedTo).map(\.value).filter { !$0.isEmpty },
            assignedRoleID: container.lenientID(.assignedToRoleId)
        )
    }
}

/// One page of incident reports.
public struct IncidentReportPage: Sendable, Hashable {
    public var reports: [IncidentReport]
    public var total: Int?

    public init(reports: [IncidentReport] = [], total: Int? = nil) {
        self.reports = reports
        self.total = total
    }
}

/// One assignment of a report (`GET /incident-report/incident-assignment-history`).
public struct IncidentAssignmentRecord: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    /// The role's name: `roleCode` where an older record has it, else the server's
    /// `assignedToRoleName`.
    public var roleName: String?
    /// `ASSIGNED` or `REASSIGNED`.
    public var action: String?
    public var assigneeNames: [String]
    public var assignedByName: String?
    public var notes: String?
    public var createdAt: Date?

    public init(
        id: String,
        roleName: String? = nil,
        action: String? = nil,
        assigneeNames: [String] = [],
        assignedByName: String? = nil,
        notes: String? = nil,
        createdAt: Date? = nil
    ) {
        self.id = id
        self.roleName = roleName
        self.action = action
        self.assigneeNames = assigneeNames
        self.assignedByName = assignedByName
        self.notes = notes
        self.createdAt = createdAt
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case roleCode, assignedToRoleName, action, assignedTo, assignedBy, assignmentNotes, createdAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let role = [container.lenientString(.roleCode), container.lenientString(.assignedToRoleName)]
            .compactMap { $0?.trimmingCharacters(in: .whitespacesAndNewlines) }
            .first { !$0.isEmpty }
        let createdAt = container.lenientDate(.createdAt)
        // An entry of the history has no id of its own in older records; its time stands in.
        let id = container.lenientID(.id) ?? createdAt.map { String($0.timeIntervalSince1970) } ?? UUID().uuidString
        self.init(
            id: id,
            roleName: role,
            action: container.lenientString(.action),
            assigneeNames: container.lenientList(of: IncidentParty.self, .assignedTo)
                .compactMap { $0.name?.trimmingCharacters(in: .whitespacesAndNewlines) }
                .filter { !$0.isEmpty },
            assignedByName: container.lenient(IncidentParty.self, .assignedBy)?.name,
            notes: container.lenientString(.assignmentNotes),
            createdAt: createdAt
        )
    }
}
