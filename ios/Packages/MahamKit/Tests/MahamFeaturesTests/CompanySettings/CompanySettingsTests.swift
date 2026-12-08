import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

final class StubCompanySettingsRepository: CompanySettingsRepository, @unchecked Sendable {
    let company = Locked<Result<CompanySettings, APIError>>(.success(CompanySettingsSample.company))
    let savedCompany = Locked<[CompanySettingsDraft]>([])
    let common = Locked<Result<CommonSettings, APIError>>(.success(CompanySettingsSample.common))
    let savedCommon = Locked<[CommonSettingsDraft]>([])
    let selfie = Locked<Result<SelfieReminderConfiguration, APIError>>(.success(CompanySettingsSample.selfie))
    let savedSelfie = Locked<[SelfieReminderConfiguration]>([])
    let saveOutcome = Locked<Result<Void, APIError>>(.success(()))

    func companySettings() async throws -> CompanySettings {
        try company.get().get()
    }

    func saveCompanySettings(_ draft: CompanySettingsDraft) async throws {
        savedCompany.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func commonSettings() async throws -> CommonSettings {
        try common.get().get()
    }

    func saveCommonSettings(_ draft: CommonSettingsDraft) async throws {
        savedCommon.update { $0.append(draft) }
        try saveOutcome.get().get()
    }

    func selfieReminderConfiguration() async throws -> SelfieReminderConfiguration {
        try selfie.get().get()
    }

    func saveSelfieReminderConfiguration(_ configuration: SelfieReminderConfiguration) async throws {
        savedSelfie.update { $0.append(configuration) }
        try saveOutcome.get().get()
    }
}

enum CompanySettingsSample {
    /// A stored state id the list no longer has, which the state's name finds again.
    static let company = CompanySettings(
        companyName: "Maham Guards",
        address: Address(fullAddress: "Block 4, Street 12", country: "Kuwait", state: "Hawalli", city: "Salmiya", zipCode: "22001"),
        countryID: "c-kw",
        stateID: "st-old",
        cityID: "ci-1",
        attendanceTimezone: "Asia/Kuwait",
        logo: " logo/1_a.svg "
    )

    /// Every number within its limits; the escalation thresholds left unset.
    static var common: CommonSettings {
        var settings = CommonSettings()
        settings.days = 3
        settings.lateCheckInTime = 10
        settings.earlyCheckOutTime = 20
        settings.earlyCheckInTime = 15
        settings.profileUpdateThreshold = 60
        settings.supportTicketReminderInterval = 5
        settings.supportTicketEscalationInterval = 10
        settings.complaintReminderMinutes = 5
        settings.complaintEscalationMinutes = 10
        settings.leavePendingReminderIntervalMinutes = 30
        settings.incidentReminderMinutes = 15
        settings.incidentAutoUnassignMinutes = 60
        settings.guardOneTimeTaskReminderMinutes = 30
        settings.guardDailyTaskReminderMinutes = 30
        settings.guardWeeklyTaskReminderMinutes = 60
        settings.siteOneTimeTaskReminderMinutes = 30
        settings.siteDailyTaskReminderMinutes = 30
        settings.siteWeeklyTaskReminderMinutes = 60
        settings.guardAssetReturnEnabled = true
        settings.guardLeavePolicyVisible = false
        return settings
    }

    /// The company's warning and cooldown unset; one override for a site the list does not
    /// have.
    static let selfie = SelfieReminderConfiguration(
        company: SelfieReminderValues(isEnabled: true, reminderCount: 2, actionTimeoutMinutes: 10),
        siteOverrides: [
            SelfieReminderSiteOverride(siteID: "site-1", values: SelfieReminderValues(isEnabled: true, reminderCount: 1, actionTimeoutMinutes: 5)),
            SelfieReminderSiteOverride(siteID: "site-9", values: SelfieReminderValues(
                isEnabled: false, reminderCount: 0, actionTimeoutMinutes: 0, warningUploadMinutes: 0, resendCooldownMinutes: 0
            )),
        ]
    )

    static let logo = PickedFile(fileName: "brand.svg", contentType: "image/svg+xml", data: Data([1, 2]))
}

@MainActor
struct CompanySettingsHarness {
    let menu: MenuHarness
    let settings = StubCompanySettingsRepository()
    let places = StubEmployeeRepository()
    let profiles = StubProfileRepository()
    let uploads = StubUploadRepository()
    let directory = StubDirectoryRepository()

    init(_ accountType: AccountType, permissions: [PermissionKey] = []) async {
        menu = await MenuHarness(user: BroadcastSample.user(accountType), permissions: PermissionSet(permissions))
    }

