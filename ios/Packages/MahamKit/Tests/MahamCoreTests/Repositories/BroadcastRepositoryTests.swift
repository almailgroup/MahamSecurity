import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LiveBroadcastRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LiveBroadcastRepository(client: client), transport)
}

private func queryItems(of request: URLRequest) -> Set<String> {
    guard let url = request.url else { return [] }
    let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
    return Set(items.map { "\($0.name)=\($0.value ?? "")" })
}

@Suite("Send notification: what is sent and read")
struct BroadcastRepositoryTests {
    @Test("the list sends the page and the trimmed search, and reads each notification")
    func list() async throws {
        let (repository, transport) = try makeRepository([
            "/api/send-notification/list": try Fixture.encrypted(
                #"""
                {"data":[{"_id":"n-1","targetType":"site","title":"Heat warning","description":"Drink water.","selectedTargets":[{"id":"v-1","name":"Omar"}],"recipients":[{"_id":"u-1","name":"Omar","email":"omar@example.com","userType":8}],"recipientCount":"1","contents":{"en":{"title":"Heat warning","description":"Drink water."},"ar":{"title":"تحذير","description":null}},"createdAt":"2026-01-19T15:30:00.000Z"},{"title":"No id"}],"meta":{"total":1,"page":1,"limit":10}}
                """#
            ),
        ])

        let page = try await repository.sentNotifications(search: "  heat ", page: 1, limit: 10)
        _ = try await repository.sentNotifications(search: "  ", page: 2, limit: 10)

        let requests = transport.requests
        #expect(queryItems(of: requests[0]) == ["page=1", "limit=10", "search=heat"])
        #expect(queryItems(of: requests[1]) == ["page=2", "limit=10"])
        #expect(page.notifications.map(\.id) == ["n-1"])
        #expect(page.total == 1)
        let notification = try #require(page.notifications.first)
        #expect(notification.target == .siteSupervisor)
        #expect(notification.selectedTargets == [BroadcastTargetName(id: "v-1", name: "Omar")])
        #expect(notification.recipients.first?.userType == 8)
        #expect(notification.recipientCount == 1)
        #expect(notification.title(languageCode: "ar") == "تحذير")
        #expect(notification.description(languageCode: "ar") == "Drink water.")
        #expect(notification.title(languageCode: "hi") == "Heat warning")
        #expect(notification.createdAt == ISO8601DateFormatter().date(from: "2026-01-19T15:30:00Z"))
    }

    @Test("the audiences come from their own lists, unpaged, the employees active only when asked")
    func audiences() async throws {
        let (repository, transport) = try makeRepository([
            "/api/send-notification/roles": try Fixture.encrypted(
                #"{"data":[{"_id":"SUPERVISOR","roleName":"Supervisor","roleCode":"SUPERVISOR"},{"_id":""}]}"#
            ),
            "/api/site/site-list": try Fixture.encrypted(#"{"data":[{"_id":"s-1","name":"Tower","email":"tower@example.com"}]}"#),
            "/api/site-supervisor/list": try Fixture.encrypted(#"{"data":[{"_id":"v-1","name":"Omar"}]}"#),
            "/api/gaurd/guard-list": try Fixture.encrypted(#"{"data":[{"_id":"e-1","name":"Ravi","email":"ravi@example.com"},{"name":"No id"}]}"#),
        ])

        let roles = try await repository.broadcastRoles()
        let sites = try await repository.broadcastSites()
        let supervisors = try await repository.broadcastSupervisors()
        let employees = try await repository.broadcastEmployees(activeOnly: true)
        _ = try await repository.broadcastEmployees(activeOnly: false)

        #expect(roles == [PolicyRole(id: "SUPERVISOR", name: "Supervisor", code: "SUPERVISOR")])
        #expect(sites == [BroadcastOption(id: "s-1", name: "Tower", email: "tower@example.com")])
        #expect(supervisors == [BroadcastOption(id: "v-1", name: "Omar")])
        #expect(employees == [BroadcastOption(id: "e-1", name: "Ravi", email: "ravi@example.com")])

        let requests = transport.requests
        #expect(requests.map(\.httpMethod) == ["GET", "GET", "GET", "GET", "GET"])
        #expect(queryItems(of: requests[1]) == ["isPermission=true", "isActive=1"])
        #expect(queryItems(of: requests[2]) == ["page=0", "limit=10"])
        #expect(queryItems(of: requests[3]) == ["isPermission=true", "isActive=1"])
        #expect(queryItems(of: requests[4]) == ["isPermission=true"])
    }

    @Test("send posts only the target's list and every language; resend posts the id")
    func writes() async throws {
        let (repository, transport) = try makeRepository([
            "/api/send-notification/send": try Fixture.encrypted(#"{"message":"Sent.","data":null}"#),
            "/api/send-notification/resend": try Fixture.encrypted(#"{"message":"Sent.","data":null}"#),
        ])
        let contents = ["en": BroadcastNotificationContent(title: "Heat warning", description: "Drink water often.")]

        try await repository.sendNotification(BroadcastNotificationDraft(
            target: .company, roleCodes: ["SUPERVISOR"], siteIDs: ["ignored"], contents: contents
        ))
        try await repository.sendNotification(BroadcastNotificationDraft(
            target: .siteSupervisor, roleCodes: ["ignored"], siteIDs: ["v-1"], contents: contents
        ))
        try await repository.sendNotification(BroadcastNotificationDraft(
            target: .employee, employeeIDs: ["e-1"], contents: contents
        ))
        try await repository.resendNotification(id: "n-1")

        let sent = transport.requests
        #expect(sent.map(\.httpMethod) == ["POST", "POST", "POST", "POST"])
        let content: JSONValue = ["en": ["title": "Heat warning", "description": "Drink water often."]]
        #expect(try Fixture.decryptedBody(of: sent[0]) == ["targetType": "company", "roleIds": ["SUPERVISOR"], "contents": content])
        #expect(try Fixture.decryptedBody(of: sent[1]) == ["targetType": "site_supervisor", "siteIds": ["v-1"], "contents": content])
        #expect(try Fixture.decryptedBody(of: sent[2]) == ["targetType": "guard", "guardIds": ["e-1"], "contents": content])
        #expect(try Fixture.decryptedBody(of: sent[3]) == ["notificationId": "n-1"])
    }

    @Test("a stored target reads the server's names, the old site as supervisors")
    func targets() {
        #expect(BroadcastTarget(serverValue: "site_management") == .siteManagement)
        #expect(BroadcastTarget(serverValue: "site") == .siteSupervisor)
        #expect(BroadcastTarget(serverValue: "guard") == .employee)
        #expect(BroadcastTarget(serverValue: "admin") == nil)
        #expect(BroadcastTarget(serverValue: nil) == nil)
        #expect(BroadcastTarget.siteSupervisor.sendsSiteIDs && !BroadcastTarget.employee.sendsSiteIDs)
    }
}
