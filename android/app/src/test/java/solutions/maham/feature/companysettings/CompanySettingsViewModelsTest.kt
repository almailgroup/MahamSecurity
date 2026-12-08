package solutions.maham.feature.companysettings

import androidx.compose.runtime.snapshots.Snapshot
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.companysettings.CommonSettingField
import solutions.maham.core.companysettings.CommonSettings
import solutions.maham.core.companysettings.CompanySettings
import solutions.maham.core.companysettings.NumberError
import solutions.maham.core.companysettings.SelfieReminderConfiguration
import solutions.maham.core.companysettings.SelfieReminderField
import solutions.maham.core.companysettings.SelfieReminderSiteOverride
import solutions.maham.core.companysettings.SelfieReminderValues
import solutions.maham.core.employee.EmployeeChoice
import solutions.maham.core.employee.PlaceOption
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Address
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteOption
import solutions.maham.core.model.User
import solutions.maham.core.profile.Nationality
import solutions.maham.core.task.LocalFile
import solutions.maham.core.validation.RequiredTextError
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.feature.employees.PlaceLevel
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedCompanySettingsRepository
import solutions.maham.testing.ScriptedEmployeeRepository
import solutions.maham.testing.ScriptedProfileRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val company: User = testUser(AccountType.COMPANY)
private val role: User = company.copy(accountType = AccountType.COMPANY_ROLE)

