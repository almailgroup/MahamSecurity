import Foundation

/// Where a support ticket's conversation stands (Flutter `SupportTicketType`). The raw
/// value is the server's `status`.
public enum SupportTicketStatus: Int, Sendable, Hashable, CaseIterable {
    case closed = 0
    /// Waiting for an answer.
    case pending = 1
    case responded = 2
}

/// Where the company's review of a guard's or a site's ticket stands (Flutter
/// `SupportTicketReviewStatus`). The raw value is the server's `reviewStatus`.
public enum SupportTicketReviewStatus: Int, Sendable, Hashable, CaseIterable {
    case pendingReview = 0
    case approved = 1
    case escalated = 2
}

/// What a support message carries (Flutter `SupportMsgType`).
public enum SupportMessageType: Int, Sendable, Hashable, CaseIterable {
    case text = 1
    case image = 2
    case video = 3
    /// Documents, and any mix of files that is not all pictures or all videos.
    case pdf = 4
}

/// Who a ticket can be handed to on approval (`assignType`, the account type of the
/// assignee). The raw values are the server's `SupportTicketAssignType`.
public enum SupportTicketAssignType: Int, Sendable, Hashable, CaseIterable {
    /// A company role, optionally some of its members.
    case role = 4
    case siteManagement = 6
    case siteSupervisor = 8
}

/// The person a ticket or a message belongs to (Flutter `SendMessageUserData`).
public struct SupportPerson: Sendable, Hashable, Decodable {
    public var name: String?
    public var profileImage: String?
    /// The server's `userType`.
    public var userType: Int?

    public init(name: String? = nil, profileImage: String? = nil, userType: Int? = nil) {
        self.name = name
        self.profileImage = profileImage
        self.userType = userType
    }

    private enum CodingKeys: String, CodingKey {
        case name, profileImage, userType
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            name: container.lenientString(.name),
            profileImage: container.lenientString(.profileImage),
            userType: container.lenientInt(.userType)
        )
    }
}

/// A role, a site or a person a ticket is assigned to (Flutter `AssignToRoleData`).
public struct SupportAssignee: Sendable, Hashable, Decodable {
    public var id: String?
    public var roleName: String?
    public var name: String?
    /// `role` or `site`, in a ticket's history.
    public var type: String?

    public init(id: String? = nil, roleName: String? = nil, name: String? = nil, type: String? = nil) {
        self.id = id
        self.roleName = roleName
        self.name = name
        self.type = type
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case altID = "id"
        case roleName, name, type
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            id: container.lenientID(.id) ?? container.lenientID(.altID),
            roleName: container.lenientString(.roleName),
            name: container.lenientString(.name),
            type: container.lenientString(.type)
        )
    }
}

/// A support ticket as the list and the details answer it (Flutter `TicketListModel`).
public struct SupportTicket: Sendable, Hashable, Decodable, Identifiable {
    public var ticketID: String?
    public var userID: String?
    /// The account type of whoever raised the ticket, as the server's `userType`.
    public var userType: Int?
    public var subject: String?
    public var message: String?
    public var mediaMessage: [String]
    public var status: Int?
    public var ticketNo: String?
    public var msgType: Int?
    public var reviewStatus: Int?
    public var assignType: Int?
    public var assignToRoleID: String?
    public var assignToUserIDs: [String]
    public var assignToSiteManagementID: String?
    public var assignToSiteSupervisorID: String?
    public var assignmentNotes: String?
    public var createdAt: Date?
    public var assignToRoleData: SupportAssignee?
    public var assignToSiteManagementData: SupportAssignee?
    public var assignToSiteSupervisorData: SupportAssignee?
    /// The server's one-line description of the assignee, after approval.
    public var assignedTo: String?
    public var userData: SupportPerson?
    /// The server's answer to "may the viewer approve or reassign this ticket".
    public var canApprove: Bool

