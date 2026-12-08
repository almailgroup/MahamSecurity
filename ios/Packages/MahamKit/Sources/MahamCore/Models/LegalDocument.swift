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

/// One legal page in every language, as `GET /cms/get-cms` returns it without `lang`: an
/// object with a `{ "description": … }` per language code. A page that was never written
/// comes back as an empty object.
public struct LegalDocumentTranslations: Sendable, Equatable, Decodable {
    /// The HTML of each language that has some, by language code (`en`, `ar`, `hi`, `ur`).
    public let descriptions: [String: String]

    public init(descriptions: [String: String]) {
        self.descriptions = descriptions
    }

    /// The HTML of one language; an empty text when it was not written.
    public func description(for languageCode: String) -> String {
        descriptions[languageCode] ?? ""
    }

    public init(from decoder: any Decoder) throws {
        var found: [String: String] = [:]
        // Anything but an object (a missing `data`, for example) is a page not written yet.
        if let container = try? decoder.container(keyedBy: AnyKey.self) {
            for key in container.allKeys {
                guard let page = container.lenient(LegalDocument.self, key),
                      let description = page.description, !description.isEmpty
                else { continue }
                found[key.stringValue] = description
            }
        }
        descriptions = found
    }
}
