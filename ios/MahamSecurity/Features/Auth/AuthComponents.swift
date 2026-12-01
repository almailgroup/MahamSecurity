import MahamFeatures
import SwiftUI
import UIKit

/// The frame of a signed-out screen: a form that scrolls over the brand background, kept
/// to a readable width, with the keyboard following the scroll.
struct AuthScreen<Content: View>: View {
    private let content: Content

    init(@ViewBuilder content: () -> Content) {
        self.content = content()
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MahamSpacing.xLarge) {
                content
            }
            .padding(MahamSpacing.large)
            .frame(maxWidth: MahamSize.readableWidth)
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .background { MahamBackground() }
    }
}

/// The heading of a signed-out screen: a title and one line that says what to do.
struct AuthTitle: View {
    let title: String
    var subtitle: String? = nil

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(title)
                .font(MahamFont.display)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            if let subtitle {
                Text(subtitle)
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textSecondary)
            }
        }
        .multilineTextAlignment(.leading)
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// The picture at the top of a signed-out screen, where the Flutter app plays an
/// animation: a symbol, centred.
struct AuthSymbol: View {
    let systemName: String

    var body: some View {
        StateSymbol(systemName: systemName, tone: .info)
            .frame(maxWidth: .infinity)
            .padding(.vertical, MahamSpacing.normal)
    }
}

@MainActor
enum KeyboardControl {
    /// Closes the keyboard, wherever the focus is. The design system's fields keep their
    /// focus to themselves, so a screen cannot clear it through a focus binding.
    static func dismiss() {
        UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
    }
}
