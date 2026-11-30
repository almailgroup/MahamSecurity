import SwiftUI
import UIKit

/// The app's colours. Every colour has a light and a dark value and switches by itself.
///
/// The values are the Flutter app's palette (`presentation/resources/theme.dart`,
/// `colors.dart`): a neutral, charcoal-and-grey brand with colour kept for status. Screens
/// use these tokens and never a literal colour, so a change here reaches every screen.
enum MahamColor {
    // MARK: Brand

    /// The brand colour: the main action's fill, the tint of links, switches and the
    /// selected tab. Charcoal in light mode; the Flutter app's light neutral accent in
    /// dark mode, where charcoal would disappear into the background.
    static let brand = dynamic(light: 0x3D3D3D, dark: 0xD3D3D3)
    /// Text and icons on top of `brand`.
    static let onBrand = dynamic(light: 0xFFFFFF, dark: 0x101828)

    // MARK: Surfaces

    /// The two ends of the soft gradient behind scrolling content. See `MahamBackground`.
    static let backgroundTop = dynamic(light: 0xF3F3F3, dark: 0x1E1E1E)
    static let backgroundBottom = dynamic(light: 0xDEDEDE, dark: 0x131313)
    /// Cards, list rows, sheets' content blocks: solid, never glass.
    static let surface = dynamic(light: 0xFFFFFF, dark: 0x1E1E1E)
    /// A quieter fill inside a surface: text fields, chips, avatar placeholders.
    static let surfaceMuted = dynamic(light: 0xF3F3F3, dark: 0x2C2C2C)

    // MARK: Content

    static let textPrimary = dynamic(light: 0x161616, dark: 0xFFFFFF)
    static let textSecondary = dynamic(light: 0x5C5C5C, dark: 0xB8B8B8)
    /// Hairlines: card edges, dividers, the resting border of a field.
    static let outline = dynamic(light: 0xE6E7EA, dark: 0x2C2C2C)
    /// A border that must be seen, such as a focused field.
    static let outlineStrong = dynamic(light: 0x5C5C5C, dark: 0x9E9E9E)

    // MARK: Status

    /// Errors, destructive actions and SOS. The dark value is a lighter red than the
    /// Flutter app's single `#F1023B`, which is too dim to read as small text on a dark
    /// card.
    static let error = dynamic(light: 0xD60032, dark: 0xFF5C7A)
    static let success = dynamic(light: 0x00AA73, dark: 0x2FD39E)
    static let pending = dynamic(light: 0xF5AF19, dark: 0xF5AF19)
    static let inProgress = dynamic(light: 0xFF6B00, dark: 0xFF8A33)
    /// The Flutter theme calls this blue "warning"; it marks informational states.
    static let info = dynamic(light: 0x32ADE6, dark: 0x32ADE6)

    private static func dynamic(light: UInt32, dark: UInt32) -> Color {
        let lightColor: UIColor = uiColor(hex: light)
        let darkColor: UIColor = uiColor(hex: dark)
        return Color(uiColor: UIColor { (traits: UITraitCollection) -> UIColor in
            traits.userInterfaceStyle == .dark ? darkColor : lightColor
        })
    }

    private static func uiColor(hex: UInt32) -> UIColor {
        UIColor(
            red: CGFloat((hex >> 16) & 0xFF) / 255,
            green: CGFloat((hex >> 8) & 0xFF) / 255,
            blue: CGFloat(hex & 0xFF) / 255,
            alpha: 1
        )
    }
}

/// The meaning a status chip, a state symbol or a banner carries. Colour is never the only
/// signal: each use pairs the tone with text or a symbol.
enum StatusTone {
    case neutral
    case pending
    case inProgress
    case success
    case danger
    case info

    var color: Color {
        switch self {
        case .neutral: return MahamColor.textSecondary
        case .pending: return MahamColor.pending
        case .inProgress: return MahamColor.inProgress
        case .success: return MahamColor.success
        case .danger: return MahamColor.error
        case .info: return MahamColor.info
        }
    }
}
