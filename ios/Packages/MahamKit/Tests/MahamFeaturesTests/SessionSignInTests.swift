import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Sign-in")
struct SessionSignInTests {
    private func launched(
        signIn: Result<SignInResult, APIError>,
        profile: [Result<User, APIError>] = [.failure(.noConnection)],
        permissions: [Result<PermissionSet, APIError>] = [.failure(.noConnection)]
    ) async -> SessionHarness {
        let harness = SessionHarness(signIn: signIn, profile: profile, permissions: permissions)
        await harness.session.restore()
        return harness
    }

    @Test("an accepted sign-in loads the full profile and signs in")
    func signedIn() async throws {
        let short = Sample.user(.guard, name: "Short Form")
        var full = Sample.user(.unknown, name: "Full Profile")
        full.id = short.id
        let harness = await launched(signIn: StubAuthRepository.accepted(short), profile: [.success(full)])

        let outcome = try await harness.session.signIn(Sample.credentials)

        #expect(outcome == .signedIn)
        #expect(harness.session.state == .signedIn)
        #expect(harness.session.user?.name == "Full Profile")
        #expect(harness.session.accountType == .guard)
        #expect(harness.cachedUser == harness.session.user)
        #expect(harness.users.calls.get().permissions == 0)
        #expect(await harness.tokenStore.tokens() == StubAuthRepository.tokens)
    }

    @Test("a Company role signs in with the permissions of the role")
    func companyRole() async throws {
        let user = Sample.user(.companyRole)
        let harness = await launched(
            signIn: StubAuthRepository.accepted(user),
            profile: [.success(user)],
            permissions: [.success(Sample.staffPermissions)]
        )

        try await harness.session.signIn(Sample.credentials)

        #expect(harness.session.state == .signedIn)
        #expect(harness.session.permissions == Sample.staffPermissions)
        #expect(harness.cachedPermissions == Sample.staffPermissions)
        #expect(harness.users.calls.get().permissions == 1)
    }

    @Test("a Company role still signs in when the permissions cannot be fetched")
    func companyRoleWithoutPermissions() async throws {
        let user = Sample.user(.companyRole)
        let harness = await launched(
            signIn: StubAuthRepository.accepted(user),
            profile: [.success(user)],
            permissions: [.failure(.timeout)]
        )

        let outcome = try await harness.session.signIn(Sample.credentials)

        #expect(outcome == .signedIn)
        #expect(harness.session.permissions.isEmpty)
        #expect(harness.session.access.allows(.companyDashboard) == false)
    }

    @Test("a refused sign-in throws and changes nothing")
    func refused() async {
        let failure = APIError.http(HTTPFailure(status: 404, message: "Wrong password"))
        let harness = await launched(signIn: .failure(failure))

        await #expect(throws: failure) {
            try await harness.session.signIn(Sample.credentials)
        }
        #expect(harness.session.state == .signedOut)
        #expect(harness.session.user == nil)
        #expect(harness.cachedUser == nil)
    }

    @Test("an account type that may not use the app stays signed out")
    func accountNotAllowed() async throws {
        let harness = await launched(signIn: .success(.accountNotAllowed(.siteManagement)))

        let outcome = try await harness.session.signIn(Sample.credentials)

        #expect(outcome == .accountNotAllowed(.siteManagement))
        #expect(harness.session.state == .signedOut)
        #expect(harness.cachedUser == nil)
        #expect(harness.users.calls.get().profiles == 0)
    }

    @Test("when the profile cannot be loaded the sign-in fails and leaves no session")
    func profileFailsAfterSignIn() async {
        let harness = await launched(
            signIn: StubAuthRepository.accepted(Sample.user(.guard)),
            profile: [.failure(.noConnection)]
        )

        await #expect(throws: APIError.noConnection) {
            try await harness.session.signIn(Sample.credentials)
        }
        #expect(harness.session.state == .signedOut)
        #expect(harness.session.user == nil)
        #expect(harness.cachedUser == nil)
        #expect(harness.auth.calls.get().endedSessions == 1)
        #expect(await harness.tokenStore.tokens() == nil)
    }

    @Test("two-factor: the code completes the sign-in")
    func twoFactor() async throws {
        let user = Sample.user(.company)
        let harness = await launched(signIn: .success(.twoFactorRequired), profile: [.success(user)])
        harness.auth.twoFactorOutcome.set(StubAuthRepository.accepted(user))

        let first = try await harness.session.signIn(Sample.credentials)
        #expect(first == .twoFactorRequired)
        #expect(harness.session.state == .twoFactorPending)
        #expect(harness.session.user == nil)
        #expect(await harness.tokenStore.tokens() == nil)

        let second = try await harness.session.verifyTwoFactor(code: "123456")
        #expect(second == .signedIn)
        #expect(harness.session.state == .signedIn)
        #expect(harness.session.user == user)
        #expect(harness.auth.calls.get().authenticatorCodes == ["123456"])
    }

    @Test("two-factor: a wrong code keeps the step open")
    func twoFactorWrongCode() async throws {
        let wrongCode = APIError.http(HTTPFailure(status: 400, message: "Invalid code"))
        let harness = await launched(signIn: .success(.twoFactorRequired))
        harness.auth.twoFactorOutcome.set(.failure(wrongCode))
        try await harness.session.signIn(Sample.credentials)

        await #expect(throws: wrongCode) {
            try await harness.session.verifyTwoFactor(code: "000000")
        }
        #expect(harness.session.state == .twoFactorPending)
    }

    @Test("two-factor: cancelling returns to signed out and forgets the credentials")
    func twoFactorCancelled() async throws {
        let harness = await launched(signIn: .success(.twoFactorRequired))
        try await harness.session.signIn(Sample.credentials)

        harness.session.cancelTwoFactor()
        #expect(harness.session.state == .signedOut)

        await #expect(throws: APIError.self) {
            try await harness.session.verifyTwoFactor(code: "123456")
        }
        #expect(harness.auth.calls.get().authenticatorCodes.isEmpty)
    }

    @Test("two-factor: an account type that may not use the app returns to signed out")
    func twoFactorAccountNotAllowed() async throws {
        let harness = await launched(signIn: .success(.twoFactorRequired))
        harness.auth.twoFactorOutcome.set(.success(.accountNotAllowed(.admin)))
        try await harness.session.signIn(Sample.credentials)

        let outcome = try await harness.session.verifyTwoFactor(code: "123456")
        #expect(outcome == .accountNotAllowed(.admin))
        #expect(harness.session.state == .signedOut)
    }

    @Test("state observers hear every change, with the user already in place")
    func stateObservers() async throws {
        let user = Sample.user(.guard)
        let harness = SessionHarness(signIn: StubAuthRepository.accepted(user), profile: [.success(user)])
        var seen: [SessionState] = []
        var accountTypes: [AccountType] = []
        harness.session.onStateChange { [session = harness.session] state in
            seen.append(state)
            accountTypes.append(session.accountType)
        }

        await harness.session.restore()
        try await harness.session.signIn(Sample.credentials)
        try await harness.session.signOut()

        #expect(seen == [.signedOut, .signedIn, .signedOut])
        #expect(accountTypes == [.unknown, .guard, .unknown])
    }
}
