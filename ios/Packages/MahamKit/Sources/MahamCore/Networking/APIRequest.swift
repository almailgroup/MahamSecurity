import Foundation

/// A value that can be written into a query string: integers as decimal digits, booleans as
/// `true` or `false`, strings percent-encoded. Lists of ids are joined with commas by the caller.
public protocol QueryValue: Sendable {
    var queryText: String { get }
}

extension String: QueryValue {
    public var queryText: String { self }
}

extension Int: QueryValue {
    public var queryText: String { String(self) }
}

extension Bool: QueryValue {
    public var queryText: String { self ? "true" : "false" }
}

/// Ordered query parameters. A nil value leaves its key out, as the Flutter request models do.
public struct QueryParameters: Sendable, Equatable, ExpressibleByDictionaryLiteral {
    public struct Item: Sendable, Equatable {
        public let name: String
        public let value: String
    }

    public private(set) var items: [Item] = []

    public init() {}

    public init(dictionaryLiteral elements: (String, (any QueryValue)?)...) {
        for (name, value) in elements {
            set(name, value)
        }
    }

    public var isEmpty: Bool { items.isEmpty }

    public subscript(name: String) -> String? {
        items.first { $0.name == name }?.value
    }

    /// Sets, replaces or (with nil) removes one parameter.
    public mutating func set(_ name: String, _ value: (any QueryValue)?) {
        items.removeAll { $0.name == name }
        if let value {
            items.append(Item(name: name, value: value.queryText))
        }
    }

    public mutating func remove(_ name: String) {
        items.removeAll { $0.name == name }
    }

    /// `name=value&name=value`, or nil when there is nothing to send.
    var percentEncoded: String? {
        guard !items.isEmpty else { return nil }
        return items
            .map { Self.encode($0.name) + "=" + Self.encode($0.value) }
            .joined(separator: "&")
    }

    // Only RFC 3986 unreserved characters stay literal. In particular `+` must be escaped:
    // the server's query parser reads a literal `+` as a space, which would corrupt a search
    // for a phone number such as `+965...`.
    private static let unreserved = CharacterSet(
        charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~"
    )

    private static func encode(_ text: String) -> String {
        text.addingPercentEncoding(withAllowedCharacters: unreserved) ?? ""
    }
}

/// One call to the MAHAM API, described independently of the session it is sent in.
public struct APIRequest: Sendable, Equatable {
    public enum Body: Sendable, Equatable {
        case none
        /// A JSON object or array. Sent encrypted unless it is empty.
        case json(JSONValue)
        case multipart(MultipartFormData)

        /// The JSON body of an encodable request model.
        public static func encoding<T: Encodable>(_ value: T) throws -> Body {
            do {
                return .json(try JSONValue(encoding: value))
            } catch {
                throw APIError.invalidRequest("The request body could not be encoded as JSON.")
            }
        }
    }

    public var method: HTTPMethod
    /// The path after the base URL, exactly as the server spells it, for example `/gaurd/list`.
    public var path: String
    public var query: QueryParameters
    public var body: Body
    /// Extra headers for this call. The standard headers cannot be replaced, and `env` is
    /// never sent because it switches the payload cipher off on the server.
    public var headers: [String: String]
    /// Overrides the configured timeout, for calls that move large bodies.
    public var timeout: TimeInterval?

    public init(
        _ method: HTTPMethod,
        _ path: String,
        query: QueryParameters = [:],
        body: Body = .none,
        headers: [String: String] = [:],
        timeout: TimeInterval? = nil
    ) {
        self.method = method
        self.path = path
        self.query = query
        self.body = body
        self.headers = headers
        self.timeout = timeout
    }

    public static func get(_ path: String, query: QueryParameters = [:]) -> APIRequest {
        APIRequest(.get, path, query: query)
    }
}
