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

/// The appearance setting of the device. Nothing about it is sent to the server.
@MainActor
@Observable
public final class ThemeStore {
    public private(set) var mode: ThemeMode

    @ObservationIgnored private let preferences: any PreferencesStore

    public init(preferences: any PreferencesStore) {
        self.preferences = preferences
        self.mode = ThemeMode(storedValue: preferences.string(forKey: PreferenceKey.themeMode))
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
