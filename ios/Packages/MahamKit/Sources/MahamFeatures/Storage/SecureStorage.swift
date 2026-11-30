import Foundation
import MahamCore

/// Storage for secrets. The app supplies a Keychain implementation; nothing else may hold
/// the session tokens. Calls are synchronous and may come from any thread.
public protocol SecureStorage: Sendable {
    /// Nil when nothing is stored under the key.
    func data(forKey key: String) throws -> Data?
    func setData(_ data: Data, forKey key: String) throws
    /// Removing a key that is not stored is not an error.
    func removeData(forKey key: String) throws
}

/// Secrets that live as long as the object. For tests and previews.
public final class InMemorySecureStorage: SecureStorage, @unchecked Sendable {
    private let lock = NSLock()
    private var values: [String: Data]

    public init(values: [String: Data] = [:]) {
        self.values = values
    }

    public var keys: Set<String> {
        lock.withLock { Set(values.keys) }
    }

    public func data(forKey key: String) -> Data? {
        lock.withLock { values[key] }
    }

    public func setData(_ data: Data, forKey key: String) {
        lock.withLock { values[key] = data }
    }

    public func removeData(forKey key: String) {
        lock.withLock { _ = values.removeValue(forKey: key) }
    }
}

/// The session tokens, kept in secure storage under the Flutter app's two key names.
///
/// The pair is read from storage once and then served from memory, because the HTTP layer
/// asks for it on every request. Storage failures never reach the caller: a pair that
/// cannot be read is a signed-out device, and a pair that cannot be written still serves
/// this run of the app.
public actor SecureTokenStore: TokenStore {
    public static let accessTokenKey = "session_token"
    public static let refreshTokenKey = "refresh_session_token"

    private let storage: any SecureStorage
    private var cached: TokenPair?
    private var isLoaded = false

    public init(storage: any SecureStorage) {
        self.storage = storage
    }

    public func tokens() -> TokenPair? {
        if !isLoaded {
            cached = readPair()
            isLoaded = true
        }
        return cached
    }

    public func save(_ tokens: TokenPair) {
        cached = tokens
        isLoaded = true
        try? storage.setData(Data(tokens.accessToken.utf8), forKey: Self.accessTokenKey)
        try? storage.setData(Data(tokens.refreshToken.utf8), forKey: Self.refreshTokenKey)
    }

    public func clear() {
        cached = nil
        isLoaded = true
        try? storage.removeData(forKey: Self.accessTokenKey)
        try? storage.removeData(forKey: Self.refreshTokenKey)
    }

    /// A session needs an access token. The refresh token may be missing: the HTTP layer
    /// then ends the session at the first refused request.
    private func readPair() -> TokenPair? {
        guard let accessToken = text(forKey: Self.accessTokenKey), !accessToken.isEmpty else {
            return nil
        }
        return TokenPair(accessToken: accessToken, refreshToken: text(forKey: Self.refreshTokenKey) ?? "")
    }

    private func text(forKey key: String) -> String? {
        guard let data = try? storage.data(forKey: key) else { return nil }
        return String(data: data, encoding: .utf8)
    }
}