    public init(
        ticketID: String? = nil,
        userID: String? = nil,
        userType: Int? = nil,
        subject: String? = nil,
        message: String? = nil,
        mediaMessage: [String] = [],
        status: Int? = nil,
        ticketNo: String? = nil,
        msgType: Int? = nil,
        reviewStatus: Int? = nil,
        assignType: Int? = nil,
        assignToRoleID: String? = nil,
        assignToUserIDs: [String] = [],
        assignToSiteManagementID: String? = nil,
        assignToSiteSupervisorID: String? = nil,
        assignmentNotes: String? = nil,
        createdAt: Date? = nil,
        assignToRoleData: SupportAssignee? = nil,
        assignToSiteManagementData: SupportAssignee? = nil,
        assignToSiteSupervisorData: SupportAssignee? = nil,
        assignedTo: String? = nil,
        userData: SupportPerson? = nil,
        canApprove: Bool = false
    ) {
        self.ticketID = ticketID
        self.userID = userID
        self.userType = userType
        self.subject = subject
        self.message = message
        self.mediaMessage = mediaMessage
        self.status = status
        self.ticketNo = ticketNo
        self.msgType = msgType
        self.reviewStatus = reviewStatus
        self.assignType = assignType
        self.assignToRoleID = assignToRoleID
        self.assignToUserIDs = assignToUserIDs
        self.assignToSiteManagementID = assignToSiteManagementID
        self.assignToSiteSupervisorID = assignToSiteSupervisorID
        self.assignmentNotes = assignmentNotes
        self.createdAt = createdAt
        self.assignToRoleData = assignToRoleData
        self.assignToSiteManagementData = assignToSiteManagementData
        self.assignToSiteSupervisorData = assignToSiteSupervisorData
        self.assignedTo = assignedTo
        self.userData = userData
        self.canApprove = canApprove
    }

    /// The ticket's id, or its number when a list row has no id.
    public var id: String { ticketID ?? ticketNo ?? "" }

    private enum CodingKeys: String, CodingKey {
        case ticketId, userId, userType, subject, message, mediaMessage, status, ticketNo, msgType, reviewStatus
        case assignType, assignToRoleId, assignToUserIds, assignToSiteManagementId, assignToSiteSupervisorId
        case assignmentNotes, createdAt, assignToRoleData, assignToSiteManagementData, assignToSiteSupervisorData
        case assignedTo, userData, canApprove
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            ticketID: container.lenientID(.ticketId),
            userID: container.lenientID(.userId),
            userType: container.lenientInt(.userType),
            subject: container.lenientString(.subject),
            message: container.lenientString(.message),
            mediaMessage: container.lenientList(of: FlexibleString.self, .mediaMessage).map(\.value),
            status: container.lenientInt(.status),
            ticketNo: container.lenientString(.ticketNo),
            msgType: container.lenientInt(.msgType),
            reviewStatus: container.lenientInt(.reviewStatus),
            assignType: container.lenientInt(.assignType),
            assignToRoleID: container.lenientID(.assignToRoleId),
            assignToUserIDs: container.lenientList(of: FlexibleID.self, .assignToUserIds).map(\.value).filter { !$0.isEmpty },
            assignToSiteManagementID: container.lenientID(.assignToSiteManagementId),
            assignToSiteSupervisorID: container.lenientID(.assignToSiteSupervisorId),
            assignmentNotes: container.lenientString(.assignmentNotes),
            createdAt: container.lenientDate(.createdAt),
            assignToRoleData: container.lenient(SupportAssignee.self, .assignToRoleData),
            assignToSiteManagementData: container.lenient(SupportAssignee.self, .assignToSiteManagementData),
            assignToSiteSupervisorData: container.lenient(SupportAssignee.self, .assignToSiteSupervisorData),
            assignedTo: container.lenientString(.assignedTo),
            userData: container.lenient(SupportPerson.self, .userData),
            canApprove: container.lenientBool(.canApprove) ?? false
        )
    }

    public var ticketStatus: SupportTicketStatus? {
        status.flatMap(SupportTicketStatus.init(rawValue:))
    }

    public var review: SupportTicketReviewStatus? {
        reviewStatus.flatMap(SupportTicketReviewStatus.init(rawValue:))
    }

    public var creatorType: AccountType? {
        userType.map { AccountType(serverValue: $0) }
    }
}

