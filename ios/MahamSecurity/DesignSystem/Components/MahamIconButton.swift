import MahamFeatures
import SwiftUI

/// A button drawn around a symbol, for an action that sits beside content: close, attach,
/// remove, show the password, open a detail. It always has a visible shape and a hit area
/// of 56 by 56 points (`Size.regular`, a stand-alone button in a header or a toolbar) or
/// 48 by 48 (`Size.compact`, beside content in a card or a row). Its symbol is 20 points
/// at the default text size; beside or below a word it is a little smaller than the word.
///
/// The title is required: it is what VoiceOver reads, and with `titlePlacement` it is also
/// shown under or beside the symbol. A guard should never have to guess what a symbol
/// means, so actions a guard needs show their word; only universal symbols (close, back,
/// clear a field, show the password) stand alone.
///
/// ```swift
/// MahamIconButton(localizer(.close), systemImage: "xmark") { dismiss() }
/// MahamIconButton(localizer(.attachments), systemImage: "paperclip", titlePlacement: .below) { pick() }
/// MahamIconButton(localizer(.delete), systemImage: "trash", titlePlacement: .beside, size: .compact, role: .destructive) { remove() }
/// ```
struct MahamIconButton: View {
    enum TitlePlacement {
        /// The symbol alone; the title is read by VoiceOver.
        case hidden
        /// The word under the symbol.
        case below
        /// The word after the symbol, in a capsule.
        case beside
    }

    enum Style {
        /// A soft tint of the brand (or error) colour: the usual look.
        case tinted
        /// A dark veil with white content, over a photo, a video or the camera.
        case onMedia
        /// No fill, for a symbol inside another control such as a text field. The hit area
        /// is still the button's size.
        case plain
    }

    enum Size {
        /// 48 by 48 points: beside content, in a card or a row.
        case compact
        /// 56 by 56 points: a stand-alone button in a header or a toolbar.
        case regular

        var side: CGFloat {
            switch self {
            case .compact: return MahamSize.minimumTapTarget
            case .regular: return MahamSize.iconButton
            }
        }
    }

    private let title: String
    private let spokenTitle: String?
    private let systemImage: String
    private let titlePlacement: TitlePlacement
    private let style: Style
    private let size: Size
    private let customTint: Color?
    private let role: ButtonRole?
    private let isLoading: Bool
    private let action: () -> Void

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.locale) private var locale
    @Environment(Localizer.self) private var localizer
    @ScaledMetric(relativeTo: .body) private var textScale: CGFloat = 100

    /// - Parameter spokenTitle: What VoiceOver reads in place of the title, when the shown
    ///   word needs the context around it, such as "Delete vehicle 2" for "Delete".
    /// - Parameter tint: A status colour in place of the brand colour, such as the warning
    ///   colour of a warning symbol. Use one that reads as text on the surface.
    init(
        _ title: String,
        spokenTitle: String? = nil,
        systemImage: String,
        titlePlacement: TitlePlacement = .hidden,
        style: Style = .tinted,
        size: Size = .regular,
        tint: Color? = nil,
        role: ButtonRole? = nil,
        isLoading: Bool = false,
        action: @escaping () -> Void
    ) {
        self.title = title
        self.spokenTitle = spokenTitle
        self.systemImage = systemImage
        self.titlePlacement = titlePlacement
        self.style = style
        self.size = size
        self.customTint = tint
        self.role = role
        self.isLoading = isLoading
        self.action = action
    }

    var body: some View {
        Button(role: role, action: action) {
            content
                .opacity(isLoading ? 0 : 1)
                .overlay {
                    if isLoading {
                        ProgressView()
                            .tint(foreground)
                    }
                }
                .frame(minWidth: size.side, minHeight: size.side)
                .background { backdrop }
                .contentShape(Rectangle())
        }
        .buttonStyle(MahamPressedOpacityButtonStyle())
        .allowsHitTesting(!isLoading)
        .accessibilityLabel(spokenTitle ?? ControlLabel.sentenceCase(title, locale: locale))
        .accessibilityValue(isLoading ? localizer(.loading) : "")
    }

    @ViewBuilder
    private var content: some View {
        switch titlePlacement {
        case .hidden:
            symbol
        case .below:
            VStack(spacing: MahamSpacing.xSmall) {
                symbol
                MahamControlLabel(title, text: .compact)
                    .foregroundStyle(foreground)
            }
            .padding(.horizontal, MahamSpacing.small)
            .padding(.vertical, MahamSpacing.small)
        case .beside:
            MahamControlLabel(title, systemImage: systemImage, text: .compact)
                .foregroundStyle(foreground)
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.vertical, MahamSpacing.xSmall)
        }
    }

    private var symbol: some View {
        Image(systemName: systemImage)
            .font(MahamControlMetrics(textScale: textScale).symbolFont(MahamIconSize.iconButton))
            .foregroundStyle(foreground)
            .accessibilityHidden(true)
    }

    @ViewBuilder
    private var backdrop: some View {
        switch (style, titlePlacement) {
        case (.plain, _):
            Color.clear
        case (_, .hidden):
            Circle()
                .fill(fill)
                .overlay { Circle().strokeBorder(edge, lineWidth: 1) }
        case (_, .below):
            RoundedRectangle.mahamRounded(MahamRadius.medium)
                .fill(fill)
                .overlay { RoundedRectangle.mahamRounded(MahamRadius.medium).strokeBorder(edge, lineWidth: 1) }
        case (_, .beside):
            Capsule()
                .fill(fill)
                .overlay { Capsule().strokeBorder(edge, lineWidth: 1) }
        }
    }

    private var tint: Color {
        guard isEnabled else { return MahamColor.textSecondary }
        if let customTint { return customTint }
        return role == .destructive ? MahamColor.errorText : MahamColor.brandText
    }

    private var foreground: Color {
        switch style {
        case .onMedia: return Color.white
        case .tinted, .plain: return tint
        }
    }

    private var fill: Color {
        switch style {
        case .onMedia: return Color.black.opacity(0.55)
        case .tinted: return tint.opacity(0.12)
        case .plain: return Color.clear
        }
    }

    private var edge: Color {
        switch style {
        case .onMedia: return Color.white.opacity(0.35)
        case .tinted: return tint.opacity(0.35)
        case .plain: return Color.clear
        }
    }
}

