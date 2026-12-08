import Foundation
import Observation
import MahamCore

/// The fields of the steps that set another account's password, in screen order.
public enum AccountPasswordField: Sendable, Hashable {
    case code
    case newPassword
    case confirmation
}

/// The step before another account's password is set (Flutter
/// `presentGuardPasswordChangeFlow`). Without two-factor authentication on their own
/// account the user is offered its setup and the flow stops; with it they confirm a code
/// from their authenticator app, and the password screen opens.
@MainActor
@Observable
public final class AccountPasswordGate {
    public enum Step: Sendable, Hashable {
        case idle
        /// "Two-factor authentication must be enabled…", with "Continue" to its setup.
        case needsTwoFactor
        /// "Verify your identity", with the authenticator code.
        case askingCode
    }

    public private(set) var step: Step = .idle
    public private(set) var isVerifying = false
    /// Set by a tap on "Verify" before the six digits are there; each new code starts
    /// without it.
    public private(set) var check = FormCheck<AccountPasswordField>()
    private var storedCode = ""

    @ObservationIgnored private var target: AccountPasswordResetArguments?
    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let users: any UserRepository

    public init(session: SessionStore, navigation: NavigationState, messages: MessageCenter, users: any UserRepository) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.users = users
    }

    /// Starts the flow for one account.
    public func begin(_ arguments: AccountPasswordResetArguments) {
        guard step == .idle, !isVerifying else { return }
        target = arguments
        storedCode = ""
        check.reset()
        step = session.user?.isTwoFactorEnabled == true ? .askingCode : .needsTwoFactor
    }

    /// Digits only, at most six.
    public var code: String {
        get { storedCode }
        set { storedCode = DigitInput.normalized(newValue, maxLength: InputLimits.authenticatorCodeLength) }
    }

    /// "Verify" is enabled once the code has its six digits.
    public var canVerify: Bool {
        isVerifyAvailable && InputValidator.authenticatorCode(storedCode) == nil
    }

    /// "Verify" is tappable while the code is asked for and nothing is being checked.
    public var isVerifyAvailable: Bool {
        step == .askingCode && !isVerifying
    }

    /// Under the code once "Verify" was tapped too early.
    public var codeError: DisplayText? {
        check.shows(InputValidator.authenticatorCode(storedCode)?.displayText)
    }

    /// "Continue" of the two-factor message: opens the setup, and the flow ends there.
    public func openTwoFactorSetup() {
        guard step == .needsTwoFactor else { return }
        step = .idle
        target = nil
        navigation.push(.twoFactorStatus)
    }

    public func cancel() {
        step = .idle
        target = nil
        storedCode = ""
    }

    /// Checks the code; a correct one opens the password screen. A wrong one is shown as
    /// a message and the flow ends, as in the Flutter app.
    public func verify() async {
        guard isVerifyAvailable, let target, check.attempt(canVerify ? [] : [.code]) else { return }
        let code = storedCode
        step = .idle
        storedCode = ""
        isVerifying = true
        defer { isVerifying = false }
        do {
            try await users.verifyTwoFactorCode(code)
            navigation.push(.accountPasswordReset(target))
        } catch {
            TaskErrors.report(error, to: messages)
        }
        self.target = nil
    }
}

/// "Change Password" for another account (Flutter `GuardChangePasswordView`): the new
/// password twice. After the success message the screen closes.
@MainActor
@Observable
public final class AccountPasswordResetModel {
    public let arguments: AccountPasswordResetArguments
    public private(set) var isSubmitting = false
    /// True from the moment the password was stored until the user has confirmed the
    /// success message.
    public private(set) var showsCompleted = false
    /// Set by a tap on "Continue" while a field is missing or wrong.
    public private(set) var check = FormCheck<AccountPasswordField>()

    private var storedNew = ""
    private var storedConfirmation = ""
    private var isNewEdited = false
    private var isConfirmationEdited = false

    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let passwords: any AccountPasswordRepository
    @ObservationIgnored private let changes: EmployeeChangeLog

    public init(
        arguments: AccountPasswordResetArguments,
        navigation: NavigationState,
        messages: MessageCenter,
        passwords: any AccountPasswordRepository,
        changes: EmployeeChangeLog
    ) {
        self.arguments = arguments
        self.navigation = navigation
        self.messages = messages
        self.passwords = passwords
        self.changes = changes
    }

    /// "Enter a new password for Ali…", or the general sentence without a name.
    public var description: DisplayText {
        let name = arguments.name.trimmingCharacters(in: .whitespacesAndNewlines)
        return name.isEmpty ? .key(.employeeChangePasswordDescGeneric) : .key(.employeeChangePasswordDesc, [name])
    }

    /// At most twenty characters, the server's limit.
    public var newPassword: String {
        get { storedNew }
        set {
            let limited = String(newValue.prefix(InputLimits.passwordMaxLength))
            guard limited != storedNew else { return }
            storedNew = limited
            isNewEdited = true
        }
    }

    public var confirmation: String {
        get { storedConfirmation }
        set {
            let limited = String(newValue.prefix(InputLimits.passwordMaxLength))
            guard limited != storedConfirmation else { return }
            storedConfirmation = limited
            isConfirmationEdited = true
        }
    }

    public var newPasswordError: DisplayText? {
        check.shows(EmployeeRules.passwordFailure(storedNew)?.displayText, early: isNewEdited)
    }

    public var confirmationError: DisplayText? {
        check.shows(InputValidator.confirmPassword(storedConfirmation, matching: storedNew)?.displayText, early: isConfirmationEdited)
    }

    /// Both passwords are acceptable and nothing is being sent.
    public var canSubmit: Bool {
        !isSubmitting && invalidFields.isEmpty
    }

    private var invalidFields: [AccountPasswordField] {
        FormCheck<AccountPasswordField>.failing(
            (.newPassword, EmployeeRules.passwordFailure(storedNew) != nil),
            (.confirmation, InputValidator.confirmPassword(storedConfirmation, matching: storedNew) != nil)
        )
    }

    public func submit() async {
        guard !isSubmitting, !showsCompleted, check.attempt(invalidFields) else { return }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            try await passwords.resetPassword(userID: arguments.userID, newPassword: storedNew, confirmation: storedConfirmation)
            changes.recordChange()
            showsCompleted = true
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// Closes the success message and the screen.
    public func acknowledgeCompleted() {
        guard showsCompleted else { return }
        showsCompleted = false
        navigation.pop()
    }
}
