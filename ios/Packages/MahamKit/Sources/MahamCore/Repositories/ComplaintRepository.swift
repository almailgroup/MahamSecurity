import Foundation

/// Complaints: the lists of each account type, one complaint with its history, raising
/// and changing one, the company's approval and assignment, and the assignee's answer.
public protocol ComplaintRepository: Sendable {
    /// `GET /complain/get-complain`: one page of complaints.
    func complaints(_ query: ComplaintListQuery, page: Int, limit: Int) async throws -> ComplaintPage

    /// `GET /complain/export-complain`: the filtered complaints as a file.
    func exportComplaints(_ query: ComplaintListQuery, format: AttendanceExportFormat) async throws -> Data

    /// `GET /complain/get-complain-one-details`: one complaint with its history.
    func complaint(id: String) async throws -> Complaint

    /// `POST /complain/add-complain`.
    func addComplaint(_ draft: ComplaintDraft) async throws

    /// `PUT /complain/update-complain`: while the complaint waits for review.
    func updateComplaint(_ draft: ComplaintDraft) async throws

    /// `DELETE /complain/delete-complain`: while the complaint waits for review.
    func deleteComplaint(id: String) async throws

    /// `PUT /complain/update-complain-status`: the assignee's status, answer and files.
    func reply(_ draft: ComplaintReplyDraft) async throws

    /// `PUT /complain/approve-complain`: the owner approves and assigns.
    func approve(_ assignment: ComplaintAssignment) async throws

    /// `PUT /complain/reassign-complain`: an escalated complaint gets a new assignee.
    func reassign(_ assignment: ComplaintAssignment) async throws

    /// `GET /common/guard-default-site`: the sites and site supervisors the complaint can
    /// be assigned to.
    func siteOptions(complaintID: String) async throws -> ComplaintSiteOptions

    /// `GET /common/roles-list?module=complain`: the roles with the complaint permissions.
    func roles() async throws -> [AssignableRole]

    /// `GET /common/role-users?module=complain`: the staff members of one role.
    func members(roleID: String) async throws -> [RoleMember]
}

public struct LiveComplaintRepository: ComplaintRepository {
    static let module = "complain"

    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func complaints(_ query: ComplaintListQuery, page: Int, limit: Int) async throws -> ComplaintPage {
        let request = APIRequest.get("/complain/get-complain", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<Complaint>.self)
        return ComplaintPage(complaints: response.data.elements, total: response.total)
    }

    public func exportComplaints(_ query: ComplaintListQuery, format: AttendanceExportFormat) async throws -> Data {
        let request = APIRequest.get("/complain/export-complain", query: query.exportParameters(format: format))
        return try await client.data(for: request).body
    }

    public func complaint(id: String) async throws -> Complaint {
        let request = APIRequest.get("/complain/get-complain-one-details", query: ["complainId": id])
        return try await client.send(request, as: Complaint.self).data
    }

    public func addComplaint(_ draft: ComplaintDraft) async throws {
        try await client.perform(APIRequest(.post, "/complain/add-complain", body: .json(draft.body)))
    }

    public func updateComplaint(_ draft: ComplaintDraft) async throws {
        try await client.perform(APIRequest(.put, "/complain/update-complain", body: .json(draft.body)))
    }

    public func deleteComplaint(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/complain/delete-complain", query: ["complainId": id]))
    }

    public func reply(_ draft: ComplaintReplyDraft) async throws {
        try await client.perform(APIRequest(.put, "/complain/update-complain-status", body: .json(draft.body)))
    }

    public func approve(_ assignment: ComplaintAssignment) async throws {
        try await client.perform(APIRequest(.put, "/complain/approve-complain", body: .json(assignment.body)))
    }

    public func reassign(_ assignment: ComplaintAssignment) async throws {
        try await client.perform(APIRequest(.put, "/complain/reassign-complain", body: .json(assignment.body)))
    }

    public func siteOptions(complaintID: String) async throws -> ComplaintSiteOptions {
        let request = APIRequest.get("/common/guard-default-site", query: ["complainId": complaintID])
        return try await client.send(request, as: ComplaintSiteOptions.self).data
    }

    public func roles() async throws -> [AssignableRole] {
        try await AssignableRoles.roles(module: Self.module, client: client)
    }

    public func members(roleID: String) async throws -> [RoleMember] {
        try await AssignableRoles.members(roleID: roleID, module: Self.module, client: client)
    }
}

/// The roles and role members a complaint or an incident report can be assigned to. The
/// two modules share the endpoints and differ in the `module` they name.
enum AssignableRoles {
    static func roles(module: String, client: APIClient) async throws -> [AssignableRole] {
        let request = APIRequest.get("/common/roles-list", query: ["module": module])
        return try await client.send(request, as: LossyList<AssignableRole>.self).data.elements
    }

    static func members(roleID: String, module: String, client: APIClient) async throws -> [RoleMember] {
        let request = APIRequest.get("/common/role-users", query: ["roleId": roleID, "module": module])
        return try await client.send(request, as: LossyList<RoleMember>.self).data.elements
    }
}