/// Dims a custom-drawn button while it is pressed, the feedback the system styles give.
struct MahamPressedOpacityButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .opacity(configuration.isPressed ? 0.6 : 1)
    }
}

/// A toolbar action: its symbol and its word ("Filter", "Close", "Edit"), so a guard does
/// not have to guess what a symbol means. At the accessibility text sizes the bar has no
/// room for words, so the symbol stands alone there and the word stays its VoiceOver label.
///
/// ```swift
/// ToolbarItem(placement: .topBarTrailing) {
///     MahamToolbarButton(localizer(.edit), systemImage: "square.and.pencil") { model.edit() }
/// }
/// ```
///
/// The navigation bar is 44 points tall on iPhone and the system sizes its items, so the
/// item is as tall as the bar and at least 56 points wide.
struct MahamToolbarButton: View {
    private let title: String
    private let systemImage: String
    private let isSelected: Bool
    private let role: ButtonRole?
    private let action: () -> Void

    @Environment(\.locale) private var locale

    init(
        _ title: String,
        systemImage: String,
        isSelected: Bool = false,
        role: ButtonRole? = nil,
        action: @escaping () -> Void
    ) {
        self.title = title
        self.systemImage = systemImage
        self.isSelected = isSelected
        self.role = role
        self.action = action
    }

    var body: some View {
        Button(role: role, action: action) {
            MahamToolbarLabel(title: title, systemImage: systemImage, isDestructive: role == .destructive)
        }
        .accessibilityLabel(ControlLabel.sentenceCase(title, locale: locale))
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}

/// The look of `MahamToolbarButton`, also for the label of a toolbar `Menu`: a 20 point
/// symbol and a 17 point semibold word on one line, which grow with the text size up to
/// one and a half times. The word is never cut; at the accessibility text sizes it is left
/// out.
struct MahamToolbarLabel: View {
    let title: String
    let systemImage: String
    var isDestructive: Bool = false

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.locale) private var locale
    @ScaledMetric(relativeTo: .body) private var textScale: CGFloat = 100

    var body: some View {
        let metrics: MahamControlMetrics = MahamControlMetrics(textScale: textScale)
        return HStack(spacing: MahamSpacing.small) {
            Image(systemName: systemImage)
                .font(metrics.symbolFont(MahamIconSize.toolbar))
                .accessibilityHidden(true)
            if !dynamicTypeSize.isAccessibilitySize {
                Text(ControlLabel.sentenceCase(title, locale: locale))
                    .font(metrics.labelFont(.compact))
                    .lineLimit(1)
                    .fixedSize()
            }
        }
        .foregroundStyle(foreground)
        .frame(minWidth: MahamSize.iconButton, minHeight: 44)
        .contentShape(Rectangle())
    }

    private var foreground: Color {
        guard isEnabled else { return MahamColor.textSecondary }
        return isDestructive ? MahamColor.errorText : MahamColor.brandText
    }
}

/// The look of a tinted `MahamIconButton` with its word under the symbol, for the label of
/// a `Menu`, which takes a label rather than a button: at least 56 by 56 points.
///
/// ```swift
/// Menu { ... } label: {
///     MahamIconMenuLabel(title: localizer(.attach), systemImage: "paperclip")
/// }
/// ```
struct MahamIconMenuLabel: View {
    let title: String
    let systemImage: String

    @Environment(\.isEnabled) private var isEnabled
    @ScaledMetric(relativeTo: .body) private var textScale: CGFloat = 100

    var body: some View {
        VStack(spacing: MahamSpacing.xSmall) {
            Image(systemName: systemImage)
                .font(MahamControlMetrics(textScale: textScale).symbolFont(MahamIconSize.iconButton))
                .accessibilityHidden(true)
            MahamControlLabel(title, text: .compact)
        }
        .foregroundStyle(tint)
        .padding(MahamSpacing.small)
        .frame(minWidth: MahamSize.iconButton, minHeight: MahamSize.iconButton)
        .background(tint.opacity(0.12), in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.medium)
                .strokeBorder(tint.opacity(0.35), lineWidth: 1)
        }
        .contentShape(Rectangle())
    }

    private var tint: Color {
        isEnabled ? MahamColor.brandText : MahamColor.textSecondary
    }
}
