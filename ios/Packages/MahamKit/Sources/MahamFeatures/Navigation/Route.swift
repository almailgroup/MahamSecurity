import Foundation

/// A screen pushed on top of a bottom bar destination. Routes are values: a case carries
/// the typed arguments its screen needs, and the views map each case to a screen.
///
/// Only the screens that the shell itself opens are listed so far. Each feature adds its
/// own cases, with their arguments, when its screens are built.
public enum Route: Sendable, Hashable {
    /// The profile menu, opened from the avatar on Home (`/home/profile`).
    case profileMenu
    /// The notification list, opened from the bell on Home (`/home/notification-screen`).
    case notifications
    /// The SOS screen, opened from Home by guards and site supervisors (`/home/sos-screen`).
    case sos
    /// Two-factor authentication, from Settings (`/home/2fa-status`).
    case twoFactorStatus
    /// The language picker, from Settings (`/home/language`).
    case language
    /// Change password, from Settings (`/home/change-password`).
    case changePassword
}
