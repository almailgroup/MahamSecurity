import Foundation

/// Which complaints the list asks for (`GET /complain/get-complain`, and its export).
public struct ComplaintListQuery: Sendable, Hashable {
    /// Trimmed and lower-cased by the screen, as the Flutter list sends it.
    public var search: String?
    public var status: ComplaintStatus?
    public var siteID: String?
    public var kind: ComplaintKind?
    /// The account type of whoever raised the complaints, as the server's number.
    public var creatorUserType: Int?
    /// `own` or `assigned`, for a site supervisor's lists.
    public var listScope: String?
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?

    public init(
        search: String? = nil,
        status: ComplaintStatus? = nil,
        siteID: String? = nil,
        kind: ComplaintKind? = nil,
        creatorUserType: Int? = nil,
        listScope: String? = nil,
        fromDate: String? = nil,
        toDate: String? = nil
    ) {
        self.search = search
        self.status = status
        self.siteID = siteID
        self.kind = kind
        self.creatorUserType = creatorUserType
        self.listScope = listScope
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
        if let search, !search.isEmpty {
            parameters.set("search", search)
        }
        parameters.set("status", status?.rawValue)
        if let siteID, !siteID.isEmpty {
            parameters.set("siteId", siteID)
        }
        parameters.set("complainType", kind?.rawValue)
        parameters.set("creatorUserType", creatorUserType)
        parameters.set("listScope", listScope)
        parameters.set("fromDate", fromDate)
        parameters.set("toDate", toDate)
    }
}

/// What the complaint form sends: a new complaint (`POST /complain/add-complain`) without
/// `complaintID`, a change of one (`PUT /complain/update-complain`) with it.
public struct ComplaintDraft: Sendable, Hashable {
    public var complaintID: String?
    public var subject: String
    public var description: String
    public var assignToRoleID: String
    /// 1 low to 4 urgent.
    public var priority: Int
    public var newDocuments: [TaskFileUpload]
    /// Ids of the complaint's stored files to delete; a change only.
    public var removedDocumentIDs: [String]

    public init(
        complaintID: String? = nil,
        subject: String,
        description: String,
        assignToRoleID: String,
        priority: Int,
        newDocuments: [TaskFileUpload] = [],
        removedDocumentIDs: [String] = []
    ) {
        self.complaintID = complaintID
        self.subject = subject
        self.description = description
        self.assignToRoleID = assignToRoleID
        self.priority = priority
        self.newDocuments = newDocuments
        self.removedDocumentIDs = removedDocumentIDs
    }

    var body: JSONValue {
        var object: [String: JSONValue] = [
            "subject": .string(subject),
            "description": .string(description),
            "complainDocument": .array(newDocuments.map(\.json)),
            "assignToRoleId": .string(assignToRoleID),
            "priority": .int(priority),
        ]
        if let complaintID {
            object["complainId"] = .string(complaintID)
            object["removecomplainDocument"] = .array(removedDocumentIDs.map { JSONValue.string($0) })
        }
        return .object(object)
    }
}

/// The assignee's answer to a complaint (`PUT /complain/update-complain-status`).
public struct ComplaintReplyDraft: Sendable, Hashable {
    public var complaintID: String
    public var status: ComplaintStatus
    public var reply: String
    public var newDocuments: [TaskFileUpload]
    /// Ids of the answer's stored files to delete.
    public var removedDocumentIDs: [String]

    public init(
        complaintID: String,
        status: ComplaintStatus,
        reply: String,
        newDocuments: [TaskFileUpload] = [],
        removedDocumentIDs: [String] = []
    ) {
        self.complaintID = complaintID
        self.status = status
        self.reply = reply
        self.newDocuments = newDocuments
        self.removedDocumentIDs = removedDocumentIDs
    }

    var body: JSONValue {
        [
            "complainId": .string(complaintID),
            "status": .int(status.rawValue),
            "reply": .string(reply),
            "replyDocument": .array(newDocuments.map(\.json)),
            "removereplyDocument": .array(removedDocumentIDs.map { JSONValue.string($0) }),
        ]
    }
}

/// The company's approval of a complaint (`PUT /complain/approve-complain`) or its new
/// assignment (`PUT /complain/reassign-complain`), Flutter `ApproveComplaintRequest`.
public struct ComplaintAssignment: Sendable, Hashable {
    public var complaintID: String
    public var assignType: ComplaintAssignType
    /// The role, the site supervisor or the site; empty lets the server choose the site.
    public var assignTo: String
    public var notes: String
    /// Members of the role; empty assigns the whole role.
    public var memberIDs: [String]

    public init(complaintID: String, assignType: ComplaintAssignType, assignTo: String, notes: String, memberIDs: [String] = []) {
        self.complaintID = complaintID
        self.assignType = assignType
        self.assignTo = assignTo
        self.notes = notes
        self.memberIDs = memberIDs
    }

    var body: JSONValue {
        var object: [String: JSONValue] = [
            "complainId": .string(complaintID),
            "assignType": .int(assignType.rawValue),
        ]
        if !assignTo.isEmpty {
            object["assignTo"] = .string(assignTo)
        }
        if !notes.isEmpty {
            object["assignmentNotes"] = .string(notes)
        }
        if !memberIDs.isEmpty {
            object["assignToUserIds"] = .array(memberIDs.map { JSONValue.string($0) })
        }
        return .object(object)
    }
}
