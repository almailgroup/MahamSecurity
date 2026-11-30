import Foundation

public struct LiveAuthRepository: AuthRepository {
    /// The marker the server sends instead of a session when two-factor is on. It is the one
    /// response message that is a fixed code, not translated text.
    static let twoFactorMarker = "2fa_enable"

    /// The pauses between the three attempts to fetch the push token, as in the Flutter app.
    public static let defaultPushTokenRetryDelays: [TimeInterval] = [0.4, 0.8]

    private let client: APIClient
    private let tokenStore: any TokenStore
    private let device: any DeviceIdentityProvider
    private let pushTokenRetryDelays: [TimeInterval]

    /// - Parameters:
    ///   - tokenStore: The same store the client reads its access token from.
    ///   - pushTokenRetryDelays: One pause per extra attempt at fetching the push token.
    public init(
        client: APIClient,
        tokenStore: any TokenStore,
        device: any DeviceIdentityProvider,
        pushTokenRetryDelays: [TimeInterval] = LiveAuthRepository.defaultPushTokenRetryDelays
    ) {
        self.client = client
        self.tokenStore = tokenStore
        self.device = device
        self.pushTokenRetryDelays = pushTokenRetryDelays
    }

    // MARK: Sign-in

    public func signIn(_ credentials: SignInCredentials) async throws -> SignInResult {
        let request = try await signInRequest(path: "/user/auth/login", credentials, authenticatorCode: nil)
        let response = try await client.send(request, as: SignInPayload.self)
        if response.message == Self.twoFactorMarker {
            return .twoFactorRequired
        }
        return try await conclude(response.data)
    }

    public func signIn(_ credentials: SignInCredentials, authenticatorCode: String) async throws -> SignInResult {
        let request = try await signInRequest(
            path: "/user/auth/google2fa-login",
            credentials,
            authenticatorCode: TextRules.trim(authenticatorCode)
        )
        return try await conclude(try await client.send(request, as: SignInPayload.self).data)
    }

    private func signInRequest(
        path: String,
        _ credentials: SignInCredentials,
        authenticatorCode: String?
    ) async throws -> APIRequest {
        async let pushToken = pushTokenForSignIn()
        async let deviceID = device.deviceID()
        let body = SignInBody(
            type: credentials.identifier.loginType.rawValue,
            email: credentials.identifier.email,
            mobile: credentials.identifier.mobile,
            password: credentials.password,
            pushToken: await pushToken,
            deviceId: await deviceID,
            deviceType: "M",
            otp: authenticatorCode
        )
        return APIRequest(.post, path, body: try .encoding(body))
    }

    /// Up to three attempts. When all fail the sign-in still goes ahead, with an empty token,
    /// and the device simply receives no push notifications until the next sign-in.
    private func pushTokenForSignIn() async -> String? {
        var pauses = pushTokenRetryDelays.makeIterator()
        while true {
            do {
                return try await device.pushToken()
            } catch {
                guard let pause = pauses.next() else { return "" }
                if pause > 0 {
                    try? await Task.sleep(nanoseconds: UInt64(pause * 1_000_000_000))
                }
                if Task.isCancelled { return "" }
            }
        }
    }

    private func conclude(_ payload: SignInPayload) async throws -> SignInResult {
        let malformed = APIError.invalidResponse(.undecodable("The sign-in response carries no session."))
        guard let accessToken = payload.accessToken, !accessToken.isEmpty else {
            throw malformed
        }
        guard let user = payload.user else {
            await revoke(accessToken: accessToken)
            throw malformed
        }
        // The account type is checked before anything is stored: a session of a type the app
        // does not support must not be found by the next launch.
        guard user.accountType.allowsMobileSignIn else {
            await revoke(accessToken: accessToken)
            return .accountNotAllowed(user.accountType)
        }
        let tokens = TokenPair(accessToken: accessToken, refreshToken: payload.refreshToken ?? "")
        await tokenStore.save(tokens)
        return .signedIn(AuthSession(tokens: tokens, user: user))
    }

