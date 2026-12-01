import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Intro")
struct IntroModelTests {
    @Test("three pages with the Flutter app's texts, in order")
    func pages() async {
        let harness = await AuthHarness()
        let model = harness.flow.intro

        #expect(model.pages.map(\.title) == [.yourSmartSecurityCompanion, .trackManageYourDuty, .secureEveryEntry])
        #expect(model.pages.map(\.subtitle) == [
            .stayConnectedOrganizedAndInControlWithPowerfulToolsDesigned,
            .clockInAndOutWithPrecisionManageYourDailyShifts,
            .logAndMonitorVisitorCheckinsDigitallyKeepDetailedRecordsWith,
        ])
        #expect(model.pages.map(\.id) == [0, 1, 2])
    }

    @Test("a fresh device starts with the intro on its first page")
    func startsWithIntro() async {
        let harness = await AuthHarness()

        #expect(harness.flow.showsIntro)
        #expect(harness.flow.intro.pageIndex == 0)
        #expect(harness.flow.intro.showsSkip)
        #expect(harness.flow.intro.primaryActionTitle == .continueLabel)
    }

    @Test("the button moves on, and on the last page reads Get Started and ends the intro")
    func advance() async {
        let harness = await AuthHarness()
        let model = harness.flow.intro

        model.advance()
        #expect(model.pageIndex == 1)
        #expect(model.showsSkip)
        #expect(model.primaryActionTitle == .continueLabel)

        model.advance()
        #expect(model.pageIndex == 2)
        #expect(model.isLastPage)
        #expect(!model.showsSkip)
        #expect(model.primaryActionTitle == .getStarted)
        #expect(harness.flow.showsIntro)

        model.advance()
        #expect(!harness.flow.showsIntro)
        #expect(harness.base.preferences.bool(forKey: PreferenceKey.showIntro) == false)
    }

    @Test("swiping sets the page and stays inside the pages")
    func swiping() async {
        let harness = await AuthHarness()
        let model = harness.flow.intro

        model.pageIndex = 2
        #expect(model.page.title == .secureEveryEntry)
        model.pageIndex = 7
        #expect(model.pageIndex == 2)
        model.pageIndex = -1
        #expect(model.pageIndex == 0)
    }

    @Test("Skip ends the intro for good")
    func skip() async {
        let harness = await AuthHarness()

        harness.flow.intro.skip()

        #expect(!harness.flow.showsIntro)
        let later = SessionStore(
            auth: harness.auth,
            users: harness.base.users,
            tokenStore: harness.base.tokenStore,
            preferences: harness.base.preferences,
            sessionEvents: SessionEvents()
        )
        #expect(!later.showsIntro)
    }

    @Test("signing out does not bring the intro back")
    func keptAtSignOut() async throws {
        let user = Sample.user(.guard)
        let harness = await AuthHarness(signIn: StubAuthRepository.accepted(user), profile: [.success(user)])
        harness.flow.intro.skip()
        harness.flow.signIn.identifier.text = "guard@example.com"
        harness.flow.signIn.password = "dummy-password"
        await harness.flow.signIn.submit()

        try await harness.session.signOut()

        #expect(harness.session.state == .signedOut)
        #expect(!harness.flow.showsIntro)
    }
}
