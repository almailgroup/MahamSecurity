import MahamFeatures
import SwiftUI
import UIKit

extension View {
    /// Shows the `MessageCenter`'s current message as a banner at the top of this view.
    ///
    /// The root view already does this for the whole app, so a screen only posts:
    ///
    /// ```swift
    /// @Environment(MessageCenter.self) private var messages
    /// ...
    /// messages.showSuccess(.key(.profileUpdatedSuccessfully))
    /// messages.showError(error)          // an APIError; silent ones are skipped
    /// ```
    ///
    /// A sheet covers the root view, banner included. Content inside a sheet that posts
    /// messages applies this modifier to itself as well.
    ///
    /// - Parameter givesHaptics: true only at the root, which stays in place under every
    ///   sheet, so that a message is felt once: a success tap for a success, a warning for
    ///   an error.
    func messageBanner(givesHaptics: Bool = false) -> some View {
        modifier(MessageBannerModifier(givesHaptics: givesHaptics))
    }
}

private struct MessageBannerModifier: ViewModifier {
    let givesHaptics: Bool

    @Environment(MessageCenter.self) private var messages
    @Environment(Localizer.self) private var localizer

    func body(content: Content) -> some View {
        content
            .overlay(alignment: .top) {
                if let message = messages.current {
                    MessageBannerView(
                        message: message,
                        text: localizer(message.text),
                        actionTitle: message.actionTitle.map { (key: LKey) -> String in localizer(key) },
                        onDismiss: { messages.dismiss() },
                        onAction: { messages.performAction() }
                    )
                    .padding(.horizontal, MahamSpacing.normal)
                    .padding(.top, MahamSpacing.small)
                    .transition(.move(edge: .top).combined(with: .opacity))
                    .id(message.id)
                }
            }
            .animation(.easeInOut(duration: 0.25), value: messages.current)
            .onChange(of: messages.current) { _, newMessage in
                announce(newMessage)
            }
            .sensoryFeedback(trigger: messages.current) { (_: AppMessage?, newMessage: AppMessage?) -> SensoryFeedback? in
                feedback(for: newMessage)
            }
    }

    private func feedback(for message: AppMessage?) -> SensoryFeedback? {
        guard givesHaptics, let haptic: AppMessage.Feedback = message?.kind.feedback else { return nil }
        switch haptic {
        case .success: return SensoryFeedback.success
        case .warning: return SensoryFeedback.warning
        }
    }

    /// A banner appears without taking focus, so VoiceOver is told to read it.
    private func announce(_ message: AppMessage?) {
        guard let message else { return }
        UIAccessibility.post(notification: .announcement, argument: localizer(message.text))
    }
}

/// The banner itself: a solid card, so the message stays readable over any screen. A tap
/// on the message removes it; the button under it, when there is one, takes the next step.
private struct MessageBannerView: View {
    let message: AppMessage
    let text: String
    let actionTitle: String?
    let onDismiss: () -> Void
    let onAction: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            Button(action: onDismiss) {
                messageLine
            }
            .buttonStyle(.plain)
            if let actionTitle {
                MahamButton(actionTitle, systemImage: "arrow.forward", kind: .secondary, size: .compact, action: onAction)
            }
        }
        .padding(MahamSpacing.normal)
        .frame(maxWidth: MahamSize.readableWidth, alignment: .leading)
        .background(MahamColor.surface, in: RoundedRectangle.mahamRounded(MahamRadius.normal))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.normal)
                .strokeBorder(tone.color.opacity(0.5), lineWidth: 1)
        }
        .shadow(color: Color.black.opacity(0.18), radius: 16, x: 0, y: 6)
    }

    private var messageLine: some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            // A status symbol inside text takes the text's size.
            Image(systemName: symbolName)
                .font(MahamFont.label.weight(.semibold))
                .foregroundStyle(tone.color)
                .accessibilityHidden(true)
            Text(text)
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textPrimary)
                .multilineTextAlignment(.leading)
                .fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, minHeight: MahamSize.minimumTapTarget, alignment: .leading)
        .contentShape(Rectangle())
    }

    private var tone: StatusTone {
        switch message.kind {
        case .success: return .success
        case .error: return .danger
        case .info: return .info
        }
    }

    private var symbolName: String {
        switch message.kind {
        case .success: return "checkmark.circle.fill"
        case .error: return "exclamationmark.circle.fill"
        case .info: return "info.circle.fill"
        }
    }
}
