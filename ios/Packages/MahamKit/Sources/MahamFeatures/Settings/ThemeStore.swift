import Foundation
import Observation

/// How the app chooses between its light and dark appearance. The raw value is what is
/// stored on the device.
public enum ThemeMode: String, Sendable, Hashable, CaseIterable, Identifiable {
    case light
    case dark
    /// Follow the device setting.
    case system

    /// What a device without a stored choice uses, as in the Flutter app.
    public static let fallback = ThemeMode.light

    /// Reads a stored value. Anything unknown is the fallback.
    public init(storedValue: String?) {
        self = storedValue.flatMap(ThemeMode.init(rawValue:)) ?? .fallback
    }

    public var id: String { rawValue }

    /// Whether the dark appearance is forced on or off; nil leaves the choice to the device.
    public var prefersDark: Bool? {
        switch self {
        case .light: return false
        case .dark: return true
        case .system: return nil
        }
    }
}

/// The accent colour the user picks under "Change Theme". The raw value is what is stored
/// on the device, the same text as in the Flutter app; the first one is a neutral grey and
/// its stored name is historical.
public enum ThemeAccent: String, Sendable, Hashable, CaseIterable, Identifiable {
    case neutral = "themeBlue"
    case green = "themeGreen"
    case red = "themeRed"
    case yellow = "themeYellow"

    public static let fallback = ThemeAccent.neutral

    /// Reads a stored value. Anything unknown is the fallback.
    public init(storedValue: String?) {
        self = storedValue.flatMap(ThemeAccent.init(rawValue:)) ?? .fallback
    }

    public var id: String { rawValue }

    /// What a screen reader calls the swatch.
    public var name: LKey {
        switch self {
        case .neutral: return .themeAccentGrey
        case .green: return .themeAccentGreen
        case .red: return .themeAccentPink
        case .yellow: return .themeAccentOrange
        }
    }
}

/// The appearance settings of the device. Nothing about them is sent to the server.
@MainActor
@Observable
public final class ThemeStore {
    public private(set) var mode: ThemeMode
    public private(set) var accent: ThemeAccent

    @ObservationIgnored private let preferences: any PreferencesStore

    public init(preferences: any PreferencesStore) {
        self.preferences = preferences
        self.mode = ThemeMode(storedValue: preferences.string(forKey: PreferenceKey.themeMode))
        self.accent = ThemeAccent(storedValue: preferences.string(forKey: PreferenceKey.themeAccent))
    }

    /// Saves the accent and applies it at once.
    public func select(_ accent: ThemeAccent) {
        preferences.set(accent.rawValue, forKey: PreferenceKey.themeAccent)
        self.accent = accent
    }

    /// Saves the mode and applies it at once.
    public func select(_ mode: ThemeMode) {
        preferences.set(mode.rawValue, forKey: PreferenceKey.themeMode)
        self.mode = mode
    }

    /// The state of a plain "Dark Mode" switch. Off while the device setting is followed.
    public var isDarkModeOn: Bool { mode == .dark }

    /// What a plain "Dark Mode" switch writes: dark when on, light when off.
    public func setDarkMode(_ isOn: Bool) {
        select(isOn ? .dark : .light)
    }
}
