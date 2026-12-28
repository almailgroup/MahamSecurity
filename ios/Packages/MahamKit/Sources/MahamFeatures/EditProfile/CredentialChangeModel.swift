import Foundation
import Observation
import MahamCore

/// A verified change of the email address or mobile number. The server stores the new
/// value when its code is accepted; the profile form also sends the token with its next
/// save, which the server takes for the same value.
public struct CredentialChange: Sendable, Hashable {
    public let kind: CredentialKind
    public let token: String
    /// The new email address, or the new number as `+965 55512345`.
    public let value: String
}

/// Changing the email address or mobile number (Flutter `ChangeCredentialScreen`): the
/// code sent to the current one, the new one, and the code sent to the new one. Each code
/// can be sent again once its minute is over.
@MainActor
@Observable
public final class CredentialChangeModel {
    public enum Step: Sendable, Hashable {
        case verifyCurrent
        case enterNew
        case verifyNew
    }

    /// The one field of each step: the code, or the new email address or number.
    public enum Field: Sendable, Hashable {
        case code
        case newValue
    }

    public static let resendInterval: TimeInterval = 60

    public let kind: CredentialKind
    public private(set) var step: Step = .verifyCurrent
    public private(set) var isBusy = false
    /// Whole seconds until a code can be sent again.
    public private(set) var remainingSeconds = Int(CredentialChangeModel.resendInterval)
    /// Set once the new credential's code was accepted.
    public private(set) var result: CredentialChange?
    public private(set) var country: Country = .kuwait
    /// Set by a tap on "Verify" or "Continue" while the step's field is incomplete; each
    /// step starts without it.
    public private(set) var check = FormCheck<Field>()

    private var storedCode = ""
    private var storedNumber = ""
    public var email = ""

    @ObservationIgnored private var token: String
    @ObservationIgnored private var resendAllowedAt: Date
    @ObservationIgnored private let profiles: any ProfileRepository
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let onVerified: @MainActor (CredentialChange) -> Void
    @ObservationIgnored private var countdown: Task<Void, Never>?

    /// - Parameters:
    ///   - token: The token of the code just sent to the current credential.
    ///   - onVerified: Told at once when the new credential's code was accepted, before the
    ///     user confirms: the account already has the new value then.
    public init(
        kind: CredentialKind,
        token: String,
        profiles: any ProfileRepository,
        messages: MessageCenter,
        timekeeper: Timekeeper = .system,
        onVerified: @escaping @MainActor (CredentialChange) -> Void = { (_: CredentialChange) in }
    ) {
        self.kind = kind
        self.token = token
        self.profiles = profiles
        self.messages = messages
        self.timekeeper = timekeeper
        self.onVerified = onVerified
        self.resendAllowedAt = timekeeper.now().addingTimeInterval(Self.resendInterval)
        startCountdown()
    }

    // MARK: Codes

    /// Digits only, at most four.
    public var code: String {
        get { storedCode }
        set {
            let digits = DigitInput.normalized(newValue, maxLength: InputLimits.oneTimeCodeLength)
            guard digits != storedCode else { return }
            storedCode = digits
        }
    }

    /// The code is complete and may be sent now.
    public var canVerify: Bool {
        isVerifyAvailable && InputValidator.oneTimeCode(storedCode) == nil
    }

    /// "Verify" is tappable on a code step while nothing is under way; an incomplete code
    /// does not grey it.
    public var isVerifyAvailable: Bool {
        !isBusy && step != .enterNew
    }

    /// Under the code once "Verify" was tapped before all four digits were there.
    public var codeError: DisplayText? {
        let message: DisplayText? = switch InputValidator.oneTimeCode(storedCode) {
        case .required: .key(.pleaseEnterVerificationCode)
        case .invalidLength: .key(.pleaseEnterValidVerificationCode)
        case nil: nil
        }
        return check.shows(message)
    }

    public var canResend: Bool { remainingSeconds == 0 && !isBusy && step != .enterNew }

    /// Two digits, as the Flutter app pads them.
    public var remainingSecondsText: String {
        remainingSeconds < 10 ? "0\(remainingSeconds)" : String(remainingSeconds)
    }

    public func verify() async {
        guard isVerifyAvailable, check.attempt(canVerify ? [] : [.code]) else { return }
        isBusy = true
        defer { isBusy = false }
        let codeStep: CredentialCodeStep = step == .verifyCurrent ? .current : .new
        do {
            let next = try await profiles.verifyCredentialCode(
                storedCode,
                token: token,
                step: codeStep,
                kind: kind
            )
            storedCode = ""
            check.reset()
            if codeStep == .current {
                token = next
                step = .enterNew
                stop()
            } else {
                let change = CredentialChange(kind: kind, token: next, value: newValue)
                result = change
                stop()
                onVerified(change)
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    public func resend() async {
        guard canResend else { return }
        isBusy = true
        defer { isBusy = false }
        startCountdown()
        do {
            token = try await profiles.resendCredentialCode(token: token, kind: kind)
            storedCode = ""
            messages.showSuccess(.key(.successfullyResentCode))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    // MARK: The new credential

    /// Digits only.
    public var number: String {
        get { storedNumber }
        set {
            let digits = DigitInput.normalized(newValue, maxLength: 15)
            guard digits != storedNumber else { return }
            storedNumber = digits
        }
    }

    public func select(_ country: Country) {
        self.country = country
    }

    /// What is sent: `+965 55512345`, or the email address as typed.
    public var newValue: String {
        switch kind {
        case .mobile: return "+\(country.dialCode) \(storedNumber)"
        case .email: return email.trimmingCharacters(in: .whitespacesAndNewlines)
        }
    }

    /// A number of seven digits or more, or text with an at sign, as the Flutter screen
    /// checks.
    public var canSubmitNew: Bool {
        isSubmitNewAvailable && newValueFailure == nil
    }

    /// "Continue" is tappable on the new value's step while nothing is under way.
    public var isSubmitNewAvailable: Bool {
        !isBusy && step == .enterNew
    }

    private var newValueFailure: DisplayText? {
        switch kind {
        case .mobile:
            if storedNumber.isEmpty { return .key(.pleaseEnterMobileNumber) }
            return storedNumber.count >= 7 ? nil : .key(.errorMobileInvalidFormat)
        case .email:
            if newValue.isEmpty { return .key(.errorEmailAddressRequired) }
            return newValue.contains("@") ? nil : .key(.errorEmailAddressInvalidFormat)
        }
    }

    /// Under the new value once "Continue" was tapped before it was acceptable.
    public var newValueError: DisplayText? {
        check.shows(newValueFailure)
    }

    public func submitNew() async {
        guard isSubmitNewAvailable, check.attempt(newValueFailure == nil ? [] : [.newValue]) else { return }
        isBusy = true
        defer { isBusy = false }
        do {
            token = try await profiles.submitNewCredential(newValue, kind: kind, token: token)
            storedCode = ""
            check.reset()
            step = .verifyNew
            startCountdown()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    // MARK: Countdown

    /// Reads the clock again, for example after the user read the code in another app.
    @discardableResult
    public func refreshCountdown() -> Int {
        let left = resendAllowedAt.timeIntervalSince(timekeeper.now())
        let seconds = max(0, Int(left.rounded(.up)))
        if seconds != remainingSeconds {
            remainingSeconds = seconds
        }
        return seconds
    }

    /// Ends the countdown, when the flow is left or a step needs none.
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
                guard let self else { return }
                if self.refreshCountdown() == 0 { return }
            }
        }
    }
}