    /// The model of a screen pushed on the menu, so that closing it shows.
    func company() -> CompanySettingsModel {
        menu.navigation.push(.companySettings)
        return CompanySettingsModel(
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            settings: settings,
            places: places,
            profiles: profiles,
            uploads: uploads
        )
    }

    func common() -> CommonSettingsModel {
        menu.navigation.push(.commonSetting)
        return CommonSettingsModel(session: menu.session, navigation: menu.navigation, messages: menu.messages, settings: settings)
    }

    func selfie() -> SelfieReminderSettingsModel {
        menu.navigation.push(.selfieReminderSettings)
        return SelfieReminderSettingsModel(
            session: menu.session,
            navigation: menu.navigation,
            messages: menu.messages,
            settings: settings,
            directory: directory
        )
    }
}

@MainActor
@Suite("Company settings")
struct CompanySettingsTests {
    @Test("staff need the view key to read and the view and update keys to save")
    func access() async {
        let owner = await CompanySettingsHarness(.company).company()
        #expect(owner.canView && owner.canUpdate)

        let reader = await CompanySettingsHarness(.companyRole, permissions: [.companySettingView]).company()
        #expect(reader.canView && !reader.canUpdate)

        let writer = await CompanySettingsHarness(.companyRole, permissions: [.companySettingView, .companySettingUpdate]).company()
        #expect(writer.canUpdate)

        let blind = await CompanySettingsHarness(.companyRole, permissions: [.companySettingUpdate]).company()
        #expect(!blind.canView && !blind.canUpdate)

        #expect(!(await CompanySettingsHarness(.guard).company()).canView)
    }

    @Test("the stored address finds its country, state and city in the lists, and the form may be saved")
    func load() async throws {
        let model = await CompanySettingsHarness(.company).company()
        await model.start()

        #expect(model.phase == .loaded)
        #expect(model.name == "Maham Guards" && model.addressLine == "Block 4, Street 12" && model.zipCode == "22001")
        #expect(model.timezone == "Asia/Kuwait" && model.storedLogo == "logo/1_a.svg" && model.canChooseCity)
        #expect(model.address.countryID == "c-kw" && model.address.stateID == "st-1" && model.address.cityID == "ci-1")
        #expect(model.address.states?.map(\.id) == ["st-1", "st-2"])
        #expect([CompanySettingsModel.Field.name, .address, .zipCode, .timezone].allSatisfy { model.error(for: $0) == nil })
        #expect(model.canSave)

        let draft = model.draft(logo: "logo/1_a.svg")
        #expect(draft.stateID == "st-1" && draft.cityID == "ci-1" && draft.attendanceTimezone == "Asia/Kuwait")
    }

    @Test("a country without states needs neither a state nor a city, and they are left out")
    func countryWithoutStates() async throws {
        let model = await CompanySettingsHarness(.company).company()
        await model.start()

        await model.selectCountry(id: "c-in")

        #expect(model.address.countryName == "India" && model.address.stateText == .key(.thisCountryHasNoState))
        #expect(!model.canChooseCity && model.canSave)
        let draft = model.draft(logo: "")
        #expect(draft.state == nil && draft.stateID == nil && draft.city == nil && draft.cityID == nil)

        await model.selectCountry(id: "c-kw")
        #expect(!model.canSave)
        await model.selectState(id: "st-2")
        #expect(model.address.cityText == .key(.thisStateHasNoCity) && model.canSave)
    }

    @Test("an empty record shows a field's message only once it was typed in")
    func emptyRecord() async {
        let harness = await CompanySettingsHarness(.company)
        harness.settings.company.set(.success(CompanySettings()))
        let model = harness.company()
        await model.start()

        #expect(model.error(for: .name) == nil && !model.canSave)
        model.name = "a"
        #expect(model.error(for: .name) == .key(.minimum2CharacterRequired))
        model.name = "12"
        #expect(model.error(for: .name) == .key(.pleaseEnterAValidInput))
        model.zipCode = " "
        #expect(model.error(for: .zipCode) == .key(.minimumMinlengthCharactersRequired, ["2"]))
        #expect(model.error(for: .address) == nil)
    }

    @Test("Update on an empty record shows every message, the places too, and sends nothing")
    func updateShowsWhatIsMissing() async {
        let harness = await CompanySettingsHarness(.company)
        harness.settings.company.set(.success(CompanySettings()))
        let model = harness.company()
        await model.start()
        #expect(model.isSaveAvailable && model.placesError == nil)

        await model.save()

        #expect(model.error(for: .name) == .key(.errorExtraInputRequired))
        #expect(model.error(for: .address) == .key(.errorExtraInputRequired))
        #expect(model.placesError == .key(.pleaseSelectCountry))
        #expect(model.check.firstInvalidField == .name)
        #expect(harness.settings.savedCompany.get().isEmpty)
    }

