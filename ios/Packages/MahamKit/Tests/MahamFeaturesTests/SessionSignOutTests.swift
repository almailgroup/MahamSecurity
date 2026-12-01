import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Sign-out, forced sign-out and refreshing")
struct SessionSignOutTests {
    @Test("signing out clears the account's state and keeps the device's settings")
    func signOutClearsState() async throws {
        let harness = await SessionHarness.signedIn(as: .companyRole, permissions: Sample.staffPermissions)
        harness.session.completeIntro()
        LanguageStore(preferences: harness.preferences).select(.urdu)
        ThemeStore(preferences: harness.preferences).select(ThemeMode.dark)
        ThemeStore(preferences: harness.preferences).select(ThemeAccent.green)
        harness.preferences.set(true, forKey: PreferenceKey.notificationStatus)
        harness.preferences.set(true, forKey: "is_guard_check_in")

        try await harness.session.signOut()

        #expect(harness.session.state == .signedOut)
        #expect(harness.session.user == nil)
        #expect(harness.session.accountType == .unknown)
        #expect(harness.session.permissions.isEmpty)
        #expect(harness.session.isSigningOut == false)
        #expect(harness.session.showsIntro == false)
        #expect(harness.auth.calls.get().signOuts == 1)
        #expect(await harness.tokenStore.tokens() == nil)
        #expect(harness.preferences.keys == PreferenceKey.keptAtSignOut)
        #expect(LanguageStore(preferences: harness.preferences).language == .urdu)
        #expect(ThemeStore(preferences: harness.preferences).mode == .dark)
        #expect(ThemeStore(preferences: harness.preferences).accent == .green)
    }

