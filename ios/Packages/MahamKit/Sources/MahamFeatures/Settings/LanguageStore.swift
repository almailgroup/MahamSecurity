import Foundation
import Observation

/// The four languages of the app, in the order every picker shows them.
public enum AppLanguage: String, Sendable, Hashable, CaseIterable, Identifiable {
    case english = "en"
    case arabic = "ar"
    case hindi = "hi"
    case urdu = "ur"

    /// A fresh install starts in English whatever the device language is, as the Flutter
    /// app does.
    public static let fallback = AppLanguage.english

    /// Reads a stored or received code. Anything unknown is English.
    public init(code: String?) {
        let normalized = code?.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() ?? ""
        self = AppLanguage(rawValue: normalized) ?? .fallback
    }

    public var id: String { rawValue }

    /// The value stored on the device, sent in the `lang` header, and sent as `language`
    /// when the choice is saved to the user's profile.
    public var code: String { rawValue }

    /// The name shown in pickers. It is never translated.
    public var nativeName: String {
        switch self {
        case .english: return "English"
        case .arabic: return "العربية"
        case .hindi: return "हिन्दी"
        case .urdu: return "اردو"
        }
    }

    public var isRightToLeft: Bool {
        switch self {
        case .arabic, .urdu: return true
        case .english, .hindi: return false
        }
    }
}

/// The language of the app: a setting of the device, not of the account. It is kept at
/// sign-out and is not replaced by the language stored on the user's profile.
@MainActor
@Observable
public final class LanguageStore {
    public private(set) var language: AppLanguage

    @ObservationIgnored private let preferences: any PreferencesStore

    public init(preferences: any PreferencesStore) {
        self.preferences = preferences
        self.language = Self.storedLanguage(in: preferences)
    }

    public var isRightToLeft: Bool { language.isRightToLeft }

    /// Saves the language and applies it at once; no restart is needed. The stored value
    /// is written first, so a request sent right after this call already carries it.
    public func select(_ language: AppLanguage) {
        preferences.set(language.code, forKey: PreferenceKey.languageCode)
        self.language = language
    }

    public nonisolated static func storedLanguage(in preferences: any PreferencesStore) -> AppLanguage {
        AppLanguage(code: preferences.string(forKey: PreferenceKey.languageCode))
    }

    /// The value of the `lang` header. `APIConfiguration.languageCode` is called off the
    /// main actor, so it reads the stored value through this instead of the store:
    /// `languageCode: { LanguageStore.headerValue(in: preferences) }`.
    public nonisolated static func headerValue(in preferences: any PreferencesStore) -> String {
        storedLanguage(in: preferences).code
    }
}
