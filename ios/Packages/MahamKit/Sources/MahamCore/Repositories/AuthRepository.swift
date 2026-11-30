import Foundation

/// The email address or mobile number an account is addressed by.
public enum SignInIdentifier: Sendable, Hashable {
    case email(String)
    /// The full number as the server stores it: `+<country code> <number>` with one space.
    case mobile(String)

    /// Reads what was typed into the combined field. Digits only means a mobile number in
    /// the selected country; anything else is an email address. The input is trimmed first.
    public init(input: String, dialCode: String) {
        let trimmed = TextRules.trim(input)
        if TextRules.isOnlyDigits(trimmed) {
            let code = dialCode.hasPrefix("+") ? String(dialCode.dropFirst()) : dialCode
            self = .mobile("+\(code) \(trimmed)")
        } else {
            self = .email(trimmed)
        }
    }

    public var loginType: LoginType {
        switch self {
        case .email: return .email
        case .mobile: return .mobile
        }
    }

    var email: String? {
        if case .email(let value) = self { return value }
        return nil
    }

    var mobile: String? {
        if case .mobile(let value) = self { return value }
        return nil
    }
}

/// An identifier and its password. The two-factor step sends them a second time, so the
/// sign-in flow keeps this value in memory until it is over, and nowhere else.
public struct SignInCredentials: Sendable, Equatable, CustomStringConvertible, CustomDebugStringConvertible {
    public let identifier: SignInIdentifier
    public let password: String

    public init(identifier: SignInIdentifier, password: String) {
        self.identifier = identifier
        self.password = password
    }

    // A password must never reach a log through string interpolation.
    public var description: String { "SignInCredentials(redacted)" }
    public var debugDescription: String { description }
}

/// Signing in, recovering a password and signing out. Every call throws `APIError` only.
///
/// Failures worth telling apart by status (the message is the server's translated text):
/// sign-in answers 404 for an unknown account, a wrong password or an inactive role, and 403
/// for an inactive account, an expired company package or an account type the server
/// refuses on this client; a wrong authenticator code is 400; a wrong or expired one-time
/// code is 422; reusing the old password on reset is 409.
public protocol AuthRepository: Sendable {
    /// `POST /user/auth/login`. Registers this device's push token with the session.
    func signIn(_ credentials: SignInCredentials) async throws -> SignInResult

    /// `POST /user/auth/google2fa-login`: the same sign-in, completed with the code of the
    /// authenticator app. Never returns `.twoFactorRequired`.
    func signIn(_ credentials: SignInCredentials, authenticatorCode: String) async throws -> SignInResult

    /// `POST /user/auth/forgot-password`. Sends a one-time code to the identifier.
    func requestPasswordReset(for identifier: SignInIdentifier) async throws -> OTPChallenge

    /// `POST /user/auth/verify-otp`. Returns the token that proves the code was right; for a
    /// forgot-password challenge it is the token `resetPassword` needs.
    func verifyOneTimeCode(_ code: String, for challenge: OTPChallenge) async throws -> String

    /// `POST /user/auth/resend-otp`. The returned challenge replaces the old one.
    func resendOneTimeCode(for challenge: OTPChallenge) async throws -> OTPChallenge

    /// `POST /user/auth/reset-password`. On success the server signs the account out
    /// everywhere.
    func resetPassword(
        token: String,
        loginType: LoginType,
        newPassword: String,
        confirmPassword: String
    ) async throws

    /// `PATCH /user/auth/log-out`, for a sign-out the user asked for. The server drops the
    /// session and this device's push registration; then the local push token and the stored
    /// tokens are deleted. When the call fails nothing is deleted and the user stays signed
    /// in, as in the Flutter app.
    func signOut() async throws

    /// Ends the session without asking the server's permission: for a forced sign-out, and
    /// for a session the server already dropped. The log-out call is made when tokens are
    /// still stored and its failure is ignored; the local cleanup always happens.
    func endSession() async
}
