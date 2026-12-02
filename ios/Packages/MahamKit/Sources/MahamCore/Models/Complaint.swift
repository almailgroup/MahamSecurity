import Foundation

// Complaints: an issue a guard, a site supervisor or Site Management writes down for the
// company. The company reviews it, assigns it to a role, a site supervisor or Site
// Management, and the assignee replies. Names follow the Flutter models
// (`ComplaintResponseData`, `History`, `SupportRoleModel`); the members are read as the
// complaint controller of the server writes them.

/// Where a complaint stands (`status`).
public enum ComplaintStatus: Int, Sendable, Hashable, CaseIterable {
    case pending = 0
    case inProgress = 1
    case resolved = 2
    case closed = 3

    /// The number, or one of the names older records carry; nil for anything else.
    init?(serverText text: String) {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if let number = Int(trimmed) {
            guard let status = ComplaintStatus(rawValue: number) else { return nil }
            self = status
            return
        }
        switch trimmed {
        case "pending": self = .pending
        case "in_progress", "inprogress", "in progress", "in-progress": self = .inProgress
        case "resolved": self = .resolved
        case "closed": self = .closed
        default: return nil
        }
    }
}

/// Where the company's review of a complaint stands (`reviewStatus`).
public enum ComplaintReviewStatus: Int, Sendable, Hashable, CaseIterable {
    case pendingReview = 0
    case approved = 1
    case escalated = 2

    init?(serverText text: String) {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if let number = Int(trimmed) {
            guard let status = ComplaintReviewStatus(rawValue: number) else { return nil }
            self = status
            return
        }
        switch trimmed {
        case "pendingreview", "pending_review", "pending review", "pending": self = .pendingReview
        case "approved": self = .approved
        case "escalated": self = .escalated
        default: return nil
        }
    }
}

/// Who raised a complaint (`complainType`). The server stored site management complaints
/// as `SITE = 2` before site supervisors had their own type.
public enum ComplaintKind: Int, Sendable, Hashable, CaseIterable {
    case employee = 1
    case siteManagement = 2
    case siteSupervisor = 3
}

/// Whom the company hands a complaint to (`assignType`): the numbers are the account types.
public enum ComplaintAssignType: Int, Sendable, Hashable, CaseIterable {
    case role = 4
    case siteManagement = 6
    case siteSupervisor = 8
}

/// The person who raised a complaint (`user`).
public struct ComplaintPerson: Sendable, Hashable, Decodable {
    public var id: String?
    public var name: String?
    public var email: String?
    public var mobile: String?
    public var profileImage: String?

    public init(id: String? = nil, name: String? = nil, email: String? = nil, mobile: String? = nil, profileImage: String? = nil) {
        self.id = id
        self.name = name
        self.email = email
        self.mobile = mobile
        self.profileImage = profileImage
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, email, mobile, profileImage
    }

    public init(from decoder: any Decoder) throws {
        if let reference = try? FlexibleString(from: decoder).value {
            self.init(id: reference.isEmpty ? nil : reference)
            return
        }
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            id: container.lenientID(.id),
            name: container.lenientString(.name),
            email: container.lenientString(.email),
            mobile: container.lenientString(.mobile),
            profileImage: container.lenientString(.profileImage)
        )
    }
}

/// A role, a site or a person a complaint is assigned to, as the lists name them (Flutter
/// `AssignToRoleData`).
public struct ComplaintAssignee: Sendable, Hashable, Decodable {
    public var id: String?
    public var roleName: String?
    public var name: String?

    public init(id: String? = nil, roleName: String? = nil, name: String? = nil) {
        self.id = id
        self.roleName = roleName
        self.name = name
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case altID = "id"
        case roleName, name
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            id: container.lenientID(.id) ?? container.lenientID(.altID),
            roleName: container.lenientString(.roleName),
            name: container.lenientString(.name)
        )
    }
}