/// One message of a ticket's conversation: from `GET /support/chat-list`, or pushed over
/// the socket as `supportSendMessage`.
public struct SupportMessage: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    public var message: String
    public var mediaMessage: [String]
    public var msgType: Int?
    public var createdAt: Date?
    public var sender: SupportPerson?

    public init(
        id: String,
        message: String = "",
        mediaMessage: [String] = [],
        msgType: Int? = nil,
        createdAt: Date? = nil,
        sender: SupportPerson? = nil
    ) {
        self.id = id
        self.message = message
        self.mediaMessage = mediaMessage
        self.msgType = msgType
        self.createdAt = createdAt
        self.sender = sender
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case message, mediaMessage, msgType, createdAt, userData
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            id: container.lenientID(.id) ?? UUID().uuidString,
            message: container.lenientString(.message) ?? "",
            mediaMessage: container.lenientList(of: FlexibleString.self, .mediaMessage).map(\.value).filter { !$0.isEmpty },
            msgType: container.lenientInt(.msgType),
            createdAt: container.lenientDate(.createdAt),
            sender: container.lenient(SupportPerson.self, .userData)
        )
    }
}

/// One page of a ticket's messages, newest first.
public struct SupportMessagePage: Sendable, Hashable {
    public var messages: [SupportMessage]
    public var total: Int?

    public init(messages: [SupportMessage] = [], total: Int? = nil) {
        self.messages = messages
        self.total = total
    }
}

/// One page of tickets.
public struct SupportTicketPage: Sendable, Hashable {
    public var tickets: [SupportTicket]
    public var total: Int?

    public init(tickets: [SupportTicket] = [], total: Int? = nil) {
        self.tickets = tickets
        self.total = total
    }
}

/// Which tickets a list asks for (Flutter `SupportTicketListRequest`).
public struct SupportTicketListQuery: Sendable, Hashable {
    /// The creators' account types, comma-separated, for example `5` or `3,4`.
    public var userType: String?
    public var search: String?
    public var status: SupportTicketStatus?
    public var reviewStatus: SupportTicketReviewStatus?
    /// `own` or `assigned`, for a site supervisor.
    public var listScope: String?

    public init(
        userType: String? = nil,
        search: String? = nil,
        status: SupportTicketStatus? = nil,
        reviewStatus: SupportTicketReviewStatus? = nil,
        listScope: String? = nil
    ) {
        self.userType = userType
        self.search = search
        self.status = status
        self.reviewStatus = reviewStatus
        self.listScope = listScope
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var parameters: QueryParameters = ["page": page, "limit": limit]
        addFilters(to: &parameters)
        return parameters
    }

    /// The Flutter export sends the filters and `exportType`, without paging.
    func exportParameters(format: AttendanceExportFormat) -> QueryParameters {
        var parameters = QueryParameters()
        if let search, !search.isEmpty { parameters.set("search", search) }
        if let status { parameters.set("status", status.rawValue) }
        if let reviewStatus { parameters.set("reviewStatus", reviewStatus.rawValue) }
        if let userType { parameters.set("userType", userType) }
        if let listScope, !listScope.isEmpty { parameters.set("listScope", listScope) }
        parameters.set("exportType", format.rawValue)
        return parameters
    }

    private func addFilters(to parameters: inout QueryParameters) {
        if let userType { parameters.set("userType", userType) }
        if let search, !search.isEmpty { parameters.set("search", search) }
        if let status { parameters.set("status", status.rawValue) }
        if let reviewStatus { parameters.set("reviewStatus", reviewStatus.rawValue) }
        if let listScope, !listScope.isEmpty { parameters.set("listScope", listScope) }
    }
}

/// A new ticket (`POST /support/create-ticket`, Flutter `CreateTicketRequest`).
public struct SupportTicketDraft: Sendable, Hashable {
    public var subject: String
    public var message: String
    /// The stored paths of the files.
    public var mediaMessage: [String]
    /// The company role a guard or a site supervisor addresses; empty for everyone else.
    public var assignToRoleID: String

