import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private extension URLRequest {
    /// The query as a dictionary. Every name is sent once.
    var queryItems: [String: String] {
        guard let url, let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems else {
            return [:]
        }
        return Dictionary(items.map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { first, _ in first })
    }
}

private func makeClient(_ routes: [String: HTTPResponse]) throws -> (APIClient, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (client, transport)
}

private let policyList = """
{"data":[
 {"_id":"p-1","title":{"en":"Uniform","hi":"वर्दी","ar":"الزي","ur":""},
  "description":{"en":"<p>Wear it</p>","hi":"","ar":"<p>البسه</p>","ur":""},
  "targetType":5,"roleCodes":[],"status":1,
  "policyTemplate":{"_id":"t-1","title":{"en":"Dress code","ar":"اللباس"}},
  "document":[{"_id":"d-1","name":"rules.pdf","fileUrl":"policy/rules.pdf","fileType":"application/pdf"}],
  "createdAt":"2026-11-30T06:30:00.000Z"},
 {"_id":"p-2","title":"Old text","description":"Line one","targetType":"3",
  "roleCodes":["Security Officer","all"],"status":2,"policyTemplate":null,"document":["https://cdn.example/a.png?x=1"]}
],"meta":{"total":12,"page":1,"limit":10}}
"""

@Suite("Policies: reading the lists")
struct PolicyListTests {
    @Test("the company's list asks for its own policies with the status and audience filters")
    func createdQuery() async throws {
        let (client, transport) = try makeClient(["/api/policies/get-policies": try Fixture.encrypted(policyList)])
        let query = PolicyListQuery(scope: .created, search: "uniform", audience: .siteSupervisor, status: 2)

        let page = try await LivePolicyRepository(client: client).policies(query, page: 2, limit: 10)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "GET")
        #expect(request.queryItems == [
            "page": "2", "limit": "10", "status": "2", "type": "created", "userType": "8",
            "visibleTo": "8", "search": "uniform",
        ])
        #expect(page.total == 12)
        #expect(page.policies.map(\.id) == ["p-1", "p-2"])
    }

    @Test("the user's own list asks for every status and audience, and no empty search")
    func assignedQuery() async throws {
        let (client, transport) = try makeClient(["/api/policies/get-policies": try Fixture.encrypted(policyList)])

        _ = try await LivePolicyRepository(client: client)
            .policies(PolicyListQuery(scope: .assigned, search: ""), page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == [
            "page": "1", "limit": "10", "status": "all", "type": "assigned", "userType": "all",
        ])
    }

    @Test("a policy reads its texts per language, its template, roles and files")
    func decoding() async throws {
        let (client, _) = try makeClient(["/api/policies/get-policies": try Fixture.encrypted(policyList)])

        let policies = try await LivePolicyRepository(client: client)
            .policies(PolicyListQuery(scope: .created), page: 1, limit: 10).policies

        let first = policies[0]
        #expect(first.title.text(for: "ar") == "الزي")
        // An empty language shows English.
        #expect(first.title.text(for: "ur") == "Uniform")
        #expect(first.details.text(for: "hi") == "<p>Wear it</p>")
        #expect(first.details.storedText(for: "hi") == "")
        #expect(first.audience == .employee)
        #expect(first.isActive)
        #expect(first.template?.id == "t-1")
        #expect(first.template?.title.text(for: "ar") == "اللباس")
        #expect(first.documents == [
            PolicyDocument(id: "d-1", name: "rules.pdf", fileURL: "policy/rules.pdf", fileType: "application/pdf"),
        ])
        #expect(first.createdAt == ServerDate.parse("2026-11-30T06:30:00.000Z"))

        let second = policies[1]
        // An older record holds one text for every language.
        #expect(second.title.text(for: "hi") == "Old text")
        #expect(second.title.storedText(for: "en") == "Old text")
        #expect(second.title.storedText(for: "ar") == nil)
        #expect(second.audience == .company)
        #expect(!second.isActive)
        #expect(second.template == nil)
        #expect(second.roleCodes == ["Security Officer", "all"])
        #expect(second.documents.first?.displayName == "a.png")
    }

    @Test("a template sent as an id alone is named from the template list")
    func templateLookup() async throws {
        let body = """
        {"data":[{"_id":"p-1","title":{"en":"Uniform"},"policyTemplate":"t-2"},
                 {"_id":"p-2","title":{"en":"Leave"},"policyTemplate":"t-9"}]}
        """
        let templates = """
        {"data":[{"_id":"t-2","title":{"en":"Dress code","hi":"पोशाक"},"policyCode":"DRESS"}]}
        """
        let (client, transport) = try makeClient([
            "/api/policies/get-policies": try Fixture.encrypted(body),
            "/api/policy-templates/get-policies": try Fixture.encrypted(templates),
        ])

        let policies = try await LivePolicyRepository(client: client)
            .policies(PolicyListQuery(scope: .assigned), page: 1, limit: 10).policies

        #expect(policies[0].template?.title.text(for: "hi") == "पोशाक")
        #expect(policies[1].template?.id == "t-9")
        #expect(policies[1].template?.title.isEmpty == true)
        #expect(transport.requests.count == 2)
    }

    @Test("templates are the first fifty; roles keep their id, code and name")
    func templatesAndRoles() async throws {
        let templates = """
        {"data":[{"_id":"t-1","title":{"en":"Dress code","ar":"اللباس","hi":"x","ur":"y"},"policyCode":"DRESS"}]}
        """
        let roles = """
        {"data":[{"_id":"r-1","roleCode":"SUPERVISOR","defaultName":"Supervisor"},
                 {"_id":"r-2","roleCode":"HR","roleName":"Human resources"},{"roleCode":"NOID"}]}
        """
        let (client, transport) = try makeClient([
            "/api/policy-templates/get-policies": try Fixture.encrypted(templates),
            "/api/role/role-templates": try Fixture.encrypted(roles),
        ])
        let repository = LivePolicyRepository(client: client)

        let foundTemplates = try await repository.policyTemplates()
        #expect(foundTemplates.map(\.id) == ["t-1"])
        #expect(foundTemplates[0].title.text(for: "ar") == "اللباس")
        #expect(transport.requests.first?.queryItems == [
            "page": "1", "limit": "50", "status": "all", "type": "template", "userType": "all",
        ])

        let foundRoles = try await repository.policyRoles()
        #expect(foundRoles == [
            PolicyRole(id: "r-1", name: "Supervisor", code: "SUPERVISOR"),
            PolicyRole(id: "r-2", name: "Human resources", code: "HR"),
        ])
    }

    @Test("older audience numbers are read as the Flutter app reads them")
    func audiences() {
        #expect(PolicyAudience(targetType: 1) == .company)
        #expect(PolicyAudience(targetType: 2) == .siteSupervisor)
        #expect(PolicyAudience(targetType: 7) == .employee)
        #expect(PolicyAudience(targetType: 6) == .siteManagement)
        #expect(PolicyAudience(targetType: 4) == nil)
        #expect(PolicyAudience(targetType: nil) == nil)
    }
}

