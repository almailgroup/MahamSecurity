import Foundation
import Observation
import MahamCore

/// The sign-in screen: an email address or mobile number, and a password.
///
/// What follows an accepted sign-in is not decided here. `SessionStore` fetches the
/// profile and the permissions and changes its state, and `AuthFlow` and the root view
/// follow that state: the two-factor step, or the main shell.
/// The fields of the sign-in form, in screen order.
public enum SignInField: Sendable, Hashable {
    case identifier
    case password
}

@MainActor
@Observable
public final class SignInModel {
    public let identifier: IdentifierField
    public private(set) var isSubmitting = false
    /// Set by a tap on "Continue" while a field is missing or wrong.
    public private(set) var check = FormCheck<SignInField>()

    private var storedPassword = ""
    private var isPasswordEdited = false

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let messages: MessageCenter

    public init(session: SessionStore, messages: MessageCenter) {
        self.session = session
        self.messages = messages
        self.identifier = IdentifierField()
    }

    public var password: String {
        get { storedPassword }
        set {
            guard newValue != storedPassword else { return }
            storedPassword = newValue
            isPasswordEdited = true
        }
    }

    /// The message under the email or mobile field: from its first edit, or for every
    /// field once "Continue" was tapped too early.
    public var identifierError: DisplayText? {
        identifier.error ?? check.shows(identifier.failure?.displayText)
    }

    /// Only emptiness is checked, so that accounts with old, weaker passwords can sign in.
    public var passwordError: DisplayText? {
        check.shows(InputValidator.existingPassword(storedPassword)?.displayText, early: isPasswordEdited)
    }

    /// Both fields are acceptable, edited or not. "Continue" stays tappable either way: a
    /// tap on an incomplete form shows what is missing.
    public var canSubmit: Bool { invalidFields.isEmpty }

    private var invalidFields: [SignInField] {
        FormCheck<SignInField>.failing(
            (.identifier, !identifier.isValid),
            (.password, InputValidator.existingPassword(storedPassword) != nil)
        )
    }

    /// Sends the sign-in. Returns the outcome the server's answer led to, or nil when the
    /// attempt was not made or failed; every failure has been shown as a message, under
    /// its field or in the message centre, by then.
    @discardableResult
    public func submit() async -> SignInOutcome? {
        guard !isSubmitting, check.attempt(invalidFields) else { return nil }
        isSubmitting = true
        defer { isSubmitting = false }

        let credentials = SignInCredentials(identifier: identifier.identifier, password: storedPassword)
        do {
            let outcome = try await session.signIn(credentials)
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
