import Foundation
import Observation
import MahamCore

/// A short message shown over the current screen: the result of an action, or a failure
/// that does not replace the screen's content.
public struct AppMessage: Identifiable, Hashable, Sendable {
    public enum Kind: Sendable, Hashable {
        case success
        case error
        case info

        /// What the phone does as the message appears, so that a guard who cannot read the
        /// banner still feels whether it worked. A plain notice gives none.
        public var feedback: Feedback? {
            switch self {
            case .success: return .success
            case .error: return .warning
            case .info: return nil
            }
        }
    }

    /// The haptic that goes with a message.
    public enum Feedback: Sendable, Hashable {
        case success
        case warning
    }

    public let id: UUID
    public let kind: Kind
    public let text: DisplayText
    /// The words of the message's one button, the next step ("Open Settings"). Nil when the
    /// message has none. `MessageCenter.performAction()` takes the step.
    public let actionTitle: LKey?

    public init(id: UUID = UUID(), kind: Kind, text: DisplayText, actionTitle: LKey? = nil) {
        self.id = id
        self.kind = kind
        self.text = text
        self.actionTitle = actionTitle
    }
}

/// The next step a message offers, such as "Open Settings" under "Please enable location
/// services in settings.". The model that posts the message knows how to take it.
public struct MessageAction {
    public let title: LKey
    public let perform: @MainActor () -> Void

    public init(title: LKey, perform: @escaping @MainActor () -> Void) {
        self.title = title
        self.perform = perform
    }

    /// The app's page in the system Settings, where location and the camera are allowed.
    @MainActor
    public static func openSettings(_ settings: any AppSettingsOpener) -> MessageAction {
        MessageAction(title: .openSettingsButtonLabel) {
            settings.openAppSettings()
        }
    }
}

/// The app's one channel for banner messages. Any view model or view can post to it; the
/// root view draws the current message above whatever is on screen.
///
/// One message is visible at a time and a new one replaces it, as a snackbar does. It goes
/// away by itself, or at once when the user dismisses it: a success or a notice after
/// `displayDuration`, an error after `errorDisplayDuration`, which is longer so that an
/// older reader can finish it and take its next step.
@MainActor
@Observable
public final class MessageCenter {
    public typealias Sleep = @Sendable (Duration) async throws -> Void

    public private(set) var current: AppMessage?

    public let displayDuration: Duration
    public let errorDisplayDuration: Duration

    @ObservationIgnored private let sleep: Sleep
    @ObservationIgnored private var dismissal: Task<Void, Never>?
    /// The step of the visible message's button.
    @ObservationIgnored private var currentAction: MessageAction?

    public init(
        displayDuration: Duration = .seconds(4),
        errorDisplayDuration: Duration = .seconds(10),
        sleep: @escaping Sleep = { try await Task.sleep(for: $0) }
    ) {
        self.displayDuration = displayDuration
        self.errorDisplayDuration = errorDisplayDuration
        self.sleep = sleep
    }

    /// How long a message of this kind stays.
    public func duration(of kind: AppMessage.Kind) -> Duration {
        kind == .error ? errorDisplayDuration : displayDuration
    }

    public func show(_ text: DisplayText, kind: AppMessage.Kind = .info, action: MessageAction? = nil) {
        let message = AppMessage(kind: kind, text: text, actionTitle: action?.title)
        current = message
        currentAction = action
        dismissal?.cancel()
        let duration = duration(of: kind)
        dismissal = Task { [weak self, sleep] in
            do {
                try await sleep(duration)
            } catch {
                return
            }
            self?.dismiss(message.id)
        }
    }

    public func showSuccess(_ text: DisplayText) {
        show(text, kind: .success)
    }

    /// Shows a failed request's message. Cancellations and the end of the session are not
    /// shown: the first is the app's own doing and the second changes the whole screen.
    public func showError(_ error: APIError) {
        guard !error.isSilent else { return }
        show(error.displayText, kind: .error)
    }

    /// The message's button: the message goes and its step is taken.
    public func performAction() {
        guard current != nil, let action = currentAction else { return }
        dismiss()
        action.perform()
    }

    /// Removes the visible message.
    public func dismiss() {
        dismissal?.cancel()
        dismissal = nil
        current = nil
        currentAction = nil
    }

    /// Removes a message only if it is still the visible one, so the timer of a replaced
    /// message cannot remove its successor.
    private func dismiss(_ id: AppMessage.ID) {
        guard current?.id == id else { return }
        dismissal = nil
        current = nil
        currentAction = nil
    }
}
