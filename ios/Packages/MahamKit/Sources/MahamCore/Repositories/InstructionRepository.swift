import Foundation

/// The standing instructions of the company's sites. A Company role needs
/// `instruction_list` for every call, and the key of the action on top.
public protocol InstructionRepository: Sendable {
    /// `GET /instruction/get-instruction`: one page of instructions, newest first. The
    /// instructions of deleted sites are left out.
    func instructions(_ query: InstructionQuery, page: Int, limit: Int) async throws -> InstructionPage

    /// Every instruction of one site, without paging.
    func siteInstructions(siteID: String) async throws -> [Instruction]

    /// `POST /instruction/create-instruction`. Refused when the site already has an
    /// instruction with the same title.
    func createInstruction(_ draft: InstructionDraft) async throws

    /// `PUT /instruction/update-instruction`. The site cannot change.
    func updateInstruction(id: String, _ draft: InstructionDraft) async throws

    /// `DELETE /instruction/delete-instruction`.
    func deleteInstruction(id: String) async throws
}

public struct LiveInstructionRepository: InstructionRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func instructions(_ query: InstructionQuery, page: Int, limit: Int) async throws -> InstructionPage {
        let request = APIRequest.get("/instruction/get-instruction", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<Instruction>.self)
        return InstructionPage(instructions: response.data.elements, total: response.total)
    }

    public func siteInstructions(siteID: String) async throws -> [Instruction] {
        // Page 0 asks for the whole list: the server pages only when both numbers are set.
        let query = InstructionQuery(siteID: siteID)
        let request = APIRequest.get("/instruction/get-instruction", query: query.parameters(page: 0, limit: 0))
        return try await client.send(request, as: LossyList<Instruction>.self).data.elements
    }

    public func createInstruction(_ draft: InstructionDraft) async throws {
        let body = draft.body(instructionID: nil)
        try await client.perform(APIRequest(.post, "/instruction/create-instruction", body: .json(body)))
    }

    public func updateInstruction(id: String, _ draft: InstructionDraft) async throws {
        let body = draft.body(instructionID: id)
        try await client.perform(APIRequest(.put, "/instruction/update-instruction", body: .json(body)))
    }

    public func deleteInstruction(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/instruction/delete-instruction", query: ["instructionId": id]))
    }
}
