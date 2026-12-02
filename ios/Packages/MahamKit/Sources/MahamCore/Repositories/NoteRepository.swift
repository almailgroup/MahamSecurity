import Foundation

/// Notes: the company's, a site supervisor's and an employee's.
public protocol NoteRepository: Sendable {
    /// `GET /note/get-notes`: one page, newest first.
    func notes(_ query: NoteListQuery, page: Int, limit: Int) async throws -> NotePage

    /// `POST /note/note-add-update`: creates the note, or changes it when the draft has an id.
    func saveNote(_ draft: NoteDraft) async throws

    /// `DELETE /note/delete-note`.
    func deleteNote(id: String) async throws
}

public struct LiveNoteRepository: NoteRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func notes(_ query: NoteListQuery, page: Int, limit: Int) async throws -> NotePage {
        let request = APIRequest.get("/note/get-notes", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<Note>.self)
        return NotePage(notes: response.data.elements, total: response.total)
    }

    public func saveNote(_ draft: NoteDraft) async throws {
        try await client.perform(APIRequest(.post, "/note/note-add-update", body: .json(draft.body)))
    }

    public func deleteNote(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/note/delete-note", query: ["noteId": id]))
    }
}
