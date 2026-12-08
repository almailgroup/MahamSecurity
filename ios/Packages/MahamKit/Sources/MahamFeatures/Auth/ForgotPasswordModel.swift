import Foundation
import Observation
import MahamCore

/// A one-time code that is on its way to the user, with what the code screen says about it.
public struct OneTimeCodeDelivery: Sendable, Equatable {
    public let challenge: OTPChallenge
    /// Where the code went, as the screen shows it: the email address as typed, or the
    /// mobile number with its dialling code.
    public let destination: String
    public let isSentToMobile: Bool

    public init(challenge: OTPChallenge, destination: String, isSentToMobile: Bool) {
        self.challenge = challenge
        self.destination = destination
        self.isSentToMobile = isSentToMobile
    }
}

/// The forgot-password screen: the email address or mobile number of the account. An
/// accepted request sends a one-time code there.
/// The one field of the forgot-password form.
public enum ForgotPasswordField: Sendable, Hashable {
    case identifier
}

@MainActor
@Observable
public final class ForgotPasswordModel {
    public let identifier: IdentifierField
    public private(set) var isSubmitting = false
    /// Set by a tap on "Continue" while the field is missing or wrong.
    public private(set) var check = FormCheck<ForgotPasswordField>()

    @ObservationIgnored private let auth: any AuthRepository
    @ObservationIgnored private let messages: MessageCenter

    public init(auth: any AuthRepository, messages: MessageCenter) {
        self.auth = auth
        self.messages = messages
        self.identifier = IdentifierField()
    }

    /// The field is acceptable. "Continue" stays tappable either way: a tap before then
    /// shows what is wrong.
    public var canSubmit: Bool { identifier.isValid }

    /// The message under the field: from its first edit, or once "Continue" was tapped.
    public var identifierError: DisplayText? {
        identifier.error ?? check.shows(identifier.failure?.displayText)
    }

    /// Asks the server to send the code. Returns what the code screen needs, or nil when
    /// the request was not made or failed; a failure has been shown, under the field or as
    /// a message, by then.
    public func submit() async -> OneTimeCodeDelivery? {
        guard !isSubmitting, check.attempt(canSubmit ? [] : [.identifier]) else { return nil }
        isSubmitting = true
        defer { isSubmitting = false }

        let target = identifier.identifier
        do {
            let challenge = try await auth.requestPasswordReset(for: target)
            return OneTimeCodeDelivery(challenge: challenge, target: target)
        } catch {
            messages.showSignInError(error)
            return nil
        }
    }
}

extension OneTimeCodeDelivery {
    init(challenge: OTPChallenge, target: SignInIdentifier) {
        switch target {
        case .email(let address):
            self.init(challenge: challenge, destination: address, isSentToMobile: false)
        case .mobile(let number):
            self.init(challenge: challenge, destination: number, isSentToMobile: true)
        }
    }
}
