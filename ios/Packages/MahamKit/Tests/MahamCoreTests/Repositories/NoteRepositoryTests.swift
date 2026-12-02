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

@Suite("Notes: repository")
struct NoteRepositoryTests {
    @Test("a tab asks for the notes of one kind of author, with the search when there is one")
    func list() async throws {
        let body = """
        {"data":[{"_id":"note-1","title":"Gate","description":"Lock at night",
          "createdBy":{"_id":"u-1","name":"Fahad","companyName":"Acme","userType":5},"createdByType":5,
          "guardId":{"_id":"g-1","name":"Fahad"},"siteManagementId":{"_id":"s-1","name":"Tower"},
          "date":"2026-11-30T21:00:00.000Z","createdAt":"2026-12-01T06:00:00.000Z",
          "document":[{"_id":"d-1","name":"gate.jpg","fileUrl":"document/gate.jpg","fileType":"document","fileSize":12}],
          "siteName":"Tower","companyName":"Fahad","guardName":"Fahad"}],
         "meta":{"total":3,"page":1,"limit":10}}
        """
        let (client, transport) = try makeClient(["/api/note/get-notes": try Fixture.encrypted(body)])

        let page = try await LiveNoteRepository(client: client)
            .notes(NoteListQuery(authorType: .guard, search: "gate"), page: 1, limit: 10)

        #expect(try transport.onlyRequest().queryItems == ["page": "1", "limit": "10", "search": "gate", "userType": "5"])
        #expect(page.total == 3)
        let note = try #require(page.notes.first)
        #expect(note.title == "Gate")
        #expect(note.authorID == "u-1")
        #expect(note.createdBy == NotePerson(id: "u-1", name: "Fahad", userType: 5))
        #expect(note.employee?.name == "Fahad")
        #expect(note.siteName == "Tower")
        #expect(note.date == ServerDate.parse("2026-11-30T21:00:00.000Z"))
        #expect(note.documents.first?.fileURL == "document/gate.jpg")
    }

    @Test("a new note sends its fields and files without an id; a change names the note")
    func save() async throws {
        let (client, transport) = try makeClient([
            "/api/note/note-add-update": try Fixture.encrypted(#"{"message":"Note added"}"#),
        ])
        let repository = LiveNoteRepository(client: client)

        try await repository.saveNote(NoteDraft(
            title: "Gate",
            description: "Lock at night",
            date: "2026-12-02T08:00:00.000Z",
            files: [NoteFile(path: "document/a.pdf", name: "a.pdf", size: 10, type: "document", thumbnail: nil)]
        ))
        try await repository.saveNote(NoteDraft(id: "note-1", title: "Gate", description: "Locked", date: "2026-11-30T21:00:00.000Z"))

        let requests = transport.requests
        #expect(try Fixture.decryptedBody(of: requests[0]) == .object([
            "title": "Gate",
            "description": "Lock at night",
            "date": "2026-12-02T08:00:00.000Z",
            "document": [["path": "document/a.pdf", "fileUrl": "document/a.pdf", "name": "a.pdf", "size": 10, "type": "document"]],
        ]))
        #expect(try Fixture.decryptedBody(of: requests[1]) == .object([
            "noteId": "note-1",
            "title": "Gate",
            "description": "Locked",
            "date": "2026-11-30T21:00:00.000Z",
            "document": [],
        ]))
    }

    @Test("a deletion names the note in the query")
    func delete() async throws {
        let (client, transport) = try makeClient(["/api/note/delete-note": try Fixture.encrypted(#"{"message":"ok"}"#)])

        try await LiveNoteRepository(client: client).deleteNote(id: "note-9")

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "DELETE")
        #expect(request.queryItems == ["noteId": "note-9"])
    }

    @Test("a date is written as an instant in UTC with milliseconds")
    func dateText() {
        #expect(NoteDraft.dateText(Date(timeIntervalSince1970: 1_700_000_000)) == "2023-11-14T22:13:20.000Z")
    }
}
