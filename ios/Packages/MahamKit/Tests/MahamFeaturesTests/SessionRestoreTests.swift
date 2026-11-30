import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Session restore at launch")
struct SessionRestoreTests {
    @Test("a store that has not restored yet is launching")
    func startsLaunching() {
        let harness = SessionHarness()
        #expect(harness.session.state == .launching)
        #expect(harness.session.user == nil)
        #expect(harness.session.accountType == .unknown)
    }

    @Test("no tokens: signed out, the intro still to be shown, and no request made")
    func noTokens() async {
        let harness = SessionHarness()
        await harness.session.restore()

        #expect(harness.session.state == .signedOut)
        #expect(harness.session.showsIntro)
        #expect(harness.session.user == nil)
        #expect(harness.users.calls.get().profiles == 0)
        #expect(harness.auth.calls.get().endedSessions == 0)
    }

    @Test("no tokens after the intro was completed: signed out without the intro")
    func noTokensIntroDone() async {
        let first = SessionHarness()
        first.session.completeIntro()
        #expect(first.session.showsIntro == false)

        let relaunched = SessionStore(
            auth: first.auth,
            users: first.users,
            tokenStore: first.tokenStore,
            preferences: first.preferences,
            sessionEvents: first.events
        )
        await relaunched.restore()
        #expect(relaunched.state == .signedOut)
        #expect(relaunched.showsIntro == false)
    }

    @Test("no tokens: a user left in the cache is removed")
    func noTokensDropsCachedUser() async {
        let harness = SessionHarness(cachedUser: Sample.user(.guard))
        await harness.session.restore()

        #expect(harness.session.state == .signedOut)
        #expect(harness.cachedUser == nil)
    }

    @Test("valid tokens: signed in, and the fetched profile replaces the cached user")
    func validTokens() async {
        let fresh = Sample.user(.guard, name: "Fresh Name")
        let harness = SessionHarness(
            tokens: StubAuthRepository.tokens,
            cachedUser: Sample.user(.guard, name: "Cached Name"),
            profile: [.success(fresh)]
        )
        await harness.session.restore()

        #expect(harness.session.state == .signedIn)
        #expect(harness.session.user == fresh)
        #expect(harness.session.accountType == .guard)
        #expect(harness.cachedUser == fresh)
        #expect(harness.users.calls.get().profiles == 1)
        #expect(harness.users.calls.get().permissions == 0)
        #expect(await harness.tokenStore.tokens() == StubAuthRepository.tokens)
    }

    @Test("valid tokens: signed in from the cache before the profile has answered")
    func signedInBeforeTheProfileAnswers() async {
        let gate = Gate()
        let harness = SessionHarness(
            tokens: StubAuthRepository.tokens,
            cachedUser: Sample.user(.siteSupervisor, name: "Cached Name"),
            profile: [.success(Sample.user(.siteSupervisor, name: "Fresh Name"))]
        )
        harness.users.profileGate.set(gate)

        let restoring = Task { await harness.session.restore() }
        #expect(await eventually { await gate.hasArrival })
        #expect(harness.session.state == .signedIn)
        #expect(harness.session.user?.name == "Cached Name")

        await gate.open()
        await restoring.value
        #expect(harness.session.user?.name == "Fresh Name")
    }

    @Test("a profile without an account type keeps the cached one")
    func profileWithoutAccountType() async {
        var bare = Sample.user(.unknown, name: "Fresh Name")
        bare.id = "user-company"
        let harness = SessionHarness(
            tokens: StubAuthRepository.tokens,
            cachedUser: Sample.user(.company),
            profile: [.success(bare)]
        )
        await harness.session.restore()

        #expect(harness.session.user?.name == "Fresh Name")
        #expect(harness.session.accountType == .company)
    }

