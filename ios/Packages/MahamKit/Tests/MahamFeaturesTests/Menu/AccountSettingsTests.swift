import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Turning two-factor on")
struct TwoFactorSetupModelTests {
    typealias Step = TwoFactorSetupModel.Step

    /// A set-up screen pushed from Settings, for a user without two-factor.
    private func opened(secret: [Result<TwoFactorSetup, APIError>] = [.success(MenuSample.setup)]) async -> (MenuHarness, TwoFactorSetupModel) {
        var user = Sample.user(.guard)
        user.twoFactorStatus = .disabled
        let harness = await MenuHarness(user: user)
        harness.users.secretScript.set(Script(secret))
        harness.navigation.select(.setting)
        harness.navigation.push(.twoFactorStatus)
        return (harness, harness.twoFactorSetup())
    }

    /// Goes to the second step and waits for the secret request to end.
    private func enterScanStep(_ model: TwoFactorSetupModel, _ harness: MenuHarness, requests: Int = 1) async {
        model.next()
        _ = await eventually {
            harness.users.calls.get().secretRequests == requests && !model.isLoadingSecret
        }
    }

    @Test("the four steps and their titles")
    func steps() {
        #expect(Step.allCases.map(\.rawValue) == [1, 2, 3, 4])
        #expect(Step.allCases.map(\.title) == [.downloadApp, .scanQrCode, .backupKey, .verify])
        #expect(TwoFactorSetupModel.authenticatorAppURL?.absoluteString
            == "https://apps.apple.com/us/app/google-authenticator/id388497605")
    }

    @Test("the screen starts at the first step and has asked the server for nothing")
    func start() async {
        let (harness, model) = await opened()

        #expect(model.step == .downloadApp)
        #expect(model.canGoBack == false)
        #expect(model.isLastStep == false)
        #expect(model.hasSecret == false)
        #expect(model.qrCodeImage == nil)
        #expect(harness.users.calls.get().secretRequests == 0)
    }

    @Test("Next and Previous walk through the steps and stop at the ends")
    func walking() async {
        let (harness, model) = await opened()

        model.previous()
        #expect(model.step == .downloadApp)

        await enterScanStep(model, harness)
        #expect(model.step == .scanCode)
        #expect(model.canGoBack)
        model.next()
        #expect(model.step == .backupKey)
        model.next()
        #expect(model.step == .verify)
        #expect(model.isLastStep)
        model.next()
        #expect(model.step == .verify)

        model.previous()
        #expect(model.step == .backupKey)
        #expect(harness.users.calls.get().secretRequests == 1)
    }

    @Test("the step indicator leads back but never ahead")
    func jumping() async {
        let (harness, model) = await opened()
        await enterScanStep(model, harness)
        model.next()

        model.jump(to: .verify)
        #expect(model.step == .backupKey)
        model.jump(to: .backupKey)
        #expect(model.step == .backupKey)
        model.jump(to: .downloadApp)
        #expect(model.step == .downloadApp)
    }

    @Test("entering the second step creates the secret and shows its QR code and key")
    func loadsSecret() async {
        let (harness, model) = await opened()

        await enterScanStep(model, harness)

        #expect(harness.users.calls.get().secretRequests == 1)
        #expect(model.secret == "DUMMYSECRETKEY22")
        #expect(model.hasSecret)
        #expect(model.qrCodeImage == Data([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]))
        #expect(model.isLoadingSecret == false)
        #expect(harness.messages.current == nil)
        // Two-factor is not on until a code has been confirmed.
        #expect(harness.session.user?.twoFactorStatus == .disabled)
    }

    @Test("the placeholder is shown while the secret is on its way")
    func loadingSecret() async {
        let (harness, model) = await opened()
        let gate = Gate()
        harness.users.settingsGate.set(gate)

        model.next()
        #expect(await eventually { await gate.hasArrival })
        #expect(model.isLoadingSecret)
        #expect(model.hasSecret == false)
        await gate.open()

        #expect(await eventually { !model.isLoadingSecret })
        #expect(model.secret == "DUMMYSECRETKEY22")
    }

    @Test("going back to the first step and on again creates a new secret")
    func regenerates() async {
        let (harness, model) = await opened(secret: [.success(MenuSample.setup), .success(MenuSample.secondSetup)])
        await enterScanStep(model, harness)

        model.previous()
        await enterScanStep(model, harness, requests: 2)

        #expect(harness.users.calls.get().secretRequests == 2)
        #expect(model.secret == "DUMMYSECRETKEY33")
        #expect(model.qrCodeImage == nil)
    }

    @Test("a failed request is shown as a message and can be repeated")
    func secretFailure() async {
        let (harness, model) = await opened(secret: [.failure(.noConnection), .success(MenuSample.setup)])

        await enterScanStep(model, harness)
        #expect(model.hasSecret == false)
        #expect(model.isLoadingSecret == false)
        #expect(harness.errorText == .key(.internetErrorDescription))

        await model.loadSecret()
        #expect(model.secret == "DUMMYSECRETKEY22")
    }

    @Test("the key is copied to the clipboard and the user is told")
    func copy() async {
        let (harness, model) = await opened()

        model.copySecret()
        #expect(harness.clipboard.copied.get().isEmpty)
        #expect(harness.messages.current == nil)

        await enterScanStep(model, harness)
        model.copySecret()
        #expect(harness.clipboard.copied.get() == ["DUMMYSECRETKEY22"])
        #expect(harness.successText == .key(.copiedToClipboard))
    }

    @Test("Submit with an empty or short code shows the field's error and sends nothing", arguments: [
        ("", LKey.pleaseEnterVerificationCode), ("123", .pleaseEnterValidVerificationCode),
    ])
    func invalidCode(typed: String, error: LKey) async {
        let (harness, model) = await opened()
        await enterScanStep(model, harness)
        if !typed.isEmpty { model.code = typed }
        #expect(typed.isEmpty ? model.codeError == nil : model.codeError == .key(error))

        await model.submit()

        #expect(model.codeError == .key(error))
        #expect(model.check.firstInvalidField == .code)
        #expect(harness.users.calls.get().toggledCodes.isEmpty)
        #expect(model.showsCompleted == false)
    }

    @Test("a correct code turns two-factor on, and confirming the message closes the screen")
    func enable() async {
        let (harness, model) = await opened()
        await enterScanStep(model, harness)
        model.code = "65 43 21"
        #expect(model.code == "654321")

        await model.submit()

        #expect(harness.users.calls.get().toggledCodes == ["654321"])
        #expect(model.showsCompleted)
        #expect(model.isSubmitting == false)
        #expect(harness.session.user?.twoFactorStatus == .enabled)
        #expect(harness.session.user?.hasTwoFactorSecret == true)
        #expect(harness.base.cachedUser?.twoFactorStatus == .enabled)
        #expect(harness.navigation.path(for: .setting) == [.twoFactorStatus])

        model.acknowledgeCompleted()

        #expect(model.showsCompleted == false)
        #expect(harness.navigation.path(for: .setting).isEmpty)
        #expect(harness.navigation.selection == .setting)
    }

    @Test("a wrong code is shown as a message and the step stays open")
    func wrongCode() async {
        let (harness, model) = await opened()
        harness.users.toggleFailure.set(MenuSample.refusal(400, "Invalid OTP."))
        await enterScanStep(model, harness)
        model.code = "000000"

        await model.submit()

        #expect(harness.errorText == .verbatim("Invalid OTP."))
        #expect(model.showsCompleted == false)
        #expect(harness.session.user?.twoFactorStatus == .disabled)
        #expect(harness.navigation.path(for: .setting) == [.twoFactorStatus])
    }

    @Test("the button says so while the code is on its way, and a second tap sends nothing more")
    func submitsOnce() async {
        let (harness, model) = await opened()
        await enterScanStep(model, harness)
        let gate = Gate()
        harness.users.settingsGate.set(gate)
        model.code = "654321"

        let first = Task { await model.submit() }
        #expect(await eventually { await gate.hasArrival })
        #expect(model.isSubmitting)
        await model.submit()
        await gate.open()
        await first.value

        #expect(harness.users.calls.get().toggledCodes == ["654321"])
        await model.submit()
        #expect(harness.users.calls.get().toggledCodes == ["654321"])
    }

    @Test("closing the message twice pops once")
    func acknowledgeOnce() async {
        let (harness, model) = await opened()
        await enterScanStep(model, harness)
        model.code = "654321"
        await model.submit()

        model.acknowledgeCompleted()
        model.acknowledgeCompleted()

        #expect(harness.navigation.path(for: .setting).isEmpty)
    }
}