    @Test("without the update key nothing changes and no message shows")
    func readOnly() async {
        let harness = await CompanySettingsHarness(.companyRole, permissions: [.companySettingView])
        harness.settings.company.set(.success(CompanySettings(companyName: "M")))
        let model = harness.company()
        await model.start()

        model.name = "Changed"
        model.addLogo([CompanySettingsSample.logo])
        await model.selectCountry(id: "c-kw")
        #expect(model.name == "M" && model.newLogo == nil && model.address.countryID == nil)
        #expect(model.error(for: .name) == nil && !model.canSave && !model.canChooseState)
    }

    @Test("a new logo is stored first and sent; otherwise the stored one is kept, or none once taken off")
    func save() async throws {
        let harness = await CompanySettingsHarness(.company)
        harness.uploads.outcome.set(.success(UploadedFile(key: "logo/2_b.svg")))
        let model = harness.company()
        await model.start()

        model.removeStoredLogo()
        model.addLogo([PickedFile(fileName: "brand.png", contentType: "image/png", data: Data([1]))])
        #expect(model.newLogo == nil && harness.menu.errorText == .key(.filesUnsupportedTypeDesc))
        model.addLogo([CompanySettingsSample.logo])
        model.name = "  Maham Guards Co "
        await model.save()

        #expect(harness.uploads.requests.get().map(\.folder) == ["logo"])
        let draft = try #require(harness.settings.savedCompany.get().first)
        #expect(draft.logo == "logo/2_b.svg" && draft.companyName == "Maham Guards Co")
        #expect(draft.country == "Kuwait" && draft.countryID == "c-kw" && draft.zipCode == "22001")
        #expect(harness.menu.successText == .key(.companySettingsUpdatedSuccessfully))
        #expect(harness.menu.pushed.isEmpty)

        let again = harness.company()
        await again.start()
        await again.save()
        #expect(harness.settings.savedCompany.get().last?.logo == "logo/1_a.svg")

        let bare = harness.company()
        await bare.start()
        bare.removeStoredLogo()
        await bare.save()
        #expect(harness.settings.savedCompany.get().last?.logo == "")
    }

    @Test("a refused save keeps the screen and says why; a failed read offers to retry")
    func failures() async {
        let harness = await CompanySettingsHarness(.company)
        harness.settings.saveOutcome.set(.failure(.noConnection))
        let model = harness.company()
        await model.start()
        await model.save()
        #expect(harness.menu.errorText == .key(.internetErrorDescription))
        #expect(harness.menu.pushed == [.companySettings] && !model.isSaving)

        harness.settings.company.set(.failure(.noConnection))
        let broken = harness.company()
        await broken.start()
        guard case .failed = broken.phase else {
            Issue.record("expected the error state")
            return
        }
    }
}

@MainActor
@Suite("Common settings")
struct CommonSettingsTests {
    @Test("staff need the view key to read and the view and update keys to save")
    func access() async {
        #expect((await CompanySettingsHarness(.company).common()).canUpdate)
        let reader = await CompanySettingsHarness(.companyRole, permissions: [.commonSettingView]).common()
        #expect(reader.canView && !reader.canUpdate)
        let writer = await CompanySettingsHarness(.companyRole, permissions: [.commonSettingView, .commonSettingUpdate]).common()
        #expect(writer.canUpdate)
        #expect(!(await CompanySettingsHarness(.companyRole, permissions: [.commonSettingUpdate]).common()).canView)
        #expect(!(await CompanySettingsHarness(.siteSupervisor).common()).canView)
    }

    @Test("the stored numbers fill the form, two days for unset thresholds, and are checked at once")
    func load() async {
        let harness = await CompanySettingsHarness(.company)
        var settings = CompanySettingsSample.common
        settings.incidentReminderMinutes = nil
        harness.settings.common.set(.success(settings))
        let model = harness.common()
        await model.start()

        #expect(model.value(of: .earlyCheckInTime) == "15")
        #expect(model.value(of: .accountDeleteThreshold) == "2880")
        #expect(model.value(of: .incidentReminderMinutes) == "0")
        #expect(model.error(for: .incidentReminderMinutes) == .key(.minimumMinutesRequired, ["15"]))
        #expect(model.guardAssetReturnEnabled && !model.guardLeavePolicyVisible)
        #expect(!model.canSave)

        model.setValue("1a5", of: .incidentReminderMinutes)
        #expect(model.value(of: .incidentReminderMinutes) == "15" && model.canSave)
        model.setValue("10081", of: .leaveEscalationThreshold)
        #expect(model.error(for: .leaveEscalationThreshold) == .key(.maximumMinutesAllowed, ["10080"]))
        model.setValue("", of: .leaveEscalationThreshold)
        #expect(model.error(for: .leaveEscalationThreshold) == .key(.errorExtraInputRequired) && !model.canSave)

        // "Save" stays tappable: it brings the wrong number into view and asks nothing.
        #expect(model.isSaveAvailable)
        #expect(!model.checkBeforeSaving())
        #expect(model.check.firstInvalidField == .leaveEscalationThreshold)
        await model.save()
        #expect(harness.settings.savedCommon.get().isEmpty)
    }

