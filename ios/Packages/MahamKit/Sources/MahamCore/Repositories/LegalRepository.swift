import Foundation

/// The legal pages of the user's company.
public protocol LegalRepository: Sendable {
    /// `GET /cms/get-cms?type=&lang=`: one page in one language (`en`, `ar`, `hi`, `ur`). A
    /// page that was never written comes back without a description. A Company role needs
    /// the `company_cms_page_view` permission (406).
    func document(_ type: LegalDocumentType, languageCode: String) async throws -> LegalDocument

    /// `GET /cms/get-cms?type=`: one page in every language, for the editor.
    func translations(_ type: LegalDocumentType) async throws -> LegalDocumentTranslations

    /// `POST /cms/add-cms`: replaces the page in all four languages at once
    /// (`descriptions.en`, `.ar`, `.hi`, `.ur`, each HTML with something to read and at most
    /// 5,000 characters of text). For the owner, and a Company role with
    /// `company_cms_page_view` and `company_cms_update` (406 otherwise).
    func save(_ type: LegalDocumentType, descriptions: [String: String]) async throws
}

public struct LiveLegalRepository: LegalRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func document(_ type: LegalDocumentType, languageCode: String) async throws -> LegalDocument {
        let request = APIRequest.get("/cms/get-cms", query: ["type": type.rawValue, "lang": languageCode])
        return try await client.send(request, as: LegalDocument.self).data
    }

    public func translations(_ type: LegalDocumentType) async throws -> LegalDocumentTranslations {
        let request = APIRequest.get("/cms/get-cms", query: ["type": type.rawValue])
        return try await client.send(request, as: LegalDocumentTranslations.self).data
    }

    public func save(_ type: LegalDocumentType, descriptions: [String: String]) async throws {
        let texts: [String: JSONValue] = descriptions.mapValues { (html: String) in JSONValue.string(html) }
        let body: JSONValue = .object([
            "type": .int(type.rawValue),
            "descriptions": .object(texts),
        ])
        try await client.perform(APIRequest(.post, "/cms/add-cms", body: .json(body)))
    }
}
