import Foundation

/// Leave: the lists, one leave in full, applying and changing, the two approval steps,
/// cancelling and exporting, and what the apply form looks up: balances, the policy's leave
/// types, holidays, the person's week offs and join date, and their schedules.
public protocol LeaveRepository: Sendable {
    /// `GET /leave/leave-list`: the company's leaves, or the signed-in guard's or site
    /// supervisor's own.
    func leaves(_ query: LeaveListQuery, page: Int, limit: Int) async throws -> LeavePage

    /// `GET /leave/get-site-leave-list`: the leaves of the people at a site supervisor's
    /// sites.
    func siteLeaves(_ query: LeaveListQuery, page: Int, limit: Int) async throws -> LeavePage

    /// `GET /leave/export`: the filtered list as a file.
    func exportLeaves(_ query: LeaveListQuery, format: AttendanceExportFormat) async throws -> Data

    /// `GET /leave/leave-details/{id}`.
    func leave(id: String) async throws -> LeaveRecord

    /// `POST /leave/apply-leave`: a new leave, or a change of one.
    func saveLeave(_ draft: LeaveDraft) async throws

    /// `POST /leave/update-leave-status`: the site supervisor's or the company's decision.
    /// A rejection carries its reason.
    func decideLeave(id: String, approve: Bool, rejectionReason: String?) async throws

    /// `POST /leave/bulk-update-leave-status`: the company's decision on several leaves at
    /// once. The owner, and staff with `leave_status_update`.
    func bulkDecideLeaves(_ decisions: [LeaveBulkDecision]) async throws

    /// `PUT /leave/{id}/cancel`.
    func cancelLeave(id: String) async throws

    /// `GET /gaurd/{id}/leave-balances`: a guard's or a site supervisor's balances.
    func balances(personID: String) async throws -> LeaveBalances

    /// `GET /company-leave-policy/company-get-leave-types`: the leave types of a policy.
    /// With `assigneeID` the server keeps the types on that person's assignment.
    func leaveTypes(policyID: String, assigneeID: String?) async throws -> [LeaveTypeOption]

    /// `GET /holiday-setting/get-holiday-setting`: the company's holidays.
    func holidays() async throws -> [Holiday]

    /// `GET /gaurd/get-guard`: an employee's week offs, join date and policy.
    func employeeProfile(id: String) async throws -> LeaveSubjectProfile

    /// `GET /site-supervisor/get`: a site supervisor's week offs, join date and policy.
    func siteSupervisorProfile(id: String) async throws -> LeaveSubjectProfile

    /// `GET /site-supervisor/list`: every active site supervisor, for applying on behalf.
    func siteSupervisors() async throws -> [SiteSupervisorOption]

    /// `GET /scheduling/assigned-schedules`: an employee's active schedules at the signed-in
    /// site supervisor's sites.
    func employeeSchedules(employeeID: String) async throws -> [LeaveScheduleWindow]
}

public struct LiveLeaveRepository: LeaveRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func leaves(_ query: LeaveListQuery, page: Int, limit: Int) async throws -> LeavePage {
        let request = APIRequest.get("/leave/leave-list", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<LeaveRecord>.self)
        return LeavePage(records: response.data.elements, total: response.total)
    }

    public func siteLeaves(_ query: LeaveListQuery, page: Int, limit: Int) async throws -> LeavePage {
        let request = APIRequest.get("/leave/get-site-leave-list", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<LeaveRecord>.self)
        return LeavePage(records: response.data.elements, total: response.total)
    }

    public func exportLeaves(_ query: LeaveListQuery, format: AttendanceExportFormat) async throws -> Data {
        let request = APIRequest.get("/leave/export", query: query.exportParameters(format: format))
        return try await client.data(for: request).body
    }

    public func leave(id: String) async throws -> LeaveRecord {
        try await client.send(.get("/leave/leave-details/\(id)"), as: LeaveRecord.self).data
    }

    public func saveLeave(_ draft: LeaveDraft) async throws {
        try await client.perform(APIRequest(.post, "/leave/apply-leave", body: .json(draft.body)))
    }

    public func decideLeave(id: String, approve: Bool, rejectionReason: String?) async throws {
        var body: [String: JSONValue] = [
            "leaveId": .string(id),
            "status": .int(approve ? LeaveStatus.approved.rawValue : LeaveStatus.rejected.rawValue),
        ]
        if !approve, let rejectionReason {
            body["rejectionReason"] = .string(rejectionReason)
        }
        try await client.perform(APIRequest(.post, "/leave/update-leave-status", body: .json(.object(body))))
    }

    public func bulkDecideLeaves(_ decisions: [LeaveBulkDecision]) async throws {
        let body: JSONValue = .object(["leaves": .array(decisions.map(\.body))])
        try await client.perform(APIRequest(.post, "/leave/bulk-update-leave-status", body: .json(body)))
    }

    public func cancelLeave(id: String) async throws {
        try await client.perform(APIRequest(.put, "/leave/\(id)/cancel"))
    }

    public func balances(personID: String) async throws -> LeaveBalances {
        // The path's spelling is the server's.
        let request = APIRequest.get("/gaurd/\(personID)/leave-balances", query: ["isPermission": "true"])
        return try await client.send(request, as: LeaveBalances.self).data
    }

    public func leaveTypes(policyID: String, assigneeID: String?) async throws -> [LeaveTypeOption] {
        var query: QueryParameters = ["policyId": policyID]
        if let assigneeID, !assigneeID.isEmpty {
            query.set("assigneeId", assigneeID)
        }
        query.set("isPermission", "true")
        let request = APIRequest.get("/company-leave-policy/company-get-leave-types", query: query)
        return try await client.send(request, as: LossyList<LeaveTypeOption>.self).data.elements
    }

    public func holidays() async throws -> [Holiday] {
        // The Flutter form asks for one page large enough for a year of holidays.
        let request = APIRequest.get(
            "/holiday-setting/get-holiday-setting",
            query: ["page": 1, "limit": 500, "isPermission": "true"]
        )
        return try await client.send(request, as: LossyList<Holiday>.self).data.elements
    }

    public func employeeProfile(id: String) async throws -> LeaveSubjectProfile {
        let request = APIRequest.get("/gaurd/get-guard", query: ["guardId": id, "isPermission": "true"])
        return try await client.send(request, as: EmployeeLeaveProfileAnswer.self).data.profile
    }

    public func siteSupervisorProfile(id: String) async throws -> LeaveSubjectProfile {
        let request = APIRequest.get("/site-supervisor/get", query: ["siteSupervisorId": id, "isPermission": "true"])
        return try await client.send(request, as: SiteSupervisorLeaveProfileAnswer.self).data.profile
    }

    public func siteSupervisors() async throws -> [SiteSupervisorOption] {
        // Page and limit 0 ask for the whole list; the permission flag lets a staff member
        // who may add leave see the people without the site supervisor list permission.
        let request = APIRequest.get(
            "/site-supervisor/list",
            query: ["page": 0, "limit": 0, "isActive": 1, "isPermission": "true"]
        )
        return try await client.send(request, as: LossyList<SiteSupervisorOption>.self).data.elements
    }

    public func employeeSchedules(employeeID: String) async throws -> [LeaveScheduleWindow] {
        let request = APIRequest.get(
            "/scheduling/assigned-schedules",
            query: [
                "page": 1,
                "limit": 500,
                "isCancel": 1,
                "assigneeId": employeeID,
                "assigneeUserType": Workforce.employees.rawValue,
            ]
        )
        return try await client.send(request, as: LossyList<LeaveScheduleWindow>.self).data.elements
    }
}
