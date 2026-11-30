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
    }

    public let id: UUID
    public let kind: Kind
    public let text: DisplayText

    public init(id: UUID = UUID(), kind: Kind, text: DisplayText) {
        self.id = id
        self.kind = kind
        self.text = text
    }
}

/// The app's one channel for banner messages. Any view model or view can post to it; the
/// root view draws the current message above whatever is on screen.
///
/// One message is visible at a time and a new one replaces it, as a snackbar does. It goes
/// away by itself after `displayDuration`, or at once when the user dismisses it.
@MainActor
@Observable
public final class MessageCenter {
    public typealias Sleep = @Sendable (Duration) async throws -> Void

    public private(set) var current: AppMessage?

    public let displayDuration: Duration

    @ObservationIgnored private let sleep: Sleep
    @ObservationIgnored private var dismissal: Task<Void, Never>?

    public init(
        displayDuration: Duration = .seconds(4),
        sleep: @escaping Sleep = { try await Task.sleep(for: $0) }
    ) {
        self.displayDuration = displayDuration
        self.sleep = sleep
    }

    public func show(_ text: DisplayText, kind: AppMessage.Kind = .info) {
        let message = AppMessage(kind: kind, text: text)
        current = message
        dismissal?.cancel()
        dismissal = Task { [weak self, sleep, displayDuration] in
            do {
                try await sleep(displayDuration)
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

    /// Removes the visible message.
    public func dismiss() {
        dismissal?.cancel()
        dismissal = nil
        current = nil
    }

    /// Removes a message only if it is still the visible one, so the timer of a replaced
    /// message cannot remove its successor.
    private func dismiss(_ id: AppMessage.ID) {
        guard current?.id == id else { return }
        dismissal = nil
        current = nil
    }
}
