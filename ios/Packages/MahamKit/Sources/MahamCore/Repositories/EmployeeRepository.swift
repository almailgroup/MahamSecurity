import Foundation

/// The company's employees (guard accounts) and employee types, and what their form
/// chooses from. The server spells the employee paths `/gaurd`.
public protocol EmployeeRepository: Sendable {
    /// `GET /gaurd/guard-list?isPermission=true`: one page of employees.
    func employees(_ query: EmployeeQuery, page: Int, limit: Int) async throws -> EmployeePage

    /// `GET /gaurd/get-guard`: one employee's whole record. A Company role needs
    /// `employee_view`.
    func employee(id: String) async throws -> Employee

    /// `POST /gaurd/add-guard`. Refused when the company's package has no room left.
    func createEmployee(_ draft: EmployeeDraft) async throws

    /// `PUT /gaurd/update-guard`. A changed email address or number signs the employee out.
    func updateEmployee(id: String, _ draft: EmployeeDraft) async throws

    /// `DELETE /gaurd/delete-guard`.
    func deleteEmployee(id: String) async throws

    /// `PATCH /gaurd/guard-status`: the server switches the employee on or off.
    func toggleEmployeeStatus(id: String) async throws

    /// `POST /gaurd/send-manual-notification`: tells the employee which documents have
    /// expired or expire soon.
    func sendDocumentNotification(employeeID: String) async throws

    /// `GET /gaurd/get-guard-types?isPermission=true`: one page of employee types.
    func employeeTypes(_ query: EmployeeTypeQuery, page: Int, limit: Int) async throws -> EmployeeTypePage

    /// Every employee type that matches, without paging (page and limit 0).
    func allEmployeeTypes(activeStatus: Int?) async throws -> [EmployeeType]

    /// `POST /gaurd/add-guard-type`.
    func createEmployeeType(title: String) async throws

    /// `PUT /gaurd/update-guard-type`.
    func updateEmployeeType(_ type: EmployeeType, title: String) async throws

    /// `DELETE /gaurd/delete-guard-type`, with the id in the body. Refused while an active
    /// employee has the type.
    func deleteEmployeeType(id: String) async throws

    /// `PATCH /gaurd/active-guard-types`: the server switches the type on or off. Refused
    /// while an active employee has the type.
    func toggleEmployeeTypeStatus(id: String) async throws

    /// `GET /site/site-list?isPermission=true` without paging, with each site's status.
    func sites() async throws -> [EmployeeSiteOption]

    /// `GET /company-leave-policy/company-get-leave-policies` without paging.
    func leavePolicies() async throws -> [LeavePolicyOption]

    /// `GET /countries/list-states`.
    func states(countryID: String) async throws -> [PlaceOption]

    /// `GET /countries/list-cities`.
    func cities(stateID: String) async throws -> [PlaceOption]

    /// `GET /setting/v2/get-setting`: what a new employee's form starts with. A Company
    /// role needs `common_setting_view`.
    func formDefaults() async throws -> EmployeeFormDefaults

    /// `GET /setting/selfie-reminder`. With `skipsPermission` the server leaves out the
    /// role's permission check, as the Flutter list asks it to.
    func selfieReminderSettings(skipsPermission: Bool) async throws -> SelfieReminderSettings

    /// `GET /gaurd/{id}/leave-policy/can-change`.
    func leavePolicyChangeCheck(employeeID: String) async throws -> LeavePolicyChangeCheck

    /// `PUT /gaurd/{id}/leave-policy/change`: what a change would do. Nothing changes yet.
    func previewLeavePolicyChange(employeeID: String, policyID: String) async throws -> LeavePolicyChangePreview

    /// `POST /gaurd/{id}/leave-policy/confirm`: moves the employee to the policy with the
    /// days given.
    func confirmLeavePolicyChange(employeeID: String, policyID: String, overrides: [LeaveBalanceOverride]) async throws
}

