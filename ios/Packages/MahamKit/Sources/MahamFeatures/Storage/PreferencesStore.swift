import Foundation

/// Small values that are not secret and must survive a restart: the language, the theme, the
/// intro flag, the cached user. The app supplies a `UserDefaults` implementation.
///
/// The implementation must own its store (a dedicated suite, not the standard defaults that
/// other SDKs also write to), because signing out removes every key that is not on the keep
/// list. Calls are synchronous and may come from any thread.
public protocol PreferencesStore: Sendable {
    func string(forKey key: String) -> String?
    func bool(forKey key: String) -> Bool?
    func data(forKey key: String) -> Data?

    func set(_ value: String, forKey key: String)
    func set(_ value: Bool, forKey key: String)
    func set(_ value: Data, forKey key: String)

    func removeValue(forKey key: String)

    /// Removes every key except the given ones.
    func removeAll(keeping keys: Set<String>)
}

/// The preference keys of this module. The names are the Flutter app's, so the three
/// codebases can be compared.
public enum PreferenceKey {
    /// Bool. Absent means the intro is still to be shown.
    public static let showIntro = "show_intro"
    /// String: `en`, `ar`, `hi` or `ur`. Absent means English.
    public static let languageCode = "language_code"
    /// Bool. The notifications switch in Settings; only named here because it survives
    /// sign-out.
    public static let notificationStatus = "notification_status"
    /// String: `light`, `dark` or `system`. Absent means light.
    public static let themeMode = "theme_mode"
    /// String: `themeBlue`, `themeGreen`, `themeRed` or `themeYellow`. Absent means the
    /// first, which is the neutral accent.
    public static let themeAccent = "primary_color_key"
    /// Data: the signed-in user as JSON.
    public static let user = "user"
    /// Data: the permission keys of the signed-in user's role as a JSON list.
    public static let rolePermissionList = "rolePermissionList"
    /// Bool. Set once the server has named a running schedule for the user; the check-in
    /// button on Home is shown from then on (Flutter `user_already_check_in`).
    public static let hasSeenRunningSchedule = "user_already_check_in"
    /// String: the push token the server last accepted from this device for the signed-in
    /// user. Native only: the Flutter app sends the token at sign-in and never again.
    public static let registeredPushToken = "registered_push_token"
    /// Data: the last reasons the user typed to reject a request, newest first, as a JSON
    /// list. Native only; removed at sign-out with the rest of the account's keys.
    public static let recentRejectReasons = "recent_reject_reasons"

    /// What belongs to the device rather than to the account. Everything else is removed at
    /// sign-out, including keys that later features add, unless they are added here.
    ///
    /// The Flutter app keeps the first three and loses the theme at sign-out, which its
    /// specification calls unintended; here the theme is kept.
    public static let keptAtSignOut: Set<String> = [
        showIntro, languageCode, notificationStatus, themeMode, themeAccent,
    ]
}

/// Preferences that live as long as the object. For tests and previews.
public final class InMemoryPreferencesStore: PreferencesStore, @unchecked Sendable {
    private enum Value {
        case string(String)
        case bool(Bool)
        case data(Data)
    }

    private let lock = NSLock()
    private var values: [String: Value] = [:]

    public init() {}

    public var keys: Set<String> {
        lock.withLock { Set(values.keys) }
    }

    public func string(forKey key: String) -> String? {
        if case .string(let value) = value(forKey: key) { return value }
        return nil
    }

    public func bool(forKey key: String) -> Bool? {
        if case .bool(let value) = value(forKey: key) { return value }
        return nil
    }

    public func data(forKey key: String) -> Data? {
        if case .data(let value) = value(forKey: key) { return value }
        return nil
    }

    public func set(_ value: String, forKey key: String) {
        lock.withLock { values[key] = .string(value) }
    }

    public func set(_ value: Bool, forKey key: String) {
        lock.withLock { values[key] = .bool(value) }
    }

    public func set(_ value: Data, forKey key: String) {
        lock.withLock { values[key] = .data(value) }
    }

    public func removeValue(forKey key: String) {
        lock.withLock { _ = values.removeValue(forKey: key) }
    }

    public func removeAll(keeping keys: Set<String>) {
        lock.withLock { values = values.filter { keys.contains($0.key) } }
    }

    private func value(forKey key: String) -> Value? {
        lock.withLock { values[key] }
    }
}
