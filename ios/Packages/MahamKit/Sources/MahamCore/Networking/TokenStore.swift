import Foundation

/// The access token and the refresh token of one session. Both are opaque strings.
public struct TokenPair: Sendable, Equatable, CustomStringConvertible, CustomDebugStringConvertible {
    public let accessToken: String
    public let refreshToken: String

    public init(accessToken: String, refreshToken: String) {
        self.accessToken = accessToken
        self.refreshToken = refreshToken
    }

    // Tokens must never reach a log through string interpolation.
    public var description: String { "TokenPair(redacted)" }
    public var debugDescription: String { description }
}

/// Where the session tokens live. The app supplies a Keychain implementation.
/// "Signed in" means a pair is stored.
public protocol TokenStore: Sendable {
    func tokens() async -> TokenPair?
    func save(_ tokens: TokenPair) async
    func clear() async
}

public actor InMemoryTokenStore: TokenStore {
    private var stored: TokenPair?

    public init(tokens: TokenPair? = nil) {
        self.stored = tokens
    }

    public func tokens() -> TokenPair? { stored }

    public func save(_ tokens: TokenPair) { stored = tokens }

    public func clear() { stored = nil }
}