@Suite("Policies: writing")
struct PolicyWriteTests {
    @Test("a new policy for the company's staff is sent with every language, its roles and template")
    func create() async throws {
        let (client, transport) = try makeClient([
            "/api/policies/add-update-policy": try Fixture.encrypted(#"{"message":"Policy created"}"#),
        ])
        let draft = PolicyDraft(
            titles: ["en": " Uniform ", "ar": "الزي", "hi": "", "ur": "وردی"],
            descriptions: ["en": "<p>Wear it</p>", "ar": "<p>البسه</p>", "hi": "<p>पहनें</p>", "ur": "<p>پہنیں</p>"],
            audience: .company,
            roleCodes: ["SUPERVISOR"],
            templateID: "t-1"
        )

        try await LivePolicyRepository(client: client).savePolicy(draft)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: request) == .object([
            "_id": "",
            "title": ["en": "Uniform", "hi": "Uniform", "ar": "الزي", "ur": "وردی"],
            "description": ["en": "<p>Wear it</p>", "hi": "<p>पहनें</p>", "ar": "<p>البسه</p>", "ur": "<p>پہنیں</p>"],
            "targetType": 3,
            "roleCodes": ["SUPERVISOR"],
            "policyTemplate": "t-1",
        ]))
    }

    @Test("an update names the policy, and a policy for employees sends no roles")
    func update() async throws {
        let (client, transport) = try makeClient([
            "/api/policies/add-update-policy": try Fixture.encrypted(#"{"message":"Policy updated"}"#),
        ])
        let draft = PolicyDraft(
            id: "p-1",
            titles: ["en": "Uniform", "ar": "a", "hi": "b", "ur": "c"],
            descriptions: ["en": "d", "ar": "e", "hi": "f", "ur": "g"],
            audience: .employee,
            roleCodes: ["SUPERVISOR"]
        )

        try await LivePolicyRepository(client: client).savePolicy(draft)

        let body = try Fixture.decryptedBody(of: try transport.onlyRequest())
        guard case .object(let members) = body else {
            Issue.record("The body is not an object.")
            return
        }
        #expect(members["_id"] == "p-1")
        #expect(members["targetType"] == 5)
        #expect(members["roleCodes"] == .array([]))
        #expect(members["policyTemplate"] == "")
        // The files attached on the web panel are kept by not naming any.
        #expect(members["document"] == nil)
    }

    @Test("deleting and switching a policy name it in the query")
    func deleteAndToggle() async throws {
        let (client, transport) = try makeClient([
            "/api/policies/delete-policy": try Fixture.encrypted(#"{"message":"Deleted"}"#),
            "/api/policies/policy-status": try Fixture.encrypted(#"{"message":"Deactivated"}"#),
        ])
        let repository = LivePolicyRepository(client: client)

        try await repository.deletePolicy(id: "p-1")
        try await repository.togglePolicyStatus(id: "p-2")

        let requests = transport.requests
        #expect(requests.map(\.httpMethod) == ["DELETE", "PATCH"])
        #expect(requests.map(\.queryItems) == [["policyId": "p-1"], ["policyId": "p-2"]])
    }

    @Test("a refusal reaches the caller as the server's message")
    func refusal() async throws {
        let (client, _) = try makeClient([
            "/api/policies/add-update-policy": try Fixture.encrypted(
                #"{"message":"This policy is already assigned."}"#,
                status: 400
            ),
        ])
        let draft = PolicyDraft(titles: ["en": "Uniform"], descriptions: ["en": "x"], audience: .employee)

        await #expect(throws: APIError.self) {
            try await LivePolicyRepository(client: client).savePolicy(draft)
        }
    }
}