@OptIn(ExperimentalCoroutinesApi::class)
class CompanySettingsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val stored = CompanySettings(
        companyName = "Maham Guards",
        address = Address(fullAddress = "Block 4, Street 12", country = "Kuwait", state = "Hawalli", city = "Salmiya", zipCode = "22001"),
        countryId = "kw",
        attendanceTimezone = "Asia/Kuwait",
        logo = "logo/maham.svg",
    )

    private val server = ScriptedCompanySettingsRepository().apply { company = { stored } }
    private val places = ScriptedEmployeeRepository().apply {
        states = { listOf(PlaceOption("hw", "Hawalli"), PlaceOption("ah", "Ahmadi")) }
        cities = { listOf(PlaceOption("sl", "Salmiya")) }
    }
    private val profiles = ScriptedProfileRepository().apply { nationalities = listOf(Nationality("kw", "Kuwait"), Nationality("om", "Oman")) }
    private val uploads = ScriptedUploadRepository().apply { answer = { "logo/new.svg" } }
    private val messenger = AppMessenger()

    private suspend fun viewModel(user: User = company, vararg permissions: Permission) =
        CompanySettingsViewModel(server, places, profiles, uploads, testMediaUrls, signedInSession(user, *permissions), messenger)
            .also { Snapshot.sendApplyNotifications() }

    private val newLogo = LocalFile(path = "/cache/brand.svg", name = "brand.svg", mimeType = "image/svg+xml", size = 2_000)

    @Test
    fun `the stored address is resolved and saving keeps the stored logo and time zone`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)
        val state = viewModel.state.value

        assertEquals(listOf("states(kw)", "cities(hw)"), places.calls)
        assertEquals("hw", state.address.stateId)
        assertEquals("sl", state.address.cityId)
        assertEquals("Asia/Kuwait", state.timezone)
        assertEquals(testMediaUrls.fileUrl("logo/maham.svg"), state.storedLogo)
        assertEquals("Maham Guards", viewModel.name.text.toString())
        assertTrue(state.canSave)

        viewModel.name.type("  Maham Security  ")
        viewModel.save()

        val sent = server.savedCompany.single()
        assertEquals("Maham Security", sent.companyName)
        assertEquals("Block 4, Street 12", sent.address)
        assertEquals("kw", sent.countryId)
        assertEquals("hw", sent.stateId)
        assertEquals("sl", sent.cityId)
        assertEquals("22001", sent.zipCode)
        assertEquals("Asia/Kuwait", sent.attendanceTimezone)
        assertEquals("logo/maham.svg", sent.logo)
        assertTrue(uploads.uploads.isEmpty())
        assertEquals(AppMessage(uiText(R.string.company_settings_updated_successfully), MessageKind.SUCCESS), shown.last())
        assertEquals(CompanySettingsEvent.Saved, viewModel.events.first())
    }

    @Test
    fun `a replaced logo is stored first, a removed one is sent empty, and only an SVG is taken`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.onLogoPicked(listOf(newLogo))
        assertNull("the stored logo has to go first", viewModel.state.value.newLogo)

        viewModel.removeStoredLogo()
        viewModel.onLogoPicked(listOf(newLogo.copy(name = "brand.png", path = "/cache/brand.png", mimeType = "image/png")))
        assertNull(viewModel.state.value.newLogo)
        assertEquals(AppMessage(uiText(R.string.files_unsupported_type_desc), MessageKind.ERROR), shown.last())

        viewModel.onLogoPicked(listOf(newLogo))
        assertEquals(newLogo, viewModel.state.value.newLogo)
        viewModel.save()
        assertEquals(ScriptedUploadRepository.Upload("brand.svg", "image/svg+xml", "logo"), uploads.uploads.single())
        assertEquals("logo/new.svg", server.savedCompany.single().logo)

        viewModel.removeNewLogo()
        viewModel.save()
        assertEquals("", server.savedCompany.last().logo)
    }

    @Test
    fun `a changed country clears the state and city until they are chosen again`() = runTest {
        val viewModel = viewModel()

        viewModel.openPlace(PlaceLevel.COUNTRY)
        assertEquals(PlaceLevel.COUNTRY, viewModel.state.value.place)
        viewModel.chooseCountry(Nationality("om", "Oman"))

        val state = viewModel.state.value
        assertNull(state.place)
        assertEquals("om", state.address.countryId)
        assertEquals("", state.address.stateName)
        assertFalse(state.canSave)

        viewModel.chooseState("hw")
        viewModel.chooseCity("sl")
        assertTrue(viewModel.state.value.canSave)
        viewModel.save()
        assertEquals("Oman", server.savedCompany.single().country)
    }

    @Test
    fun `a saved record shows its messages at once and refuses to save`() = runTest {
        val viewModel = viewModel()

        viewModel.name.type("")
        viewModel.zipCode.type("1")

        val state = viewModel.state.value
        assertEquals(CompanyFieldError.Name(RequiredTextError.REQUIRED), state.errors[CompanyField.NAME])
        assertTrue(state.errors[CompanyField.ZIP_CODE] is CompanyFieldError.Text)
        assertFalse(state.canSave)
        viewModel.save()
        assertTrue(server.savedCompany.isEmpty())
    }

    @Test
    fun `a new company sees no messages until it types`() = runTest {
        server.company = { CompanySettings(attendanceTimezone = "Asia/Kuwait") }
        val viewModel = viewModel()

        assertTrue(viewModel.state.value.errors.isEmpty())
        assertFalse(viewModel.state.value.canSave)
        viewModel.name.type("M")
        assertEquals(setOf(CompanyField.NAME), viewModel.state.value.errors.keys)
    }

    @Test
    fun `a tap on Update for an unfinished new company shows every field's message and the country`() = runTest {
        server.company = { CompanySettings(attendanceTimezone = "Asia/Kuwait") }
        val viewModel = viewModel()
        assertNull(viewModel.state.value.missingPlace)

        viewModel.showAllErrors()

        val state = viewModel.state.value
        assertEquals(setOf(CompanyField.NAME, CompanyField.ADDRESS, CompanyField.ZIP_CODE), state.errors.keys)
        assertEquals(EmployeeChoice.COUNTRY, state.missingPlace)
        viewModel.save()
        assertTrue(server.savedCompany.isEmpty())
        // With a country chosen, the state is the place still to pick.
        viewModel.chooseCountry(Nationality("om", "Oman"))
        assertEquals(EmployeeChoice.STATE, viewModel.state.value.missingPlace)
    }

    @Test
    fun `a role needs the view key to open and the update key as well to change anything`() = runTest {
        val outsider = viewModel(role)
        assertFalse(outsider.state.value.canView)
        assertTrue(server.calls.isEmpty())

        val reader = viewModel(role, Permission.COMPANY_SETTING_VIEW)
        assertTrue(reader.state.value.canView)
        assertFalse(reader.state.value.canUpdate)
        assertFalse(reader.state.value.canSave)
        reader.openPlace(PlaceLevel.COUNTRY)
        reader.removeStoredLogo()
        reader.name.type("")
        assertNull(reader.state.value.place)
        assertTrue(reader.state.value.hasLogo)
        assertTrue(reader.state.value.errors.isEmpty())

        val editor = viewModel(role, Permission.COMPANY_SETTING_VIEW, Permission.COMPANY_SETTING_UPDATE)
        assertTrue(editor.state.value.canSave)
    }

    @Test
    fun `a failed read shows the error and the retry reads again`() = runTest {
        server.company = { throw httpFailure(500, "Down") }
        val viewModel = viewModel()
        assertTrue(viewModel.state.value.loadError != null)
        assertFalse(viewModel.state.value.isLoaded)

        server.company = { stored }
        viewModel.load()
        Snapshot.sendApplyNotifications()
        assertNull(viewModel.state.value.loadError)
        assertTrue(viewModel.state.value.isLoaded)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class CommonSettingViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val stored = CommonSettings(
        days = 3,
        lateCheckInTime = 10,
        earlyCheckInTime = 15,
        earlyCheckOutTime = 20,
        profileUpdateThreshold = 60,
        supportTicketReminderInterval = 10,
        supportTicketEscalationInterval = 10,
        complaintReminderMinutes = 10,
        complaintEscalationMinutes = 10,
        leavePendingReminderIntervalMinutes = 10,
        incidentReminderMinutes = 15,
        incidentAutoUnassignMinutes = 60,
        guardOneTimeTaskReminderMinutes = 30,
        guardDailyTaskReminderMinutes = 30,
        guardWeeklyTaskReminderMinutes = 30,
        siteOneTimeTaskReminderMinutes = 30,
        siteDailyTaskReminderMinutes = 30,
        siteWeeklyTaskReminderMinutes = 30,
        guardAssetReturnEnabled = false,
        guardLeavePolicyVisible = true,
    )

    private val server = ScriptedCompanySettingsRepository().apply { common = { stored } }
    private val messenger = AppMessenger()

    private suspend fun viewModel(user: User = company, vararg permissions: Permission) =
        CommonSettingViewModel(server, signedInSession(user, *permissions), messenger).also { Snapshot.sendApplyNotifications() }

    @Test
    fun `the stored values fill the form and saving sends them with the hidden ones`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        assertEquals("15", viewModel.fields.getValue(CommonSettingField.EARLY_CHECK_IN).text.toString())
        assertEquals("2880", viewModel.fields.getValue(CommonSettingField.ACCOUNT_DELETE_THRESHOLD).text.toString())
        assertTrue(viewModel.state.value.leavePolicyVisible)
        assertTrue(viewModel.state.value.canSave)

        viewModel.fields.getValue(CommonSettingField.EARLY_CHECK_IN).type("25")
        viewModel.setLeavePolicyVisible(false)
        viewModel.save()

        val sent = server.savedCommon.single()
        assertEquals(25, sent.minutes["earlyCheckInTime"])
        assertEquals(10, sent.minutes["lateCheckInTime"])
        assertEquals(20, sent.minutes["earlyCheckOutTime"])
        assertEquals(2880, sent.minutes["leaveEscalationThreshold"])
        assertEquals(3, sent.days)
        assertEquals(0, sent.applyTo)
        assertFalse(sent.guardLeavePolicyVisible)
        assertEquals(AppMessage(uiText(R.string.setting_updated_successfully), MessageKind.SUCCESS), shown.last())
        assertEquals(CommonSettingEvent.Saved, viewModel.events.first())
    }

    @Test
    fun `a changed asset return switch asks whom it applies to`() = runTest {
        val viewModel = viewModel()

        viewModel.setAssetReturn(true)
        viewModel.save()
        assertTrue(viewModel.state.value.askingAssetReturn)
        assertTrue(server.savedCommon.isEmpty())

        viewModel.dismissAssetReturn()
        assertFalse(viewModel.state.value.askingAssetReturn)
        assertTrue(server.savedCommon.isEmpty())

        viewModel.save()
        viewModel.answerAssetReturn(applyToAll = true)
        val sent = server.savedCommon.single()
        assertEquals(1, sent.applyTo)
        assertTrue(sent.guardAssetReturnEnabled)
    }

    @Test
    fun `a number under its limit or above it holds the save`() = runTest {
        val viewModel = viewModel()

        viewModel.fields.getValue(CommonSettingField.INCIDENT_ESCALATION).type("59")
        viewModel.fields.getValue(CommonSettingField.LEAVE_ESCALATION_THRESHOLD).type("10081")
        viewModel.fields.getValue(CommonSettingField.COMPLAINT_REMINDER).type("")
        Snapshot.sendApplyNotifications()

        val errors = viewModel.state.value.errors
        assertEquals(NumberError.BELOW_MINIMUM, errors[CommonSettingField.INCIDENT_ESCALATION])
        assertEquals(NumberError.ABOVE_MAXIMUM, errors[CommonSettingField.LEAVE_ESCALATION_THRESHOLD])
        assertEquals(NumberError.REQUIRED, errors[CommonSettingField.COMPLAINT_REMINDER])
        assertFalse(viewModel.state.value.canSave)
        viewModel.save()
        assertTrue(server.savedCommon.isEmpty())
    }

    @Test
    fun `a role with the view key alone reads the settings but changes nothing`() = runTest {
        assertFalse(viewModel(role).state.value.canView)
        assertTrue(server.calls.isEmpty())

        val reader = viewModel(role, Permission.COMMON_SETTING_VIEW)
        assertEquals(listOf("commonSettings"), server.calls)
        reader.setAssetReturn(true)
        reader.fields.getValue(CommonSettingField.INCIDENT_ESCALATION).type("1")
        assertFalse(reader.state.value.assetReturn)
        assertTrue(reader.state.value.errors.isEmpty())
        assertFalse(reader.state.value.canSave)

        val editor = viewModel(role, Permission.COMMON_SETTING_VIEW, Permission.COMMON_SETTING_UPDATE)
        assertTrue(editor.state.value.canSave)
    }

    @Test
    fun `a failed read or save is shown, and the retry reads again`() = runTest {
        server.common = { throw httpFailure(500, "Down") }
        val viewModel = viewModel()
        val shown = record(messenger)
        assertTrue(viewModel.state.value.loadError != null)

        server.common = { stored }
        viewModel.load()
        Snapshot.sendApplyNotifications()
        assertTrue(viewModel.state.value.isLoaded)

        server.changeFailure = httpFailure(422, "Refused")
        viewModel.save()
        assertEquals(MessageKind.ERROR, shown.last().kind)
        assertFalse(viewModel.state.value.isSaving)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class SelfieReminderSettingsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val stored = SelfieReminderConfiguration(
        company = SelfieReminderValues(enabled = true, reminderCount = 3, actionTimeoutMinutes = 10, warningUploadMinutes = 5, resendCooldownMinutes = 60),
        siteOverrides = listOf(
            SelfieReminderSiteOverride(siteId = "s-1", enabled = false, reminderCount = 1, actionTimeoutMinutes = 5),
            SelfieReminderSiteOverride(siteId = "s-gone", enabled = true, reminderCount = 2, actionTimeoutMinutes = 5, warningUploadMinutes = 5, resendCooldownMinutes = 5),
        ),
    )

    private val server = ScriptedCompanySettingsRepository().apply {
        selfie = { stored }
        siteRows = { listOf(SiteOption("s-1", "Tower"), SiteOption("s-2", "Mall"), SiteOption("s-3", "Port")) }
    }
    private val messenger = AppMessenger()

    private suspend fun viewModel(user: User = company, vararg permissions: Permission) =
        SelfieReminderSettingsViewModel(server, signedInSession(user, *permissions), messenger).also { Snapshot.sendApplyNotifications() }

    @Test
    fun `the company and its sites load, a new site copies the company, and saving sends them all`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)
        val state = viewModel.state.value

        assertTrue(state.isEnabled)
        assertEquals("3", viewModel.companyFields.getValue(SelfieReminderField.REMINDER_COUNT).text.toString())
        assertEquals(listOf("Tower", null), state.sites.map { it.siteName })
        assertEquals("15", viewModel.siteField("s-1", SelfieReminderField.WARNING_UPLOAD)?.text.toString())
        assertEquals(listOf("s-2", "s-3"), state.availableSites.map { it.id })

        viewModel.companyFields.getValue(SelfieReminderField.REMINDER_COUNT).type("4")
        viewModel.openSitePicker()
        viewModel.addSite("s-2")
        Snapshot.sendApplyNotifications()
        assertFalse(viewModel.state.value.isPickingSite)
        assertEquals("4", viewModel.siteField("s-2", SelfieReminderField.REMINDER_COUNT)?.text.toString())
        assertEquals(listOf("s-3"), viewModel.state.value.availableSites.map { it.id })

        viewModel.setSiteEnabled("s-1", true)
        viewModel.save()

        val sent = server.savedSelfie.single()
        assertEquals(SelfieReminderValues(enabled = true, reminderCount = 4, actionTimeoutMinutes = 10, warningUploadMinutes = 5, resendCooldownMinutes = 60), sent.company)
        assertEquals(listOf("s-1", "s-gone", "s-2"), sent.siteOverrides.map { it.siteId })
        assertEquals(SelfieReminderValues(enabled = true, reminderCount = 1, actionTimeoutMinutes = 5, warningUploadMinutes = 15, resendCooldownMinutes = 30), sent.siteOverrides[0].values)
        assertEquals(AppMessage(uiText(R.string.setting_updated_successfully), MessageKind.SUCCESS), shown.last())
        assertEquals(SelfieReminderSettingsEvent.Saved, viewModel.events.first())
    }

    @Test
    fun `removing a site asks first`() = runTest {
        val viewModel = viewModel()

        viewModel.askRemove("s-1")
        assertEquals("s-1", viewModel.state.value.removing?.siteId)
        viewModel.dismissRemove()
        assertEquals(2, viewModel.state.value.sites.size)

        viewModel.askRemove("s-1")
        viewModel.confirmRemove()
        assertNull(viewModel.state.value.removing)
        assertEquals(listOf("s-gone"), viewModel.state.value.sites.map { it.siteId })
        assertNull(viewModel.siteField("s-1", SelfieReminderField.REMINDER_COUNT))
        assertTrue(viewModel.state.value.availableSites.any { it.id == "s-1" })
    }

    @Test
    fun `numbers are checked only while reminders are on, and a site's count has no upper limit`() = runTest {
        val viewModel = viewModel()

        viewModel.companyFields.getValue(SelfieReminderField.REMINDER_COUNT).type("21")
        viewModel.siteField("s-gone", SelfieReminderField.REMINDER_COUNT)?.type("50")
        viewModel.siteField("s-gone", SelfieReminderField.ACTION_TIMEOUT)?.type("2")
        viewModel.siteField("s-1", SelfieReminderField.ACTION_TIMEOUT)?.type("2")

        val state = viewModel.state.value
        assertEquals(NumberError.ABOVE_MAXIMUM, state.companyErrors[SelfieReminderField.REMINDER_COUNT])
        val gone = state.sites.single { it.siteId == "s-gone" }
        assertEquals(mapOf(SelfieReminderField.ACTION_TIMEOUT to NumberError.BELOW_MINIMUM), gone.errors)
        assertTrue("the switched-off site is not checked", state.sites.single { it.siteId == "s-1" }.errors.isEmpty())
        assertFalse(state.canSave)

        viewModel.setEnabled(false)
        viewModel.siteField("s-gone", SelfieReminderField.ACTION_TIMEOUT)?.type("3")
        assertTrue(viewModel.state.value.companyErrors.isEmpty())
        assertTrue(viewModel.state.value.canSave)
    }

    @Test
    fun `a role with the view key alone sees the settings but no site to add and no switch to turn`() = runTest {
        assertFalse(viewModel(role).state.value.canView)
        assertTrue(server.calls.isEmpty())

        val reader = viewModel(role, Permission.SELFIE_REMINDER_SETTING_VIEW)
        assertTrue(reader.state.value.isLoaded)
        assertTrue(reader.state.value.availableSites.isEmpty())
        reader.setEnabled(false)
        reader.openSitePicker()
        reader.askRemove("s-1")
        assertTrue(reader.state.value.isEnabled)
        assertFalse(reader.state.value.isPickingSite)
        assertNull(reader.state.value.removing)
        assertFalse(reader.state.value.canSave)

        val editor = viewModel(role, Permission.SELFIE_REMINDER_SETTING_VIEW, Permission.SELFIE_REMINDER_SETTING_UPDATE)
        assertTrue(editor.state.value.canSave)
    }

    @Test
    fun `either read failing fails the screen until the retry`() = runTest {
        server.siteRows = { throw httpFailure(500, "Down") }
        val viewModel = viewModel()
        assertTrue(viewModel.state.value.loadError != null)
        assertFalse(viewModel.state.value.isLoaded)

        server.siteRows = { listOf(SiteOption("s-1", "Tower")) }
        viewModel.load()
        assertNull(viewModel.state.value.loadError)
        assertTrue(viewModel.state.value.isLoaded)
    }
}
