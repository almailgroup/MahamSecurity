import Foundation

/// Where a penalty came from, as the list's `source` filter names it.
public enum PenaltySource: String, Sendable, Hashable, CaseIterable {
    /// Raised by hand or by an attendance decision.
    case standard
    /// Raised when a requested selfie was missed.
    case selfie
}

/// Which penalties to list (`GET /penalties`, `GET /penalties/export`). Without a source
/// the server lists the standard penalties: not those of a missed selfie, and not those
/// stored on a task day.
public struct PenaltyQuery: Sendable, Hashable {
    public var status: PenaltyStatus?
    /// Several statuses at once, which replace `status` when there are any: the payroll
    /// review lists pending and approved penalties together.
    public var statuses: [PenaltyStatus]
    public var source: PenaltySource?
    public var search: String?
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?
    public var siteID: String?
    public var siteSupervisorID: String?
    /// Whose penalties: employees' or site supervisors'. Nil lists both, which is what a
    /// guard's own list sends.
    public var workforce: Workforce?

    public init(
        status: PenaltyStatus? = nil,
        statuses: [PenaltyStatus] = [],
        source: PenaltySource? = nil,
        search: String? = nil,
        fromDate: String? = nil,
        toDate: String? = nil,
        siteID: String? = nil,
        siteSupervisorID: String? = nil,
        workforce: Workforce? = nil
    ) {
        self.status = status
        self.statuses = statuses
        self.source = source
        self.search = search
        self.fromDate = fromDate
        self.toDate = toDate
        self.siteID = siteID
        self.siteSupervisorID = siteSupervisorID
        self.workforce = workforce
    }

    var filterParameters: QueryParameters {
        var parameters = QueryParameters()
        if statuses.isEmpty {
            parameters.set("status", status?.rawValue)
        } else {
            // The server reads a comma list of status words in the same parameter.
            parameters.set("status", statuses.map(\.serverToken).joined(separator: ","))
        }
        parameters.set("source", source?.rawValue)
        if let search, !search.isEmpty {
            parameters.set("search", search)
        }
        if let fromDate, !fromDate.isEmpty {
            parameters.set("fromDate", fromDate)
        }
        if let toDate, !toDate.isEmpty {
            parameters.set("toDate", toDate)
        }
        if let siteID, !siteID.isEmpty {
            parameters.set("siteId", siteID)
        }
        if let siteSupervisorID, !siteSupervisorID.isEmpty {
            parameters.set("siteSupervisorId", siteSupervisorID)
        }
        parameters.set("assigneeUserType", workforce?.rawValue)
        return parameters
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["page": page, "limit": limit]
        for item in filterParameters.items {
            parameters.set(item.name, item.value)
        }
        return parameters
    }

    func exportParameters(format: AttendanceExportFormat) -> QueryParameters {
        var parameters: QueryParameters = ["exportType": format.rawValue]
        for item in filterParameters.items {
            parameters.set(item.name, item.value)
        }
        return parameters
    }
}

/// A file attached to a new penalty, as the server stores it.
public struct PenaltyAttachment: Sendable, Hashable {
    /// The stored path.
    public var path: String
    public var name: String
    public var size: Int
    /// The media type, for example `image/jpeg`.
    public var type: String

    public init(path: String, name: String, size: Int, type: String) {
        self.path = path
        self.name = name
        self.size = size
        self.type = type
    }

    var json: JSONValue {
        ["path": .string(path), "name": .string(name), "size": .int(size), "type": .string(type)]
    }
}

/// A new penalty (`POST /penalties`).
public struct PenaltyDraft: Sendable, Hashable {
    /// The guard or site supervisor.
    public var personID: String
    public var workforce: Workforce
    public var siteID: String?
    public var optionID: String
    public var amount: Double
    public var comments: String
    /// The day the penalty counts for, `yyyy-MM-dd`.
    public var date: String
    public var latitude: Double?
    public var longitude: Double?
    public var attachments: [PenaltyAttachment]

    public init(
        personID: String,
        workforce: Workforce,
        siteID: String?,
        optionID: String,
        amount: Double,
        comments: String,
        date: String,
        latitude: Double? = nil,
        longitude: Double? = nil,
        attachments: [PenaltyAttachment] = []
    ) {
        self.personID = personID
        self.workforce = workforce
        self.siteID = siteID
        self.optionID = optionID
        self.amount = amount
        self.comments = comments
        self.date = date
        self.latitude = latitude
        self.longitude = longitude
        self.attachments = attachments
    }

    var body: JSONValue {
        var object: [String: JSONValue] = [
            "guardId": .string(personID),
            "comments": .string(comments),
            "penaltyAmount": TaskPenaltyDraft.number(amount),
            "penaltyOptionId": .string(optionID),
            "date": .string(date),
            "assigneeUserType": .int(workforce.rawValue),
        ]
        if let siteID, !siteID.isEmpty {
            object["siteId"] = .string(siteID)
        }
        if let latitude {
            object["latitude"] = .double(latitude)
        }
        if let longitude {
            object["longitude"] = .double(longitude)
        }
        if !attachments.isEmpty {
            object["attachments"] = .array(attachments.map(\.json))
        }
        return .object(object)
    }
}

/// Which penalty options to list (`GET /penalty-options`).
public struct PenaltyOptionQuery: Sendable, Hashable {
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

/// A new penalty option, or a changed one (`POST` and `PUT /penalty-options`).
public struct PenaltyOptionDraft: Sendable, Hashable {
    /// Nil for a new option.
    public var id: String?
    /// By language code: `en`, `ar`, `hi`, `ur`.
    public var titles: [String: String]
    /// The preset amount; nil for none.
    public var amount: Double?

    public init(id: String? = nil, titles: [String: String], amount: Double? = nil) {
        self.id = id
        self.titles = titles
        self.amount = amount
    }

    var body: JSONValue {
        var object: [String: JSONValue] = [
            "title": .object(titles.mapValues(JSONValue.string)),
            "amount": amount.map(TaskPenaltyDraft.number) ?? .null,
        ]
        if let id, !id.isEmpty {
            object["_id"] = .string(id)
        }
        return .object(object)
    }
}