@MainActor
@Suite("Change password")
struct ChangePasswordModelTests {
    private func opened() async -> (MenuHarness, ChangePasswordModel) {
        let harness = await MenuHarness.signedIn(as: .guard)
        harness.navigation.select(.setting)
        harness.navigation.push(.changePassword)
        let model = ChangePasswordModel(users: harness.users, navigation: harness.navigation, messages: harness.messages)
        return (harness, model)
    }

    private func fill(_ model: ChangePasswordModel, current: String = "old-password") {
        model.currentPassword = current
        model.newPassword = MenuSample.strongPassword
        model.confirmation = MenuSample.strongPassword
    }

    @Test("an untouched form shows no errors and cannot be sent")
    func untouched() async {
        let (_, model) = await opened()

        #expect(model.currentPasswordError == nil)
        #expect(model.newPasswordError == nil)
        #expect(model.confirmationError == nil)
        #expect(model.canSubmit == false)
    }

    @Test("the current password only has to be there")
    func currentPassword() async {
        let (_, model) = await opened()

        model.currentPassword = "weak"
        #expect(model.currentPasswordError == nil)
        model.currentPassword = ""
        #expect(model.currentPasswordError == .key(.errorPasswordRequired))
    }

    @Test("the new password follows the password rule")
    func newPassword() async {
        let (_, model) = await opened()

        model.newPassword = "short"
        #expect(model.newPasswordError == .key(.errorPasswordInvalidPattern))
        model.newPassword = ""
        #expect(model.newPasswordError == .key(.errorPasswordRequired))
        model.newPassword = MenuSample.strongPassword
        #expect(model.newPasswordError == nil)
    }

