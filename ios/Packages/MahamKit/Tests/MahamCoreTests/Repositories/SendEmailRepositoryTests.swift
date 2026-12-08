import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private func makeRepository(_ routes: [String: HTTPResponse]) throws -> (LiveSendEmailRepository, StubTransport) {
    let (client, transport, _) = try Fixture.client(
        tokens: RepositoryFixture.tokens,
        handler: RepositoryFixture.server(routes)
    )
    return (LiveSendEmailRepository(client: client), transport)
}

private func queryItems(of request: URLRequest) -> Set<String> {
    guard let url = request.url else { return [] }
    let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
    return Set(items.map { "\($0.name)=\($0.value ?? "")" })
}

@Suite("Send email: what is sent and read")
struct SendEmailRepositoryTests {
    @Test("the list sends the page, the trimmed search and the filters, and reads each email")
    func list() async throws {
        let (repository, transport) = try makeRepository([
            "/api/send-email/list": try Fixture.encrypted(
                #"""
                {"data":[{"_id":"m-1","targetType":"site","subject":"Heat warning","description":"<p>Drink water.</p>","selectedTargets":[{"id":"v-1","name":"Omar"}],"recipients":[{"_id":"u-1","name":"Omar","email":"omar@example.com","userType":8}],"recipientCount":"1","contents":{"en":{"subject":"Heat warning","description":"<p>Drink water.</p>"},"ar":{"subject":"تحذير","description":null}},"attachments":[{"path":"send-email/a.pdf","fileName":"a.pdf","mimeType":"application/pdf","size":120},{"fileUrl":"send-email/b.png","name":"b.png","type":"image/png","fileSize":"30"}],"createdAt":"2026-01-19T15:30:00.000Z"},{"subject":"No id"}],"meta":{"total":1,"page":1,"limit":10}}
                """#
            ),
        ])

        let page = try await repository.sentEmails(SentEmailQuery(search: "  heat ", target: .siteSupervisor, fromDate: "2026-01-01", toDate: "2026-01-31"), page: 1, limit: 10)
        _ = try await repository.sentEmails(SentEmailQuery(search: "  "), page: 2, limit: 10)

        let requests = transport.requests
        #expect(queryItems(of: requests[0]) == [
            "page=1", "limit=10", "search=heat", "targetType=site_supervisor", "fromDate=2026-01-01", "toDate=2026-01-31",
        ])
        #expect(queryItems(of: requests[1]) == ["page=2", "limit=10"])
        #expect(page.emails.map(\.id) == ["m-1"])
        #expect(page.total == 1)
        let email = try #require(page.emails.first)
        #expect(email.target == .siteSupervisor)
        #expect(email.selectedTargets == [BroadcastTargetName(id: "v-1", name: "Omar")])
        #expect(email.recipientCount == 1)
        #expect(email.subject(languageCode: "ar") == "تحذير")
        #expect(email.description(languageCode: "ar") == "<p>Drink water.</p>")
        #expect(email.subject(languageCode: "hi") == "Heat warning")
        #expect(email.attachments == [
            SentEmailAttachment(path: "send-email/a.pdf", fileName: "a.pdf", mimeType: "application/pdf", size: 120),
            SentEmailAttachment(path: "send-email/b.png", fileName: "b.png", mimeType: "image/png", size: 30),
        ])
        #expect(email.createdAt == ISO8601DateFormatter().date(from: "2026-01-19T15:30:00Z"))
    }

    @Test("an older audience name reads as the Flutter list shows it")
    func targets() {
        #expect(SentEmail(id: "m", targetType: "employee").target == .employee)
        #expect(SentEmail(id: "m", targetType: "guard").target == .employee)
        #expect(SentEmail(id: "m", targetType: "site").target == .siteSupervisor)
        #expect(SentEmail(id: "m", targetType: "site_management").target == .siteManagement)
        #expect(SentEmail(id: "m", targetType: nil).target == nil)
    }

    @Test("send posts only the target's list, every language and the files")
    func send() async throws {
        let (repository, transport) = try makeRepository([
            "/api/send-email/send": try Fixture.encrypted(#"{"message":"Sent.","data":null}"#),
        ])
        let contents = ["en": SentEmailContent(subject: "Heat warning", description: "<p>Drink water often.</p>")]
        let file = SendEmailAttachmentDraft(path: "send-email/a.pdf", fileName: "a.pdf", mimeType: "application/pdf", size: 120)

        try await repository.sendEmail(SendEmailDraft(
            target: .company, roleCodes: ["SUPERVISOR"], siteIDs: ["ignored"], contents: contents, attachments: [file]
        ))
        try await repository.sendEmail(SendEmailDraft(target: .siteManagement, siteIDs: ["s-1"], contents: contents))
        try await repository.sendEmail(SendEmailDraft(target: .employee, employeeIDs: ["e-1"], contents: contents))

        let sent = transport.requests
        #expect(sent.map(\.httpMethod) == ["POST", "POST", "POST"])
        let content: JSONValue = ["en": ["subject": "Heat warning", "description": "<p>Drink water often.</p>"]]
        #expect(try Fixture.decryptedBody(of: sent[0]) == [
            "targetType": "company",
            "roleIds": ["SUPERVISOR"],
            "contents": content,
            "attachments": [["path": "send-email/a.pdf", "fileName": "a.pdf", "mimeType": "application/pdf", "size": 120]],
        ])
        #expect(try Fixture.decryptedBody(of: sent[1]) == ["targetType": "site_management", "siteIds": ["s-1"], "contents": content, "attachments": []])
        #expect(try Fixture.decryptedBody(of: sent[2]) == ["targetType": "guard", "guardIds": ["e-1"], "contents": content, "attachments": []])
    }
}
