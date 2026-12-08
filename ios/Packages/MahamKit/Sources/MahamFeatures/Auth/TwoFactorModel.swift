import Foundation
import Observation
import MahamCore

/// The two-factor step of a sign-in: the six-digit code of the authenticator app.
///
/// The identifier and the password of the attempt wait in `SessionStore`, in memory only.
/// Leaving the step cancels the attempt.
/// The one field of the two-factor step.
public enum TwoFactorField: Sendable, Hashable {
    case code
}

@MainActor
@Observable
public final class TwoFactorModel {
    public private(set) var isSubmitting = false
    /// Set by a tap on "Continue" while the code is missing or short.
    public private(set) var check = FormCheck<TwoFactorField>()

    private var storedCode = ""
    private var isEdited = false

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter

    public init(session: SessionStore, messages: MessageCenter) {
        self.session = session
        self.messages = messages
    }

    /// Digits only, at most six.
    public var code: String {
        get { storedCode }
        set {
            let digits = DigitInput.normalized(newValue, maxLength: InputLimits.authenticatorCodeLength)
            guard digits != storedCode else { return }
            storedCode = digits
            isEdited = true
        }
    }

    /// Shown from the first edit on, or once "Continue" was tapped too early: "enter the
    /// code" for an empty field, "enter a valid code" for fewer than six digits.
    public var codeError: DisplayText? {
        check.shows(InputValidator.authenticatorCode(storedCode)?.displayText, early: isEdited)
    }

    /// The code is complete. "Continue" stays tappable either way.
    public var canSubmit: Bool {
        InputValidator.authenticatorCode(storedCode) == nil
    }

    /// Sends the sign-in again with the code. A wrong code is shown as a message and the
    /// step stays open.
    @discardableResult
    public func submit() async -> SignInOutcome? {
        guard !isSubmitting, check.attempt(canSubmit ? [] : [.code]) else { return nil }
        isSubmitting = true
        defer { isSubmitting = false }

        do {
            let outcome = try await session.verifyTwoFactor(code: storedCode)
            if case .accountNotAllowed = outcome {
                messages.show(.key(.thisUserHasNotLoggedInThroughTheApp), kind: .error)
            }
            return outcome
        } catch {
            messages.showSignInError(error)
            return nil
        }
    }
}
