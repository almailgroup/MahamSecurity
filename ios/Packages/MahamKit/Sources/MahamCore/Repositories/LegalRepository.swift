import Foundation

/// The legal pages of the user's company.
public protocol LegalRepository: Sendable {
    /// `GET /cms/get-cms?type=&lang=`: one page in one language (`en`, `ar`, `hi`, `ur`). A
    /// page that was never written comes back without a description. A Company role needs
    /// the `company_cms_page_view` permission (406).
    func document(_ type: LegalDocumentType, languageCode: String) async throws -> LegalDocument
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
}