public struct LiveEmployeeRepository: EmployeeRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func employees(_ query: EmployeeQuery, page: Int, limit: Int) async throws -> EmployeePage {
        let request = APIRequest.get("/gaurd/guard-list", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<Employee>.self)
        return EmployeePage(employees: response.data.elements, total: response.total)
    }

    public func employee(id: String) async throws -> Employee {
        try await client.send(.get("/gaurd/get-guard", query: ["guardId": id]), as: Employee.self).data
    }

    public func createEmployee(_ draft: EmployeeDraft) async throws {
        try await client.perform(APIRequest(.post, "/gaurd/add-guard", body: .json(draft.body(employeeID: nil))))
    }

    public func updateEmployee(id: String, _ draft: EmployeeDraft) async throws {
        try await client.perform(APIRequest(.put, "/gaurd/update-guard", body: .json(draft.body(employeeID: id))))
    }

    public func deleteEmployee(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/gaurd/delete-guard", query: ["guardId": id]))
    }

    public func toggleEmployeeStatus(id: String) async throws {
        try await client.perform(APIRequest(.patch, "/gaurd/guard-status", query: ["guardId": id]))
    }

    public func sendDocumentNotification(employeeID: String) async throws {
        let body: JSONValue = ["guardId": .string(employeeID)]
        try await client.perform(APIRequest(.post, "/gaurd/send-manual-notification", body: .json(body)))
    }

    public func employeeTypes(_ query: EmployeeTypeQuery, page: Int, limit: Int) async throws -> EmployeeTypePage {
        let request = APIRequest.get("/gaurd/get-guard-types", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<EmployeeType>.self)
        return EmployeeTypePage(types: response.data.elements, total: response.total)
    }

    public func allEmployeeTypes(activeStatus: Int?) async throws -> [EmployeeType] {
        try await employeeTypes(EmployeeTypeQuery(activeStatus: activeStatus), page: 0, limit: 0).types
    }

    public func createEmployeeType(title: String) async throws {
        try await client.perform(APIRequest(.post, "/gaurd/add-guard-type", body: .json(["title": .string(title)])))
    }

    public func updateEmployeeType(_ type: EmployeeType, title: String) async throws {
        var body: [String: JSONValue] = ["_id": .string(type.id), "title": .string(title)]
        if let isActive = type.isActive {
            body["isActive"] = .int(isActive)
        }
        try await client.perform(APIRequest(.put, "/gaurd/update-guard-type", body: .json(.object(body))))
    }

    public func deleteEmployeeType(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/gaurd/delete-guard-type", body: .json(["_id": .string(id)])))
    }

    public func toggleEmployeeTypeStatus(id: String) async throws {
        try await client.perform(APIRequest(.patch, "/gaurd/active-guard-types", query: ["guardTypeId": id]))
    }

    public func sites() async throws -> [EmployeeSiteOption] {
        let request = APIRequest.get("/site/site-list", query: ["isPermission": true])
        return try await client.send(request, as: LossyList<EmployeeSiteOption>.self).data.elements
    }

    public func leavePolicies() async throws -> [LeavePolicyOption] {
        let request = APIRequest.get("/company-leave-policy/company-get-leave-policies")
        return try await client.send(request, as: LossyList<LeavePolicyOption>.self).data.elements
    }

    public func states(countryID: String) async throws -> [PlaceOption] {
        // The server reads these two queries in snake case.
        let request = APIRequest.get("/countries/list-states", query: ["country_id": countryID])
        return try await client.send(request, as: LossyList<PlaceOption>.self).data.elements
    }

    public func cities(stateID: String) async throws -> [PlaceOption] {
        let request = APIRequest.get("/countries/list-cities", query: ["state_id": stateID])
        return try await client.send(request, as: LossyList<PlaceOption>.self).data.elements
    }

    public func formDefaults() async throws -> EmployeeFormDefaults {
        try await client.send(.get("/setting/v2/get-setting"), as: EmployeeFormDefaults.self).data
    }

    public func selfieReminderSettings(skipsPermission: Bool) async throws -> SelfieReminderSettings {
        var query: QueryParameters = [:]
        if skipsPermission {
            query.set("isPermission", "true")
        }
        return try await client.send(.get("/setting/selfie-reminder", query: query), as: SelfieReminderSettings.self).data
    }

    public func leavePolicyChangeCheck(employeeID: String) async throws -> LeavePolicyChangeCheck {
        try await client.send(.get("/gaurd/\(employeeID)/leave-policy/can-change"), as: LeavePolicyChangeCheck.self).data
    }

    public func previewLeavePolicyChange(employeeID: String, policyID: String) async throws -> LeavePolicyChangePreview {
        let request = APIRequest(.put, "/gaurd/\(employeeID)/leave-policy/change", body: .json(["newPolicyId": .string(policyID)]))
        return try await client.send(request, as: LeavePolicyChangePreview.self).data
    }

    public func confirmLeavePolicyChange(employeeID: String, policyID: String, overrides: [LeaveBalanceOverride]) async throws {
        let body: JSONValue = [
            "newPolicyId": .string(policyID),
            "leaveBalanceOverrides": .array(overrides.map(\.json)),
        ]
        try await client.perform(APIRequest(.post, "/gaurd/\(employeeID)/leave-policy/confirm", body: .json(body)))
    }
}

/// Setting the password of another account of the company: an employee, a site, a site
/// supervisor or a staff member. The caller must have two-factor authentication on and
/// confirm a code with `UserRepository.verifyTwoFactorCode` first.
public protocol AccountPasswordRepository: Sendable {
    /// `POST /user/auth/reset-user-password`. HTTP 403 when the caller has no two-factor
    /// authentication, the account is inactive, or the role lacks the permission for the
    /// account's type.
    func resetPassword(userID: String, newPassword: String, confirmation: String) async throws
}

public struct LiveAccountPasswordRepository: AccountPasswordRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func resetPassword(userID: String, newPassword: String, confirmation: String) async throws {
        let body: JSONValue = [
            "userId": .string(userID),
            "newPassword": .string(newPassword),
            "confirmPassword": .string(confirmation),
        ]
        try await client.perform(APIRequest(.post, "/user/auth/reset-user-password", body: .json(body)))
    }
}
