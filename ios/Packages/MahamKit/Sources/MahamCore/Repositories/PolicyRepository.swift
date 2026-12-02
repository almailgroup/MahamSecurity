import Foundation

/// The company's policies: the ones it writes and the ones written for the signed-in user.
public protocol PolicyRepository: Sendable {
    /// `GET /policies/get-policies`: one page, newest first.
    func policies(_ query: PolicyListQuery, page: Int, limit: Int) async throws -> PolicyPage

    /// `GET /policy-templates/get-policies`: the platform's templates a policy can be made
    /// from (the first fifty, as in the Flutter app).
    func policyTemplates() async throws -> [PolicyTemplate]

    /// `GET /role/role-templates`: the roles a policy for the company's staff can name.
    func policyRoles() async throws -> [PolicyRole]

    /// `POST /policies/add-update-policy`: creates the policy, or updates it when the draft
    /// has an id.
    func savePolicy(_ draft: PolicyDraft) async throws

    /// `DELETE /policies/delete-policy`.
    func deletePolicy(id: String) async throws

    /// `PATCH /policies/policy-status`: an active policy becomes inactive and the other way
    /// round.
    func togglePolicyStatus(id: String) async throws
}

public struct LivePolicyRepository: PolicyRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func policies(_ query: PolicyListQuery, page: Int, limit: Int) async throws -> PolicyPage {
        let request = APIRequest.get("/policies/get-policies", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<Policy>.self)
        let policies = await withTemplateTitles(response.data.elements)
        return PolicyPage(policies: policies, total: response.total)
    }

    /// The server sends a policy's template with its title. Where it sent the id alone, the
    /// title is looked up among the templates, as the Flutter repository does; when that
    /// lookup fails the policies are shown without it.
    private func withTemplateTitles(_ policies: [Policy]) async -> [Policy] {
        let needsTitles = policies.contains { policy in
            guard let template = policy.template else { return false }
            return template.id != nil && template.title.isEmpty
        }
        guard needsTitles, let templates = try? await policyTemplates() else { return policies }
        return policies.map { policy in
            guard let template = policy.template, template.title.isEmpty, let id = template.id,
                  let found = templates.first(where: { $0.id == id })
            else { return policy }
            var named = policy
            named.template = found
            return named
        }
    }

    public func policyTemplates() async throws -> [PolicyTemplate] {
        let request = APIRequest.get(
            "/policy-templates/get-policies",
            query: ["page": 1, "limit": 50, "status": "all", "type": "template", "userType": "all"]
        )
        return try await client.send(request, as: LossyList<PolicyTemplate>.self).data.elements
    }

    public func policyRoles() async throws -> [PolicyRole] {
        let roles = try await client.send(.get("/role/role-templates"), as: LossyList<PolicyRole>.self).data.elements
        return roles.filter { !$0.id.isEmpty }
    }

    public func savePolicy(_ draft: PolicyDraft) async throws {
        try await client.perform(APIRequest(.post, "/policies/add-update-policy", body: .json(draft.body)))
    }

    public func deletePolicy(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/policies/delete-policy", query: ["policyId": id]))
    }

    public func togglePolicyStatus(id: String) async throws {
        try await client.perform(APIRequest(.patch, "/policies/policy-status", query: ["policyId": id]))
    }
}
