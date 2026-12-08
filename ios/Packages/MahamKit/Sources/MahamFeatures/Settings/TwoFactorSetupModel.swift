import Foundation
import Observation
import MahamCore

/// Puts text on the system clipboard. The app target supplies the real one.
public protocol TextClipboard: Sendable {
    @MainActor func copy(_ text: String)
}

/// Turning two-factor authentication on, in the Flutter app's four steps: get the
/// authenticator app, scan the QR code, keep the backup key, confirm with a code.
///
/// The secret is created when the second step is entered, and again each time it is
/// re-entered from the first; two-factor only turns on when a code made from the latest
/// secret has been confirmed in the last step.
@MainActor
@Observable
public final class TwoFactorSetupModel {
    public enum Step: Int, Sendable, Hashable, CaseIterable, Identifiable {
        case downloadApp = 1
        case scanCode
        case backupKey
        case verify

        public var id: Int { rawValue }

        public var title: LKey {
            switch self {
            case .downloadApp: return .downloadApp
            case .scanCode: return .scanQrCode
            case .backupKey: return .backupKey
            case .verify: return .verify
            }
        }
    }

    /// Google Authenticator in the App Store, as linked by the Flutter app.
    public static let authenticatorAppURL = URL(string: "https://apps.apple.com/us/app/google-authenticator/id388497605")

    public private(set) var step: Step = .downloadApp
    /// True while the secret is being created; the QR code and the key show a placeholder.
    public private(set) var isLoadingSecret = false
    /// The QR code of the secret as image bytes. Nil until it has been created.
    public private(set) var qrCodeImage: Data?
    /// The key to type into the authenticator app by hand, and to keep as a backup.
    public private(set) var secret = ""
    public private(set) var isSubmitting = false
    /// True from the moment two-factor was turned on until the user has confirmed the
    /// success message; the screen then closes.
    public private(set) var showsCompleted = false

    private var input = AuthenticatorCodeInput()
    /// A tap on "Verify" with a missing or short code: the screen scrolls to the field and
    /// the phone gives the warning tap. The field's message is the code input's own.
    public private(set) var check = FormCheck<Field>()

    /// The verify step's one field.
    public enum Field: Hashable, Sendable {
        case code
    }

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let users: any UserRepository
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let clipboard: any TextClipboard
    /// Counts secret requests, so that only the answer to the latest one is shown.
    @ObservationIgnored private var secretRequest = 0

    public init(
        session: SessionStore,
        navigation: NavigationState,
        users: any UserRepository,
        messages: MessageCenter,
        clipboard: any TextClipboard
    ) {
        self.session = session
        self.navigation = navigation
        self.users = users
        self.messages = messages
        self.clipboard = clipboard
    }

    // MARK: Steps

    public var canGoBack: Bool { step != .downloadApp }

    public var isLastStep: Bool { step == .verify }

    /// Moves one step on. Entering the second step asks the server for a new secret.
    public func next() {
        guard let following = Step(rawValue: step.rawValue + 1) else { return }
        step = following
        if following == .scanCode {
            Task { await loadSecret() }
        }
    }

    public func previous() {
        guard let preceding = Step(rawValue: step.rawValue - 1) else { return }
        step = preceding
    }

    /// The step indicator only leads back, never ahead.
    public func jump(to target: Step) {
        guard target.rawValue < step.rawValue else { return }
        step = target
    }

    // MARK: Secret

    public var hasSecret: Bool { !secret.isEmpty }

    /// Asks the server for a new secret. The one shown before stays if the request fails.
    public func loadSecret() async {
        secretRequest += 1
        let request = secretRequest
        isLoadingSecret = true
        defer {
            if request == secretRequest { isLoadingSecret = false }
        }
        do {
            let setup = try await users.generateTwoFactorSecret()
            guard request == secretRequest else { return }
            secret = setup.secret ?? ""
            qrCodeImage = setup.qrCodeImageData
        } catch {
            guard request == secretRequest else { return }
            messages.showFailure(error)
        }
    }

    public func copySecret() {
        guard hasSecret else { return }
        clipboard.copy(secret)
        messages.showSuccess(.key(.copiedToClipboard))
    }

    // MARK: Confirmation

    public var code: String {
        get { input.text }
        set { input.set(newValue) }
    }

    public var codeError: DisplayText? { input.error }

    /// Confirms the secret with a code of the authenticator app. An empty or short code
    /// shows its error and sends nothing; a wrong code is shown as a message.
    public func submit() async {
        guard !isSubmitting, !showsCompleted else { return }
        guard check.attempt(input.isValid ? [] : [.code]) else {
            input.markEdited()
            return
        }
        // The same call turns two-factor off when it is on.
        guard session.user?.isTwoFactorEnabled != true else { return }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            try await users.toggleTwoFactor(code: input.text)
            if var user = session.user {
                user.twoFactorStatus = .enabled
                user.hasTwoFactorSecret = true
                session.replaceUser(user)
            }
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
