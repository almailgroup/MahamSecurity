import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

@Suite("Auth repository: sign-in")
struct AuthRepositorySignInTests {
    static let loginPath = "/api/user/auth/login"
    static let twoFactorLoginPath = "/api/user/auth/google2fa-login"
    static let logOutPath = "/api/user/auth/log-out"

    static let emailCredentials = SignInCredentials(identifier: .email("fahad@example.com"), password: "Sample#Pass1")
    static let mobileCredentials = SignInCredentials(identifier: .mobile("+965 55512345"), password: "Sample#Pass1")

    @Test("signing in by email posts the Flutter body and stores the session")
    func signInByEmail() async throws {
        let (repository, transport, store, _) = try RepositoryFixture.authRepository(
            routes: [Self.loginPath: try RepositoryFixture.signInResponse(userType: 5)]
        )

        let result = try await repository.signIn(Self.emailCredentials)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "POST")
        #expect(request.url?.path == Self.loginPath)
        #expect(request.url?.query == nil)
        #expect(request.bearer == nil)
        #expect(try Fixture.decryptedBody(of: request) == [
            "type": 2,
            "email": "fahad@example.com",
            "password": "Sample#Pass1",
            "pushToken": "fcm-token-1",
            "deviceId": .string(StubDevice.id),
            "deviceType": "M",
        ])

        guard case .signedIn(let session) = result else {
            Issue.record("Expected a session, got \(result).")
            return
        }
        #expect(session.tokens == RepositoryFixture.tokens)
        #expect(session.user.id == "665f1c2ab7e4a1d2c3b4a596")
        #expect(session.user.name == "Fahad Al-Mutairi")
        #expect(session.user.email == "fahad@example.com")
        #expect(session.user.mobile == "+965 55512345")
        #expect(session.user.profileImage == nil)
        #expect(session.user.accountType == .guard)
        #expect(session.user.roleID == nil)
        #expect(session.user.twoFactorStatus == .disabled)
        #expect(await store.tokens() == RepositoryFixture.tokens)
    }

    @Test("signing in by mobile sends type 1 and the mobile number, and no email")
    func signInByMobile() async throws {
        let (repository, transport, _, _) = try RepositoryFixture.authRepository(
            routes: [
                Self.loginPath: try RepositoryFixture.signInResponse(
                    userType: 8,
                    extraUserMembers: #", "attendanceTimezone": "Asia/Kuwait""#
                ),
            ]
        )

        let result = try await repository.signIn(Self.mobileCredentials)

        #expect(try Fixture.decryptedBody(of: try transport.onlyRequest()) == [
            "type": 1,
            "mobile": "+965 55512345",
            "password": "Sample#Pass1",
            "pushToken": "fcm-token-1",
            "deviceId": .string(StubDevice.id),
            "deviceType": "M",
        ])
        guard case .signedIn(let session) = result else {
            Issue.record("Expected a session, got \(result).")
            return
        }
        #expect(session.user.accountType == .siteSupervisor)
        #expect(session.user.attendanceTimezone == "Asia/Kuwait")
    }

    @Test("the 2fa_enable marker asks for the authenticator code and stores nothing")
    func twoFactorRequired() async throws {
        let (repository, transport, store, _) = try RepositoryFixture.authRepository(
            routes: [Self.loginPath: try Fixture.encrypted(#"{"message":"2fa_enable"}"#)]
        )

        let result = try await repository.signIn(Self.emailCredentials)

        #expect(result == .twoFactorRequired)
        #expect(transport.requests.count == 1)
        #expect(await store.tokens() == nil)
    }

    @Test("the two-factor sign-in repeats the body with the trimmed code")
    func signInWithAuthenticatorCode() async throws {
        let (repository, transport, store, _) = try RepositoryFixture.authRepository(
            routes: [Self.twoFactorLoginPath: try RepositoryFixture.signInResponse(userType: 3)]
        )

        let result = try await repository.signIn(Self.emailCredentials, authenticatorCode: " 123456 ")

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "POST")
        #expect(request.url?.path == Self.twoFactorLoginPath)
        #expect(try Fixture.decryptedBody(of: request) == [
            "type": 2,
            "email": "fahad@example.com",
            "password": "Sample#Pass1",
            "pushToken": "fcm-token-1",
            "deviceId": .string(StubDevice.id),
            "deviceType": "M",
            "otp": "123456",
        ])
        guard case .signedIn(let session) = result else {
            Issue.record("Expected a session, got \(result).")
            return
        }
        #expect(session.user.accountType == .company)
        #expect(await store.tokens() == RepositoryFixture.tokens)
    }

    @Test("an account type the app does not support is logged out again and never stored",
          arguments: [(1, AccountType.admin), (2, .subAdmin), (6, .siteManagement), (7, .unknown)])
    func refusedAccountType(userType: Int, expected: AccountType) async throws {
        let (repository, transport, store, _) = try RepositoryFixture.authRepository(
            routes: [
                Self.loginPath: try RepositoryFixture.signInResponse(userType: userType),
                Self.logOutPath: try Fixture.encrypted(#"{"message":"User logged out successfully."}"#),
            ]
        )

        let result = try await repository.signIn(Self.emailCredentials)

        #expect(result == .accountNotAllowed(expected))
        #expect(await store.tokens() == nil)
        let logOut = try #require(transport.requests(to: Self.logOutPath).first)
        #expect(transport.requests.count == 2)
        #expect(logOut.httpMethod == "PATCH")
        #expect(logOut.url?.query == "deviceId=\(StubDevice.id)")
        #expect(logOut.bearer == "access-1")
        #expect(logOut.httpBody == nil)
    }

    @Test("a refused account stays refused when the log-out call fails")
    func refusedAccountTypeWithFailingLogOut() async throws {
        let (client, _, store) = try Fixture.client(handler: RepositoryFixture.server([
            Self.loginPath: try RepositoryFixture.signInResponse(userType: 6),
            Self.logOutPath: Fixture.plain(Fixture.expiredToken, status: 401),
        ]))
        let repository = LiveAuthRepository(client: client, tokenStore: store, device: StubDevice())
        var events = client.sessionEvents.stream().makeAsyncIterator()

        let result = try await repository.signIn(Self.emailCredentials)

        #expect(result == .accountNotAllowed(.siteManagement))
        #expect(await store.tokens() == nil)
        // The refused session was never the app's session, so its 401 ends nothing.
        client.sessionEvents.emit(.ended(.refreshTokenMissing))
        #expect(await events.next() == .ended(.refreshTokenMissing))
    }

    @Test("a user without an account type is refused")
    func missingAccountType() async throws {
        let response = try Fixture.encrypted(
            #"{"data":{"accessToken":"access-1","refreshToken":"refresh-1","user":{"_id":"665f1c2ab7e4a1d2c3b4a596"}}}"#
        )
        let (repository, _, store, _) = try RepositoryFixture.authRepository(
            routes: [Self.loginPath: response, Self.logOutPath: try Fixture.encrypted("{}")]
        )

        #expect(try await repository.signIn(Self.emailCredentials) == .accountNotAllowed(.unknown))
        #expect(await store.tokens() == nil)
    }

    @Test("a success without tokens that is not the two-factor marker is an invalid response",
          arguments: [
            #"{"message":"Login successfully."}"#,
            #"{"message":"Login successfully.","data":{"accessToken":"","refreshToken":"refresh-1","user":{"userType":5}}}"#,
            #"{"message":"Login successfully.","data":{"accessToken":"access-1","refreshToken":"refresh-1"}}"#,
          ])
    func malformedSuccess(body: String) async throws {
        let (repository, _, store, _) = try RepositoryFixture.authRepository(
            routes: [Self.loginPath: try Fixture.encrypted(body)]
        )

        await #expect(throws: APIError.invalidResponse(.undecodable("The sign-in response carries no session."))) {
            try await repository.signIn(Self.emailCredentials)
        }
        #expect(await store.tokens() == nil)
    }

    @Test("a missing refresh token does not block the sign-in")
    func missingRefreshToken() async throws {
        let response = try Fixture.encrypted(#"{"data":{"accessToken":"access-1","user":{"userType":"5"}}}"#)
        let (repository, _, store, _) = try RepositoryFixture.authRepository(routes: [Self.loginPath: response])

        let result = try await repository.signIn(Self.emailCredentials)

        let expected = TokenPair(accessToken: "access-1", refreshToken: "")
        #expect(result == .signedIn(AuthSession(tokens: expected, user: User(accountType: .guard))))
        #expect(await store.tokens() == expected)
    }

    @Test("the server's refusal reaches the caller with its status and text",
          arguments: [404, 403, 422, 400])
    func refusal(status: Int) async throws {
        let (repository, _, store, _) = try RepositoryFixture.authRepository(
            routes: [
                Self.loginPath: Fixture.plain(#"{"error":"The server's own words."}"#, status: status),
                Self.twoFactorLoginPath: Fixture.plain(#"{"error":"The server's own words."}"#, status: status),
            ]
        )
        let expected = APIError.http(HTTPFailure(status: status, message: "The server's own words."))

        await #expect(throws: expected) { try await repository.signIn(Self.emailCredentials) }
        await #expect(throws: expected) {
            try await repository.signIn(Self.emailCredentials, authenticatorCode: "123456")
        }
        #expect(await store.tokens() == nil)
    }

    @Test("a device without a push token leaves the member out")
    func noPushToken() async throws {
        let (repository, transport, _, device) = try RepositoryFixture.authRepository(
            device: StubDevice(push: .token(nil)),
            routes: [Self.loginPath: try RepositoryFixture.signInResponse(userType: 5)]
        )

        _ = try await repository.signIn(Self.emailCredentials)

        let body = try Fixture.decryptedBody(of: try transport.onlyRequest())
        #expect(body.objectValue?.keys.contains("pushToken") == false)
        #expect(body["deviceId"] == .string(StubDevice.id))
        #expect(device.pushTokenFetches == 1)
    }

    @Test("the push token is fetched again after a failure")
    func pushTokenRetry() async throws {
        let (repository, transport, _, device) = try RepositoryFixture.authRepository(
            device: StubDevice(push: .failure, .token("fcm-token-2")),
            routes: [Self.loginPath: try RepositoryFixture.signInResponse(userType: 5)]
        )

        _ = try await repository.signIn(Self.emailCredentials)

        #expect(try Fixture.decryptedBody(of: try transport.onlyRequest())["pushToken"] == "fcm-token-2")
        #expect(device.pushTokenFetches == 2)
    }

    @Test("after three failed attempts the sign-in goes ahead with an empty push token")
    func pushTokenUnavailable() async throws {
        let (repository, transport, _, device) = try RepositoryFixture.authRepository(
            device: StubDevice(push: .failure),
            routes: [Self.loginPath: try RepositoryFixture.signInResponse(userType: 5)]
        )

        let result = try await repository.signIn(Self.emailCredentials)

        #expect(try Fixture.decryptedBody(of: try transport.onlyRequest())["pushToken"] == "")
        #expect(device.pushTokenFetches == 3)
        guard case .signedIn = result else {
            Issue.record("Expected a session, got \(result).")
            return
        }
    }

    @Test("the default pauses between push token attempts are the Flutter ones")
    func pushTokenRetryDelays() {
        #expect(LiveAuthRepository.defaultPushTokenRetryDelays == [0.4, 0.8])
    }
}

@Suite("Auth repository: sign-in identifier")
struct SignInIdentifierTests {
    @Test("digits are a mobile number in the selected country")
    func mobile() {
        #expect(SignInIdentifier(input: "55512345", dialCode: "965") == .mobile("+965 55512345"))
        #expect(SignInIdentifier(input: "  55512345 ", dialCode: "965") == .mobile("+965 55512345"))
        #expect(SignInIdentifier(input: "055512345", dialCode: "+91") == .mobile("+91 055512345"))
        #expect(SignInIdentifier(input: "55512345", dialCode: "965").loginType == .mobile)
    }

    @Test("anything else is an email address, trimmed")
    func email() {
        #expect(SignInIdentifier(input: " fahad@example.com ", dialCode: "965") == .email("fahad@example.com"))
        #expect(SignInIdentifier(input: "555 12345", dialCode: "965") == .email("555 12345"))
        #expect(SignInIdentifier(input: "fahad@example.com", dialCode: "965").loginType == .email)
    }

    @Test("credentials do not print their password")
    func redaction() {
        let credentials = SignInCredentials(identifier: .email("fahad@example.com"), password: "Sample#Pass1")
        #expect(!"\(credentials)".contains("Sample#Pass1"))
        #expect(!String(reflecting: credentials).contains("Sample#Pass1"))
    }
}

@Suite("Auth repository: forgotten password")
struct AuthRepositoryPasswordResetTests {
    static let forgotPath = "/api/user/auth/forgot-password"
    static let verifyPath = "/api/user/auth/verify-otp"
    static let resendPath = "/api/user/auth/resend-otp"
    static let resetPath = "/api/user/auth/reset-password"

    static let challenge = OTPChallenge(token: "otp-token-1", purpose: .forgotPassword, loginType: .email)

    @Test("forgot password by email posts type 2 and reads the challenge")
    func forgotByEmail() async throws {
        let response = try Fixture.encrypted(
            #"{"message":"OTP sent to your email.","data":{"token":"otp-token-1","verifyType":1,"type":2}}"#
        )
        let (repository, transport, _, _) = try RepositoryFixture.authRepository(routes: [Self.forgotPath: response])

        let challenge = try await repository.requestPasswordReset(for: .email("fahad@example.com"))

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "POST")
        #expect(request.url?.path == Self.forgotPath)
        #expect(request.bearer == nil)
        #expect(try Fixture.decryptedBody(of: request) == ["email": "fahad@example.com", "type": 2])
        #expect(challenge == Self.challenge)
    }

    @Test("forgot password by mobile posts type 1")
    func forgotByMobile() async throws {
        let response = try Fixture.encrypted(
            #"{"message":"OTP sent to your mobile.","data":{"token":"otp-token-1","verifyType":"1","type":"1"}}"#
        )
        let (repository, transport, _, _) = try RepositoryFixture.authRepository(routes: [Self.forgotPath: response])

        let challenge = try await repository.requestPasswordReset(for: .mobile("+965 55512345"))

        #expect(try Fixture.decryptedBody(of: try transport.onlyRequest()) == ["mobile": "+965 55512345", "type": 1])
        #expect(challenge == OTPChallenge(token: "otp-token-1", purpose: .forgotPassword, loginType: .mobile))
    }

    @Test("a challenge answer without its extras falls back to what was asked")
    func forgotWithSparseAnswer() async throws {
        let response = try Fixture.encrypted(#"{"data":{"token":"otp-token-1","type":9}}"#)
        let (repository, _, _, _) = try RepositoryFixture.authRepository(routes: [Self.forgotPath: response])

        let challenge = try await repository.requestPasswordReset(for: .mobile("+965 55512345"))

        #expect(challenge == OTPChallenge(token: "otp-token-1", purpose: .forgotPassword, loginType: .mobile))
    }

    @Test("an answer without a token is an invalid response",
          arguments: [#"{"message":"OTP sent to your email."}"#, #"{"data":{"token":"","verifyType":1,"type":2}}"#])
    func forgotWithoutToken(body: String) async throws {
        let routes = [
            Self.forgotPath: try Fixture.encrypted(body),
            Self.verifyPath: try Fixture.encrypted(body),
            Self.resendPath: try Fixture.encrypted(body),
        ]
        let (repository, _, _, _) = try RepositoryFixture.authRepository(routes: routes)
        let expected = APIError.invalidResponse(.undecodable("The response carries no token."))

        await #expect(throws: expected) { try await repository.requestPasswordReset(for: .email("fahad@example.com")) }
        await #expect(throws: expected) { try await repository.verifyOneTimeCode("4821", for: Self.challenge) }
        await #expect(throws: expected) { try await repository.resendOneTimeCode(for: Self.challenge) }
    }

    @Test("verifying a code posts the code, the token and both types, and returns the verified token")
    func verify() async throws {
        let response = try Fixture.encrypted(
            #"{"message":"OTP verified successfully.","data":{"token":"verified-token-1"}}"#
        )
        let (repository, transport, _, _) = try RepositoryFixture.authRepository(routes: [Self.verifyPath: response])

        let token = try await repository.verifyOneTimeCode("4821", for: Self.challenge)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "POST")
        #expect(request.url?.path == Self.verifyPath)
        #expect(try Fixture.decryptedBody(of: request) == [
            "otp": "4821",
            "token": "otp-token-1",
            "verifyType": 1,
            "type": 2,
        ])
        #expect(token == "verified-token-1")
    }

    @Test("a wrong code is the server's 422")
    func verifyWrongCode() async throws {
        let (repository, _, _, _) = try RepositoryFixture.authRepository(
            routes: [Self.verifyPath: Fixture.plain(#"{"error":"OTP verification failed."}"#, status: 422)]
        )

        await #expect(throws: APIError.http(HTTPFailure(status: 422, message: "OTP verification failed."))) {
            try await repository.verifyOneTimeCode("0000", for: Self.challenge)
        }
    }

    @Test("resending posts the old token as preToken and returns the new challenge")
    func resend() async throws {
        let response = try Fixture.encrypted(
            #"{"message":"OTP sent to your email.","data":{"token":"otp-token-2","verifyType":1}}"#
        )
        let (repository, transport, _, _) = try RepositoryFixture.authRepository(routes: [Self.resendPath: response])

        let challenge = try await repository.resendOneTimeCode(for: Self.challenge)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "POST")
        #expect(request.url?.path == Self.resendPath)
        #expect(try Fixture.decryptedBody(of: request) == ["preToken": "otp-token-1", "type": 2])
        #expect(challenge == OTPChallenge(token: "otp-token-2", purpose: .forgotPassword, loginType: .email))
    }

    @Test("resending keeps a purpose this app version does not know")
    func resendUnknownPurpose() async throws {
        let response = try Fixture.encrypted(#"{"data":{"token":"otp-token-2"}}"#)
        let (repository, _, _, _) = try RepositoryFixture.authRepository(routes: [Self.resendPath: response])
        let old = OTPChallenge(token: "otp-token-1", purpose: OTPPurpose(rawValue: 7), loginType: .mobile)

        let challenge = try await repository.resendOneTimeCode(for: old)

        #expect(challenge == OTPChallenge(token: "otp-token-2", purpose: OTPPurpose(rawValue: 7), loginType: .mobile))
    }

    @Test("resetting the password posts the type, the verified token and both passwords")
    func reset() async throws {
        let (repository, transport, _, _) = try RepositoryFixture.authRepository(
            routes: [Self.resetPath: try Fixture.encrypted(#"{"message":"Password updated successfully."}"#)]
        )

        try await repository.resetPassword(
            token: "verified-token-1",
            loginType: .mobile,
            newPassword: "Sample#Pass2",
            confirmPassword: "Sample#Pass2"
        )

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "POST")
        #expect(request.url?.path == Self.resetPath)
        #expect(try Fixture.decryptedBody(of: request) == [
            "type": 1,
            "token": "verified-token-1",
            "password": "Sample#Pass2",
            "confirmPassword": "Sample#Pass2",
        ])
    }

    @Test("reusing the old password is the server's 409")
    func resetSamePassword() async throws {
        let (repository, _, _, _) = try RepositoryFixture.authRepository(
            routes: [Self.resetPath: Fixture.plain(#"{"error":"New password must differ."}"#, status: 409)]
        )

        await #expect(throws: APIError.http(HTTPFailure(status: 409, message: "New password must differ."))) {
            try await repository.resetPassword(
                token: "verified-token-1",
                loginType: .email,
                newPassword: "Sample#Pass1",
                confirmPassword: "Sample#Pass1"
            )
        }
    }
}

@Suite("Auth repository: sign-out")
struct AuthRepositorySignOutTests {
    static let logOutPath = "/api/user/auth/log-out"
    static let loggedOut = #"{"message":"User logged out successfully."}"#

    @Test("signing out patches the device id, then deletes the push token and the session")
    func signOut() async throws {
        let (repository, transport, store, device) = try RepositoryFixture.authRepository(
            tokens: RepositoryFixture.tokens,
            routes: [Self.logOutPath: try Fixture.encrypted(Self.loggedOut)]
        )

        try await repository.signOut()

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "PATCH")
        #expect(request.url?.path == Self.logOutPath)
        #expect(request.url?.query == "deviceId=\(StubDevice.id)")
        #expect(request.bearer == "access-1")
        #expect(request.httpBody == nil)
        #expect(await store.tokens() == nil)
        #expect(device.pushTokenDeletions == 1)
    }

    @Test("when the log-out call fails the user stays signed in")
    func signOutFailure() async throws {
        let (repository, _, store, device) = try RepositoryFixture.authRepository(
            tokens: RepositoryFixture.tokens,
            routes: [Self.logOutPath: Fixture.plain(#"{"error":"Internal server error."}"#, status: 500)]
        )

        await #expect(throws: APIError.http(HTTPFailure(status: 500, message: "Internal server error."))) {
            try await repository.signOut()
        }
        #expect(await store.tokens() == RepositoryFixture.tokens)
        #expect(device.pushTokenDeletions == 0)
    }

    @Test("signing out of a session the server already dropped still cleans up")
    func signOutOfDeadSession() async throws {
        let refused = Fixture.plain(Fixture.expiredToken, status: 401)
        let (repository, _, store, device) = try RepositoryFixture.authRepository(
            tokens: RepositoryFixture.tokens,
            routes: [Self.logOutPath: refused, "/api" + Fixture.refreshPath: refused]
        )

        try await repository.signOut()

        #expect(await store.tokens() == nil)
        #expect(device.pushTokenDeletions == 1)
    }

    @Test("ending a session ignores a failing log-out call")
    func endSession() async throws {
        let (repository, transport, store, device) = try RepositoryFixture.authRepository(
            tokens: RepositoryFixture.tokens,
            routes: [Self.logOutPath: Fixture.plain(#"{"error":"Internal server error."}"#, status: 500)]
        )

        await repository.endSession()

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "PATCH")
        #expect(request.url?.query == "deviceId=\(StubDevice.id)")
        #expect(await store.tokens() == nil)
        #expect(device.pushTokenDeletions == 1)
    }

    @Test("ending a session that has no tokens left calls nothing and still cleans up")
    func endSessionWithoutTokens() async throws {
        let (repository, transport, store, device) = try RepositoryFixture.authRepository(
            routes: [Self.logOutPath: try Fixture.encrypted(Self.loggedOut)]
        )

        await repository.endSession()

        #expect(transport.requests.isEmpty)
        #expect(await store.tokens() == nil)
        #expect(device.pushTokenDeletions == 1)
    }
}

@Suite("API client: a token that is not the session's")
struct ExplicitTokenTests {
    @Test("the given token is sent and the stored session is left alone")
    func explicitToken() async throws {
        let (client, transport, store) = try Fixture.client(tokens: RepositoryFixture.tokens) { _ in
            try Fixture.encrypted(#"{"message":"User logged out successfully."}"#)
        }

        let response = try await client.perform(APIRequest(.patch, "/user/auth/log-out"), authorizedBy: "access-other")

        #expect(response.message == "User logged out successfully.")
        #expect(try transport.onlyRequest().bearer == "access-other")
        #expect(await store.tokens() == RepositoryFixture.tokens)
    }

    @Test("a 401 is a plain failure: no refresh, no session end, the stored session untouched")
    func unauthorized() async throws {
        let (client, transport, store) = try Fixture.client(tokens: RepositoryFixture.tokens) { _ in
            Fixture.plain(Fixture.expiredToken, status: 401)
        }
        var events = client.sessionEvents.stream().makeAsyncIterator()

        await #expect(throws: APIError.http(HTTPFailure(status: 401, message: "Token expired or invalidated"))) {
            try await client.perform(APIRequest(.patch, "/user/auth/log-out"), authorizedBy: "access-other")
        }

        #expect(transport.requests.count == 1)
        #expect(transport.requests(to: Fixture.refreshPath).isEmpty)
        #expect(await store.tokens() == RepositoryFixture.tokens)
        client.sessionEvents.emit(.ended(.refreshTokenMissing))
        #expect(await events.next() == .ended(.refreshTokenMissing))
    }
}
