import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Badge counts")
struct PendingCountsTests {
    @Test("nothing is known before the first refresh")
    func initial() async {
        let harness = await MenuHarness.signedIn(as: .company)

        #expect(harness.counts.summary == nil)
        #expect(harness.dashboard.calls.get() == 0)
    }

    @Test("a refresh stores the server's numbers", arguments: [AccountType.company, .companyRole, .siteSupervisor])
    func refresh(accountType: AccountType) async {
        let harness = await MenuHarness.signedIn(as: accountType)
        let summary = DashboardSummary([.pendingApprovals: 3])
        harness.dashboard.outcome.set(.success(summary))

        await harness.counts.refresh()

        #expect(harness.counts.summary == summary)
        #expect(harness.dashboard.calls.get() == 1)
    }

    @Test("a guard has no summary to ask for and gets an empty one")
    func guardIsNotAsked() async {
        let harness = await MenuHarness.signedIn(as: .guard)
        harness.dashboard.outcome.set(.success(DashboardSummary([.pendingApprovals: 3])))

        await harness.counts.refresh()

        #expect(harness.counts.summary == DashboardSummary())
        #expect(harness.dashboard.calls.get() == 0)
    }

    @Test("a failed refresh keeps the last numbers and says nothing")
    func failureKeepsNumbers() async {
        let harness = await MenuHarness.signedIn(as: .company)
        let summary = DashboardSummary([.pendingApprovals: 3])
        harness.dashboard.outcome.set(.success(summary))
        await harness.counts.refresh()

        harness.dashboard.outcome.set(.failure(MenuSample.refusal(500, "Server fault.")))
        await harness.counts.refresh()

        #expect(harness.counts.summary == summary)
        #expect(harness.messages.current == nil)
    }

    @Test("the numbers go with the session")
    func clearedAtSignOut() async throws {
        let harness = await MenuHarness.signedIn(as: .company)
        harness.dashboard.outcome.set(.success(DashboardSummary([.pendingApprovals: 3])))
        await harness.counts.refresh()

        try await harness.session.signOut()

        #expect(harness.counts.summary == nil)
        await harness.counts.refresh()
        #expect(harness.dashboard.calls.get() == 1)
    }

    @Test("an answer that arrives after the session ended is dropped")
    func staleAnswer() async throws {
        let harness = await MenuHarness.signedIn(as: .company)
        let gate = Gate()
        harness.dashboard.gate.set(gate)
        harness.dashboard.outcome.set(.success(DashboardSummary([.pendingApprovals: 3])))

        let refresh = Task { await harness.counts.refresh() }
        #expect(await eventually { await gate.hasArrival })
        try await harness.session.signOut()
        await gate.open()
        await refresh.value

        #expect(harness.counts.summary == nil)
    }
}

@MainActor
@Suite("Profile menu")
struct ProfileMenuModelTests {
    @Test("the menu and the header are those of the signed-in account")
    func content() async {
        let harness = await MenuHarness.signedIn(as: .guard)
        let model = harness.profileMenu()

        #expect(model.entries == ProfileMenu.entries(for: MenuSample.access(.guard), summary: nil))
        #expect(model.header.name == "Sample User")
        #expect(model.header.accountTypeLabel == LKey("securityEmployee"))
        #expect(model.dialog == nil)
    }

    @Test("opening the menu fetches the badges, and they reach the rows")
    func refreshLoadsBadges() async {
        let harness = await MenuHarness.signedIn(as: .siteSupervisor)
        harness.dashboard.outcome.set(.success(DashboardSummary([.pendingMissedSelfieActions: 4])))
        let model = harness.profileMenu()

        await model.refresh()

        #expect(harness.dashboard.calls.get() == 1)
        #expect(model.entries.entry("missedSelfieActions")?.badge == 4)
        #expect(harness.users.calls.get().permissions == 0)
    }

    @Test("opening the menu reloads a staff member's permissions, and the rows follow")
    func refreshLoadsPermissions() async {
        let harness = await MenuHarness.signedIn(as: .companyRole)
        harness.users.permissionScript.set(Script([.success(PermissionSet([.siteList]))]))
        let model = harness.profileMenu()
        #expect(model.entries.entry("site") == nil)

        await model.refresh()

        #expect(harness.users.calls.get().permissions == 1)
        #expect(model.entries.entry("site")?.route == .sites)
        #expect(harness.dashboard.calls.get() == 1)
    }

    @Test("only a staff member's permissions are asked for", arguments: [AccountType.company, .siteSupervisor, .guard])
    func noPermissionRequest(accountType: AccountType) async {
        let harness = await MenuHarness.signedIn(as: accountType)

        await harness.profileMenu().refresh()

        #expect(harness.users.calls.get().permissions == 0)
    }

    @Test("a row pushes its screen on top of the menu")
    func opensRoutes() async {
        let harness = await MenuHarness.signedIn(as: .siteSupervisor)
        harness.navigation.push(.profileMenu)
        let model = harness.profileMenu()

        model.select(.open(.employees))

        #expect(harness.pushed == [.profileMenu, .employees])
        #expect(model.dialog == nil)
    }

    @Test("the User Profile button opens the profile editor")
    func opensEditProfile() async {
        let harness = await MenuHarness.signedIn(as: .guard)
        harness.navigation.push(.profileMenu)

        harness.profileMenu().openEditProfile()

        #expect(harness.pushed == [.profileMenu, .editProfile])
    }