    @Test("the new password must differ from the current one")
    func sameAsCurrent() async {
        let (_, model) = await opened()
        model.currentPassword = MenuSample.strongPassword
        model.newPassword = MenuSample.strongPassword
        model.confirmation = MenuSample.strongPassword

        #expect(model.newPasswordError == .key(.errorNewPasswordSameAsCurrent))
        #expect(model.canSubmit == false)

        model.currentPassword = "old-password"
        #expect(model.newPasswordError == nil)
        #expect(model.canSubmit)
    }

    @Test("the confirmation must match, and follows the new password")
    func confirmation() async {
        let (_, model) = await opened()
        model.currentPassword = "old-password"
        model.newPassword = MenuSample.strongPassword

        model.confirmation = "x"
        #expect(model.confirmationError == .key(.errorConfirmPasswordNotMatch))
        #expect(model.canSubmit == false)
        model.confirmation = ""
        #expect(model.confirmationError == .key(.errorConfirmPasswordRequired))
        model.confirmation = MenuSample.otherStrongPassword
        #expect(model.confirmationError == .key(.errorConfirmPasswordNotMatch))
        model.newPassword = MenuSample.otherStrongPassword
        #expect(model.confirmationError == nil)
        #expect(model.canSubmit)
    }

    @Test("an incomplete form is not sent")
    func incomplete() async {
        let (harness, model) = await opened()
        model.newPassword = MenuSample.strongPassword
        model.confirmation = MenuSample.strongPassword

        await model.submit()

        #expect(harness.users.calls.get().passwordChanges.isEmpty)
    }

    @Test("Continue on an empty form shows every message and points at the current password")
    func continueShowsWhatIsMissing() async {
        let (harness, model) = await opened()

        await model.submit()

        #expect(model.currentPasswordError == .key(.errorPasswordRequired))
        #expect(model.newPasswordError == .key(.errorPasswordRequired))
        #expect(model.confirmationError == .key(.errorConfirmPasswordRequired))
        #expect(model.check.firstInvalidField == .current)
        #expect(harness.users.calls.get().passwordChanges.isEmpty)

        model.currentPassword = "old-password"
        await model.submit()
        #expect(model.check.firstInvalidField == .new)
    }

    @Test("the three passwords are sent, and confirming the success message closes the screen")
    func submit() async {
        let (harness, model) = await opened()
        fill(model)

        await model.submit()

        #expect(harness.users.calls.get().passwordChanges == [
            StubUserRepository.PasswordChange(
                current: "old-password",
                new: MenuSample.strongPassword,
                confirmation: MenuSample.strongPassword
            ),
        ])
        #expect(model.showsCompleted)
        #expect(model.isSubmitting == false)
        #expect(harness.messages.current == nil)
        #expect(harness.session.state == .signedIn)
        #expect(harness.navigation.path(for: .setting) == [.changePassword])

        model.acknowledgeCompleted()

        #expect(model.showsCompleted == false)
        #expect(harness.navigation.path(for: .setting).isEmpty)
    }

    @Test("a refusal is shown in the server's words and the form stays as typed", arguments: [
        (400, "Current password is incorrect."),
        (406, "You do not have the required permissions to access this module."),
    ])
    func refused(status: Int, message: String) async {
        let (harness, model) = await opened()
        harness.users.passwordChangeFailure.set(MenuSample.refusal(status, message))
        fill(model)

        await model.submit()

        #expect(harness.errorText == .verbatim(message))
        #expect(model.showsCompleted == false)
        #expect(model.currentPassword == "old-password")
        #expect(model.canSubmit)
        #expect(harness.navigation.path(for: .setting) == [.changePassword])
    }

    @Test("without a connection the shared text is shown")
    func offline() async {
        let (harness, model) = await opened()
        harness.users.passwordChangeFailure.set(.noConnection)
        fill(model)

        await model.submit()

        #expect(harness.errorText == .key(.internetErrorDescription))
    }

    @Test("a second tap while the request is on its way sends nothing more")
    func submitsOnce() async {
        let (harness, model) = await opened()
        let gate = Gate()
        harness.users.settingsGate.set(gate)
        fill(model)

        let first = Task { await model.submit() }
        #expect(await eventually { await gate.hasArrival })
        #expect(model.isSubmitting)
        await model.submit()
        await gate.open()
        await first.value
        await model.submit()

        #expect(harness.users.calls.get().passwordChanges.count == 1)
    }
}

