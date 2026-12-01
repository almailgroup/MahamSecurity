import Foundation
import Observation
import MahamCore

/// The sign-in screen: an email address or mobile number, and a password.
///
/// What follows an accepted sign-in is not decided here. `SessionStore` fetches the
/// profile and the permissions and changes its state, and `AuthFlow` and the root view
/// follow that state: the two-factor step, or the main shell.
@MainActor
@Observable
public final class SignInModel {
    public let identifier: IdentifierField
    public private(set) var isSubmitting = false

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

    /// Only emptiness is checked, so that accounts with old, weaker passwords can sign in.
    public var passwordError: DisplayText? {
        isPasswordEdited ? InputValidator.existingPassword(storedPassword)?.displayText : nil
    }

    /// "Continue" is enabled as soon as both fields are acceptable, edited or not.
    public var canSubmit: Bool {
        identifier.isValid && InputValidator.existingPassword(storedPassword) == nil
    }

    /// Sends the sign-in. Returns the outcome the server's answer led to, or nil when the
    /// attempt was not made or failed; every failure has been shown as a message by then.
    @discardableResult
    public func submit() async -> SignInOutcome? {
        guard canSubmit, !isSubmitting else { return nil }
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