    @Test("the profile fetch fails with an expired session: signed out and nothing kept")
    func expiredSession() async {
        let harness = SessionHarness(
            tokens: StubAuthRepository.tokens,
            cachedUser: Sample.user(.companyRole),
            cachedPermissions: Sample.staffPermissions,
            profile: [.failure(.sessionEnded)]
        )
        await harness.session.restore()

        #expect(harness.session.state == .signedOut)
        #expect(harness.session.user == nil)
        #expect(harness.session.permissions.isEmpty)
        #expect(harness.cachedUser == nil)
        #expect(harness.cachedPermissions.isEmpty)
        #expect(harness.auth.calls.get().endedSessions == 1)
        #expect(await harness.tokenStore.tokens() == nil)
    }

    @Test(
        "the profile fetch fails without ending the session: signed in with the cached user",
        arguments: [
            APIError.noConnection,
            .timeout,
            .http(HTTPFailure(status: 500)),
            .http(HTTPFailure(status: 403, message: "Refused")),
        ]
    )
    func profileUnavailable(failure: APIError) async {
        let cached = Sample.user(.guard, name: "Cached Name")
        let harness = SessionHarness(
            tokens: StubAuthRepository.tokens,
            cachedUser: cached,
            profile: [.failure(failure)]
        )
        await harness.session.restore()

        #expect(harness.session.state == .signedIn)
        #expect(harness.session.user == cached)
        #expect(harness.cachedUser == cached)
        #expect(harness.auth.calls.get().endedSessions == 0)
        #expect(await harness.tokenStore.tokens() == StubAuthRepository.tokens)
    }

    @Test("a Company role starts with the cached permissions and they stay when the refresh fails")
    func cachedPermissionsAreLoaded() async {
        let harness = SessionHarness(
            tokens: StubAuthRepository.tokens,
            cachedUser: Sample.user(.companyRole),
            cachedPermissions: Sample.staffPermissions,
            profile: [.success(Sample.user(.companyRole))],
            permissions: [.failure(.noConnection)]
        )
        await harness.session.restore()

        #expect(harness.session.permissions == Sample.staffPermissions)
        #expect(harness.session.access.allows(.employeeList))
        #expect(harness.session.access.allows(.employeeAdd) == false)
        #expect(harness.users.calls.get().permissions == 1)
    }

    @Test("a Company role's permissions are refreshed after the profile")
    func permissionsAreRefreshed() async {
        let current = PermissionSet([.companyDashboard, .leaveList])
        let harness = SessionHarness(
            tokens: StubAuthRepository.tokens,
            cachedUser: Sample.user(.companyRole),
            cachedPermissions: Sample.staffPermissions,
            profile: [.success(Sample.user(.companyRole))],
            permissions: [.success(current)]
        )
        await harness.session.restore()

        #expect(harness.session.permissions == current)
        #expect(harness.cachedPermissions == current)
    }

    @Test("cached permissions are ignored for an account type that has none")
    func permissionsOnlyForCompanyRole() async {
        let harness = await SessionHarness.signedIn(as: .company, permissions: Sample.staffPermissions)
        #expect(harness.session.permissions.isEmpty)
        #expect(harness.users.calls.get().permissions == 0)
    }

    @Test("tokens without a cached user: the session is ended, not resumed")
    func tokensWithoutUser() async {
        let harness = SessionHarness(tokens: StubAuthRepository.tokens)
        await harness.session.restore()

        #expect(harness.session.state == .signedOut)
        #expect(harness.auth.calls.get().endedSessions == 1)
        #expect(harness.users.calls.get().profiles == 0)
        #expect(await harness.tokenStore.tokens() == nil)
    }

    @Test("a cached user of an account type the app does not support is not resumed")
    func unsupportedCachedUser() async {
        let harness = SessionHarness(tokens: StubAuthRepository.tokens, cachedUser: Sample.user(.siteManagement))
        await harness.session.restore()

        #expect(harness.session.state == .signedOut)
        #expect(harness.cachedUser == nil)
        #expect(await harness.tokenStore.tokens() == nil)
    }

    @Test("restoring a second time changes nothing")
    func restoreOnlyOnce() async {
        let harness = await SessionHarness.signedIn(as: .guard)
        await harness.session.restore()
        #expect(harness.users.calls.get().profiles == 1)
    }
}
