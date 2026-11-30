import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// Plays the server: records every request and answers with whatever the test decides.
final class StubTransport: HTTPTransport, @unchecked Sendable {
    typealias Handler = @Sendable (URLRequest) async throws -> HTTPResponse

    private let lock = NSLock()
    private var recorded: [URLRequest] = []
    private let handler: Handler

    init(_ handler: @escaping Handler) {
        self.handler = handler
    }

    var requests: [URLRequest] {
        lock.withLock { recorded }
    }

    func requests(to path: String) -> [URLRequest] {
        requests.filter { $0.url?.path.hasSuffix(path) == true }
    }

    func perform(_ request: URLRequest) async throws -> HTTPResponse {
        lock.withLock { recorded.append(request) }
        return try await handler(request)
    }
}

final class Counter: @unchecked Sendable {
    private let lock = NSLock()
    private var count = 0

    var value: Int {
        lock.withLock { count }
    }

    /// Adds one and returns the new count.
    @discardableResult
    func increment() -> Int {
        lock.withLock {
            count += 1
            return count
        }
    }

    /// Returns once the count has reached `target`, so that a stubbed server can hold an
    /// answer back until every request of a test is in, without relying on timing.
    func waitUntil(atLeast target: Int) async throws {
        var polls = 0
        while value < target {
            polls += 1
            if polls > 5_000 { throw CancellationError() }
            try await Task.sleep(nanoseconds: 1_000_000)
        }
    }
}

extension URLRequest {
    var bearer: String? {
        guard let header = value(forHTTPHeaderField: "Authorization"), header.hasPrefix("Bearer ") else { return nil }
        return String(header.dropFirst("Bearer ".count))
    }
}

/// Dummy keys only. Each direction has its own pair so that a mix-up fails a test.
enum Fixture {
    static let requestKeys = CipherKeys(key: "0123456789abcdef0123456789abcdef", iv: "abcdef9876543210")
    static let responseKeys = CipherKeys(key: "fedcba9876543210fedcba9876543210", iv: "0123456789abcdef")
    static let refreshPath = "/user/auth/refresh-token"

    static func configuration(
        language: String? = "ar",
        retryPolicy: RetryPolicy = RetryPolicy(maxConnectionRetries: 2, retriedMethods: [.get], delay: 0...0)
    ) throws -> APIConfiguration {
        APIConfiguration(
            baseURL: try #require(URL(string: "https://api.example.test/api")),
            requestKeys: requestKeys,
            responseKeys: responseKeys,
            languageCode: { language },
            timeZoneName: { "+03" },
            retryPolicy: retryPolicy
        )
    }

    static func client(
        tokens: TokenPair? = nil,
        language: String? = "ar",
        handler: @escaping StubTransport.Handler
    ) throws -> (client: APIClient, transport: StubTransport, store: InMemoryTokenStore) {
        let transport = StubTransport(handler)
        let store = InMemoryTokenStore(tokens: tokens)
        let client = try APIClient(
            configuration: try configuration(language: language),
            transport: transport,
            tokenStore: store
        )
        return (client, transport, store)
    }

    /// What the server sends for a success: the JSON encrypted with its own key pair.
    static func encrypted(_ json: String, status: Int = 200) throws -> HTTPResponse {
        let cipher = try PayloadCipher(key: responseKeys.key, iv: responseKeys.iv)
        let envelope = try cipher.encrypt(json)
        let body = try JSONEncoder().encode(envelope)
        return HTTPResponse(statusCode: status, headers: ["Content-Type": "application/json; charset=utf-8"], body: body)
    }

    static func plain(_ json: String, status: Int = 200) -> HTTPResponse {
        HTTPResponse(statusCode: status, headers: ["Content-Type": "application/json; charset=utf-8"], body: Data(json.utf8))
    }

    /// What the server does with a request body: read `value` and decrypt it with its key pair.
    static func decryptedBody(of request: URLRequest) throws -> JSONValue {
        let body = try #require(request.httpBody)
        let envelope = try JSONDecoder().decode(CipherEnvelope.self, from: body)
        let cipher = try PayloadCipher(key: requestKeys.key, iv: requestKeys.iv)
        let plaintext = try cipher.decrypt(envelope)
        return try JSONDecoder().decode(JSONValue.self, from: Data(plaintext.utf8))
    }

    static func tokenResponse(access: String, refresh: String) throws -> HTTPResponse {
        try encrypted(#"{"message":"Generatre refresh token sucessfully.","data":{"accessToken":"\#(access)","refreshToken":"\#(refresh)"}}"#)
    }

    static let expiredToken = #"{"error":"Token expired or invalidated"}"#
}

struct Record: Decodable, Sendable, Equatable {
    let id: String

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
    }
}
