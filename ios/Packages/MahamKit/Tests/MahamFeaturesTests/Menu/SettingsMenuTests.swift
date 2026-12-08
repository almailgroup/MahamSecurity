import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@Suite("Settings menu rows")
struct SettingsMenuTests {
    private static let companyOrder = [
        "common-setting", "attendance-grace-settings", "company-setting", "selfie-reminder-setting",
        "holiday-setting", "send-notification", "send-email", "policy", "language", "change-password", "theme",
    ]

    private func sections(
        _ user: User?,
        _ permissions: [PermissionKey] = [],
        summary: DashboardSummary? = nil
    ) -> [SettingsSection] {
        SettingsMenu.sections(
            user: user,
            access: MenuSample.access(user?.accountType ?? .unknown, permissions),
            summary: summary
        )
    }

    private func entries(_ accountType: AccountType, _ permissions: [PermissionKey] = [], section: String) -> [MenuEntry] {
        sections(Sample.user(accountType), permissions).first { $0.id == section }?.entries ?? []
    }

    @Test("the three sections and their titles", arguments: [
        AccountType.company, .companyRole, .siteSupervisor, .guard,
    ])
    func sectionTitles(accountType: AccountType) {
        let all = sections(Sample.user(accountType))

        #expect(all.map(\.id) == ["privacySecurity", "appSettings", "helpLegal"])
        #expect(all.map(\.title) == [.privacySecurity, .appSettings, .helpLegal])
    }

    @Test("without a user, or for an account type the app does not serve, only the first section is shown")
    func firstSectionOnly() {
        #expect(sections(nil).map(\.id) == ["privacySecurity"])
        #expect(sections(Sample.user(.admin)).map(\.id) == ["privacySecurity"])
        #expect(sections(Sample.user(.unknown)).map(\.id) == ["privacySecurity"])
    }

    @Test("the two-factor switch shows what the profile says")
    func twoFactorSwitch() {
        var user = Sample.user(.guard)
        #expect(sections(user)[0].entries.map(\.content) == [.twoFactorSwitch(isOn: false)])

        user.twoFactorStatus = .disabled
        #expect(sections(user)[0].entries.map(\.content) == [.twoFactorSwitch(isOn: false)])

        user.twoFactorStatus = .enabled
        #expect(sections(user)[0].entries.map(\.content) == [.twoFactorSwitch(isOn: true)])
        #expect(sections(user)[0].entries.map(\.title) == [MenuTitle(.twoFactorAuthentication)])
        #expect(sections(nil)[0].entries.map(\.content) == [.twoFactorSwitch(isOn: false)])
    }

    // MARK: App settings

    @Test("a site supervisor's app settings")
    func siteSupervisor() {
        let rows = entries(.siteSupervisor, section: "appSettings")

        #expect(rows.ids == ["my-policy", "language", "change-password", "theme"])
        #expect(rows.map(\.route) == [.myPolicy, .language, .changePassword, nil])
        #expect(rows.last?.content == .themeOptions)
    }

    @Test("a guard sees the leave policy only when the company shows it", arguments: [
        (Bool?.none, false), (false, false), (true, true),
    ])
    func guardLeavePolicy(visible: Bool?, shown: Bool) {
        var user = Sample.user(.guard)
        user.guardLeavePolicyVisible = visible
        let rows = sections(user)[1].entries

        let expected = shown
            ? ["my-policy", "my-leave-policy", "language", "change-password", "theme"]
            : ["my-policy", "language", "change-password", "theme"]
        #expect(rows.ids == expected)
        #expect(rows.entry("my-leave-policy")?.route == (shown ? .myLeavePolicy : nil))
    }

    @Test("the leave policy row is the guard's alone")
    func leavePolicyIsForGuards() {
        var user = Sample.user(.siteSupervisor)
        user.guardLeavePolicyVisible = true

        #expect(sections(user)[1].entries.entry("my-leave-policy") == nil)
    }