    /// The server registered this device's push token when it created the session, so a
    /// refused session is logged out rather than just forgotten. Failure changes nothing for
    /// the user and is ignored.
    private func revoke(accessToken: String) async {
        let request = logOutRequest(deviceID: await device.deviceID())
        _ = try? await client.perform(request, authorizedBy: accessToken)
    }

    // MARK: Forgotten password

    public func requestPasswordReset(for identifier: SignInIdentifier) async throws -> OTPChallenge {
        let body = ForgotPasswordBody(
            mobile: identifier.mobile,
            email: identifier.email,
            type: identifier.loginType.rawValue
        )
        let request = APIRequest(.post, "/user/auth/forgot-password", body: try .encoding(body))
        let payload = try await client.send(request, as: OTPTokenPayload.self).data
        return OTPChallenge(
            token: try Self.requireToken(payload),
            purpose: OTPPurpose(rawValue: payload.verifyType ?? OTPPurpose.forgotPassword.rawValue),
            loginType: payload.type.flatMap(LoginType.init(rawValue:)) ?? identifier.loginType
        )
    }

    public func verifyOneTimeCode(_ code: String, for challenge: OTPChallenge) async throws -> String {
        let body = VerifyOTPBody(
            otp: code,
            token: challenge.token,
            verifyType: challenge.purpose.rawValue,
            type: challenge.loginType.rawValue
        )
        let request = APIRequest(.post, "/user/auth/verify-otp", body: try .encoding(body))
        return try Self.requireToken(try await client.send(request, as: OTPTokenPayload.self).data)
    }

    public func resendOneTimeCode(for challenge: OTPChallenge) async throws -> OTPChallenge {
        let body = ResendOTPBody(preToken: challenge.token, type: challenge.loginType.rawValue)
        let request = APIRequest(.post, "/user/auth/resend-otp", body: try .encoding(body))
        let payload = try await client.send(request, as: OTPTokenPayload.self).data
        return OTPChallenge(
            token: try Self.requireToken(payload),
            purpose: payload.verifyType.map(OTPPurpose.init(rawValue:)) ?? challenge.purpose,
            loginType: challenge.loginType
        )
    }

    public func resetPassword(
        token: String,
        loginType: LoginType,
        newPassword: String,
        confirmPassword: String
    ) async throws {
        let body = ResetPasswordBody(
            type: loginType.rawValue,
            token: token,
            password: newPassword,
            confirmPassword: confirmPassword
        )
        try await client.perform(APIRequest(.post, "/user/auth/reset-password", body: try .encoding(body)))
    }

    private static func requireToken(_ payload: OTPTokenPayload) throws -> String {
        guard let token = payload.token, !token.isEmpty else {
            throw APIError.invalidResponse(.undecodable("The response carries no token."))
        }
        return token
    }

    // MARK: Sign-out

    public func signOut() async throws {
        do {
            try await client.perform(logOutRequest(deviceID: await device.deviceID()))
        } catch APIError.sessionEnded {
            // The server had already dropped the session, which is what was asked for.
        }
        await clearLocalSession()
    }

    public func endSession() async {
        if await tokenStore.tokens() != nil {
            _ = try? await client.perform(logOutRequest(deviceID: await device.deviceID()))
        }
        await clearLocalSession()
    }

    private func logOutRequest(deviceID: String) -> APIRequest {
        APIRequest(.patch, "/user/auth/log-out", query: ["deviceId": deviceID])
    }

    private func clearLocalSession() async {
        await device.deletePushToken()
        await tokenStore.clear()
    }
}

// Members that are nil are left out of the JSON, as in the Flutter request models.

private struct SignInBody: Encodable {
    let type: Int
    let email: String?
    let mobile: String?
    let password: String
    let pushToken: String?
    let deviceId: String
    let deviceType: String
    let otp: String?
}

private struct ForgotPasswordBody: Encodable {
    let mobile: String?
    let email: String?
    let type: Int
}

private struct VerifyOTPBody: Encodable {
    let otp: String
    let token: String
    let verifyType: Int
    let type: Int
}

private struct ResendOTPBody: Encodable {
    let preToken: String
    let type: Int
}

private struct ResetPasswordBody: Encodable {
    let type: Int
    let token: String
    let password: String
    let confirmPassword: String
}
