import Foundation

/// What a completed sign-in yields: the two tokens and the short form of the user.
public struct AuthSession: Sendable, Equatable {
    public let tokens: TokenPair
    public let user: User

    public init(tokens: TokenPair, user: User) {
        self.tokens = tokens
        self.user = user
    }
}

/// How a sign-in attempt that the server accepted ended.
public enum SignInResult: Sendable, Equatable {
    /// The session is stored and ready for authenticated calls.
    case signedIn(AuthSession)
    /// The account has two-factor on. No session exists yet; repeat the sign-in with the
    /// code of the authenticator app.
    case twoFactorRequired
    /// The server accepted the account, but its type may not use the mobile app. The
    /// session was revoked and nothing was stored. The Flutter app shows
    /// `thisUserHasNotLoggedInThroughTheApp` here.
    case accountNotAllowed(AccountType)
}

/// What a one-time code proves (`verifyType`, the server's `tokenVerificationType`). The set
/// is open so that a value this app version does not know is sent back unchanged.
public struct OTPPurpose: RawRepresentable, Sendable, Hashable {
    public let rawValue: Int

    public init(rawValue: Int) {
        self.rawValue = rawValue
    }

    public static let forgotPassword = OTPPurpose(rawValue: 1)
    public static let verifyOldCredential = OTPPurpose(rawValue: 2)
    public static let verifyNewCredential = OTPPurpose(rawValue: 3)
}

/// A one-time code that was sent by SMS or email and is waiting to be typed in.
public struct OTPChallenge: Sendable, Equatable {
    /// Identifies the pending code on the server. Resending replaces it.
    public let token: String
    public let purpose: OTPPurpose
    /// Where the code went: by SMS for `mobile`, by email for `email`.
    public let loginType: LoginType

    public init(token: String, purpose: OTPPurpose, loginType: LoginType) {
        self.token = token
        self.purpose = purpose
        self.loginType = loginType
    }
}

/// A fresh authenticator secret from `PUT /user/auth/generate-google-2fa`. Two-factor is not
/// on until a code generated from it has been confirmed.
public struct TwoFactorSetup: Sendable, Equatable, Decodable, CustomStringConvertible, CustomDebugStringConvertible {
    /// The QR code as a `data:image/png;base64,` URL.
    public let qrCodeDataURL: String?
    /// The Base32 secret, for typing into the authenticator app by hand.
    public let secret: String?

    public init(qrCodeDataURL: String?, secret: String?) {
        self.qrCodeDataURL = qrCodeDataURL
        self.secret = secret
    }

    /// The bytes of the QR code image.
    public var qrCodeImageData: Data? {
        guard let url = qrCodeDataURL,
              let comma = url.firstIndex(of: ","),
              url[..<comma].hasSuffix(";base64") else { return nil }
        return Data(base64Encoded: String(url[url.index(after: comma)...]))
    }

    private enum CodingKeys: String, CodingKey {
        case qrCodeDataURL = "data_url"
        case secret
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        qrCodeDataURL = container.lenientString(.qrCodeDataURL)
        secret = container.lenientString(.secret)
    }

    // The secret, and the QR code that contains it, must never reach a log.
    public var description: String { "TwoFactorSetup(redacted)" }
    public var debugDescription: String { description }
}

/// The body of a sign-in answer. Every member is missing when the server asks for the
/// two-factor code instead.
struct SignInPayload: Decodable, Sendable {
    let accessToken: String?
    let refreshToken: String?
    let user: User?

    private enum CodingKeys: String, CodingKey {
        case accessToken, refreshToken, user
    }

    init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        accessToken = container.lenientString(.accessToken)
        refreshToken = container.lenientString(.refreshToken)
        user = container.lenient(User.self, .user)
    }
}

/// The body of the forgot-password, verify and resend answers.
struct OTPTokenPayload: Decodable, Sendable {
    let token: String?
    let verifyType: Int?
    let type: Int?

    private enum CodingKeys: String, CodingKey {
        case token, verifyType, type
    }

    init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        token = container.lenientString(.token)
        verifyType = container.lenientInt(.verifyType)
        type = container.lenientInt(.type)
    }
}