    @Test("the owner's app settings, in order")
    func owner() {
        let rows = entries(.company, section: "appSettings")

        #expect(rows.ids == Self.companyOrder)
        #expect(rows.map(\.route) == [
            .commonSetting, .attendanceGraceSettings, .companySettings, .selfieReminderSettings,
            .holidaySetting, .sendNotifications, .sendEmails, nil, .language, .changePassword, nil,
        ])
        #expect(rows.entry("policy")?.children.ids == ["policy.company-policy", "policy.my-policy"])
        #expect(rows.entry("policy")?.children.map(\.route) == [.managePolicies, .myPolicy])
    }

    @Test("a staff member without permissions keeps the policy to read and the device settings")
    func staffWithoutPermissions() {
        let rows = entries(.companyRole, section: "appSettings")

        #expect(rows.ids == ["policy", "language", "change-password", "theme"])
        #expect(rows.entry("policy")?.children.ids == ["policy.my-policy"])
    }

    @Test("a staff member with every permission sees the owner's settings")
    func staffWithEveryPermission() {
        let user = Sample.user(.companyRole)
        let staff = sections(user, MenuSample.everyMenuPermission)

        #expect(staff[1].entries.ids == Self.companyOrder)
        #expect(staff[1].entries.entry("policy")?.children.ids == ["policy.company-policy", "policy.my-policy"])
        #expect(staff[2].entries.ids == ["support", "feedback", "legal"])
    }

    @Test("each company setting appears with its own permission", arguments: [
        ("common-setting", PermissionKey.commonSettingView), ("attendance-grace-settings", .graceSettingView),
        ("company-setting", .companySettingView), ("selfie-reminder-setting", .selfieReminderSettingView),
        ("holiday-setting", .holidaySettingView), ("send-notification", .companySendNotificationList),
        ("send-email", .companySendEmailList),
    ])
    func staffRowGate(row: String, permission: PermissionKey) {
        let rows = entries(.companyRole, [permission], section: "appSettings")

        #expect(Set(rows.ids) == Set(["policy", "language", "change-password", "theme", row]))
    }

    @Test("Create Policy needs one of the three policy list keys", arguments: [
        PermissionKey.policyCreateList, .policyList, .policyListAlt,
    ])
    func policyGate(permission: PermissionKey) {
        let rows = entries(.companyRole, [permission], section: "appSettings")

        #expect(rows.entry("policy")?.children.ids == ["policy.company-policy", "policy.my-policy"])
    }

    // MARK: Help and legal

    @Test("help and legal for the accounts that are never limited", arguments: [
        AccountType.company, .siteSupervisor, .guard,
    ])
    func help(accountType: AccountType) {
        let rows = entries(accountType, section: "helpLegal")

        #expect(rows.ids == ["support", "feedback", "legal"])
        #expect(rows.map(\.route) == [.supportTickets, .feedback, .legal])
    }

    @Test("a staff member needs the legal pages permission for Legal")
    func legalGate() {
        #expect(entries(.companyRole, section: "helpLegal").ids == ["support", "feedback"])
        #expect(entries(.companyRole, [.companyCmsPageView], section: "helpLegal").ids == ["support", "feedback", "legal"])
    }

    @Test("Support shows the open tickets")
    func supportBadge() {
        let summary = DashboardSummary([.pendingEmployeeSupportTickets: 2, .pendingSiteSupportTickets: 3])
        let rows = sections(Sample.user(.company), summary: summary)[2].entries

        #expect(rows.entry("support")?.badge == 5)
        #expect(sections(Sample.user(.company))[2].entries.entry("support")?.badge == nil)
    }

    @Test("every row that opens a screen has a title for it", arguments: [
        AccountType.company, .companyRole, .siteSupervisor, .guard,
    ])
    func consistency(accountType: AccountType) {
        var user = Sample.user(accountType)
        user.guardLeavePolicyVisible = true
        let all = sections(user, MenuSample.everyMenuPermission)
            .flatMap(\.entries)
            .flatMap { [$0] + $0.children }

        #expect(Set(all.ids).count == all.count)
        #expect(all.compactMap(\.route).allSatisfy { $0.title != nil })
    }
}

@MainActor
@Suite("Settings")
struct SettingsMenuModelTests {
    private func twoFactorUser(_ status: TwoFactorStatus, accountType: AccountType = .guard) -> User {
        var user = Sample.user(accountType)
        user.twoFactorStatus = status
        user.hasTwoFactorSecret = status == .enabled
        return user
    }