@MainActor
@Suite("Language setting")
struct LanguageSettingsModelTests {
    private struct Setup {
        let harness: MenuHarness
        let languages: LanguageStore
        let applied: Locked<[AppLanguage]>
        let model: LanguageSettingsModel
    }

    private func opened(as accountType: AccountType = .guard, permissions: [PermissionKey] = []) async -> Setup {
        let harness = await MenuHarness.signedIn(as: accountType, permissions: permissions)
        let languages = LanguageStore(preferences: harness.base.preferences)
        let applied = Locked<[AppLanguage]>([])
        let model = LanguageSettingsModel(
            languages: languages,
            session: harness.session,
            users: harness.users,
            messages: harness.messages,
            apply: { language in
                applied.update { $0.append(language) }
                languages.select(language)
            }
        )
        return Setup(harness: harness, languages: languages, applied: applied, model: model)
    }

    @Test("the four languages are offered and the app's language is the selected one")
    func options() async {
        let setup = await opened()

        #expect(setup.model.options == [.english, .arabic, .hindi, .urdu])
        #expect(setup.model.selection == .english)
    }

    @Test("choosing the current language does nothing")
    func sameLanguage() async {
        let setup = await opened()

        await setup.model.select(.english)

        #expect(setup.applied.get().isEmpty)
        #expect(setup.harness.users.calls.get().savedLanguages.isEmpty)
    }

    @Test("a new language is applied at once and then saved to the profile", arguments: [
        AppLanguage.arabic, .hindi, .urdu,
    ])
    func select(language: AppLanguage) async {
        let setup = await opened()

        await setup.model.select(language)

        #expect(setup.applied.get() == [language])
        #expect(setup.model.selection == language)
        #expect(LanguageStore.headerValue(in: setup.harness.base.preferences) == language.code)
        #expect(setup.harness.users.calls.get().savedLanguages == [language.code])
        #expect(setup.harness.session.user?.language == language.code)
        #expect(setup.harness.base.cachedUser?.language == language.code)
        #expect(setup.harness.messages.current == nil)
    }

    @Test("the app is already in the new language while the profile is being saved")
    func appliedBeforeSaving() async {
        let setup = await opened()
        let gate = Gate()
        setup.harness.users.settingsGate.set(gate)

        let selection = Task { await setup.model.select(.urdu) }
        #expect(await eventually { await gate.hasArrival })
        #expect(setup.languages.language == .urdu)
        #expect(LanguageStore.headerValue(in: setup.harness.base.preferences) == "ur")
        #expect(setup.harness.session.user?.language == nil)
        await gate.open()
        await selection.value

        #expect(setup.harness.session.user?.language == "ur")
    }

    @Test("when the profile cannot be saved the error is shown and the app keeps the new language", arguments: [
        APIError.noConnection,
        .http(HTTPFailure(status: 406, message: "You do not have the required permissions to access this module.")),
    ])
    func saveFails(failure: APIError) async {
        let setup = await opened(as: .companyRole)
        setup.harness.users.languageFailure.set(failure)

        await setup.model.select(.arabic)

        #expect(setup.model.selection == .arabic)
        #expect(setup.harness.errorText == failure.displayText)
        #expect(setup.harness.session.user?.language == nil)
        #expect(setup.harness.users.calls.get().permissions == 0)
    }

    @Test("a staff member's permissions are reloaded after the profile changed")
    func reloadsPermissions() async {
        let setup = await opened(as: .companyRole, permissions: [.siteList])

        await setup.model.select(.hindi)

        #expect(setup.harness.users.calls.get().permissions == 1)
    }

    @Test("nobody else's permissions are asked for", arguments: [AccountType.company, .siteSupervisor, .guard])
    func noPermissionRequest(accountType: AccountType) async {
        let setup = await opened(as: accountType)

        await setup.model.select(.hindi)

        #expect(setup.harness.users.calls.get().permissions == 0)
    }
}