    @Test("a sign-out the server could not be told about leaves the user signed in")
    func signOutFails() async {
        let harness = await SessionHarness.signedIn(as: .guard)
        harness.auth.signOutFailure.set(.noConnection)

        await #expect(throws: APIError.noConnection) {
            try await harness.session.signOut()
        }
        #expect(harness.session.state == .signedIn)
        #expect(harness.session.user == Sample.user(.guard))
        #expect(harness.session.isSigningOut == false)
        #expect(harness.cachedUser == Sample.user(.guard))
        #expect(await harness.tokenStore.tokens() == StubAuthRepository.tokens)
    }

    @Test("a sign-out that finds the session already ended still signs out")
    func signOutOfEndedSession() async throws {
        let harness = await SessionHarness.signedIn(as: .guard)
        harness.auth.signOutFailure.set(.sessionEnded)

        try await harness.session.signOut()

        #expect(harness.session.state == .signedOut)
        #expect(harness.cachedUser == nil)
        #expect(await harness.tokenStore.tokens() == nil)
    }

    @Test("the session-ended signal signs the user out")
    func sessionEndedSignal() async {
        let harness = await SessionHarness.signedIn(as: .siteSupervisor)
        await harness.tokenStore.clear()

        harness.events.emit(.ended(.refreshRejected(status: 401)))

        #expect(await eventually { harness.session.state == .signedOut })
        #expect(harness.session.user == nil)
        #expect(harness.cachedUser == nil)
        #expect(harness.auth.calls.get().endedSessions == 1)
        #expect(harness.auth.calls.get().signOuts == 0)
    }

    @Test("the session-ended signal is ignored when nobody is signed in")
    func sessionEndedSignalWhileSignedOut() async {
        let harness = SessionHarness()
        await harness.session.restore()
        var changes = 0
        harness.session.onStateChange { _ in changes += 1 }

        harness.events.emit(.ended(.refreshTokenMissing))
        try? await Task.sleep(for: .milliseconds(50))

        #expect(harness.session.state == .signedOut)
        #expect(changes == 0)
        #expect(harness.auth.calls.get().endedSessions == 0)
    }

    @Test("a forced sign-out ends the session without asking")
    func forcedSignOut() async {
        let harness = await SessionHarness.signedIn(as: .guard)
        harness.auth.signOutFailure.set(.noConnection)

        await harness.session.forceSignOut()

        #expect(harness.session.state == .signedOut)
        #expect(harness.session.user == nil)
        #expect(harness.auth.calls.get().endedSessions == 1)
        #expect(await harness.tokenStore.tokens() == nil)
    }

    @Test("a forced sign-out that arrives during a failing sign-out is not lost")
    func forcedSignOutDuringSignOut() async throws {
        let harness = await SessionHarness.signedIn(as: .guard)
        let gate = Gate()
        harness.auth.signOutGate.set(gate)
        harness.auth.signOutFailure.set(.noConnection)

        let signingOut = Task { try await harness.session.signOut() }
        #expect(await eventually { await gate.hasArrival })
        #expect(harness.session.isSigningOut)
        #expect(harness.session.state == .signedIn)

        await harness.session.forceSignOut()
        await gate.open()
        try await signingOut.value

        #expect(harness.session.state == .signedOut)
        #expect(await harness.tokenStore.tokens() == nil)
    }

    @Test("a user can sign in again after signing out")
    func signInAfterSignOut() async throws {
        let harness = await SessionHarness.signedIn(as: .guard)
        try await harness.session.signOut()

        let next = Sample.user(.company)
        harness.auth.signInOutcome.set(StubAuthRepository.accepted(next))
        harness.users.profileScript.set(Script([.success(next)]))
        try await harness.session.signIn(Sample.credentials)

        #expect(harness.session.state == .signedIn)
        #expect(harness.session.user == next)
    }

    @Test("a profile that answers after the sign-out is dropped")
    func lateProfileIsDropped() async throws {
        let harness = await SessionHarness.signedIn(as: .guard)
        let gate = Gate()
        harness.users.profileGate.set(gate)
        harness.users.profileScript.set(Script([.success(Sample.user(.guard, name: "Late Answer"))]))

        let refreshing = Task { try await harness.session.refreshProfile() }
        #expect(await eventually { await gate.hasArrival })
        try await harness.session.signOut()
        await gate.open()
        try await refreshing.value

        #expect(harness.session.state == .signedOut)
        #expect(harness.session.user == nil)
        #expect(harness.cachedUser == nil)
    }

    @Test("refreshing the profile reports a failure and keeps the user")
    func refreshProfileFails() async {
        let harness = await SessionHarness.signedIn(as: .guard)

        await #expect(throws: APIError.noConnection) {
            try await harness.session.refreshProfile()
        }
        #expect(harness.session.user == Sample.user(.guard))
    }

    @Test("an expired session found while refreshing signs the user out")
    func refreshFindsExpiredSession() async {
        let harness = await SessionHarness.signedIn(as: .companyRole, permissions: Sample.staffPermissions)
        harness.users.permissionScript.set(Script([.failure(.sessionEnded)]))

        await harness.session.refreshPermissions()

        #expect(harness.session.state == .signedOut)
        #expect(harness.cachedPermissions.isEmpty)
    }

    @Test("a change made on this device is published and cached")
    func replaceUser() async {
        let harness = await SessionHarness.signedIn(as: .guard)
        var edited = Sample.user(.unknown, name: "Edited Name")
        edited.id = "user-guard"

        harness.session.replaceUser(edited)

        #expect(harness.session.user?.name == "Edited Name")
        #expect(harness.session.accountType == .guard)
        #expect(harness.cachedUser == harness.session.user)
    }

    @Test(
        "permissions are requested only for a Company role",
        arguments: [AccountType.company, .guard, .siteSupervisor]
    )
    func permissionsNotRequested(accountType: AccountType) async {
        let harness = await SessionHarness.signedIn(as: accountType)
        harness.users.permissionScript.set(Script([.success(Sample.staffPermissions)]))

        await harness.session.refreshPermissions()

        #expect(harness.users.calls.get().permissions == 0)
        #expect(harness.session.permissions.isEmpty)
    }

    @Test("a failed permission request leaves the current keys in place")
    func permissionRefreshFails() async {
        let harness = await SessionHarness.signedIn(as: .companyRole, permissions: Sample.staffPermissions)
        harness.users.permissionScript.set(Script([.failure(.http(HTTPFailure(status: 500)))]))

        await harness.session.refreshPermissions()

        #expect(harness.session.permissions == Sample.staffPermissions)
        #expect(harness.cachedPermissions == Sample.staffPermissions)
    }

    @Test("a permission refresh asked for while one is running is repeated after it")
    func permissionRefreshIsRepeated() async {
        let harness = await SessionHarness.signedIn(as: .companyRole, permissions: Sample.staffPermissions)
        let before = harness.users.calls.get().permissions
        let changed = PermissionSet([.companyDashboard])
        harness.users.permissionScript.set(Script([.success(Sample.staffPermissions), .success(changed)]))
        let gate = Gate()
        harness.users.permissionGate.set(gate)

        let running = Task { await harness.session.refreshPermissions() }
        #expect(await eventually { await gate.hasArrival })
        await harness.session.refreshPermissions()
        await gate.open()
        await running.value

        #expect(harness.users.calls.get().permissions == before + 2)
        #expect(harness.session.permissions == changed)
        #expect(harness.cachedPermissions == changed)
    }
}
