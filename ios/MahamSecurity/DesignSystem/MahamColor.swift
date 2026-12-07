import MahamFeatures
import SwiftUI
import UIKit

/// The accent the brand colour is painted with: a copy of `ThemeStore.accent` that the
/// colour tokens can read from anywhere.
///
/// It is observable, so a view that used `MahamColor.brand` in its body is redrawn when
/// the accent changes. `DeviceSettings` sets it at launch and `SettingsScope` keeps it in
/// step with the store afterwards; nothing else writes it.
@Observable
final class BrandPalette: @unchecked Sendable {
    var accent: ThemeAccent = .fallback
}

/// The app's colours. Every colour has a light and a dark value and switches by itself.
///
/// The values are the Flutter app's palette (`presentation/resources/theme.dart`,
/// `colors.dart`): a neutral, charcoal-and-grey brand with colour kept for status. Screens
/// use these tokens and never a literal colour, so a change here reaches every screen.
enum MahamColor {
    // MARK: Brand

    static let palette = BrandPalette()

    /// The brand colour: the main action's fill, the tint of links, switches and the
    /// selected tab. It follows the accent chosen under Settings > Change Theme. The
    /// neutral accent is charcoal in light mode and the Flutter app's light grey in dark
    /// mode, where charcoal would disappear into the background; the three coloured
    /// accents are the same in both.
    static var brand: Color {
        switch palette.accent {
        case .neutral: return neutralBrand
        case .green, .red, .yellow: return swatch(of: palette.accent)
        }
    }

    /// Text and icons on top of `brand`. White on the red accent; dark on the green and
    /// yellow ones, which are too light for white text to reach the 4.5:1 contrast the
    /// owner's rule asks of button labels (white on them is about 2.2:1).
    static var onBrand: Color {
        switch palette.accent {
        case .neutral: return neutralOnBrand
        case .red: return Color.white
        case .green, .yellow: return swatchTickDark
        }
    }

    /// The brand colour for text and symbols that sit on a surface or on a soft brand tint:
    /// the label of a secondary or text button, a toolbar word. The coloured accents are
    /// darkened in light mode and lightened in dark mode so the text stays at 4.5:1.
    static var brandText: Color {
        switch palette.accent {
        case .neutral: return neutralBrand
        case .green: return greenText
        case .red: return redText
        case .yellow: return yellowText
        }
    }

    /// The colour of an accent as the picker shows it (Flutter `AppColors.themeBlue` to
    /// `themeYellow`).
    static func swatch(of accent: ThemeAccent) -> Color {
        switch accent {
        case .neutral: return neutralSwatch
        case .green: return greenSwatch
        case .red: return redSwatch
        case .yellow: return yellowSwatch
        }
    }

    /// The colour of the tick on a selected swatch: dark on the light grey one, white on
    /// the others.
    static func onSwatch(of accent: ThemeAccent) -> Color {
        accent == .neutral ? swatchTickDark : Color.white
    }

    private static let neutralBrand = dynamic(light: 0x3D3D3D, dark: 0xD3D3D3)
    private static let neutralOnBrand = dynamic(light: 0xFFFFFF, dark: 0x101828)
    private static let neutralSwatch = dynamic(light: 0xD3D3D3, dark: 0xD3D3D3)
    private static let greenSwatch = dynamic(light: 0x86C06A, dark: 0x86C06A)
    private static let redSwatch = dynamic(light: 0xB6507A, dark: 0xB6507A)
    private static let yellowSwatch = dynamic(light: 0xE1983D, dark: 0xE1983D)
    private static let swatchTickDark = dynamic(light: 0x101828, dark: 0x101828)
    private static let greenText = dynamic(light: 0x2F6220, dark: 0x86C06A)
    private static let redText = dynamic(light: 0x86305A, dark: 0xEC9DBD)
    private static let yellowText = dynamic(light: 0x80470A, dark: 0xE1983D)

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
    /// Text and icons on an `error` fill, such as a destructive main button. White on the
    /// light red; dark ink on the lighter dark-mode red, where white is under 3:1.
    static let onError = dynamic(light: 0xFFFFFF, dark: 0x101828)
    /// The label of a destructive secondary or text button: `error`, a little deeper in
    /// light mode so it keeps 4.5:1 on the button's soft red tint.
    static let errorText = dynamic(light: 0xA30026, dark: 0xFF7A92)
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
