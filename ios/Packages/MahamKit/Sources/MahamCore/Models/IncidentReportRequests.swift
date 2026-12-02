import Foundation

/// Which incident reports the list asks for (`GET /incident-report/list-incident-reports`,
/// and its export).
public struct IncidentReportQuery: Sendable, Hashable {
    /// The account type of the writers: 5 guards, 6 Site Management, 8 site supervisors.
    public var reportType: Int?
    public var search: String?
    /// The company side's status, as the server spells it.
    public var status: IncidentAction?
    public var siteID: String?
    public var employeeID: String?
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?

    public init(
        reportType: Int? = nil,
        search: String? = nil,
        status: IncidentAction? = nil,
        siteID: String? = nil,
        employeeID: String? = nil,
        fromDate: String? = nil,
        toDate: String? = nil
    ) {
        self.reportType = reportType
        self.search = search
        self.status = status
        self.siteID = siteID
        self.employeeID = employeeID
        self.fromDate = fromDate
        self.toDate = toDate
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["page": page, "limit": limit]
        appendFilters(to: &parameters)
        return parameters
    }

    func exportParameters(format: AttendanceExportFormat) -> QueryParameters {
        var parameters = QueryParameters()
        appendFilters(to: &parameters)
        parameters.set("exportType", format.rawValue)
        return parameters
    }

    private func appendFilters(to parameters: inout QueryParameters) {
        parameters.set("reportType", reportType)
        // Empty texts are left out, as the Flutter call does.
        let texts: [(String, String?)] = [
            ("search", search),
            ("status", status?.rawValue),
            ("siteId", siteID),
            ("guardId", employeeID),
            ("fromDate", fromDate),
            ("toDate", toDate),
        ]
        for (name, value) in texts {
            if let value, !value.isEmpty {
                parameters.set(name, value)
            }
        }
    }
}

/// A file as the incident report calls take it: a new upload, or a stored file that is
/// kept (Flutter `UploadFileResponse`).
public struct IncidentFile: Sendable, Hashable {
    /// The stored path.
    public var path: String
    public var name: String
    public var size: Int
    public var type: String?
    public var thumbnail: String?

    public init(path: String, name: String, size: Int, type: String? = nil, thumbnail: String? = nil) {
        self.path = path
        self.name = name
        self.size = size
        self.type = type
        self.thumbnail = thumbnail
    }

    var json: JSONValue {
        var object: [String: JSONValue] = [
            "path": .string(path),
            "fileUrl": .string(path),
            "name": .string(name),
            "size": .int(size),
        ]
        if let type, !type.isEmpty {
            object["type"] = .string(type)
        }
        if let thumbnail, !thumbnail.isEmpty {
            object["thumbnail"] = .string(thumbnail)
        }
        return .object(object)
    }
}

/// What the incident report form sends: a new report (`POST
/// /incident-report/add-incident-report`) without `reportID`, a change of one (`PUT
/// /incident-report/update-incident-report`) with it.
public struct IncidentReportDraft: Sendable, Hashable {
    public var reportID: String?
    public var incidentTypeID: String
    public var subject: String
    public var description: String
    public var incidentDate: Date
    /// On a change, the server keeps exactly these files and removes the others.
    public var documents: [IncidentFile]
    /// Ids of the stored files the user took out, as the Flutter form names them.
    public var removedDocumentIDs: [String]
    public var address: Address?
    /// Decimal degrees as text, as the Flutter form sends them.
    public var latitude: String?
    public var longitude: String?
    /// The site of a site supervisor's report.
    public var siteID: String?

    public init(
        reportID: String? = nil,
        incidentTypeID: String,
        subject: String,
        description: String,
        incidentDate: Date,
        documents: [IncidentFile] = [],
        removedDocumentIDs: [String] = [],
        address: Address? = nil,
        latitude: String? = nil,
        longitude: String? = nil,
        siteID: String? = nil
    ) {
        self.reportID = reportID
        self.incidentTypeID = incidentTypeID
        self.subject = subject
        self.description = description
        self.incidentDate = incidentDate
        self.documents = documents
        self.removedDocumentIDs = removedDocumentIDs
        self.address = address
        self.latitude = latitude
        self.longitude = longitude
        self.siteID = siteID
    }