/// One step of a complaint's history (Flutter `History`).
public struct ComplaintHistoryEntry: Sendable, Hashable, Decodable {
    /// The server's constant, for example `COMPLAINT_CREATED` or `STATUS_CHANGED`.
    public var action: String?
    /// Who took the step (`actionBy.name`).
    public var actorName: String?
    /// Whom the step assigned the complaint to (`actionAssign.name`).
    public var assigneeName: String?
    public var fromStatus: Int?
    public var toStatus: Int?
    public var createdAt: Date?

    public init(
        action: String? = nil,
        actorName: String? = nil,
        assigneeName: String? = nil,
        fromStatus: Int? = nil,
        toStatus: Int? = nil,
        createdAt: Date? = nil
    ) {
        self.action = action
        self.actorName = actorName
        self.assigneeName = assigneeName
        self.fromStatus = fromStatus
        self.toStatus = toStatus
        self.createdAt = createdAt
    }

    private enum CodingKeys: String, CodingKey {
        case action, actionBy, actionAssign, fromStatus, toStatus, createdAt
    }

    private enum NameKeys: String, CodingKey {
        case name
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let actor = try? container.nestedContainer(keyedBy: NameKeys.self, forKey: .actionBy)
        let assignee = try? container.nestedContainer(keyedBy: NameKeys.self, forKey: .actionAssign)
        self.init(
            action: container.lenientString(.action),
            actorName: actor?.lenientString(.name),
            assigneeName: assignee?.lenientString(.name),
            fromStatus: container.lenientInt(.fromStatus),
            toStatus: container.lenientInt(.toStatus),
            createdAt: container.lenientDate(.createdAt)
        )
    }
}

