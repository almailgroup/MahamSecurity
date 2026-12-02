import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private extension URLRequest {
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

private let newsList = """
{"data":[
 {"_id":"n-1","title":{"en":"Holiday","hi":"","ar":"عطلة","ur":""},
  "description":{"en":"<p>Office <strong>closed</strong></p>","hi":"","ar":"<p>مغلق</p>","ur":""},
  "targetType":3,"roleCodes":["Supervisor","all"],"status":2,
  "document":[{"_id":"d-1","name":"notice.pdf","fileUrl":"news/notice.pdf","fileType":"application/pdf","fileSize":"2048"}],
  "createdBy":{"_id":"u-1","name":"Acme Security","email":"owner@example.com"},
  "createdAt":"2026-11-30T06:30:00.000Z"},
 {"_id":"n-2","title":{"en":"Drill"},"targetType":"7","createdBy":"u-2"}
],"meta":{"total":14,"page":1,"limit":10}}
"""

@Suite("News and announcements: reading")
struct BulletinListTests {
    @Test("the company's news asks for its own items with the filters under both names")
    func createdQuery() async throws {
        let (client, transport) = try makeClient(["/api/news/get-news": try Fixture.encrypted(newsList)])
        let query = BulletinListQuery(scope: .created, search: "holiday", audience: .siteSupervisor, status: 2)

        let page = try await LiveBulletinRepository(client: client).bulletins(.news, query: query, page: 2, limit: 10)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "GET")
        #expect(request.queryItems == [
            "page": "2", "limit": "10", "type": "created", "status": "2", "userType": "8", "visibleTo": "8",
            "search": "holiday",
        ])
        #expect(page.total == 14)
        #expect(page.bulletins.map(\.id) == ["n-1", "n-2"])
    }

    @Test("the user's own announcements leave out the filters and an empty search")
    func assignedQuery() async throws {
        let (client, transport) = try makeClient([
            "/api/announcements/get-announcements": try Fixture.encrypted(#"{"data":[],"meta":{"total":0}}"#),
        ])

        _ = try await LiveBulletinRepository(client: client)
            .bulletins(.announcement, query: BulletinListQuery(scope: .assigned, search: ""), page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == ["page": "1", "limit": "10", "type": "assigned"])
    }

    @Test("an item is read with its languages, files, author and a status of active by default")
    func decoding() async throws {
        let (client, _) = try makeClient(["/api/news/get-news": try Fixture.encrypted(newsList)])

        let items = try await LiveBulletinRepository(client: client)
            .bulletins(.news, query: BulletinListQuery(scope: .assigned), page: 1, limit: 10).bulletins

        let first = items[0]
        #expect(first.title.text(for: "ar") == "عطلة")
        #expect(first.title.text(for: "hi") == "Holiday")
        #expect(first.details.storedText(for: "ar") == "<p>مغلق</p>")
        #expect(first.audience == .company)
        #expect(first.roleCodes == ["Supervisor", "all"])
        #expect(!first.isActive)
        #expect(first.documents == [
            TaskDocument(id: "d-1", name: "notice.pdf", fileURL: "news/notice.pdf", fileType: "application/pdf", fileSize: 2048),
        ])
        #expect(first.createdBy == BulletinAuthor(id: "u-1", name: "Acme Security"))
        #expect(first.createdAt == ServerDate.parse("2026-11-30T06:30:00.000Z"))

        let second = items[1]
        #expect(second.isActive)
        #expect(second.audience == .employee)
        #expect(second.createdBy == BulletinAuthor(id: "u-2"))
        #expect(second.documents.isEmpty)
    }
}

