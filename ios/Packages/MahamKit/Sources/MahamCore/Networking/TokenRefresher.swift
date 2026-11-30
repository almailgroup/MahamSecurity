import Foundation

/// Runs the token refresh, one at a time. Every request that was refused with 401 while a
/// refresh is running waits for that same refresh: the refresh token is single-use, so a
/// second call with it would be refused and would end the session.
actor TokenRefresher {
    static let refreshPath = "/user/auth/refresh-token"

    private let executor: RequestExecutor
    private let reader: ResponseReader
    private let tokenStore: any TokenStore
    private let events: SessionEvents
    private var inFlight: Task<String, any Error>?

    init(executor: RequestExecutor, reader: ResponseReader, tokenStore: any TokenStore, events: SessionEvents) {
        self.executor = executor
        self.reader = reader
        self.tokenStore = tokenStore
        self.events = events
    }

    /// The access token to repeat a refused request with. `failedToken` is the one the
    /// refused request carried.
    func accessToken(replacing failedToken: String?) async throws -> String {
        if let inFlight {
            return try await inFlight.value
        }
        // Unstructured on purpose: cancelling the request that happened to start the refresh
        // must not abandon it half way, or the rotated tokens would be lost.
        let task = Task { try await self.refresh(replacing: failedToken) }
        inFlight = task
        let result = await task.result
        inFlight = nil
        return try result.get()
    }

    private nonisolated func refresh(replacing failedToken: String?) async throws -> String {
        guard let stored = await tokenStore.tokens() else {
            // The session is already gone (refused refresh or sign-out); its end was signalled then.
            throw APIError.sessionEnded
        }
        if !stored.accessToken.isEmpty, stored.accessToken != failedToken {
            // Someone else refreshed between the refused request and now.
            return stored.accessToken
        }
        guard !stored.refreshToken.isEmpty else {
            throw await endSession(.refreshTokenMissing)
        }

        let response = try await executor.execute(.get(Self.refreshPath), bearer: stored.refreshToken)
        switch response.statusCode {
        case 200..<300:
            guard let payload = try? reader.decode(RefreshPayload.self, from: response).data,
                  !payload.accessToken.isEmpty, !payload.refreshToken.isEmpty else {
                throw await endSession(.refreshResponseUnreadable)
            }
            // A sign-out or a new sign-in may have happened while the call was running.
            // Its tokens win; writing ours would bring a finished session back.
            guard let current = await tokenStore.tokens() else {
                throw APIError.sessionEnded
            }
            guard current == stored else {
                return current.accessToken
            }
            await tokenStore.save(TokenPair(accessToken: payload.accessToken, refreshToken: payload.refreshToken))
            return payload.accessToken
        case 401, 404, 409:
            throw await endSession(.refreshRejected(status: response.statusCode))
        default:
            // A server fault says nothing about the session, so the tokens are kept.
            throw APIError.http(reader.failure(from: response))
        }
    }

    private nonisolated func endSession(_ reason: SessionEndReason) async -> APIError {
        await tokenStore.clear()
        events.emit(.ended(reason))
        return .sessionEnded
    }
}

private struct RefreshPayload: Decodable, Sendable {
    let accessToken: String
    let refreshToken: String
}