    @Test("without the update key nothing changes and no message shows")
    func readOnly() async {
        let harness = await CompanySettingsHarness(.companyRole, permissions: [.commonSettingView])
        harness.settings.common.set(.success(CommonSettings()))
        let model = harness.common()
        await model.start()

        model.setValue("30", of: .earlyCheckInTime)
        model.setAssetReturn(true)
        #expect(model.value(of: .earlyCheckInTime) == "0" && !model.guardAssetReturnEnabled)
        #expect(model.error(for: .earlyCheckInTime) == nil && !model.canSave)
    }

    @Test("save sends every number, the hidden ones as read, and applies an unchanged switch to nobody")
    func save() async throws {
        let harness = await CompanySettingsHarness(.company)
        let model = harness.common()
        await model.start()
        model.setLeavePolicyVisible(true)
        #expect(!model.asksWhoAssetReturnAppliesTo)

        await model.save(applyToAll: true)

        let draft = try #require(harness.settings.savedCommon.get().first)
        #expect(draft.applyTo == 0 && draft.days == 3 && draft.guardLeavePolicyVisible && draft.guardAssetReturnEnabled)
        #expect(draft.minutes["lateCheckInTime"] == 10 && draft.minutes["earlyCheckOutTime"] == 20)
        #expect(draft.minutes["earlyCheckInTime"] == 15 && draft.minutes["attendanceApprovalEscalationThreshold"] == 2880)
        #expect(draft.minutes.count == CommonSettingField.allCases.count + 2)
        #expect(harness.menu.successText == .key(.settingUpdatedSuccessfully))
        #expect(harness.menu.pushed.isEmpty)
    }

    @Test("a changed asset return switch asks who it applies to and sends the answer")
    func assetReturn() async throws {
        let harness = await CompanySettingsHarness(.company)
        let model = harness.common()
        await model.start()
        model.setAssetReturn(false)
        #expect(model.asksWhoAssetReturnAppliesTo)
        #expect(model.assetReturnQuestion.title == .key(.applyEmployeeAssetReturnTitle))

        await model.save(applyToAll: true)

        let first = try #require(harness.settings.savedCommon.get().first)
        #expect(first.applyTo == 1 && !first.guardAssetReturnEnabled)
    }
}

@MainActor
@Suite("Selfie reminder settings")
struct SelfieReminderSettingsTests {
    @Test("staff need the view key to read and the view and update keys to save")
    func access() async {
        #expect((await CompanySettingsHarness(.company).selfie()).canUpdate)
        let reader = await CompanySettingsHarness(.companyRole, permissions: [.selfieReminderSettingView]).selfie()
        #expect(reader.canView && !reader.canUpdate)
        let writer = await CompanySettingsHarness(.companyRole, permissions: [.selfieReminderSettingView, .selfieReminderSettingUpdate]).selfie()
        #expect(writer.canUpdate)
        #expect(!(await CompanySettingsHarness(.guard).selfie()).canView)
    }

