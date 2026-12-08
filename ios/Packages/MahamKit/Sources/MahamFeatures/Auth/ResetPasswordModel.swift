import Foundation
import Observation
import MahamCore

/// The fields of the reset-password form, in screen order.
public enum ResetPasswordField: Sendable, Hashable {
    case password
    case confirmation
}

/// The reset-password screen: the new password, twice.
@MainActor
@Observable
public final class ResetPasswordModel {
    public private(set) var isSubmitting = false
    /// Set by a tap on "Continue" while a field is missing or wrong.
    public private(set) var check = FormCheck<ResetPasswordField>()
    /// Set when the server stored the new password. Nothing more can be sent from this
    /// screen.
    public private(set) var isCompleted = false
    /// True from that moment until the user has confirmed the success message; the flow
    /// then returns to sign-in.
    public private(set) var showsCompleted = false

    private var storedPassword = ""
    private var storedConfirmation = ""
    private var isPasswordEdited = false
    private var isConfirmationEdited = false

    @ObservationIgnored private let grant: PasswordResetGrant
    @ObservationIgnored private let auth: any AuthRepository
    @ObservationIgnored private let messages: MessageCenter

    public init(grant: PasswordResetGrant, auth: any AuthRepository, messages: MessageCenter) {
        self.grant = grant
        self.auth = auth
        self.messages = messages
    }

    public var password: String {
        get { storedPassword }
        set {
            guard newValue != storedPassword else { return }
            storedPassword = newValue
            isPasswordEdited = true
        }
    }

    public var confirmation: String {
        get { storedConfirmation }
        set {
            guard newValue != storedConfirmation else { return }
            storedConfirmation = newValue
            isConfirmationEdited = true
        }
    }

    public var passwordError: DisplayText? {
        check.shows(InputValidator.newPassword(storedPassword)?.displayText, early: isPasswordEdited)
    }

    /// "Required" for an empty field, otherwise "does not match" until both are the same.
    /// It follows the password field as well, so correcting either one clears it.
    public var confirmationError: DisplayText? {
        check.shows(
            InputValidator.confirmPassword(storedConfirmation, matching: storedPassword)?.displayText,
            early: isConfirmationEdited
        )
    }

    /// Both fields are acceptable. "Continue" stays tappable either way: a tap before then
    /// shows what is missing.
    public var canSubmit: Bool { invalidFields.isEmpty }

    private var invalidFields: [ResetPasswordField] {
        FormCheck<ResetPasswordField>.failing(
            (.password, InputValidator.newPassword(storedPassword) != nil),
            (.confirmation, InputValidator.confirmPassword(storedConfirmation, matching: storedPassword) != nil)
        )
    }

    /// Closes the success message. `AuthFlow.finishPasswordReset()` calls it.
    func acknowledgeCompleted() {
        showsCompleted = false
    }

    /// Stores the new password. A refusal, such as reusing the old password, is shown as a
    /// message.
    public func submit() async {
        guard !isSubmitting, !isCompleted, check.attempt(invalidFields) else { return }
        isSubmitting = true
        defer { isSubmitting = false }

        do {
            try await auth.resetPassword(
                token: grant.token,
                loginType: grant.loginType,
                newPassword: storedPassword,
                confirmPassword: storedConfirmation
            )
            isCompleted = true
            showsCompleted = true
        } catch {
            messages.showSignInError(error)
        }
    }
}
