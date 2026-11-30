import SwiftUI

/// The type scale. Every style is one of the system text styles, so all text follows the
/// user's Dynamic Type setting; the Flutter app's fixed sizes are noted for comparison.
enum MahamFont {
    /// Screen-level statements such as the app name on the launch screen (Flutter 28).
    static let display: Font = Font.largeTitle.weight(.bold)
    /// The title of a state view or a sheet (Flutter 20 to 24).
    static let title: Font = Font.title2.weight(.bold)
    /// A card or section heading (Flutter 18).
    static let heading: Font = Font.title3.weight(.semibold)
    /// A row title, a field's text (Flutter 16).
    static let body: Font = Font.body
    static let bodyStrong: Font = Font.body.weight(.semibold)
    /// Buttons.
    static let button: Font = Font.headline
    /// Field labels, row subtitles, chips (Flutter 14).
    static let label: Font = Font.subheadline.weight(.medium)
    /// Helper and error text, footnotes (Flutter 12).
    static let caption: Font = Font.footnote
}

/// Distances, from the Flutter app's `Spacing`.
enum MahamSpacing {
    static let xSmall: CGFloat = 4
    static let small: CGFloat = 8
    static let xMedium: CGFloat = 10
    static let medium: CGFloat = 12
    /// The margin between content and the screen edge, and a card's inner padding.
    static let normal: CGFloat = 16
    static let large: CGFloat = 20
    static let xLarge: CGFloat = 24
    static let xxLarge: CGFloat = 32
    static let xxxLarge: CGFloat = 40
}

/// Corner radii, from the Flutter app's `RadiusValues`. Shapes use the continuous corner
/// style.
enum MahamRadius {
    static let small: CGFloat = 8
    /// Text fields.
    static let medium: CGFloat = 12
    /// Cards.
    static let normal: CGFloat = 16
    static let large: CGFloat = 20
    static let xLarge: CGFloat = 24
}

enum MahamSize {
    /// The smallest area a finger can hit reliably.
    static let minimumTapTarget: CGFloat = 44
    /// The height of a text field and of a large button at the default text size.
    static let control: CGFloat = 52
    static let avatarSmall: CGFloat = 36
    static let avatar: CGFloat = 44
    static let avatarLarge: CGFloat = 72
    /// The widest a form or a state view grows, as in the Flutter app's layout limits.
    static let readableWidth: CGFloat = 600
}

extension RoundedRectangle {
    /// A rounded rectangle with the design system's continuous corners.
    static func mahamRounded(_ radius: CGFloat) -> RoundedRectangle {
        RoundedRectangle(cornerRadius: radius, style: .continuous)
    }
}