    @Test("unset minutes start at 15 and 30, and each override names its site or none")
    func load() async {
        let model = await CompanySettingsHarness(.company).selfie()
        await model.start()

        #expect(model.phase == .loaded && model.isEnabled)
        #expect(model.companyValue(of: .reminderCount) == "2" && model.companyValue(of: .actionTimeout) == "10")
        #expect(model.companyValue(of: .warningUpload) == "15" && model.companyValue(of: .resendCooldown) == "30")
        #expect(model.rows == [
            SelfieSiteOverrideRow(siteID: "site-1", siteName: "Tower A", isEnabled: true),
            SelfieSiteOverrideRow(siteID: "site-9", siteName: nil, isEnabled: false),
        ])
        #expect(model.siteValue(of: .warningUpload, siteID: "site-1") == "15")
        #expect(model.availableSites.map(\.id) == ["site-2"])
        #expect(model.canSave)
    }

    @Test("the company's numbers are checked while reminders are on; the count is not in minutes")
    func companyRules() async {
        let harness = await CompanySettingsHarness(.company)
        let model = harness.selfie()
        await model.start()

        model.setCompanyValue("21", of: .reminderCount)
        #expect(model.companyError(for: .reminderCount) == .key(.maximumValueAllowed, ["20"]) && !model.canSave)
        model.setCompanyValue("0", of: .reminderCount)
        #expect(model.companyError(for: .reminderCount) == .key(.minimumValueRequired, ["1"]))
        model.setCompanyValue("2", of: .reminderCount)
        model.setCompanyValue("2", of: .actionTimeout)
        #expect(model.companyError(for: .actionTimeout) == .key(.minimumMinutesRequired, ["3"]))
        model.setCompanyValue("1441", of: .resendCooldown)
        #expect(model.companyError(for: .resendCooldown) == .key(.maximumMinutesAllowed, ["1440"]))

        await model.save()
        #expect(model.isSaveAvailable)
        #expect(model.check.firstInvalidField == .company)
        #expect(harness.settings.savedSelfie.get().isEmpty)

        model.setEnabled(false)
        #expect(model.companyError(for: .actionTimeout) == nil && model.canSave)
    }

    @Test("a new override copies the company's numbers; a site's count has no upper limit")
    func overrides() async {
        let model = await CompanySettingsHarness(.company).selfie()
        await model.start()

        model.addOverride(siteID: "site-2")
        #expect(model.siteValue(of: .reminderCount, siteID: "site-2") == "2")
        #expect(model.siteValue(of: .resendCooldown, siteID: "site-2") == "30")
        #expect(model.availableSites.isEmpty)
        model.addOverride(siteID: "site-2")
        #expect(model.rows.count == 3)

        model.setSiteValue("500", of: .reminderCount, siteID: "site-2")
        #expect(model.siteError(for: .reminderCount, siteID: "site-2") == nil)
        model.setSiteValue("", of: .reminderCount, siteID: "site-2")
        #expect(model.siteError(for: .reminderCount, siteID: "site-2") == .key(.minimumValueRequired, ["1"]))
        model.setSiteValue("150", of: .actionTimeout, siteID: "site-1")
        #expect(model.siteError(for: .actionTimeout, siteID: "site-1") == .key(.maximumMinutesAllowed, ["120"]))
        #expect(!model.canSave)

        model.setSiteEnabled(false, siteID: "site-1")
        model.removeOverride(siteID: "site-2")
        #expect(model.siteError(for: .actionTimeout, siteID: "site-1") == nil && model.canSave)
        #expect(model.availableSites.map(\.id) == ["site-2"])
    }

    @Test("save puts the company's numbers and every override, then closes")
    func save() async throws {
        let harness = await CompanySettingsHarness(.company)
        let model = harness.selfie()
        await model.start()
        model.setSiteValue("4", of: .actionTimeout, siteID: "site-1")

        await model.save()

        let saved = try #require(harness.settings.savedSelfie.get().first)
        #expect(saved.company == SelfieReminderValues(
            isEnabled: true, reminderCount: 2, actionTimeoutMinutes: 10, warningUploadMinutes: 15, resendCooldownMinutes: 30
        ))
        #expect(saved.siteOverrides.map(\.siteID) == ["site-1", "site-9"])
        #expect(saved.siteOverrides[0].values == SelfieReminderValues(
            isEnabled: true, reminderCount: 1, actionTimeoutMinutes: 4, warningUploadMinutes: 15, resendCooldownMinutes: 30
        ))
        #expect(harness.menu.successText == .key(.settingUpdatedSuccessfully))
        #expect(harness.menu.pushed.isEmpty)
    }

    @Test("without the update key nothing changes; a failed read of the sites fails the screen")
    func readOnlyAndFailure() async {
        let harness = await CompanySettingsHarness(.companyRole, permissions: [.selfieReminderSettingView])
        let model = harness.selfie()
        await model.start()
        model.setEnabled(false)
        model.setCompanyValue("9", of: .reminderCount)
        model.addOverride(siteID: "site-2")
        model.removeOverride(siteID: "site-1")
        #expect(model.isEnabled && model.companyValue(of: .reminderCount) == "2" && model.rows.count == 2)
        #expect(model.companyError(for: .reminderCount) == nil && !model.canSave)

        harness.directory.siteOutcome.set(.failure(.noConnection))
        let broken = harness.selfie()
        await broken.start()
        guard case .failed = broken.phase else {
            Issue.record("expected the error state")
            return
        }
    }
}
