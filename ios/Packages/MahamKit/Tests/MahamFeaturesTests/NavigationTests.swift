import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Navigation")
struct NavigationTests {
    @Test("the owner and company staff get Home, Shifting, Instruction, Setting",
          arguments: [AccountType.company, .companyRole])
    func companyBar(accountType: AccountType) {
        #expect(MainDestination.destinations(for: accountType) == [.home, .shifting, .instruction, .setting])
    }

    @Test("site supervisors and guards get Home, Tasks, Shift, Setting",
          arguments: [AccountType.siteSupervisor, .guard])
    func fieldBar(accountType: AccountType) {
        #expect(MainDestination.destinations(for: accountType) == [.home, .tasks, .shift, .setting])
    }

    @Test("any other account type, or none, gets Home and Setting",
          arguments: [AccountType.admin, .subAdmin, .siteManagement, .unknown])
    func fallbackBar(accountType: AccountType) {
        #expect(MainDestination.destinations(for: accountType) == [.home, .setting])
    }

    @Test("every destination has its Flutter label key")
    func titles() {
        let keys = MainDestination.allCases.map(\.title.rawValue)
        #expect(keys == ["home", "taskslogs", "shift", "shifting", "instruction", "setting"])
    }

    @Test("company staff need a permission for the content of Home, Shifting and Instruction")
    func requirements() {
        #expect(MainDestination.home.requirement == .key(.companyDashboard))
        #expect(MainDestination.shifting.requirement == .key(.shiftingList))
        #expect(MainDestination.instruction.requirement == .key(.instructionList))
        #expect(MainDestination.tasks.requirement == PermissionRequirement.none)
        #expect(MainDestination.shift.requirement == PermissionRequirement.none)
        #expect(MainDestination.setting.requirement == PermissionRequirement.none)

        // The bar item is there either way; only the content is refused.
        let staff = AccessControl(accountType: .companyRole, permissions: PermissionSet([.companyDashboard]))
        #expect(MainDestination.destinations(for: .companyRole).contains(.shifting))
        #expect(staff.allows(MainDestination.home.requirement))
        #expect(staff.allows(MainDestination.shifting.requirement) == false)
        #expect(AccessControl(accountType: .company).allows(MainDestination.shifting.requirement))
    }

    @Test("the shell starts on Home with nothing pushed")
    func start() {
        let navigation = NavigationState()
        #expect(navigation.destinations == [.home, .setting])

        navigation.start(for: .guard)
        navigation.select(.shift)
        navigation.push(.notifications)
        navigation.start(for: .company)

        #expect(navigation.destinations == [.home, .shifting, .instruction, .setting])
        #expect(navigation.selection == .home)
        #expect(navigation.paths.isEmpty)
    }

    @Test("a destination that is not on the bar cannot be selected")
    func selectUnavailable() {
        let navigation = NavigationState()
        navigation.start(for: .guard)

        navigation.select(.shifting)
        #expect(navigation.selection == .home)

        navigation.select(.tasks)
        #expect(navigation.selection == .tasks)
    }

    @Test("each destination keeps its own stack while another is selected")
    func pathPerDestination() {
        let navigation = NavigationState()
        navigation.start(for: .siteSupervisor)

        navigation.push(.profileMenu)
        navigation.push(.sos)
        navigation.select(.setting)
        navigation.push(.language)

        #expect(navigation.path(for: .home) == [.profileMenu, .sos])
        #expect(navigation.path(for: .setting) == [.language])
        #expect(navigation.path(for: .tasks).isEmpty)

        navigation.select(.home)
        #expect(navigation.path(for: .home) == [.profileMenu, .sos])
    }

    @Test("pop removes the top screen and does nothing at the root")
    func pop() {
        let navigation = NavigationState()
        navigation.start(for: .company)
        navigation.push(.profileMenu)
        navigation.push(.notifications)

        navigation.pop()
        #expect(navigation.path(for: .home) == [.profileMenu])
        navigation.pop()
        navigation.pop()
        #expect(navigation.path(for: .home).isEmpty)
        #expect(navigation.paths.isEmpty)
    }