    @Test("Dashboard leads back to Home, wherever the menu was opened")
    func dashboard() async {
        let harness = await MenuHarness.signedIn(as: .company)
        harness.navigation.select(.setting)
        harness.navigation.push(.profileMenu)

        harness.profileMenu().select(.returnToDashboard)

        #expect(harness.navigation.selection == .home)
        #expect(harness.navigation.path(for: .setting).isEmpty)
        #expect(harness.navigation.path(for: .home).isEmpty)
    }

    // MARK: Sign-out

    @Test("Logout asks first, and cancelling changes nothing")
    func signOutAsks() async {
        let harness = await MenuHarness.signedIn(as: .guard)
        let model = harness.profileMenu()

        model.select(.askToSignOut)
        #expect(model.dialog == .signOut)
        #expect(harness.auth.calls.get().signOuts == 0)

        model.dismissDialog()
        #expect(model.dialog == nil)
        #expect(harness.session.state == .signedIn)
        #expect(harness.auth.calls.get().signOuts == 0)
    }

    @Test("a confirmed logout tells the server and clears the session")
    func signOut() async {
        let harness = await MenuHarness.signedIn(as: .guard)
        harness.navigation.push(.profileMenu)
        let model = harness.profileMenu()
        model.select(.askToSignOut)

        await model.signOut()

        #expect(model.dialog == nil)
        #expect(harness.auth.calls.get().signOuts == 1)
        #expect(harness.session.state == .signedOut)
        #expect(harness.session.user == nil)
        #expect(await harness.base.tokenStore.tokens() == nil)
        #expect(harness.base.cachedUser == nil)
        #expect(harness.pushed.isEmpty)
        #expect(harness.messages.current == nil)
    }

    @Test("when the server cannot be told, the error is shown and the user stays signed in")
    func signOutFails() async {
        let harness = await MenuHarness.signedIn(as: .guard)
        harness.auth.signOutFailure.set(.noConnection)
        let model = harness.profileMenu()
        model.select(.askToSignOut)

        await model.signOut()

        #expect(harness.session.state == .signedIn)
        #expect(harness.errorText == .key(.internetErrorDescription))
        #expect(model.dialog == nil)
        #expect(await harness.base.tokenStore.tokens() != nil)
    }

    // MARK: Account deletion

    @Test("Delete Account asks for the word, starting from an empty field")
    func deletionAsks() async {
        let harness = await MenuHarness.signedIn(as: .guard)
        let model = harness.profileMenu()
        model.deletionConfirmation = "DEL"
        model.dismissDialog()

        model.select(.askToDeleteAccount)

        #expect(model.dialog == .deleteAccount)
        #expect(model.deletionConfirmation == "")
        #expect(model.canRequestDeletion == false)
    }

    @Test("the confirmation takes letters only and upper-cases them", arguments: [
        ("delete", "DELETE"), ("De1e te!", "DEETE"), ("حذف", ""), ("DELETEx", "DELETEX"), ("", ""),
    ])
    func deletionFilter(typed: String, kept: String) async {
        let harness = await MenuHarness.signedIn(as: .guard)
        let model = harness.profileMenu()

        model.deletionConfirmation = typed

        #expect(model.deletionConfirmation == kept)
        #expect(model.canRequestDeletion == (kept == "DELETE"))
    }

    @Test("nothing is sent until the word is exactly DELETE", arguments: ["", "DELET", "DELETED"])
    func deletionNeedsWord(typed: String) async {
        let harness = await MenuHarness.signedIn(as: .guard)
        let model = harness.profileMenu()
        model.select(.askToDeleteAccount)
        model.deletionConfirmation = typed

        await model.requestAccountDeletion()

        #expect(harness.users.calls.get().deletionRequests == 0)
        #expect(model.dialog == .deleteAccount)
        #expect(harness.messages.current == nil)
    }

    @Test("a confirmed request is sent once, confirmed with a message, and the user stays signed in")
    func deletionRequested() async {
        let harness = await MenuHarness.signedIn(as: .siteSupervisor)
        let model = harness.profileMenu()
        model.select(.askToDeleteAccount)
        model.deletionConfirmation = "delete"

        await model.requestAccountDeletion()

        #expect(harness.users.calls.get().deletionRequests == 1)
        #expect(model.dialog == nil)
        #expect(model.isSendingDeletionRequest == false)
        #expect(harness.successText == .key(.accountDeleteRequestSubmittedSuccessfully))
        #expect(harness.session.state == .signedIn)
    }

    @Test("the screen is blocked while the request is on its way")
    func deletionInFlight() async {
        let harness = await MenuHarness.signedIn(as: .guard)
        let gate = Gate()
        harness.users.settingsGate.set(gate)
        let model = harness.profileMenu()
        model.select(.askToDeleteAccount)
        model.deletionConfirmation = "DELETE"

        let request = Task { await model.requestAccountDeletion() }
        #expect(await eventually { await gate.hasArrival })
        #expect(model.isSendingDeletionRequest)
        #expect(model.dialog == nil)
        await model.requestAccountDeletion()
        await gate.open()
        await request.value

        #expect(model.isSendingDeletionRequest == false)
        #expect(harness.users.calls.get().deletionRequests == 1)
    }

    @Test("a refused request shows the server's message")
    func deletionRefused() async {
        let harness = await MenuHarness.signedIn(as: .guard)
        harness.users.deletionFailure.set(MenuSample.refusal(400, "A request is already pending."))
        let model = harness.profileMenu()
        model.select(.askToDeleteAccount)
        model.deletionConfirmation = "DELETE"

        await model.requestAccountDeletion()

        #expect(harness.errorText == .verbatim("A request is already pending."))
        #expect(harness.successText == nil)
        #expect(harness.session.state == .signedIn)
    }
}