    /// An instant in UTC with milliseconds, as Dart's `toIso8601String` writes it.
    static func instantText(_ date: Date) -> String {
        date.formatted(Date.ISO8601FormatStyle(includingFractionalSeconds: true))
    }

    func body() throws -> JSONValue {
        var object: [String: JSONValue] = [
            "incidentTypeId": .string(incidentTypeID),
            "subject": .string(subject),
            "description": .string(description),
            "incidentDate": .string(Self.instantText(incidentDate)),
            "document": .array(documents.map(\.json)),
            // The Flutter request always carries the two answers, empty.
            "siteResponse": .object([:]),
            "companyResponse": .object([:]),
        ]
        if let reportID {
            object["incidentReportId"] = .string(reportID)
            object["removeDocument"] = .array(removedDocumentIDs.map { JSONValue.string($0) })
        }
        if let address {
            object["address"] = try JSONValue(encoding: address)
        }
        if let latitude {
            object["latitude"] = .string(latitude)
        }
        if let longitude {
            object["longitude"] = .string(longitude)
        }
        if let siteID, !siteID.isEmpty {
            object["siteId"] = .string(siteID)
        }
        return .object(object)
    }
}

/// An answer of the company side (`POST /incident-report/add-company-incident-response`)
/// or of the site side (`POST /incident-report/add-site-incident-response`).
public struct IncidentResponseDraft: Sendable, Hashable {
    public var reportID: String
    public var action: IncidentAction
    public var response: String
    public var documents: [IncidentFile]

    public init(reportID: String, action: IncidentAction, response: String, documents: [IncidentFile] = []) {
        self.reportID = reportID
        self.action = action
        self.response = response
        self.documents = documents
    }

    var body: JSONValue {
        var object: [String: JSONValue] = [
            "incidentReportId": .string(reportID),
            "action": .string(action.rawValue),
            "response": .string(response),
        ]
        if !documents.isEmpty {
            object["document"] = .array(documents.map(\.json))
        }
        return .object(object)
    }
}

/// Whom the company hands a report to (`POST /incident-report/assign-incident-report`).
public struct IncidentAssignmentDraft: Sendable, Hashable {
    public enum Target: Sendable, Hashable {
        /// Members of a company role. `roleCode` is the role's code, or its name.
        case role(roleID: String, roleCode: String, memberIDs: [String])
        /// The report's Site Management.
        case siteManagement(siteID: String)
    }

    public var reportID: String
    public var target: Target
    public var notes: String?

    public init(reportID: String, target: Target, notes: String? = nil) {
        self.reportID = reportID
        self.target = target
        self.notes = notes
    }

    var body: JSONValue {
        var object: [String: JSONValue] = ["incidentReportId": .string(reportID)]
        switch target {
        case .role(let roleID, let roleCode, let memberIDs):
            object["assignType"] = .int(AccountType.companyRole.serverValue ?? 4)
            if !roleCode.isEmpty {
                object["roleCode"] = .string(roleCode)
            }
            if !roleID.isEmpty {
                object["assignToRoleId"] = .string(roleID)
            }
            if !memberIDs.isEmpty {
                object["assignToUserIds"] = .array(memberIDs.map { JSONValue.string($0) })
            }
        case .siteManagement(let siteID):
            object["assignType"] = .int(AccountType.siteManagement.serverValue ?? 6)
            if !siteID.isEmpty {
                object["assignToSiteManagementId"] = .string(siteID)
            }
        }
        if let notes, !notes.isEmpty {
            object["assignmentNotes"] = .string(notes)
        }
        return .object(object)
    }
}