    private func entry(_ id: String, in model: SettingsMenuModel) -> MenuEntry? {
        model.sections.flatMap(\.entries).entry(id)
    }

    @Test("the menu is the signed-in account's, with its account row")
    func content() async {
        let harness = await MenuHarness.signedIn(as: .siteSupervisor)
        let model = harness.settingsMenu()

        #expect(model.sections == SettingsMenu.sections(
            user: harness.session.user,
            access: MenuSample.access(.siteSupervisor),
            summary: nil
        ))
        #expect(model.account?.name == "Sample User")
        #expect(model.account?.accountTypeLabel == LKey("siteSupervisor"))
        #expect(model.isThemeExpanded == false)
        #expect(model.disableTwoFactor == nil)
    }

    @Test("opening Settings fetches the badges")
    func refresh() async {
        let harness = await MenuHarness.signedIn(as: .company)
        harness.dashboard.outcome.set(.success(DashboardSummary([.pendingEmployeeSupportTickets: 3])))
        let model = harness.settingsMenu()

        await model.refresh()

        #expect(harness.dashboard.calls.get() == 1)
        #expect(entry("support", in: model)?.badge == 3)
    }

    @Test("after sign-out there is no account row and only the first section")
    func signedOut() async throws {
        let harness = await MenuHarness.signedIn(as: .guard)
        let model = harness.settingsMenu()

        try await harness.session.signOut()

        #expect(model.account == nil)
        #expect(model.sections.map(\.id) == ["privacySecurity"])
    }

    @Test("the account row opens the profile menu")
    func opensProfile() async {
        let harness = await MenuHarness.signedIn(as: .guard)
        harness.navigation.select(.setting)

        harness.settingsMenu().openProfile()

        #expect(harness.navigation.path(for: .setting) == [.profileMenu])
    }

    @Test("a row pushes its screen", arguments: [
        ("language", Route.language), ("change-password", .changePassword), ("legal", .legal),
        ("support", .supportTickets), ("feedback", .feedback), ("my-policy", .myPolicy),
    ])
    func opensRoutes(row: String, route: Route) async throws {
        let harness = await MenuHarness.signedIn(as: .guard)
        harness.navigation.select(.setting)
        let model = harness.settingsMenu()

        model.select(try #require(entry(row, in: model)))

        #expect(harness.navigation.path(for: .setting) == [route])
    }

    @Test("Change Theme opens and closes in place")
    func theme() async throws {
        let harness = await MenuHarness.signedIn(as: .guard)
        let model = harness.settingsMenu()
        let row = try #require(entry("theme", in: model))

        model.select(row)
        #expect(model.isThemeExpanded)
        #expect(harness.pushed.isEmpty)

        model.select(row)
        #expect(model.isThemeExpanded == false)
    }

    @Test("the switch of an account without two-factor opens the set-up steps",
          arguments: [TwoFactorStatus.disabled, .unknown])
    func switchOn(status: TwoFactorStatus) async throws {
        let harness = await MenuHarness(user: twoFactorUser(status))
        harness.navigation.select(.setting)
        let model = harness.settingsMenu()

        model.select(try #require(entry("twoFactor", in: model)))

        #expect(harness.navigation.path(for: .setting) == [.twoFactorStatus])
        #expect(model.disableTwoFactor == nil)
        #expect(harness.users.calls.get().toggledCodes.isEmpty)
    }

    @Test("the switch of an account with two-factor opens the dialog that turns it off")
    func switchOff() async throws {
        let harness = await MenuHarness(user: twoFactorUser(.enabled))
        let model = harness.settingsMenu()

        model.select(try #require(entry("twoFactor", in: model)))

        #expect(model.disableTwoFactor != nil)
        #expect(harness.pushed.isEmpty)
        // The switch only shows the server's value: nothing changed yet.
        #expect(entry("twoFactor", in: model)?.content == .twoFactorSwitch(isOn: true))

        model.closeDisableTwoFactor()
        #expect(model.disableTwoFactor == nil)
    }

    // MARK: Turning two-factor off

    @Test("the code field keeps six digits, and only six make the code complete")
    func disableCodeField() async {
        let harness = await MenuHarness(user: twoFactorUser(.enabled))
        let model = DisableTwoFactorModel(session: harness.session, users: harness.users, messages: harness.messages)

        #expect(model.codeError == nil)
        #expect(model.canSubmit == false)
        #expect(model.isSubmitAvailable)

        model.code = "12a3 4"
        #expect(model.code == "1234")
        #expect(model.codeError == .key(.pleaseEnterValidVerificationCode))
        #expect(model.canSubmit == false)

        model.code = "12345678"
        #expect(model.code == "123456")
        #expect(model.codeError == nil)
        #expect(model.canSubmit)

        model.code = ""
        #expect(model.codeError == .key(.pleaseEnterVerificationCode))
    }

    @Test("Disable before typing shows the code's message and sends nothing")
    func disableShowsWhatIsMissing() async {
        let harness = await MenuHarness(user: twoFactorUser(.enabled))
        let model = DisableTwoFactorModel(session: harness.session, users: harness.users, messages: harness.messages)

        await model.submit()

        #expect(model.codeError == .key(.pleaseEnterVerificationCode))
        #expect(model.check.firstInvalidField == .code)
        #expect(model.isCompleted == false)
        #expect(harness.users.calls.get().toggledCodes.isEmpty)
    }

    @Test("a correct code turns two-factor off on the profile and closes the dialog")
    func disable() async {
        let harness = await MenuHarness(user: twoFactorUser(.enabled))
        let model = DisableTwoFactorModel(session: harness.session, users: harness.users, messages: harness.messages)
        model.code = "654321"

        await model.submit()

        #expect(harness.users.calls.get().toggledCodes == ["654321"])
        #expect(model.isCompleted)
        #expect(model.isSubmitting == false)
        #expect(harness.session.user?.twoFactorStatus == .disabled)
        #expect(harness.session.user?.hasTwoFactorSecret == false)
        #expect(harness.base.cachedUser?.twoFactorStatus == .disabled)
        #expect(harness.messages.current == nil)
        #expect(SettingsMenu.sections(user: harness.session.user, access: harness.session.access, summary: nil)[0]
            .entries.map(\.content) == [.twoFactorSwitch(isOn: false)])
    }

    @Test("a wrong code is shown as a message and two-factor stays on")
    func disableWrongCode() async {
        let harness = await MenuHarness(user: twoFactorUser(.enabled))
        harness.users.toggleFailure.set(MenuSample.refusal(400, "Invalid OTP."))
        let model = DisableTwoFactorModel(session: harness.session, users: harness.users, messages: harness.messages)
        model.code = "000000"

        await model.submit()

        #expect(model.isCompleted == false)
        #expect(model.canSubmit)
        #expect(harness.errorText == .verbatim("Invalid OTP."))
        #expect(harness.session.user?.twoFactorStatus == .enabled)
    }

    @Test("an incomplete code is not sent")
    func disableIncompleteCode() async {
        let harness = await MenuHarness(user: twoFactorUser(.enabled))
        let model = DisableTwoFactorModel(session: harness.session, users: harness.users, messages: harness.messages)
        model.code = "12345"

        await model.submit()

        #expect(harness.users.calls.get().toggledCodes.isEmpty)
    }

    @Test("the code is never sent while the profile says two-factor is off, because the call would turn it on")
    func disableWhenAlreadyOff() async {
        let harness = await MenuHarness(user: twoFactorUser(.disabled))
        let model = DisableTwoFactorModel(session: harness.session, users: harness.users, messages: harness.messages)
        model.code = "654321"

        await model.submit()

        #expect(harness.users.calls.get().toggledCodes.isEmpty)
        #expect(model.isCompleted == false)
    }

    @Test("a second tap while the code is on its way sends nothing more")
    func disableOnce() async {
        let harness = await MenuHarness(user: twoFactorUser(.enabled))
        let gate = Gate()
        harness.users.settingsGate.set(gate)
        let model = DisableTwoFactorModel(session: harness.session, users: harness.users, messages: harness.messages)
        model.code = "654321"

        let first = Task { await model.submit() }
        #expect(await eventually { await gate.hasArrival })
        #expect(model.isSubmitting)
        #expect(model.canSubmit == false)
        #expect(model.isSubmitAvailable == false)
        await model.submit()
        await gate.open()
        await first.value

        #expect(harness.users.calls.get().toggledCodes == ["654321"])
    }
}
