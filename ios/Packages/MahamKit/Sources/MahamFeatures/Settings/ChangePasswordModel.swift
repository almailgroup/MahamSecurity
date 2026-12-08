import Foundation
import Observation
import MahamCore

/// The fields of the change-password form, in screen order.
public enum ChangePasswordField: Sendable, Hashable {
    case current
    case new
    case confirmation
}

/// Change password: the current password, and the new one twice.
@MainActor
@Observable
public final class ChangePasswordModel {
    public private(set) var isSubmitting = false
    /// Set by a tap on "Continue" while a field is missing or wrong.
    public private(set) var check = FormCheck<ChangePasswordField>()
    /// True from the moment the server stored the new password until the user has
    /// confirmed the success message; the screen then closes.
    public private(set) var showsCompleted = false

    private var storedCurrent = ""
    private var storedNew = ""
    private var storedConfirmation = ""
    private var isCurrentEdited = false
    private var isNewEdited = false
    private var isConfirmationEdited = false

    @ObservationIgnored private let users: any UserRepository
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter

    public init(users: any UserRepository, navigation: NavigationState, messages: MessageCenter) {
        self.users = users
        self.navigation = navigation
        self.messages = messages
    }

    public var currentPassword: String {
        get { storedCurrent }
        set {
            guard newValue != storedCurrent else { return }
            storedCurrent = newValue
            isCurrentEdited = true
        }
    }

    public var newPassword: String {
        get { storedNew }
        set {
            guard newValue != storedNew else { return }
            storedNew = newValue
            isNewEdited = true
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

    /// Only emptiness is checked, so an account with an old, weaker password can still
    /// change it.
    public var currentPasswordError: DisplayText? {
        check.shows(InputValidator.existingPassword(storedCurrent)?.displayText, early: isCurrentEdited)
    }

    /// The password rule first; then, once both fields have text, "must differ from the
    /// current password".
    public var newPasswordError: DisplayText? {
        check.shows(InputValidator.newPassword(storedNew, current: storedCurrent)?.displayText, early: isNewEdited)
    }

    /// It follows the new-password field as well, so correcting either one clears it.
    public var confirmationError: DisplayText? {
        check.shows(
            InputValidator.confirmPassword(storedConfirmation, matching: storedNew)?.displayText,
            early: isConfirmationEdited
        )
    }

    /// Every field is acceptable. "Continue" stays tappable either way: a tap before then
    /// shows what is missing.
    public var canSubmit: Bool { invalidFields.isEmpty }

    private var invalidFields: [ChangePasswordField] {
        FormCheck<ChangePasswordField>.failing(
            (.current, InputValidator.existingPassword(storedCurrent) != nil),
            (.new, InputValidator.newPassword(storedNew, current: storedCurrent) != nil),
            (.confirmation, InputValidator.confirmPassword(storedConfirmation, matching: storedNew) != nil)
        )
    }

    /// Stores the new password. A refusal, such as a wrong current password, is shown as a
    /// message and the form stays as typed.
    public func submit() async {
        guard !isSubmitting, !showsCompleted, check.attempt(invalidFields) else { return }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            try await users.changePassword(
                current: storedCurrent,
                new: storedNew,
                confirmation: storedConfirmation
            )
            showsCompleted = true
        } catch {
            messages.showFailure(error)
        }
    }

    /// Closes the success message and the screen.
    public func acknowledgeCompleted() {
        guard showsCompleted else { return }
        showsCompleted = false
        navigation.pop()
    }
}
