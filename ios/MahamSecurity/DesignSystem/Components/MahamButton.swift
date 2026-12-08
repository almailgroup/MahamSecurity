import MahamFeatures
import SwiftUI

/// The app's button, in three weights and three sizes.
///
/// ```swift
/// MahamButton(localizer(.login), isLoading: model.isSubmitting) { model.submit() }
/// MahamButton(localizer(.cancel), kind: .secondary) { dismiss() }
/// MahamButton(localizer(.edit), systemImage: "pencil", kind: .secondary, size: .compact) { model.edit() }
/// MahamButton(localizer(.retry), kind: .text) { model.reload() }
/// MahamButton(localizer(.checkIn), systemImage: "clock", size: .key) { start() }
/// ```
///
/// The main action of a screen is 56 points tall (`Size.regular`), a key guard action 64
/// (`Size.key`), and a secondary action inside a card, a row or next to content 48
/// (`Size.compact`, the size a `.text` button has unless told otherwise). Primary and
/// secondary buttons fill the width they are given. The label (`MahamControlLabel`) is 18
/// point semibold, 17 on a compact button, starts with a capital letter, stays on one line
/// when it fits and otherwise wraps between words, never inside one; its symbol is a
/// little smaller than its words. A screen has one primary button. While `isLoading` is
/// true the title gives way to a spinner, the button keeps its size, and taps are ignored.
/// Disable it with the standard `.disabled(_:)`: the label turns grey but stays readable.
/// The main button of a form is not disabled because the form is unfinished: it shows
/// what is missing when tapped (`FormCheck`).
///
/// Two or more buttons in a row go in a `MahamButtonRow`, which stacks them when their
/// words do not fit side by side.
struct MahamButton: View {
    enum Kind {
        /// The one main action of a screen.
        case primary
        /// Any other action that deserves a button shape.
        case secondary
        /// A low-key action inside content, such as "Resend code" or "See all": a soft
        /// tinted capsule that hugs its words.
        case text
    }

    enum Size {
        /// 48 points: a secondary action inside a card, a row or next to content (Read
        /// more, Delete, Edit, View, Call, Copy, Retry, Clear, Assign).
        case compact
        /// 56 points: the main action of a screen.
        case regular
        /// 64 points: the key guard actions (check in and out, SOS, start and finish a
        /// task, submit a form, approve and reject).
        case key

        var height: CGFloat {
            switch self {
            case .compact: return MahamSize.compactControl
            case .regular: return MahamSize.control
            case .key: return MahamSize.keyAction
            }
        }

        var labelText: MahamControlText {
            self == .compact ? .compact : .regular
        }
    }

    private let title: String
    private let systemImage: String?
    private let kind: Kind
    private let size: Size
    private let role: ButtonRole?
    private let isLoading: Bool
    private let action: () -> Void

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.locale) private var locale
    @Environment(Localizer.self) private var localizer

    /// - Parameter size: Leave it out for a regular button, or a compact one of the
    ///   `.text` kind.
    init(
        _ title: String,
        systemImage: String? = nil,
        kind: Kind = .primary,
        size: Size? = nil,
        role: ButtonRole? = nil,
        isLoading: Bool = false,
        action: @escaping () -> Void
    ) {
        self.title = title
        self.systemImage = systemImage
        self.kind = kind
        self.size = size ?? (kind == .text ? .compact : .regular)
        self.role = role
        self.isLoading = isLoading
        self.action = action
    }

    var body: some View {
        styledButton
            .allowsHitTesting(!isLoading)
            .accessibilityLabel(ControlLabel.sentenceCase(title, locale: locale))
            .accessibilityValue(isLoading ? localizer(.loading) : "")
    }

    @ViewBuilder
    private var styledButton: some View {
        switch kind {
        case .primary:
            if size == .compact {
                button.buttonStyle(MahamFilledButtonStyle(fill: isEnabled ? primaryTint : MahamColor.surfaceMuted))
            } else {
                button.mahamPrimaryButtonStyle(tint: primaryTint)
            }
        case .secondary:
            if size == .compact {
                button.buttonStyle(MahamTintedButtonStyle(tint: isEnabled ? textTint : MahamColor.textSecondary))
            } else {
                button.mahamSecondaryButtonStyle()
            }
        case .text:
            button.buttonStyle(MahamTintedButtonStyle(tint: isEnabled ? textTint : MahamColor.textSecondary))
        }
    }

    private var button: some View {
        Button(role: role, action: action) {
            sizedLabel
        }
    }

    @ViewBuilder
    private var sizedLabel: some View {
        if kind == .text {
            // The tinted style draws nothing around the label, so the label itself is the
            // whole shape: padded and as tall as the button must be.
            label
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.vertical, MahamSpacing.xSmall)
                .frame(minHeight: size.height)
        } else if size == .compact {
            // Compact buttons draw their own capsule, which is exactly 48 points tall on
            // every iOS version, and fill the width they are given.
            label
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.vertical, MahamSpacing.xSmall)
                .frame(maxWidth: .infinity, minHeight: size.height)
        } else {
            // The primary and secondary buttons fill the width they are given, which keeps a
            // column of actions aligned.
            label
                .frame(maxWidth: .infinity)
                .mahamButtonLabelHeight(size.height)
        }
    }

    private var label: some View {
        MahamControlLabel(title, systemImage: systemImage, text: size.labelText)
            .foregroundStyle(foreground)
            .opacity(isLoading ? 0 : 1)
            .overlay {
                if isLoading {
                    ProgressView()
                        .tint(foreground)
                }
            }
    }

    private var isDestructive: Bool {
        role == .destructive
    }

    private var primaryTint: Color {
        isDestructive ? MahamColor.error : MahamColor.brand
    }

    private var textTint: Color {
        isDestructive ? MahamColor.errorText : MahamColor.brandText
    }

    private var foreground: Color {
        // A disabled button's fill turns grey; the brand's label colour would vanish on it,
        // so the label takes the secondary text colour, which keeps 5:1 on that grey.
        guard isEnabled else { return MahamColor.textSecondary }
        switch kind {
        case .primary:
            return isDestructive ? MahamColor.onError : MahamColor.onBrand
        case .secondary, .text:
            return textTint
        }
    }
}