@Suite("News and announcements: writing")
struct BulletinWriteTests {
    @Test("a new item for the company's staff sends every language, its roles and files, and no id")
    func create() async throws {
        let (client, transport) = try makeClient([
            "/api/announcements/add-update-announcement": try Fixture.encrypted(#"{"message":"Created"}"#),
        ])
        let draft = BulletinDraft(
            titles: ["en": "Drill", "ar": "تمرين", "hi": "अभ्यास", "ur": "مشق"],
            descriptions: ["en": "<p>At 9</p>", "ar": "<p>9</p>", "hi": "<p>9</p>", "ur": "<p>9</p>"],
            audience: .company,
            roleCodes: ["all"],
            files: [
                BulletinFile(fileURL: "announcement/a.png", name: "a.png", fileType: "image/png", fileSize: 10, thumbnail: "announcement/thumbnail/a.webp"),
                BulletinFile(fileURL: "announcement/b.pdf"),
            ]
        )

        try await LiveBulletinRepository(client: client).saveBulletin(.announcement, draft: draft)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: request) == .object([
            "title": ["en": "Drill", "ar": "تمرين", "hi": "अभ्यास", "ur": "مشق"],
            "description": ["en": "<p>At 9</p>", "ar": "<p>9</p>", "hi": "<p>9</p>", "ur": "<p>9</p>"],
            "targetType": 3,
            "roleCodes": ["all"],
            "document": [
                [
                    "fileUrl": "announcement/a.png", "name": "a.png", "fileType": "image/png", "fileSize": 10,
                    "thumbnail": "announcement/thumbnail/a.webp",
                ],
                ["fileUrl": "announcement/b.pdf"],
            ],
        ]))
    }

    @Test("an update names the item, and an item for employees sends no roles")
    func update() async throws {
        let (client, transport) = try makeClient([
            "/api/news/add-update-news": try Fixture.encrypted(#"{"message":"Updated"}"#),
        ])
        let draft = BulletinDraft(
            id: "n-1",
            titles: ["en": "Drill"],
            descriptions: ["en": "<p>x</p>"],
            audience: .employee,
            roleCodes: ["SUPERVISOR"]
        )

        try await LiveBulletinRepository(client: client).saveBulletin(.news, draft: draft)

        #expect(try Fixture.decryptedBody(of: transport.onlyRequest()) == .object([
            "_id": "n-1",
            "title": ["en": "Drill"],
            "description": ["en": "<p>x</p>"],
            "targetType": 5,
            "document": [],
        ]))
    }

    @Test("status and deletion name the item in the query of each kind's route")
    func statusAndDelete() async throws {
        let (client, transport) = try makeClient([
            "/api/news/news-status": try Fixture.encrypted(#"{"message":"ok"}"#),
            "/api/news/delete-news": try Fixture.encrypted(#"{"message":"ok"}"#),
            "/api/announcements/announcement-status": try Fixture.encrypted(#"{"message":"ok"}"#),
            "/api/announcements/delete-announcement": try Fixture.encrypted(#"{"message":"ok"}"#),
        ])
        let repository = LiveBulletinRepository(client: client)

        try await repository.toggleBulletinStatus(.news, id: "n-1")
        try await repository.deleteBulletin(.news, id: "n-2")
        try await repository.toggleBulletinStatus(.announcement, id: "a-1")
        try await repository.deleteBulletin(.announcement, id: "a-2")

        let requests = transport.requests
        #expect(requests.map(\.httpMethod) == ["PATCH", "DELETE", "PATCH", "DELETE"])
        #expect(requests.map { $0.url?.path ?? "" } == [
            "/api/news/news-status", "/api/news/delete-news",
            "/api/announcements/announcement-status", "/api/announcements/delete-announcement",
        ])
        #expect(requests.map(\.queryItems) == [
            ["newsId": "n-1"], ["newsId": "n-2"], ["announcementId": "a-1"], ["announcementId": "a-2"],
        ])
    }

    @Test("roles come from the role templates, without the ones that have no id")
    func roles() async throws {
        let (client, _) = try makeClient([
            "/api/role/role-templates": try Fixture.encrypted(
                #"{"data":[{"_id":"r-1","roleCode":"SUPERVISOR","defaultName":"Supervisor"},{"roleCode":"NOID"}]}"#
            ),
        ])

        let roles = try await LiveBulletinRepository(client: client).bulletinRoles()

        #expect(roles == [PolicyRole(id: "r-1", name: "Supervisor", code: "SUPERVISOR")])
    }
}
