import Foundation

/// The company's site supervisors. A Company role needs `site_supervisor_list` for every
/// call, and the key of the action on top. The form's states, cities, sites and the change
/// of a leave policy go through `EmployeeRepository`, whose endpoints serve supervisors too.
public protocol SiteSupervisorRepository: Sendable {
    /// `GET /site-supervisor/list`: one page of supervisors, newest first.
    func supervisors(_ query: SiteSupervisorQuery, page: Int, limit: Int) async throws -> SiteSupervisorPage

    /// `GET /site-supervisor/get`: one supervisor's whole record. A Company role needs
    /// `site_supervisor_view` or `site_supervisor_update`.
    func supervisor(id: String) async throws -> SiteSupervisorRecord

    /// `POST /site-supervisor/add`.
    func createSupervisor(_ draft: SiteSupervisorDraft) async throws

    /// `PUT /site-supervisor/update`. A different leave policy is refused here; it is
    /// changed through the leave policy endpoints first.
    func updateSupervisor(id: String, _ draft: SiteSupervisorDraft) async throws

    /// `DELETE /site-supervisor/delete`.
    func deleteSupervisor(id: String) async throws

    /// `PATCH /site-supervisor/status`: the server switches the supervisor on or off.
    func toggleSupervisorStatus(id: String) async throws

    /// `GET /company-leave-policy/company-get-leave-policies` with `usableFor=2`: the
    /// policies that can be given to site supervisors.
    func siteLeavePolicies() async throws -> [LeavePolicyOption]
}

public struct LiveSiteSupervisorRepository: SiteSupervisorRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func supervisors(_ query: SiteSupervisorQuery, page: Int, limit: Int) async throws -> SiteSupervisorPage {
        let request = APIRequest.get("/site-supervisor/list", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<SiteSupervisor>.self)
        return SiteSupervisorPage(supervisors: response.data.elements, total: response.total)
    }

    public func supervisor(id: String) async throws -> SiteSupervisorRecord {
        let request = APIRequest.get("/site-supervisor/get", query: ["siteSupervisorId": id])
        return try await client.send(request, as: SiteSupervisorRecord.self).data
    }

    public func createSupervisor(_ draft: SiteSupervisorDraft) async throws {
        let body = draft.body(supervisorID: nil)
        try await client.perform(APIRequest(.post, "/site-supervisor/add", body: .json(body)))
    }

    public func updateSupervisor(id: String, _ draft: SiteSupervisorDraft) async throws {
        let body = draft.body(supervisorID: id)
        try await client.perform(APIRequest(.put, "/site-supervisor/update", body: .json(body)))
    }

    public func deleteSupervisor(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/site-supervisor/delete", query: ["siteSupervisorId": id]))
    }

    public func toggleSupervisorStatus(id: String) async throws {
        try await client.perform(APIRequest(.patch, "/site-supervisor/status", query: ["siteSupervisorId": id]))
    }

    public func siteLeavePolicies() async throws -> [LeavePolicyOption] {
        let query: QueryParameters = ["page": 1, "limit": 500, "usableFor": 2, "isPermission": true]
        let request = APIRequest.get("/company-leave-policy/company-get-leave-policies", query: query)
        return try await client.send(request, as: LossyList<LeavePolicyOption>.self).data.elements
    }
}
