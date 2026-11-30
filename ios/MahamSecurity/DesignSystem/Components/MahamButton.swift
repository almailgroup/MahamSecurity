import MahamFeatures
import SwiftUI

/// The app's button, in three weights.
///
/// ```swift
/// MahamButton(localizer(.login), isLoading: model.isSubmitting) { model.submit() }
/// MahamButton(localizer(.cancel), kind: .secondary) { dismiss() }
/// MahamButton(localizer(.retry), kind: .text) { model.reload() }
/// ```
///
/// A screen has one primary button. While `isLoading` is true the title gives way to a
/// spinner, the button keeps its size, and taps are ignored. Disable it with the standard
/// `.disabled(_:)`.
struct MahamButton: View {
    enum Kind {
        /// The one main action of a screen.
        case primary
        /// Any other action that deserves a button shape.
        case secondary
        /// A low-key action inside content: "Retry", "See all".
        case text
    }

    private let title: String
    private let systemImage: String?
    private let kind: Kind
    private let role: ButtonRole?
    private let isLoading: Bool
    private let action: () -> Void

    @Environment(\.isEnabled) private var isEnabled
    @Environment(Localizer.self) private var localizer

    init(
        _ title: String,
        systemImage: String? = nil,
        kind: Kind = .primary,
        role: ButtonRole? = nil,
        isLoading: Bool = false,
        action: @escaping () -> Void
    ) {
        self.title = title
        self.systemImage = systemImage
        self.kind = kind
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
            button.buttonStyle(.borderless)
        }
    }

    private var button: some View {
        Button(role: role, action: action) {
            label
        }
    }

    private var label: some View {
        HStack(spacing: MahamSpacing.small) {
            if let systemImage {
                Image(systemName: systemImage)
            }
            Text(title)
                .multilineTextAlignment(.center)
        }
        .font(MahamFont.button)
        .foregroundStyle(foreground)
        .opacity(isLoading ? 0 : 1)
        .overlay {
            if isLoading {
                ProgressView()
                    .tint(foreground)
            }
        }
        // A text button hugs its title; the other two fill the width they are given,
        // which keeps a column of actions aligned.
        .frame(maxWidth: kind == .text ? nil : .infinity)
        .frame(minHeight: kind == .text ? MahamSize.minimumTapTarget : 28)
    }

    private var isDestructive: Bool {
        role == .destructive
    }

    private var foreground: Color {
        // A disabled button's fill turns grey; the brand's label colour would vanish on it.
        guard isEnabled else { return MahamColor.textSecondary.opacity(0.7) }
        switch kind {
        case .primary:
            return isDestructive ? Color.white : MahamColor.onBrand
        case .secondary, .text:
            return isDestructive ? MahamColor.error : MahamColor.brand
        }
    }
}
