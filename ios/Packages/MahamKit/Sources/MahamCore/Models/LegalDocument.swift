import Foundation

/// The three legal pages a company publishes. The raw value is the server's `type`.
public enum LegalDocumentType: Int, Sendable, Hashable, CaseIterable, Identifiable {
    case privacyPolicy = 1
    case termsAndConditions = 2
    case endUserLicense = 3

    public var id: Int { rawValue }
}

/// One legal page in one language, as `GET /cms/get-cms` returns it.
public struct LegalDocument: Sendable, Equatable, Decodable {
    /// The page as HTML. Nil or empty when the company has not written it in that language.
    public let description: String?

    public init(description: String?) {
        self.description = description
    }

    private enum CodingKeys: String, CodingKey {
        case description
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        description = container.lenientString(.description)
    }
}
