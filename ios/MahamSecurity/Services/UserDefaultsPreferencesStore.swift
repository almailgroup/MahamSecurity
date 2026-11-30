import Foundation
import MahamFeatures

/// The app's preferences in a `UserDefaults` suite of their own.
///
/// The standard defaults are shared with every SDK in the app (Firebase keeps state
/// there), and signing out removes every key that is not on the keep list. In a separate
/// suite that can only ever remove the app's own values.
final class UserDefaultsPreferencesStore: PreferencesStore, @unchecked Sendable {
    static let defaultSuiteName = "solutions.maham.preferences"

    // UserDefaults is documented as thread-safe; the class is just not marked Sendable in
    // every SDK.
    private let defaults: UserDefaults
    private let suiteName: String

    /// Nil only for a name the system refuses as a suite, such as the app's own bundle
    /// identifier.
    init?(suiteName: String = UserDefaultsPreferencesStore.defaultSuiteName) {
        guard let defaults = UserDefaults(suiteName: suiteName) else { return nil }
        self.defaults = defaults
        self.suiteName = suiteName
    }

    func string(forKey key: String) -> String? {
        defaults.object(forKey: key) as? String
    }

    func bool(forKey key: String) -> Bool? {
        defaults.object(forKey: key) as? Bool
    }

    func data(forKey key: String) -> Data? {
        defaults.object(forKey: key) as? Data
    }

    func set(_ value: String, forKey key: String) {
        defaults.set(value, forKey: key)
    }

    func set(_ value: Bool, forKey key: String) {
        defaults.set(value, forKey: key)
    }

    func set(_ value: Data, forKey key: String) {
        defaults.set(value, forKey: key)
    }

    func removeValue(forKey key: String) {
        defaults.removeObject(forKey: key)
    }

    func removeAll(keeping keys: Set<String>) {
        // The suite's own domain, not `dictionaryRepresentation()`, which also lists the
        // system-wide defaults.
        let stored: [String: Any] = defaults.persistentDomain(forName: suiteName) ?? [:]
        for key in stored.keys where !keys.contains(key) {
            defaults.removeObject(forKey: key)
        }
    }
}
