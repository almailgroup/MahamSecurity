import Foundation

/// One key and IV pair of the payload cipher. Both are the configured strings; their UTF-8
/// bytes are the key (32 bytes) and the IV (16 bytes).
public struct CipherKeys: Sendable, CustomStringConvertible, CustomDebugStringConvertible {
    public let key: String
    public let iv: String

    public init(key: String, iv: String) {
        self.key = key
        self.iv = iv
    }

    // Printing a configuration must never put key material in a log.
    public var description: String { "CipherKeys(redacted)" }
    public var debugDescription: String { description }
}

/// Automatic re-sending after a connection could not be made.
///
/// The Flutter app re-sends every method; the native rule is GET only, because a write whose
/// connection dropped may already have been processed by the server.
public struct RetryPolicy: Sendable, Equatable {
    /// Extra attempts after the first one.
    public var maxConnectionRetries: Int
    public var retriedMethods: Set<HTTPMethod>
    /// Seconds to wait before each extra attempt; a random value in the range.
    public var delay: ClosedRange<TimeInterval>

    public init(maxConnectionRetries: Int, retriedMethods: Set<HTTPMethod>, delay: ClosedRange<TimeInterval>) {
        self.maxConnectionRetries = max(0, maxConnectionRetries)
        self.retriedMethods = retriedMethods
        self.delay = delay
    }

    public static let standard = RetryPolicy(maxConnectionRetries: 2, retriedMethods: [.get], delay: 0.15...0.3)
    public static let none = RetryPolicy(maxConnectionRetries: 0, retriedMethods: [], delay: 0...0)
}

/// Everything the HTTP layer needs to know about the environment it talks to.
public struct APIConfiguration: Sendable {
    /// For example `https://maham.solutions/api`. Paths are appended to it as written.
    public let baseURL: URL
    /// The pair the app encrypts request bodies with.
    public let requestKeys: CipherKeys
    /// The pair the app decrypts response bodies with.
    public let responseKeys: CipherKeys
    /// The stored language code (`en`, `ar`, `hi`, `ur`), or nil when none is stored.
    public let languageCode: @Sendable () -> String?
    /// The value of the `timezone` header.
    public let timeZoneName: @Sendable () -> String
    /// Sent as `User-Agent` when set; otherwise URLSession's default applies. The server refuses
    /// guard logins from agents that contain `Mozilla`, `Chrome` or `Safari`.
    public let userAgent: String?
    /// Seconds without data before a request fails.
    public let requestTimeout: TimeInterval
    public let retryPolicy: RetryPolicy

    public init(
        baseURL: URL,
        requestKeys: CipherKeys,
        responseKeys: CipherKeys,
        languageCode: @escaping @Sendable () -> String?,
        timeZoneName: @escaping @Sendable () -> String = { APIConfiguration.deviceTimeZoneName() },
        userAgent: String? = nil,
        requestTimeout: TimeInterval = 60,
        retryPolicy: RetryPolicy = .standard
    ) {
        self.baseURL = baseURL
        self.requestKeys = requestKeys
        self.responseKeys = responseKeys
        self.languageCode = languageCode
        self.timeZoneName = timeZoneName
        self.userAgent = userAgent
        self.requestTimeout = requestTimeout
        self.retryPolicy = retryPolicy
    }

    public static let fallbackLanguageCode = "en"

    /// The device time zone name as the C library reports it, for example `+03` or `IST`.
    /// This is the source Dart's `DateTime.timeZoneName` uses, so the header carries the same
    /// text as the Flutter app's.
    public static func deviceTimeZoneName(at date: Date = Date()) -> String {
        var seconds = time_t(date.timeIntervalSince1970)
        var parts = tm()
        if localtime_r(&seconds, &parts) != nil, let zone = parts.tm_zone {
            let name = String(cString: zone)
            if !name.isEmpty { return name }
        }
        return TimeZone.current.abbreviation(for: date) ?? TimeZone.current.identifier
    }
}
