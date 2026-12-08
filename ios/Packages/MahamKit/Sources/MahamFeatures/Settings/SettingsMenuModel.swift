import Foundation
import Observation
import MahamCore

/// The Settings destination: the menu of the signed-in account, the two-factor switch and
/// the appearance choices that open in place.
@MainActor
@Observable
public final class SettingsMenuModel {
    /// Whether "Change Theme" is open.
    public private(set) var isThemeExpanded = false
    /// The dialog that turns two-factor off. Nil while it is closed.
    public private(set) var disableTwoFactor: DisableTwoFactorModel?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let counts: PendingCounts
    @ObservationIgnored private let users: any UserRepository
    @ObservationIgnored private let messages: MessageCenter

    public init(
        session: SessionStore,
        navigation: NavigationState,
        counts: PendingCounts,
        users: any UserRepository,
        messages: MessageCenter
    ) {
        self.session = session
        self.navigation = navigation
        self.counts = counts
        self.users = users
        self.messages = messages
    }

    public var sections: [SettingsSection] {
        SettingsMenu.sections(user: session.user, access: session.access, summary: counts.summary)
    }

    /// The signed-in account, for the row that opens the profile menu. Nil without a user.
    public var account: ProfileHeader? {
        guard session.user != nil else { return nil }
        return ProfileHeader(user: session.user, access: session.access)
    }

    /// Fetches the badges. Call it when the screen appears.
    public func refresh() async {
        await counts.refresh()
    }

    public func openProfile() {
        navigation.push(.profileMenu)
    }

    public func select(_ entry: MenuEntry) {
        switch entry.content {
        case .action(.open(let route)):
            navigation.push(route)
        case .twoFactorSwitch(let isOn):
            // Turning it on is a screen of four steps; turning it off asks for one code.
            if isOn {
                disableTwoFactor = DisableTwoFactorModel(session: session, users: users, messages: messages)
            } else {
                navigation.push(.twoFactorStatus)
            }
        case .themeOptions:
            isThemeExpanded.toggle()
        case .action(.returnToDashboard), .action(.askToDeleteAccount), .action(.askToSignOut), .group:
            // Not rows of this menu; a group opens in place, which is the view's business.
            break
        }
    }

    public func closeDisableTwoFactor() {
        disableTwoFactor = nil
    }
}

/// What the authenticator code fields share: digits only, at most six, and an error that
/// appears once the field has been touched.
public struct AuthenticatorCodeInput: Sendable, Equatable {
    public private(set) var text = ""
    public private(set) var isEdited = false

    public init() {}

    public mutating func set(_ newValue: String) {
        let digits = DigitInput.normalized(newValue, maxLength: InputLimits.authenticatorCodeLength)
        guard digits != text else { return }
        text = digits
        isEdited = true
    }

    /// Shows the error of a field that was submitted before anything was typed.
    public mutating func markEdited() {
        isEdited = true
    }

    public var isValid: Bool {
        InputValidator.authenticatorCode(text) == nil
    }

    public var error: DisplayText? {
        isEdited ? InputValidator.authenticatorCode(text)?.displayText : nil
    }
}

/// The one field of the dialog that turns two-factor authentication off.
public enum DisableTwoFactorField: Sendable, Hashable {
    case code
}

/// The dialog that turns two-factor authentication off: one code of the authenticator app.
/// Each opening of the dialog is a new instance, which is its identity.
@MainActor
@Observable
public final class DisableTwoFactorModel: Identifiable {
    public private(set) var isSubmitting = false
    /// Set by a tap on "Disable" while the code is missing or short.
    public private(set) var check = FormCheck<DisableTwoFactorField>()
    /// Set when the server turned two-factor off; the dialog closes.
    public private(set) var isCompleted = false

    private var input = AuthenticatorCodeInput()

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let users: any UserRepository
    @ObservationIgnored private let messages: MessageCenter

    public init(session: SessionStore, users: any UserRepository, messages: MessageCenter) {
        self.session = session
        self.users = users
        self.messages = messages
    }

    public var code: String {
        get { input.text }
        set { input.set(newValue) }
    }

    public var codeError: DisplayText? {
        input.error ?? check.shows(InputValidator.authenticatorCode(input.text)?.displayText)
    }

    /// The code is complete and nothing is under way.
    public var canSubmit: Bool {
        input.isValid && isSubmitAvailable
    }

    /// "Disable" is tappable: nothing is being sent and two-factor is not off yet. An
    /// incomplete code does not grey it; a tap then shows the code's message.
    public var isSubmitAvailable: Bool {
        !isSubmitting && !isCompleted
    }

    /// Sends the code. The same call turns two-factor on when it is off, so it is only
    /// sent from here while the profile says it is on. A wrong code is shown as a message
    /// and the dialog stays open.
    public func submit() async {
        guard isSubmitAvailable, session.user?.isTwoFactorEnabled == true else { return }
        guard check.attempt(input.isValid ? [] : [.code]) else { return }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            try await users.toggleTwoFactor(code: input.text)
            if var user = session.user {
                user.twoFactorStatus = .disabled
                // The server deletes the secret when it turns two-factor off.
                user.hasTwoFactorSecret = false
                session.replaceUser(user)
            }
            isCompleted = true
        } catch {
            messages.showFailure(error)
        }
    }
}