    @Test("selecting the selected destination returns it to its root")
    func reselect() {
        let navigation = NavigationState()
        navigation.start(for: .company)
        navigation.select(.setting)
        navigation.push(.changePassword)

        navigation.select(.setting)

        #expect(navigation.selection == .setting)
        #expect(navigation.path(for: .setting).isEmpty)
    }

    @Test("a switch with the bottom bar is counted for the haptic; tapping the selected item again is not")
    func barSwitches() {
        let navigation = NavigationState()
        navigation.start(for: .guard)
        #expect(navigation.barSwitchCount == 0)

        navigation.selectFromBar(.tasks)
        #expect(navigation.selection == .tasks)
        #expect(navigation.barSwitchCount == 1)

        navigation.push(.notifications)
        navigation.selectFromBar(.tasks)
        #expect(navigation.selection == .tasks)
        #expect(navigation.path(for: .tasks).isEmpty)
        #expect(navigation.barSwitchCount == 1)

        navigation.selectFromBar(.shifting)
        #expect(navigation.selection == .tasks)
        #expect(navigation.barSwitchCount == 1)

        navigation.selectFromBar(.home)
        #expect(navigation.barSwitchCount == 2)
    }

    @Test("a destination the app selects by itself is not counted for the haptic")
    func appSwitchesAreNotCounted() {
        let navigation = NavigationState()
        navigation.start(for: .company)

        navigation.select(.setting)
        navigation.open(.notifications, in: .home)
        navigation.start(for: .guard)

        #expect(navigation.selection == .home)
        #expect(navigation.barSwitchCount == 0)
    }

    @Test("a stack bound to a path writes it back")
    func setPath() {
        let navigation = NavigationState()
        navigation.start(for: .guard)

        navigation.setPath([.notifications], for: .home)
        #expect(navigation.path(for: .home) == [.notifications])

        navigation.setPath([], for: .home)
        #expect(navigation.paths.isEmpty)
    }

    @Test("opening a screen from outside selects its destination and replaces the stack")
    func open() {
        let navigation = NavigationState()
        navigation.start(for: .guard)
        navigation.select(.setting)
        navigation.push(.language)

        navigation.open(.notifications, in: .home)
        #expect(navigation.selection == .home)
        #expect(navigation.path(for: .home) == [.notifications])
        #expect(navigation.path(for: .setting) == [.language])

        navigation.open(.notifications, in: .instruction)
        #expect(navigation.selection == .home)
    }

    @Test("following the session: the shell starts afresh at sign-in and empties at sign-out")
    func followsSession() async throws {
        let user = Sample.user(.companyRole)
        let harness = SessionHarness(signIn: StubAuthRepository.accepted(user), profile: [.success(user)])
        let navigation = NavigationState()
        navigation.follow(harness.session)
        await harness.session.restore()
        #expect(navigation.destinations == [.home, .setting])

        try await harness.session.signIn(Sample.credentials)
        #expect(navigation.destinations == [.home, .shifting, .instruction, .setting])
        navigation.select(.instruction)
        navigation.push(.notifications)

        try await harness.session.signOut()
        #expect(navigation.destinations == [.home, .setting])
        #expect(navigation.selection == .home)
        #expect(navigation.paths.isEmpty)

        let next = Sample.user(.guard)
        harness.auth.signInOutcome.set(StubAuthRepository.accepted(next))
        harness.users.profileScript.set(Script([.success(next)]))
        try await harness.session.signIn(Sample.credentials)
        #expect(navigation.destinations == [.home, .tasks, .shift, .setting])
        #expect(navigation.selection == .home)
    }

    @Test("following a session that is already signed in takes its account type at once")
    func followsRestoredSession() async {
        let harness = await SessionHarness.signedIn(as: .siteSupervisor)
        let navigation = NavigationState()
        navigation.follow(harness.session)
        #expect(navigation.destinations == [.home, .tasks, .shift, .setting])
    }
}