/// One complaint, as the list and the detail call return it.
public struct Complaint: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    public var number: String?
    public var kind: ComplaintKind?
    public var subject: String?
    public var description: String?
    /// 1 low to 4 urgent; the Flutter app reads anything else as medium.
    public var priority: Int?
    public var status: ComplaintStatus?
    public var reviewStatus: ComplaintReviewStatus?
    /// The assignee's answer.
    public var reply: String?
    public var assignmentNotes: String?
    public var createdAt: Date?
    public var updatedAt: Date?
    public var assignType: ComplaintAssignType?
    public var assignToRoleID: String?
    public var assignToSiteID: String?
    public var assignToSiteManagementID: String?
    public var assignToSiteSupervisorID: String?
    public var assignToUserIDs: [String]
    /// The server's own line saying whom the complaint is assigned to, when it builds one.
    public var assignedTo: String?
    public var assignToRole: ComplaintAssignee?
    public var assignToSite: ComplaintAssignee?
    public var assignToSiteManagement: ComplaintAssignee?
    public var assignToSiteSupervisor: ComplaintAssignee?
    public var assignToUsers: [ComplaintAssignee]
    public var user: ComplaintPerson?
    public var documents: [TaskDocument]
    /// The files of the assignee's answer.
    public var replyDocuments: [TaskDocument]
    /// Whether the viewer may approve or reassign the complaint, as the server decides.
    public var canApprove: Bool
    public var canReply: Bool
    public var canReassign: Bool
    public var companyViewOnly: Bool
    /// Filled by the detail call only.
    public var history: [ComplaintHistoryEntry]

    public init(
        id: String,
        number: String? = nil,
        kind: ComplaintKind? = nil,
        subject: String? = nil,
        description: String? = nil,
        priority: Int? = nil,
        status: ComplaintStatus? = nil,
        reviewStatus: ComplaintReviewStatus? = nil,
        reply: String? = nil,
        assignmentNotes: String? = nil,
        createdAt: Date? = nil,
        updatedAt: Date? = nil,
        assignType: ComplaintAssignType? = nil,
        assignToRoleID: String? = nil,
        assignToSiteID: String? = nil,
        assignToSiteManagementID: String? = nil,
        assignToSiteSupervisorID: String? = nil,
        assignToUserIDs: [String] = [],
        assignedTo: String? = nil,
        assignToRole: ComplaintAssignee? = nil,
        assignToSite: ComplaintAssignee? = nil,
        assignToSiteManagement: ComplaintAssignee? = nil,
        assignToSiteSupervisor: ComplaintAssignee? = nil,
        assignToUsers: [ComplaintAssignee] = [],
        user: ComplaintPerson? = nil,
        documents: [TaskDocument] = [],
        replyDocuments: [TaskDocument] = [],
        canApprove: Bool = false,
        canReply: Bool = false,
        canReassign: Bool = false,
        companyViewOnly: Bool = false,
        history: [ComplaintHistoryEntry] = []
    ) {
        self.id = id
        self.number = number
        self.kind = kind
        self.subject = subject
        self.description = description
        self.priority = priority
        self.status = status
        self.reviewStatus = reviewStatus
        self.reply = reply
        self.assignmentNotes = assignmentNotes
        self.createdAt = createdAt
        self.updatedAt = updatedAt
        self.assignType = assignType
        self.assignToRoleID = assignToRoleID
        self.assignToSiteID = assignToSiteID
        self.assignToSiteManagementID = assignToSiteManagementID
        self.assignToSiteSupervisorID = assignToSiteSupervisorID
        self.assignToUserIDs = assignToUserIDs
        self.assignedTo = assignedTo
        self.assignToRole = assignToRole
        self.assignToSite = assignToSite
        self.assignToSiteManagement = assignToSiteManagement
        self.assignToSiteSupervisor = assignToSiteSupervisor
        self.assignToUsers = assignToUsers
        self.user = user
        self.documents = documents
        self.replyDocuments = replyDocuments
        self.canApprove = canApprove
        self.canReply = canReply
        self.canReassign = canReassign
        self.companyViewOnly = companyViewOnly
        self.history = history
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case complainNumber, complainType, subject, description, priority, status, reviewStatus
        case reply, assignmentNotes, createdAt, updatedAt, assignType
        case assignToRoleId, assignToSiteId, assignToSiteManagementId, assignToSiteSupervisorId, assignToUserIds
        case assignedTo, assignToRoleData, assignToSiteData, assignToSiteManagementData, assignToSiteSupervisorData
        case assignToUsersData, user, documents, replyDocuments
        case canApprove, canReply, canReassign, companyViewOnly, history
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A complaint needs an id.")
        }
        self.init(
            id: id,
            number: container.lenientString(.complainNumber),
            kind: container.lenientInt(.complainType).flatMap(ComplaintKind.init(rawValue:)),
            subject: container.lenientString(.subject),
            description: container.lenientString(.description),
            priority: container.lenientInt(.priority),
            status: container.lenientString(.status).flatMap(ComplaintStatus.init(serverText:)),
            reviewStatus: container.lenientString(.reviewStatus).flatMap(ComplaintReviewStatus.init(serverText:)),
            reply: container.lenientString(.reply),
            assignmentNotes: container.lenientString(.assignmentNotes),
            createdAt: container.lenientDate(.createdAt),
            updatedAt: container.lenientDate(.updatedAt),
            assignType: container.lenientInt(.assignType).flatMap(ComplaintAssignType.init(rawValue:)),
            assignToRoleID: container.lenientID(.assignToRoleId),
            assignToSiteID: container.lenientID(.assignToSiteId),
            assignToSiteManagementID: container.lenientID(.assignToSiteManagementId),
            assignToSiteSupervisorID: container.lenientID(.assignToSiteSupervisorId),
            assignToUserIDs: container.lenientList(of: FlexibleID.self, .assignToUserIds).map(\.value).filter { !$0.isEmpty },
            assignedTo: container.lenientString(.assignedTo),
            assignToRole: container.lenient(ComplaintAssignee.self, .assignToRoleData),
            assignToSite: container.lenient(ComplaintAssignee.self, .assignToSiteData),
            assignToSiteManagement: container.lenient(ComplaintAssignee.self, .assignToSiteManagementData),
            assignToSiteSupervisor: container.lenient(ComplaintAssignee.self, .assignToSiteSupervisorData),
            assignToUsers: container.lenientList(of: ComplaintAssignee.self, .assignToUsersData),
            user: container.lenient(ComplaintPerson.self, .user),
            documents: container.lenientList(of: TaskDocument.self, .documents),
            replyDocuments: container.lenientList(of: TaskDocument.self, .replyDocuments),
            canApprove: container.lenientBool(.canApprove) ?? false,
            canReply: container.lenientBool(.canReply) ?? false,
            canReassign: container.lenientBool(.canReassign) ?? false,
            companyViewOnly: container.lenientBool(.companyViewOnly) ?? false,
            history: container.lenientList(of: ComplaintHistoryEntry.self, .history)
        )
    }
}

