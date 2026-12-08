import Foundation
import Observation
import MahamCore

/// The time source of a countdown: the current time, and a pause. Tests supply their own.
public struct Timekeeper: Sendable {
    public var now: @Sendable () -> Date
    public var sleep: @Sendable (Duration) async throws -> Void

    public init(
        now: @escaping @Sendable () -> Date,
        sleep: @escaping @Sendable (Duration) async throws -> Void
    ) {
        self.now = now
        self.sleep = sleep
    }

    public static let system = Timekeeper(now: { Date() }, sleep: { try await Task.sleep(for: $0) })
}

/// What a verified one-time code yields: the token and the kind of identifier the
/// reset-password call needs.
public struct PasswordResetGrant: Sendable, Equatable {
    public let token: String
    public let loginType: LoginType

    public init(token: String, loginType: LoginType) {
        self.token = token
        self.loginType = loginType
    }
}

/// The one field of the one-time code screen.
public enum OneTimeCodeFormField: Sendable, Hashable {
    case code
}

/// The one-time code screen of the forgot-password flow: a four-digit code, and a new code
/// on request once a minute.
///
/// The code's lifetime is the server's business: a wrong or expired code is refused there
/// and its message is shown.
@MainActor
@Observable
public final class OneTimeCodeModel {
    /// How long "Resend Code" stays unavailable after the code was sent or sent again.
    public static let resendInterval: TimeInterval = 60

    /// Where the code went, wrapped so that a mobile number keeps its order inside
    /// right-to-left text.
    public let destination: String
    public let isSentToMobile: Bool

    public private(set) var isSubmitting = false
    public private(set) var isResending = false
    /// Set by a tap on "Continue" while the code is missing or short.
    public private(set) var check = FormCheck<OneTimeCodeFormField>()
    /// Whole seconds until "Resend Code" is offered. Zero means it is offered now.
    public private(set) var remainingSeconds = Int(OneTimeCodeModel.resendInterval)
    /// Set when the server accepted the code. Nothing more can be sent from this screen.
    public private(set) var grant: PasswordResetGrant?
    /// True from the moment the code was accepted until the user has confirmed the
    /// "verified" message; the flow then goes on to the new password.
    public private(set) var showsVerified = false

    private var storedCode = ""

    /// The pending code on the server. Resending replaces it.
    @ObservationIgnored private var challenge: OTPChallenge
    @ObservationIgnored private var resendAllowedAt: Date
    @ObservationIgnored private let auth: any AuthRepository
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var countdown: Task<Void, Never>?

    public init(
        delivery: OneTimeCodeDelivery,
        auth: any AuthRepository,
        messages: MessageCenter,
        timekeeper: Timekeeper = .system
    ) {
        self.destination = DirectionalText.leftToRight(delivery.destination)
        self.isSentToMobile = delivery.isSentToMobile
        self.challenge = delivery.challenge
        self.auth = auth
        self.messages = messages
        self.timekeeper = timekeeper
        self.resendAllowedAt = timekeeper.now().addingTimeInterval(Self.resendInterval)
        startCountdown()
    }

    /// Digits only, at most four.
    public var code: String {
        get { storedCode }
        set {
            let digits = DigitInput.normalized(newValue, maxLength: InputLimits.oneTimeCodeLength)
            guard digits != storedCode else { return }
            storedCode = digits
        }
    }

    public var isBusy: Bool { isSubmitting || isResending }

    /// The code is complete. "Continue" stays tappable either way.
    public var canSubmit: Bool {
        InputValidator.oneTimeCode(storedCode) == nil
    }

    /// The message under the code once "Continue" was tapped too early. The Flutter
    /// screen has none of its own (it only greys the button), so the authenticator code's
    /// two messages are used, which say the same thing.
    public var codeError: DisplayText? {
        let message: DisplayText? = switch InputValidator.oneTimeCode(storedCode) {
        case .required: .key(.pleaseEnterVerificationCode)
        case .invalidLength: .key(.pleaseEnterValidVerificationCode)
        case nil: nil
        }
        return check.shows(message)
    }

    public var canResend: Bool { remainingSeconds == 0 }

    /// The argument of the "… seconds" text: two digits, as the Flutter app pads them.
    public var remainingSecondsText: String {
        remainingSeconds < 10 ? "0\(remainingSeconds)" : String(remainingSeconds)
    }

    /// Sends the code for checking. A refusal is shown as a message and the typed code
    /// stays in the field.
    public func submit() async {
        guard !isBusy, grant == nil, check.attempt(canSubmit ? [] : [.code]) else { return }
        isSubmitting = true
        defer { isSubmitting = false }

        let current = challenge
        do {
            let token = try await auth.verifyOneTimeCode(storedCode, for: current)
            grant = PasswordResetGrant(token: token, loginType: current.loginType)
            showsVerified = true
            stop()
        } catch {
            messages.showSignInError(error)
        }
    }

    /// Asks for a new code. The minute starts again at once, whatever the answer, so the
    /// request cannot be repeated in a hurry; the new code replaces the old one.
    public func resend() async {
        guard canResend, !isBusy, grant == nil else { return }
        isResending = true
        defer { isResending = false }
        startCountdown()

        do {
            challenge = try await auth.resendOneTimeCode(for: challenge)
            messages.showSuccess(.key(.successfullyResentCode))
        } catch {
            messages.showSignInError(error)
        }
    }

    /// Closes the "verified" message. `AuthFlow.continueAfterVerification()` calls it.
    func acknowledgeVerified() {
        showsVerified = false
    }

    /// Reads the clock again. The countdown is measured against the time the code was
    /// sent, so it is right after the app was in the background, for example while the
    /// user read the code in another app.
    @discardableResult
    public func refreshCountdown() -> Int {
        let left = resendAllowedAt.timeIntervalSince(timekeeper.now())
        let seconds = max(0, Int(left.rounded(.up)))
        if seconds != remainingSeconds {
            remainingSeconds = seconds
        }
        return seconds
    }

    /// Ends the countdown. Called when the screen is left for good.
    public func stop() {
        countdown?.cancel()
        countdown = nil
    }

    private func startCountdown() {
        resendAllowedAt = timekeeper.now().addingTimeInterval(Self.resendInterval)
        remainingSeconds = Int(Self.resendInterval)
        countdown?.cancel()
        countdown = Task { [weak self, timekeeper] in
            while !Task.isCancelled {
                do {
                    try await timekeeper.sleep(.seconds(1))
                } catch {
                    return
                }
                guard let self, !Task.isCancelled else { return }
                if self.refreshCountdown() == 0 { return }
            }
        }
    }
}
