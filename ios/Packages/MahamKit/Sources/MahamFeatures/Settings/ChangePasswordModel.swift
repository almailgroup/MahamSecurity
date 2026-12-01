import Foundation
import Observation
import MahamCore

/// Change password: the current password, and the new one twice.
@MainActor
@Observable
public final class ChangePasswordModel {
    public private(set) var isSubmitting = false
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
        isCurrentEdited ? InputValidator.existingPassword(storedCurrent)?.displayText : nil
    }

    /// The password rule first; then, once both fields have text, "must differ from the
    /// current password".
    public var newPasswordError: DisplayText? {
        isNewEdited ? InputValidator.newPassword(storedNew, current: storedCurrent)?.displayText : nil
    }

    /// It follows the new-password field as well, so correcting either one clears it.
    public var confirmationError: DisplayText? {
        guard isConfirmationEdited else { return nil }
        return InputValidator.confirmPassword(storedConfirmation, matching: storedNew)?.displayText
    }

    public var canSubmit: Bool {
        InputValidator.existingPassword(storedCurrent) == nil
            && InputValidator.newPassword(storedNew, current: storedCurrent) == nil
            && InputValidator.confirmPassword(storedConfirmation, matching: storedNew) == nil
    }

    /// Stores the new password. A refusal, such as a wrong current password, is shown as a
    /// message and the form stays as typed.
    public func submit() async {
        guard canSubmit, !isSubmitting, !showsCompleted else { return }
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
