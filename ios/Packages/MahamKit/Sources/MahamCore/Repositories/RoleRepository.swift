import Foundation

/// The company's roles and staff accounts. A Company role needs `supervisor_role_list` for
/// every role call and `supervisor_list` for every staff call, and the key of the action on
/// top. Reading the permission catalogue and one role's details needs nothing.
public protocol RoleRepository: Sendable {
    /// `GET /role/list`: one page of roles, newest first.
    func roles(_ query: CompanyRoleQuery, page: Int, limit: Int) async throws -> CompanyRolePage

    /// `GET /role/details`: the permissions of one role.
    func roleDetails(id: String) async throws -> CompanyRoleDetails

    /// `GET /permission/list`: every permission a role can hold, by module.
    func permissionCatalog() async throws -> PermissionCatalog

    /// `POST /role/add`.
    func createRole(name: String, permissionIDs: [String]) async throws

    /// `PUT /role/edit`.
    func updateRole(id: String, name: String, permissionIDs: [String]) async throws

    /// `PUT /role/update-status`: the server switches the role on or off, and with it the
    /// accounts that hold it.
    func toggleRoleStatus(id: String) async throws

    /// `DELETE /role/delete`.
    func deleteRole(id: String) async throws

    /// `GET /role/get-sub-admin`: one page of staff accounts, newest first.
    func staff(_ query: StaffQuery, page: Int, limit: Int) async throws -> StaffPage

    /// `POST /role/add-sub-admin`.
    func createStaff(_ draft: StaffDraft) async throws

    /// `PUT /role/update-sub-admin`. The password is not changed here.
    func updateStaff(id: String, _ draft: StaffDraft) async throws

    /// `DELETE /role/delete-sub-admin`.
    func deleteStaff(id: String) async throws

    /// `PATCH /role/update-sub-admin-status`: the server switches the account on or off.
    func toggleStaffStatus(id: String) async throws
}

public struct LiveRoleRepository: RoleRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func roles(_ query: CompanyRoleQuery, page: Int, limit: Int) async throws -> CompanyRolePage {
        let request = APIRequest.get("/role/list", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<CompanyRole>.self)
        return CompanyRolePage(roles: response.data.elements, total: response.total)
    }

    public func roleDetails(id: String) async throws -> CompanyRoleDetails {
        try await client.send(APIRequest.get("/role/details", query: ["id": id]), as: CompanyRoleDetails.self).data
    }

    public func permissionCatalog() async throws -> PermissionCatalog {
        try await client.send(APIRequest.get("/permission/list"), as: PermissionCatalog.self).data
    }

    public func createRole(name: String, permissionIDs: [String]) async throws {
        let body: JSONValue = .object([
            "roleName": .string(name),
            "permissionIds": .array(permissionIDs.map(JSONValue.string)),
        ])
        try await client.perform(APIRequest(.post, "/role/add", body: .json(body)))
    }

    public func updateRole(id: String, name: String, permissionIDs: [String]) async throws {
        let body: JSONValue = .object([
            "roleId": .string(id),
            "roleName": .string(name),
            "permissionIds": .array(permissionIDs.map(JSONValue.string)),
        ])
        try await client.perform(APIRequest(.put, "/role/edit", body: .json(body)))
    }

    public func toggleRoleStatus(id: String) async throws {
        try await client.perform(APIRequest(.put, "/role/update-status", query: ["id": id]))
    }

    public func deleteRole(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/role/delete", query: ["id": id]))
    }

    public func staff(_ query: StaffQuery, page: Int, limit: Int) async throws -> StaffPage {
        let request = APIRequest.get("/role/get-sub-admin", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<StaffMember>.self)
        return StaffPage(members: response.data.elements, total: response.total)
    }

    public func createStaff(_ draft: StaffDraft) async throws {
        try await client.perform(APIRequest(.post, "/role/add-sub-admin", body: .json(draft.body(staffID: nil))))
    }

    public func updateStaff(id: String, _ draft: StaffDraft) async throws {
        var update = draft
        update.password = nil
        try await client.perform(APIRequest(.put, "/role/update-sub-admin", body: .json(update.body(staffID: id))))
    }

    public func deleteStaff(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/role/delete-sub-admin", query: ["id": id]))
    }

    public func toggleStaffStatus(id: String) async throws {
        try await client.perform(APIRequest(.patch, "/role/update-sub-admin-status", query: ["id": id]))
    }
}
