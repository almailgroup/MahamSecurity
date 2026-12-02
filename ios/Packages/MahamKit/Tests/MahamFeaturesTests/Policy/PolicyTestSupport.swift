import Foundation
import MahamCore
@testable import MahamFeatures

final class StubPolicyRepository: PolicyRepository, @unchecked Sendable {
    struct ListRequest: Sendable, Equatable {
        let query: PolicyListQuery
        let page: Int
        let limit: Int
    }

    enum Action: Sendable, Equatable {
        case delete(String)
        case toggle(String)
    }

    let listRequests = Locked<[ListRequest]>([])
    /// Answers by page number; a page without an answer is empty.
    let listPages = Locked<[Int: Result<PolicyPage, APIError>]>([:])
    let templatesOutcome = Locked<Result<[PolicyTemplate], APIError>>(.success(PolicySample.templates))
    let rolesOutcome = Locked<Result<[PolicyRole], APIError>>(.success(PolicySample.roles))
    let roleCalls = Locked(0)
    let saved = Locked<[PolicyDraft]>([])
    let saveOutcome = Locked<Result<Void, APIError>>(.success(()))
    let actions = Locked<[Action]>([])
    let actionOutcome = Locked<Result<Void, APIError>>(.success(()))

    func policies(_ query: PolicyListQuery, page: Int, limit: Int) async throws -> PolicyPage {
        listRequests.update { $0.append(ListRequest(query: query, page: page, limit: limit)) }
        return try listPages.get()[page]?.get() ?? PolicyPage()
    }

    func policyTemplates() async throws -> [PolicyTemplate] {
        try templatesOutcome.get().get()
    }

    func policyRoles() async throws -> [PolicyRole] {
        roleCalls.update { $0 += 1 }
        return try rolesOutcome.get().get()
    }

    func savePolicy(_ draft: PolicyDraft) async throws {
        saved.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func deletePolicy(id: String) async throws {
        actions.update { $0.append(.delete(id)) }
        try actionOutcome.get().get()
    }

    func togglePolicyStatus(id: String) async throws {
        actions.update { $0.append(.toggle(id)) }
        try actionOutcome.get().get()
    }
}

enum PolicySample {
    static let templates = [
        PolicyTemplate(id: "t-1", title: LocalizedText(["en": "Dress code", "ar": "اللباس"])),
        PolicyTemplate(
            id: "t-2",
            title: LocalizedText(["en": "Leave"]),
            details: LocalizedText(["en": "<p>Ask <strong>two</strong> weeks ahead.</p>"]),
            targetType: 8,
            roleCodes: ["HR"]
        ),
    ]

    static let roles = [
        PolicyRole(id: "r-1", name: "Supervisor", code: "SUPERVISOR"),
        PolicyRole(id: "r-2", name: "Human resources", code: "HR"),
        PolicyRole(id: "r-3", name: "Driver", code: nil),
    ]

    static func policy(
        _ id: String? = "p-1",
        status: Int = 1,
        targetType: Int? = 5,
        roleCodes: [String] = [],
        template: PolicyTemplate? = nil
    ) -> Policy {
        Policy(
            id: id,
            title: LocalizedText(["en": "Uniform rules", "ar": "قواعد الزي", "hi": "वर्दी नियम", "ur": "یونیفارم"]),
            details: LocalizedText([
                "en": "<p>Wear the <strong>full</strong> uniform at all times.</p>",
                "ar": "<p>ارتدِ الزي الكامل في جميع الأوقات.</p>",
                "hi": "",
                "ur": "<p>ہر وقت مکمل یونیفارم پہنیں۔</p>",
            ]),
            targetType: targetType,
            roleCodes: roleCodes,
            status: status,
            template: template,
            documents: [
                PolicyDocument(id: "d-1", name: "rules.pdf", fileURL: "policy/rules.pdf"),
                PolicyDocument(fileURL: "https://cdn.example.com/files/map.png?v=2"),
            ],
            createdAt: HomeSample.date("2023-11-14T06:30:00Z")
        )
    }

    static func page(_ policies: [Policy], total: Int? = nil) -> Result<PolicyPage, APIError> {
        .success(PolicyPage(policies: policies, total: total ?? policies.count))
    }
}

/// A signed-in session with the policy screens' models and what they talk to.
@MainActor
struct PolicyHarness {
    let menu: MenuHarness
    let policies = StubPolicyRepository()
    let changes = PolicyChangeLog()
    let time = TestTime()

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: HomeSample.user(accountType), permissions: PermissionSet(permissions))
    }

    var session: SessionStore { menu.session }
    var pushed: [Route] { menu.pushed }

    func myPolicies() -> MyPolicyModel {
        MyPolicyModel(session: session, policies: policies, configuration: nil, timekeeper: time.running)
    }

    func companyPolicies() -> CompanyPolicyModel {
        CompanyPolicyModel(
            session: session,
            navigation: menu.navigation,
            messages: menu.messages,
            policies: policies,
            changes: changes,
            configuration: nil,
            timekeeper: time.running
        )
    }

    func form(_ policy: Policy? = nil) -> PolicyFormModel {
        PolicyFormModel(
            policy: policy,
            session: session,
            navigation: menu.navigation,
            messages: menu.messages,
            policies: policies,
            changes: changes
        )
    }
}

enum AppConfigurationSample {
    // Dummy values of the real lengths; never the real keys.
    static var info: [String: Any] { [
        "MahamEnvironment": "development",
        "MahamAPIBaseURL": "https://api.example.test/api/v1",
        "MahamSocketURL": "https://socket.example.test",
        "MahamAPIEncryptionKey": String(repeating: "a", count: 32),
        "MahamAPIEncryptionIV": String(repeating: "b", count: 16),
        "MahamAPIDecryptionKey": String(repeating: "c", count: 32),
        "MahamAPIDecryptionIV": String(repeating: "d", count: 16),
        "MahamS3Bucket": "example-bucket",
        "MahamS3Region": "eu-west-2",
    ] }
}