    public init(subject: String, message: String, mediaMessage: [String] = [], assignToRoleID: String = "") {
        self.subject = subject
        self.message = message
        self.mediaMessage = mediaMessage
        self.assignToRoleID = assignToRoleID
    }

    /// The Flutter form always sends `msgType` 2 and the role, empty when there is none.
    var body: JSONValue {
        [
            "subject": .string(subject),
            "msgType": .int(SupportMessageType.image.rawValue),
            "message": .string(message),
            "mediaMessage": .array(mediaMessage.map { JSONValue.string($0) }),
            "assignToRoleId": .string(assignToRoleID),
        ]
    }
}

/// A message on a ticket (`POST /support/send-message`, Flutter `ChatListDataRequest`).
public struct SupportMessageDraft: Sendable, Hashable {
    public var ticketID: String
    public var type: SupportMessageType
    /// Left out of the body when nil.
    public var message: String?
    public var mediaMessage: [String]

    public init(ticketID: String, type: SupportMessageType, message: String? = nil, mediaMessage: [String] = []) {
        self.ticketID = ticketID
        self.type = type
        self.message = message
        self.mediaMessage = mediaMessage
    }

    var body: JSONValue {
        var object: [String: JSONValue] = [
            "ticketId": .string(ticketID),
            "msgType": .int(type.rawValue),
            "mediaMessage": .array(mediaMessage.map { JSONValue.string($0) }),
        ]
        if let message {
            object["message"] = .string(message)
        }
        return .object(object)
    }
}

/// The company's approval of a ticket, or a new assignee for an escalated one (Flutter
/// `ApproveTicketRequest`).
public struct SupportTicketAssignment: Sendable, Hashable {
    public var ticketID: String
    public var assignType: SupportTicketAssignType
    /// The role, the site supervisor or the site; left out when empty.
    public var assignTo: String
    public var notes: String
    /// Members of the role; left out when empty, which assigns the whole role.
    public var memberIDs: [String]

    public init(ticketID: String, assignType: SupportTicketAssignType, assignTo: String, notes: String, memberIDs: [String] = []) {
        self.ticketID = ticketID
        self.assignType = assignType
        self.assignTo = assignTo
        self.notes = notes
        self.memberIDs = memberIDs
    }

    var body: JSONValue {
        var object: [String: JSONValue] = [
            "ticketId": .string(ticketID),
            "assignType": .int(assignType.rawValue),
            "assignmentNotes": .string(notes),
        ]
        if !assignTo.isEmpty {
            object["assignTo"] = .string(assignTo)
        }
        if !memberIDs.isEmpty {
            object["assignToUserIds"] = .array(memberIDs.map { JSONValue.string($0) })
        }
        return .object(object)
    }
}

/// One step of a ticket's history (`GET /support/escalation-history`, Flutter
/// `TicketEscalationHistoryItem`).
public struct SupportTicketHistoryEntry: Sendable, Hashable, Decodable {
    /// The server's constant, for example `TICKET_CREATED` or `ESCALATED`.
    public var action: String?
    public var description: String?
    public var notes: String?
    public var actionBy: SupportPerson?
    public var actionAssign: SupportAssignee?
    public var createdAt: Date?

    public init(
        action: String? = nil,
        description: String? = nil,
        notes: String? = nil,
        actionBy: SupportPerson? = nil,
        actionAssign: SupportAssignee? = nil,
        createdAt: Date? = nil
    ) {
        self.action = action
        self.description = description
        self.notes = notes
        self.actionBy = actionBy
        self.actionAssign = actionAssign
        self.createdAt = createdAt
    }

    private enum CodingKeys: String, CodingKey {
        case action, description, notes, actionBy, actionAssign, createdAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            action: container.lenientString(.action),
            description: container.lenientString(.description),
            notes: container.lenientString(.notes),
            actionBy: container.lenient(SupportPerson.self, .actionBy),
            actionAssign: container.lenient(SupportAssignee.self, .actionAssign),
            createdAt: container.lenientDate(.createdAt)
        )
    }
}
