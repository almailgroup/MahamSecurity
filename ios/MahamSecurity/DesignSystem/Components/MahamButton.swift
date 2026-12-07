import MahamFeatures
import SwiftUI

/// The app's button, in three weights and two sizes.
///
/// ```swift
/// MahamButton(localizer(.login), isLoading: model.isSubmitting) { model.submit() }
/// MahamButton(localizer(.cancel), kind: .secondary) { dismiss() }
/// MahamButton(localizer(.retry), kind: .text) { model.reload() }
/// MahamButton(localizer(.checkIn), systemImage: "clock", size: .key) { start() }
/// ```
///
/// Every button is at least 56 points tall, a key guard action 64 (`Size.key`). Primary and
/// secondary buttons fill the width they are given; their label is 20 point semibold, wraps
/// to more lines instead of being cut, and keeps its symbol next to the words. A screen has
/// one primary button. While `isLoading` is true the title gives way to a spinner, the
/// button keeps its size, and taps are ignored. Disable it with the standard
/// `.disabled(_:)`: the label turns grey but stays readable.
struct MahamButton: View {
    enum Kind {
        /// The one main action of a screen.
        case primary
        /// Any other action that deserves a button shape.
        case secondary
        /// A rare low-key action inside content, such as "Resend code": a soft tinted
        /// capsule that hugs its words.
        case text
    }

    enum Size {
        /// 56 points: every button.
        case regular
        /// 64 points: the key guard actions (check in and out, SOS, start, finish and log a
        /// task, apply for leave, add and submit a report, approve and reject, send).
        case key

        var height: CGFloat {
            switch self {
            case .regular: return MahamSize.control
            case .key: return MahamSize.keyAction
            }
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
    @Environment(Localizer.self) private var localizer

    init(
        _ title: String,
        systemImage: String? = nil,
        kind: Kind = .primary,
        size: Size = .regular,
        role: ButtonRole? = nil,
        isLoading: Bool = false,
        action: @escaping () -> Void
    ) {
        self.title = title
        self.systemImage = systemImage
        self.kind = kind
        self.size = size
        self.role = role
        self.isLoading = isLoading
        self.action = action
    }

    var body: some View {
        styledButton
            .allowsHitTesting(!isLoading)
            .accessibilityLabel(title)
            .accessibilityValue(isLoading ? localizer(.loading) : "")
    }

    @ViewBuilder
    private var styledButton: some View {
        switch kind {
        case .primary:
            button.mahamPrimaryButtonStyle(tint: isDestructive ? MahamColor.error : MahamColor.brand)
        case .secondary:
            button.mahamSecondaryButtonStyle()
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
            // whole shape: padded sideways and as tall as the button must be.
            label
                .padding(.horizontal, MahamSpacing.normal)
                .frame(minHeight: size.height)
        } else {
            // The primary and secondary buttons fill the width they are given, which keeps a
            // column of actions aligned.
            label
                .frame(maxWidth: .infinity)
                .mahamButtonLabelHeight(size.height)
        }
    }

    private var label: some View {
        HStack(spacing: MahamSpacing.small) {
            if let systemImage {
                Image(systemName: systemImage)
                    .accessibilityHidden(true)
            }
            Text(title)
                .multilineTextAlignment(.center)
                .lineLimit(nil)
                .fixedSize(horizontal: false, vertical: true)
        }
        .font(MahamFont.button)
        .dynamicTypeSize(DynamicTypeSize.large...)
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
struct BottomActionButton: View {
    let title: String
    let systemImage: String
    var size: MahamButton.Size = .regular
    var isLoading: Bool = false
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

/// The actions of a card as buttons with words: the safe ones first, the destructive ones
/// apart below them, after a hairline, in the error colour. Buttons sit side by side, 12
/// points apart, while their words fit on one line, and stack otherwise.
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
        ViewThatFits(in: .horizontal) {
            HStack(spacing: MahamSpacing.medium) {
                buttons(items)
            }
            VStack(spacing: MahamSpacing.medium) {
                buttons(items)
            }
        }
    }

    private func buttons(_ items: [MahamActionItem]) -> some View {
        ForEach(items) { (item: MahamActionItem) in
            MahamButton(
                item.title,
                systemImage: item.systemImage,
                kind: .secondary,
                role: item.isDestructive ? .destructive : nil,
                action: item.perform
            )
        }
    }
}
