import Foundation
import MahamCore

/// What a full-screen error state shows.
public struct ErrorSummary: Hashable, Sendable {
    public let title: DisplayText
    public let message: DisplayText

    public init(title: DisplayText, message: DisplayText) {
        self.title = title
        self.message = message
    }
}

public extension APIError {
    /// One line for a banner or under a form: the server's own message when it sent one
    /// (it is already in the user's language), otherwise the app's text for the kind of
    /// failure.
    var displayText: DisplayText {
        switch self {
        case .http(let failure):
            if let message = failure.message?.trimmingCharacters(in: .whitespacesAndNewlines), !message.isEmpty {
                return .verbatim(message)
            }
            if let fieldMessages = Self.fieldMessages(of: failure) {
                return .verbatim(fieldMessages)
            }
            return .key(failure.status >= 500 ? .serverErrorDescription : .unknownErrorDescription)
        case .noConnection:
            return .key(.internetErrorDescription)
        case .timeout:
            return .key(.timeoutErrorMessage)
        case .invalidResponse:
            return .key(.serverErrorDescription)
        case .cancelled, .sessionEnded, .invalidRequest, .transport:
            return .key(.unknownErrorDescription)
        }
    }

    /// The messages of a refused form (HTTP 422 with one message per field), as the Flutter
    /// app shows them: the message alone when there is one, a bulleted list otherwise. The
    /// server's field order is not kept by the decoder, so the fields are sorted by name.
    private static func fieldMessages(of failure: HTTPFailure) -> String? {
        let messages = failure.fieldErrors
            .sorted { $0.key < $1.key }
            .map { $0.value.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty }
        switch messages.count {
        case 0: return nil
        case 1: return messages[0]
        default: return messages.map { "\u{2022} \($0)" }.joined(separator: "\n")
        }
    }

    /// Title and message for an error state that replaces a screen's content.
    var summary: ErrorSummary {
        let title: LKey
        switch self {
        case .noConnection, .timeout:
            title = .internetErrorTitle
        case .http(let failure) where failure.status >= 500:
            title = .serverErrorTitle
        case .invalidResponse:
            title = .serverErrorTitle
        case .http, .cancelled, .sessionEnded, .invalidRequest, .transport:
            title = .unknownErrorTitle
        }
        return ErrorSummary(title: .key(title), message: displayText)
    }

    /// Failures the user must not be told about: a request the app itself cancelled, and
    /// the end of the session, which the root view answers by showing sign-in.
    var isSilent: Bool {
        self == .cancelled || self == .sessionEnded
    }
}
