import Foundation

/// The company's leave policies under the profile menu. A Company role reads them with
/// `leave_policy_list` and changes them with `leave_policy_list` and `leave_policy_upsert`.
public protocol CompanyLeavePolicyRepository: Sendable {
    /// `GET /company-leave-policy/company-get-leave-policies`, newest first.
    func policies(_ query: CompanyLeavePolicyQuery, page: Int, limit: Int) async throws -> CompanyLeavePolicyPage

    /// `GET /company-leave-policy/company-get-leave-types`: every type of a policy.
    func leaveTypes(policyID: String) async throws -> [CompanyLeaveType]

    /// `GET /company-leave-policy/company-check-leave-year-type`: whether a policy of that
    /// year may be added for that audience. A refusal of the question (400) counts as
    /// yes and any other failure as no, as in the Flutter app.
    func canAddPolicy(yearType: LeaveYearType, audience: LeavePolicyAudience) async -> Bool

    /// `POST /company-leave-policy/company-add-leave-policy`.
    func addPolicy(_ draft: CompanyLeavePolicyDraft) async throws

    /// `POST /company-leave-policy/company-add-leave-type?policyId=`.
    func addLeaveType(_ draft: CompanyLeaveTypeDraft, policyID: String) async throws

    /// `PUT /company-leave-policy/company-update-leave-type?leaveTypeId=`.
    func updateLeaveType(_ draft: CompanyLeaveTypeDraft, id: String) async throws

    /// `PATCH /company-leave-policy/company-update-leave-type-status?leaveTypeId=`: turns
    /// a type on or off.
    func toggleLeaveTypeStatus(id: String) async throws
}

public struct LiveCompanyLeavePolicyRepository: CompanyLeavePolicyRepository {
    private static let base = "/company-leave-policy"

    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func policies(_ query: CompanyLeavePolicyQuery, page: Int, limit: Int) async throws -> CompanyLeavePolicyPage {
        var parameters: QueryParameters = ["page": String(page), "limit": String(limit)]
        let search = query.search?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        if !search.isEmpty {
            parameters.set("search", search)
        }
        if let yearType = query.yearType {
            parameters.set("leaveYearType", String(yearType.rawValue))
        }
        let request = APIRequest.get("\(Self.base)/company-get-leave-policies", query: parameters)
        let answer = try await client.send(request, as: LossyList<CompanyLeavePolicy>.self)
        return CompanyLeavePolicyPage(policies: answer.data.elements.filter { !$0.id.isEmpty }, total: answer.total)
    }

    public func leaveTypes(policyID: String) async throws -> [CompanyLeaveType] {
        let request = APIRequest.get("\(Self.base)/company-get-leave-types", query: ["policyId": policyID])
        return try await client.send(request, as: LossyList<CompanyLeaveType>.self).data.elements.filter { !$0.id.isEmpty }
    }

    public func canAddPolicy(yearType: LeaveYearType, audience: LeavePolicyAudience) async -> Bool {
        let request = APIRequest.get(
            "\(Self.base)/company-check-leave-year-type",
            query: ["leaveYearType": String(yearType.rawValue), "applicableFor": String(audience.rawValue)]
        )
        do {
            let answer = try await client.send(request, as: YearTypeCheck.self).data
            return !answer.exists
        } catch let error as APIError {
            return error.statusCode == 400
        } catch {
            return false
        }
    }

    public func addPolicy(_ draft: CompanyLeavePolicyDraft) async throws {
        try await client.perform(APIRequest(.post, "\(Self.base)/company-add-leave-policy", body: .json(draft.body)))
    }

    public func addLeaveType(_ draft: CompanyLeaveTypeDraft, policyID: String) async throws {
        try await client.perform(APIRequest(
            .post, "\(Self.base)/company-add-leave-type", query: ["policyId": policyID], body: .json(draft.body)
        ))
    }

    public func updateLeaveType(_ draft: CompanyLeaveTypeDraft, id: String) async throws {
        try await client.perform(APIRequest(
            .put, "\(Self.base)/company-update-leave-type", query: ["leaveTypeId": id], body: .json(draft.body)
        ))
    }

    public func toggleLeaveTypeStatus(id: String) async throws {
        try await client.perform(APIRequest(.patch, "\(Self.base)/company-update-leave-type-status", query: ["leaveTypeId": id]))
    }
}

/// The year type check's answer: `{ exists, existingApplicableFor, message }`.
private struct YearTypeCheck: Decodable, Sendable {
    let exists: Bool

    private enum CodingKeys: String, CodingKey {
        case exists
    }

    init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        exists = container.lenientBool(.exists) ?? false
    }
}