/// A filled capsule, for a compact primary button: the brand (or error) colour, dimmed
/// while pressed. Give it `MahamColor.surfaceMuted` while the button is disabled.
struct MahamFilledButtonStyle: ButtonStyle {
    let fill: Color

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .background(fill.opacity(configuration.isPressed ? 0.8 : 1), in: Capsule())
            .overlay {
                Capsule()
                    .strokeBorder(MahamColor.outlineStrong.opacity(0.25), lineWidth: 1)
            }
            .contentShape(Capsule())
    }
}

/// A soft tinted capsule with a hairline edge, for the text kind of `MahamButton` and for
/// icon buttons: visibly a button without competing with the main action.
struct MahamTintedButtonStyle: ButtonStyle {
    let tint: Color

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .background(tint.opacity(configuration.isPressed ? 0.24 : 0.12), in: Capsule())
            .overlay {
                Capsule()
                    .strokeBorder(tint.opacity(0.35), lineWidth: 1)
            }
            .contentShape(Capsule())
    }
}

/// The main action of a screen, full width at its bottom, with a symbol and its word. Put
/// it in `.safeAreaInset(edge: .bottom)` so the content scrolls clear of it. It replaces the
/// floating round add buttons: a word says what the button does, and a full-width button
/// is easy to find and to hit.
///
/// ```swift
/// .safeAreaInset(edge: .bottom) {
///     if model.canAdd {
///         BottomActionButton(title: localizer(.addVisitor), systemImage: "plus", size: .key) { model.add() }
///     }
/// }
/// ```
///
/// On a form ("Save", "Submit", "Send") it stays tappable while the form is unfinished: the
/// model's action shows what is missing instead (`FormCheck`, `formCheckFeedback(_:)`).
/// While it is sent, `isLoading` shows a spinner and ignores taps.
struct BottomActionButton: View {
    let title: String
    let systemImage: String
    var size: MahamButton.Size = .regular
    var isLoading: Bool = false
    /// False only while the person may not take the action (a permission), never because
    /// a form is unfinished.
    var isEnabled: Bool = true
    let action: () -> Void

    var body: some View {
        MahamButton(title, systemImage: systemImage, size: size, isLoading: isLoading, action: action)
            .disabled(!isEnabled)
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
            .frame(maxWidth: MahamSize.readableWidth)
            .frame(maxWidth: .infinity)
    }
}

/// One action of a card or a details screen.
struct MahamActionItem: Identifiable {
    let id: String
    let title: String
    let systemImage: String
    var isDestructive: Bool = false
    let perform: () -> Void
}

/// The actions of a card as compact buttons with words: the safe ones first, the
/// destructive ones apart below them, after a hairline, in the error colour. The buttons
/// of each group sit side by side, 12 points apart, while their words fit on one line,
/// and stack full width otherwise (`MahamButtonRow`).
///
/// ```swift
/// MahamCardActions(items: [
///     MahamActionItem(id: "edit", title: localizer(.edit), systemImage: "pencil", perform: onEdit),
///     MahamActionItem(id: "delete", title: localizer(.delete), systemImage: "trash", isDestructive: true, perform: onDelete),
/// ])
/// ```
struct MahamCardActions: View {
    let items: [MahamActionItem]

    var body: some View {
        let safe: [MahamActionItem] = items.filter { (item: MahamActionItem) in !item.isDestructive }
        let destructive: [MahamActionItem] = items.filter { (item: MahamActionItem) in item.isDestructive }
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            if !safe.isEmpty {
                row(safe)
            }
            if !safe.isEmpty && !destructive.isEmpty {
                MahamRowDivider()
            }
            if !destructive.isEmpty {
                row(destructive)
            }
        }
    }

    private func row(_ items: [MahamActionItem]) -> some View {
        MahamButtonRow {
            ForEach(items) { (item: MahamActionItem) in
                MahamButton(
                    item.title,
                    systemImage: item.systemImage,
                    kind: .secondary,
                    size: .compact,
                    role: item.isDestructive ? .destructive : nil,
                    action: item.perform
                )
            }
        }
    }
}
