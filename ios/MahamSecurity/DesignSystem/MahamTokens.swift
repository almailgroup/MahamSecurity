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
    /// Button labels, chips and segmented choices: 20 pt semibold at the default text size.
    /// The owner's rule asks for at least 18 pt, so `MahamButton` and the other controls
    /// never let it fall below the default size (`.dynamicTypeSize(.large...)`); it grows
    /// with the larger sizes and wraps instead of being cut.
    static let button: Font = Font.title3.weight(.semibold)
    /// The label above a text field or a picker field: 17 pt, readable at a glance.
    static let fieldLabel: Font = Font.body.weight(.medium)
    /// Row subtitles, small print beside a value (Flutter 14).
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
    /// The least space between two neighbouring buttons, chips or icon buttons.
    static let betweenButtons: CGFloat = 12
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

/// Sizes of the owner's "large, clear controls" rule. Most people using the app are guards
/// with little experience of smartphones, so every control is larger than Apple's 44 point
/// minimum. Components read these; screens do not set their own control sizes.
enum MahamSize {
    /// The smallest area anything tappable may have, in both directions: icon buttons,
    /// close buttons, checkboxes and switches with their labels.
    static let minimumTapTarget: CGFloat = 56
    /// The height of a text field, a picker field and a button (`MahamButton.Size.regular`).
    static let control: CGFloat = 56
    /// The height of a key guard action (`MahamButton.Size.key`): check in, check out, SOS,
    /// start, finish and log a task, apply for leave, submit a report, approve and reject.
    static let keyAction: CGFloat = 64
    /// The least height of a list, menu or choice row. The whole row is tappable.
    static let listRow: CGFloat = 64
    /// The least height of a chip, a filter tab or one choice of a segmented choice.
    static let chip: CGFloat = 48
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