/// One page of complaints.
public struct ComplaintPage: Sendable, Hashable {
    public var complaints: [Complaint]
    public var total: Int?

    public init(complaints: [Complaint] = [], total: Int? = nil) {
        self.complaints = complaints
        self.total = total
    }
}

/// A company role that complaints, incident reports or support tickets can be assigned to
/// (`GET /common/roles-list`, Flutter `SupportRoleModel`).
public struct AssignableRole: Sendable, Hashable, Decodable, Identifiable {
    public var id: String
    public var roleName: String?
    public var roleCode: String?
    /// False when the role lacks the complaint list and reply permissions. The complaint
    /// list leaves such roles out; a missing flag counts as true, as in the Flutter model.
    public var hasComplaintPermission: Bool
    /// False when the role lacks the incident report list and response permissions.
    public var hasIncidentPermission: Bool
    /// False when the role lacks the support ticket permissions. A missing flag counts as
    /// true, as in the Flutter model.
    public var hasSupportPermission: Bool

    public init(
        id: String,
        roleName: String? = nil,
        roleCode: String? = nil,
        hasComplaintPermission: Bool = true,
        hasIncidentPermission: Bool = true,
        hasSupportPermission: Bool = true
    ) {
        self.id = id
        self.roleName = roleName
        self.roleCode = roleCode
        self.hasComplaintPermission = hasComplaintPermission
        self.hasIncidentPermission = hasIncidentPermission
        self.hasSupportPermission = hasSupportPermission
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case roleName, roleCode, hasComplainPermission, hasIncidentReportPermission, hasIncidentPermission
        case hasSupportPermission
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A role needs an id.")
        }
        self.init(
            id: id,
            roleName: container.lenientString(.roleName),
            roleCode: container.lenientString(.roleCode),
            hasComplaintPermission: container.lenientBool(.hasComplainPermission) ?? true,
            hasIncidentPermission: container.lenientBool(.hasIncidentReportPermission)
                ?? container.lenientBool(.hasIncidentPermission) ?? true,
            hasSupportPermission: container.lenientBool(.hasSupportPermission) ?? true
        )
    }
}

/// A staff member of a role (`GET /common/role-users`, Flutter `SupportRoleUserModel`).
public struct RoleMember: Sendable, Hashable, Decodable, Identifiable {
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
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A member needs an id.")
        }
        self.init(id: id, name: container.lenientString(.name), email: container.lenientString(.email))
    }
}

/// The sites and site supervisors a complaint can go to (`GET /common/guard-default-site`,
/// Flutter `GuardDefaultSiteModel`). A guard's complaint names one site and its
/// supervisors; a site supervisor's names every site of the supervisor.
public struct ComplaintSiteOptions: Sendable, Hashable, Decodable {
    public var sites: [ComplaintAssignee]
    public var supervisors: [ComplaintAssignee]

    public init(sites: [ComplaintAssignee] = [], supervisors: [ComplaintAssignee] = []) {
        self.sites = sites
        self.supervisors = supervisors
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, sites, supervisors
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let listed = container.lenientList(of: ComplaintAssignee.self, .sites)
        // A guard's answer is the site itself, without a list.
        let own = container.lenientID(.id).map { [ComplaintAssignee(id: $0, name: container.lenientString(.name))] } ?? []
        self.init(sites: listed.isEmpty ? own : listed, supervisors: container.lenientList(of: ComplaintAssignee.self, .supervisors))
    }
}
