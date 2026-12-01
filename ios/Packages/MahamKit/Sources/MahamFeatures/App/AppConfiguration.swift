import Foundation
import MahamCore

/// Why the app's build settings cannot be used. The associated value is the Info.plist key,
/// never its value.
public enum AppConfigurationError: Error, Equatable, Sendable {
    /// The key is absent, empty, or still holds an unsubstituted `$(NAME)` build setting.
    case missing(key: String)
    /// The value is not an absolute http or https address.
    case invalidURL(key: String)
}

/// The server settings of this build, read from the Info.plist keys that the xcconfig files
/// fill in: Debug builds carry the development server, Release builds production.
public struct AppConfiguration: Sendable, CustomStringConvertible, CustomDebugStringConvertible {
    public enum Key {
        public static let environment = "MahamEnvironment"
        public static let apiBaseURL = "MahamAPIBaseURL"
        public static let socketURL = "MahamSocketURL"
        public static let encryptionKey = "MahamAPIEncryptionKey"
        public static let encryptionIV = "MahamAPIEncryptionIV"
        public static let decryptionKey = "MahamAPIDecryptionKey"
        public static let decryptionIV = "MahamAPIDecryptionIV"
        public static let s3Bucket = "MahamS3Bucket"
        public static let s3Region = "MahamS3Region"
    }

    /// `development` or `production`, as written in the xcconfig file.
    public let environment: String
    public let apiBaseURL: URL
    public let socketURL: URL
    /// Encrypts what the app sends.
    public let requestKeys: CipherKeys
    /// Decrypts what the server answers.
    public let responseKeys: CipherKeys
    public let s3Bucket: String
    public let s3Region: String

    public init(
        environment: String,
        apiBaseURL: URL,
        socketURL: URL,
        requestKeys: CipherKeys,
        responseKeys: CipherKeys,
        s3Bucket: String,
        s3Region: String
    ) {
        self.environment = environment
        self.apiBaseURL = apiBaseURL
        self.socketURL = socketURL
        self.requestKeys = requestKeys
        self.responseKeys = responseKeys
        self.s3Bucket = s3Bucket
        self.s3Region = s3Region
    }

    /// Reads the settings from an Info.plist dictionary (`Bundle.main.infoDictionary`).
    public init(infoDictionary: [String: Any]) throws {
        func text(_ key: String) throws -> String {
            let value = (infoDictionary[key] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            // A setting that no xcconfig file defines reaches the plist as its own
            // placeholder or as nothing at all.
            guard !value.isEmpty, !value.hasPrefix("$(") else {
                throw AppConfigurationError.missing(key: key)
            }
            return value
        }

        func address(_ key: String) throws -> URL {
            let value = try text(key)
            guard let url = URL(string: value),
                  let scheme = url.scheme?.lowercased(), scheme == "https" || scheme == "http",
                  let host = url.host, !host.isEmpty
            else { throw AppConfigurationError.invalidURL(key: key) }
            return url
        }

        self.init(
            environment: try text(Key.environment),
            apiBaseURL: try address(Key.apiBaseURL),
            socketURL: try address(Key.socketURL),
            requestKeys: CipherKeys(key: try text(Key.encryptionKey), iv: try text(Key.encryptionIV)),
            responseKeys: CipherKeys(key: try text(Key.decryptionKey), iv: try text(Key.decryptionIV)),
            s3Bucket: try text(Key.s3Bucket),
            s3Region: try text(Key.s3Region)
        )
    }

    public var isProduction: Bool { environment.lowercased() == "production" }

    /// The HTTP layer's settings. The `lang` header is read from the stored language on
    /// every request, so a language chosen a moment ago is already sent.
    public func apiConfiguration(preferences: any PreferencesStore) -> APIConfiguration {
        APIConfiguration(
            baseURL: apiBaseURL,
            requestKeys: requestKeys,
            responseKeys: responseKeys,
            languageCode: { LanguageStore.headerValue(in: preferences) }
        )
    }

    /// The address an uploaded file (a profile picture, a document) is loaded from: the
    /// environment's bucket followed by the path the server stores. Nil when there is no
    /// file.
    public func mediaURL(forPath path: String?) -> URL? {
        guard let path = path?.trimmingCharacters(in: .whitespacesAndNewlines), !path.isEmpty else { return nil }
        return URL(string: "https://\(s3Bucket).s3.\(s3Region).amazonaws.com/\(path)")
    }

    // The keys must not reach a log through string interpolation.
    public var description: String {
        "AppConfiguration(environment: \(environment), api: \(apiBaseURL.host ?? "?"), keys: redacted)"
    }

    public var debugDescription: String { description }
}
