import Foundation
import MahamFeatures

/// Reads strings from the per-language folders in the app bundle.
///
/// Xcode compiles `Localizable.xcstrings` and `Native.xcstrings` into `en.lproj`,
/// `ar.lproj`, `hi.lproj` and `ur.lproj`. The app's language is chosen inside the app, not
/// in iOS Settings, so `Bundle.main.localizedString` (which follows the device) cannot be
/// used: each language's folder is opened as a bundle of its own and asked directly.
final class BundleStringSource: StringSource, @unchecked Sendable {
    /// Returned by Foundation in place of a string the table does not have. No real
    /// string contains control characters.
    private static let missing = "\u{1F}missing\u{1F}"

    private let bundle: Bundle
    private let lock = NSLock()
    /// One entry per language asked for; nil inside means the bundle has no such folder.
    private var languageBundles: [String: Bundle?] = [:]

    init(bundle: Bundle = .main) {
        self.bundle = bundle
    }

    func string(forKey key: String, table: String, languageCode: String) -> String? {
        guard let languageBundle = languageBundle(for: languageCode) else { return nil }
        let value: String = languageBundle.localizedString(forKey: key, value: Self.missing, table: table)
        return value == Self.missing ? nil : value
    }

    private func languageBundle(for languageCode: String) -> Bundle? {
        lock.lock()
        defer { lock.unlock() }

        if let known = languageBundles[languageCode] {
            return known
        }
        var found: Bundle?
        if let path = bundle.path(forResource: languageCode, ofType: "lproj") {
            found = Bundle(path: path)
        }
        languageBundles.updateValue(found, forKey: languageCode)
        return found
    }
}
