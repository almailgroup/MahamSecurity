import MahamFeatures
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
    // The words of buttons, chips, segmented choices and toolbar items are not a text
    // style: they grow with the text size only up to a limit. See `MahamControlText`.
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

/// Sizes of the owner's "clear controls" rule. Most people using the app are guards with
/// little experience of smartphones, so every control is easy to find, to read and to hit,
/// but not oversized. Components read these; screens do not set their own control sizes.
enum MahamSize {
    /// The smallest area anything tappable may have, in both directions: checkboxes and
    /// switches with their labels, a symbol inside a field, a compact icon button.
    static let minimumTapTarget: CGFloat = 48
    /// A stand-alone icon button in a header or a toolbar (`MahamIconButton.Size.regular`),
    /// in both directions.
    static let iconButton: CGFloat = 56
    /// A secondary action inside a card, a row or next to content: Read more, Delete,
    /// Edit, View, Call, Copy, Retry, Clear, Assign (`MahamButton.Size.compact`).
    static let compactControl: CGFloat = 48
    /// The height of a text field, a picker field and a button (`MahamButton.Size.regular`):
    /// the main action of a screen.
    static let control: CGFloat = 56
    /// The height of a key guard action (`MahamButton.Size.key`): check in, check out, SOS,
    /// start and finish a task, submit a form, approve and reject.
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

/// The words of a control: a button, a chip, a segmented choice, a toolbar item. They are
/// semibold, grow with the person's text size up to one and a half times their default
/// size (`ControlTextScaling`), and are never drawn smaller than at the default size.
/// `MahamControlLabel` draws them; screens do not give controls fonts of their own.
enum MahamControlText {
    /// 18 points: the main action of a screen and the key guard actions.
    case regular
    /// 17 points: compact buttons, chips, segmented choices and toolbar items.
    case compact

    /// The size at the default text size.
    var pointSize: CGFloat {
        switch self {
        case .regular: return 18
        case .compact: return 17
        }
    }
}

/// The sizes of symbols, at the default text size. They grow with the text size no faster
/// than the words of a control and stop where those stop (`MahamControlMetrics`). A
/// symbol beside the words of a button or a chip is 85% of their size; a status symbol
/// inside text takes the text's font.
enum MahamIconSize {
    /// The symbol of a stand-alone icon button, in its 48 or 56 point tap area.
    static let iconButton: CGFloat = 20
    /// A symbol in the navigation bar or in a header, with or without its word.
    static let toolbar: CGFloat = 20
    /// The leading symbol of a list or menu row, and a tick box.
    static let listRow: CGFloat = 20
    /// A picture that stands in for missing content: the symbol of an empty state, or of
    /// a photo or a code that is not there. It is drawn, not tapped or read, so it keeps
    /// its size at every text size.
    static let illustration: CGFloat = 30
}

/// The sizes of a control's words and symbols at the person's text size. Build it from a
/// view's `@ScaledMetric(relativeTo: .body) private var textScale: CGFloat = 100`, the
/// body text size in hundredths of its default:
///
/// ```swift
/// @ScaledMetric(relativeTo: .body) private var textScale: CGFloat = 100
/// ...
/// let metrics = MahamControlMetrics(textScale: textScale)
/// Text(title).font(metrics.labelFont(.compact))
/// ```
struct MahamControlMetrics {
    /// The body text size factor: 1 at the default text size.
    private let bodyScale: Double

    init(textScale: CGFloat) {
        bodyScale = Double(textScale) / 100
    }

    /// The point size of a control's words.
    func labelSize(_ text: MahamControlText) -> CGFloat {
        CGFloat(ControlTextScaling.pointSize(Double(text.pointSize), textScale: bodyScale))
    }

    func labelFont(_ text: MahamControlText) -> Font {
        Font.system(size: labelSize(text), weight: .semibold)
    }

    /// The point size of a symbol beside a control's words: 85% of their size.
    func symbolSize(besideLabel text: MahamControlText) -> CGFloat {
        CGFloat(ControlTextScaling.symbolPointSize(besideLabelOf: Double(text.pointSize), textScale: bodyScale))
    }

    /// A symbol beside a control's words, in their weight.
    func symbolFont(besideLabel text: MahamControlText) -> Font {
        Font.system(size: symbolSize(besideLabel: text), weight: .semibold)
    }

    /// The point size of a symbol of `size` points at the default text size, such as
    /// `MahamIconSize.toolbar`.
    func symbolSize(_ size: CGFloat) -> CGFloat {
        CGFloat(ControlTextScaling.pointSize(Double(size), textScale: bodyScale))
    }

    func symbolFont(_ size: CGFloat, weight: Font.Weight = .medium) -> Font {
        Font.system(size: symbolSize(size), weight: weight)
    }

    /// A length that grows with the controls, such as the frame a symbol is centred in.
    func scaled(_ length: CGFloat) -> CGFloat {
        CGFloat(ControlTextScaling.pointSize(Double(length), textScale: bodyScale))
    }
}

extension RoundedRectangle {
    /// A rounded rectangle with the design system's continuous corners.
    static func mahamRounded(_ radius: CGFloat) -> RoundedRectangle {
        RoundedRectangle(cornerRadius: radius, style: .continuous)
    }
}
