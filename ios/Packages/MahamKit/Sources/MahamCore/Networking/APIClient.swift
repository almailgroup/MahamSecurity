import Foundation

/// The one door to the MAHAM API.
///
/// It adds the standard headers and the access token, encrypts JSON bodies, decrypts and
/// decodes responses, turns every failure into an `APIError`, and on HTTP 401 refreshes the
/// session once and repeats the request once.
public final class APIClient: Sendable {
    public let configuration: APIConfiguration
    /// Emits when the server stops accepting the session and the tokens have been deleted.
    public let sessionEvents: SessionEvents

    private let tokenStore: any TokenStore
    private let executor: RequestExecutor
    private let reader: ResponseReader
    private let refresher: TokenRefresher

    /// Throws `PayloadCipherError.invalidKeyLength` when a configured key or IV has the wrong size.
    public init(
        configuration: APIConfiguration,
        transport: any HTTPTransport = URLSessionTransport(),
        tokenStore: any TokenStore,
        sessionEvents: SessionEvents = SessionEvents()
    ) throws {
        let executor = RequestExecutor(
            builder: try RequestBuilder(configuration: configuration),
            transport: transport,
            retryPolicy: configuration.retryPolicy
        )
        let reader = try ResponseReader(configuration: configuration)
        self.configuration = configuration
        self.sessionEvents = sessionEvents
        self.tokenStore = tokenStore
        self.executor = executor
        self.reader = reader
        self.refresher = TokenRefresher(
            executor: executor,
            reader: reader,
            tokenStore: tokenStore,
            events: sessionEvents
        )
    }

    /// Sends a request and decodes the envelope of its JSON response.
    /// Throws `APIError` only.
    public func send<Value: Decodable & Sendable>(
        _ request: APIRequest,
        as type: Value.Type = Value.self
    ) async throws -> APIResponse<Value> {
        let response = try await data(for: request)
        return try reader.decode(Value.self, from: response)
    }

    /// Sends a request whose response body the caller does not need.
    @discardableResult
    public func perform(_ request: APIRequest) async throws -> APIResponse<EmptyPayload> {
        try await send(request, as: EmptyPayload.self)
    }

    /// Sends a request and returns the successful response untouched, for bodies that are not
    /// JSON envelopes (file downloads). The headers, the 401 flow and the failure mapping are
    /// the same as for `send`. Throws `APIError` only.
    public func data(for request: APIRequest) async throws -> HTTPResponse {
        let sentToken = await storedAccessToken()
        let first = try await executor.execute(request, bearer: sentToken)
        guard first.statusCode == 401 else {
            return try success(first)
        }
        // A 401 on a call made without a session (sign-in refused because the company is
        // inactive, for example) is the server's answer, not an expired session.
        if sentToken == nil, await storedAccessToken() == nil {
            throw APIError.http(reader.failure(from: first))
        }
        let freshToken = try await refresher.accessToken(replacing: sentToken)
        // One repeat only. Some 401s are not about the token (inactive company, missing
        // role); refreshing again for them would rotate tokens forever.
        return try success(try await executor.execute(request, bearer: freshToken))
    }

    /// Sends a request with an access token that is not the stored session's: a session the
    /// app received but decided not to keep, and must still be able to revoke. The token store
    /// is neither read nor written, and a 401 is a plain failure here; there is nothing to
    /// refresh and no session to end. Throws `APIError` only.
    @discardableResult
    public func perform(
        _ request: APIRequest,
        authorizedBy accessToken: String
    ) async throws -> APIResponse<EmptyPayload> {
        let response = try success(try await executor.execute(request, bearer: accessToken))
        return try reader.decode(EmptyPayload.self, from: response)
    }

    private func success(_ response: HTTPResponse) throws -> HTTPResponse {
        guard response.isSuccess else {
            throw APIError.http(reader.failure(from: response))
        }
        return response
    }

    private func storedAccessToken() async -> String? {
        guard let token = await tokenStore.tokens()?.accessToken, !token.isEmpty else { return nil }
        return token
    }
}
