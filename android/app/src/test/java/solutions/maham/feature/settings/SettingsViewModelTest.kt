package solutions.maham.feature.settings

import androidx.compose.runtime.snapshots.Snapshot
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.menu.SettingsMenuItem
import solutions.maham.core.menu.SettingsSection
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.settings.ThemeAccent
import solutions.maham.core.settings.ThemeManager
import solutions.maham.core.settings.ThemeMode
import solutions.maham.core.storage.InMemoryPreferenceStore
import solutions.maham.core.storage.PreferenceKeys
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.navigation.RecordingThemeApplier
import solutions.maham.testing.ScriptedAccountRepository
import solutions.maham.testing.ScriptedDashboardRepository
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

class SettingsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val accounts = ScriptedAccountRepository()
    private val dashboard = ScriptedDashboardRepository()
    private val messenger = AppMessenger()
    private val store = InMemoryPreferenceStore()
    private val themeApplier = RecordingThemeApplier()
    private val themeManager = ThemeManager(store, themeApplier)
    private lateinit var sessionManager: SessionManager

    private suspend fun viewModel(user: User, vararg permissions: Permission): SettingsViewModel {
        sessionManager = signedInSession(user, *permissions, accounts = accounts, store = store)
        accounts.calls.clear()
        return SettingsViewModel(
            sessionManager,
            pendingCountsOf(sessionManager, dashboard),
            themeManager,
            accounts,
            testMediaUrls,
            messenger,
        )
    }

    private fun SettingsViewModel.items(section: SettingsSection) =
        state.value.sections.first { it.section == section }.entries.map { it.item }

    @Test
    fun `the account row shows who is signed in`() = runTest {
        val state = viewModel(testUser(AccountType.GUARD).copy(profileImage = "p/a.jpg")).state.value

        assertEquals(
            SettingsAccount(
                name = "Aisha Rahman",
                imageUrl = "https://example-bucket.s3.me-south-1.amazonaws.com/p/a.jpg",
                accountType = AccountType.GUARD,
            ),
            state.account,
        )
    }

    @Test
    fun `the menu follows the account type and the permissions of a role`() = runTest {
        assertEquals(
            listOf(SettingsMenuItem.MY_POLICY, SettingsMenuItem.LANGUAGE, SettingsMenuItem.CHANGE_PASSWORD, SettingsMenuItem.CHANGE_THEME),
            viewModel(testUser(AccountType.GUARD)).items(SettingsSection.APP_SETTINGS),
        )
        assertEquals(
            SettingsMenuItem.COMMON_SETTING,
            viewModel(testUser(AccountType.COMPANY)).items(SettingsSection.APP_SETTINGS).first(),
        )

        val role = viewModel(testUser(AccountType.COMPANY_ROLE), Permission.HOLIDAY_SETTING_VIEW)
        assertEquals(SettingsMenuItem.HOLIDAY_SETTING, role.items(SettingsSection.APP_SETTINGS).first())
        assertFalse(SettingsMenuItem.LEGAL in role.items(SettingsSection.HELP_LEGAL))
    }

    @Test
    fun `a refresh loads the waiting support tickets into the badge`() = runTest {
        dashboard.answer = { DashboardSummary(pendingEmployeeSupportTickets = 3) }
        val viewModel = viewModel(testUser(AccountType.COMPANY))
        fun supportBadge() = viewModel.state.value.sections
            .first { it.section == SettingsSection.HELP_LEGAL }.entries
            .first { it.item == SettingsMenuItem.SUPPORT }.badge
        assertEquals(0, supportBadge())

        viewModel.refresh()

        assertEquals(1, dashboard.calls)
        assertEquals(3, supportBadge())
    }

    @Test
    fun `the switch reflects the account`() = runTest {
        assertFalse(viewModel(testUser(AccountType.GUARD, twoFactor = false)).state.value.isTwoFactorEnabled)
        assertTrue(viewModel(testUser(AccountType.GUARD, twoFactor = true)).state.value.isTwoFactorEnabled)
    }

    @Test
    fun `the theme is shown, applied at once and stored`() = runTest {
        val viewModel = viewModel(testUser(AccountType.GUARD))
        assertEquals(ThemeMode.LIGHT, viewModel.state.value.themeMode)
        assertEquals(ThemeAccent.NEUTRAL, viewModel.state.value.accent)

        viewModel.selectThemeMode(ThemeMode.DARK)
        viewModel.selectAccent(ThemeAccent.GREEN)

        assertEquals(ThemeMode.DARK, viewModel.state.value.themeMode)
        assertEquals(ThemeAccent.GREEN, viewModel.state.value.accent)
        assertEquals(listOf(ThemeMode.DARK), themeApplier.applied)
        assertEquals("dark", store.string(PreferenceKeys.THEME_MODE))
        assertEquals("themeGreen", store.string(PreferenceKeys.THEME_ACCENT))
    }

    @Test
    fun `turning two-factor off asks for a complete code`() = runTest {
        val viewModel = viewModel(testUser(AccountType.GUARD, twoFactor = true))
        assertNull(viewModel.state.value.disableTwoFactor)

        viewModel.askToDisableTwoFactor()
        assertEquals(DisableTwoFactorUi(), viewModel.state.value.disableTwoFactor)

        viewModel.disableCodeField.type("12345")
        assertEquals(
            DisableTwoFactorUi(codeError = R.string.please_enter_valid_verification_code),
            viewModel.state.value.disableTwoFactor,
        )
        viewModel.disableTwoFactor()
        assertEquals(emptyList<String>(), accounts.calls)

        viewModel.disableCodeField.type("")
        assertEquals(R.string.please_enter_verification_code, viewModel.state.value.disableTwoFactor?.codeError)

        viewModel.disableCodeField.type("123456")
        assertEquals(DisableTwoFactorUi(canSubmit = true), viewModel.state.value.disableTwoFactor)
    }

    @Test
    fun `Disable before any code is typed says the code is needed and turns nothing off`() = runTest {
        val viewModel = viewModel(testUser(AccountType.GUARD, twoFactor = true))
        viewModel.showDisableTwoFactorErrors()
        assertNull("no dialog, nothing to show", viewModel.state.value.disableTwoFactor)

        viewModel.askToDisableTwoFactor()
        viewModel.showDisableTwoFactorErrors()

        assertEquals(DisableTwoFactorUi(codeError = R.string.please_enter_verification_code), viewModel.state.value.disableTwoFactor)
        assertEquals(emptyList<String>(), accounts.calls)

        viewModel.dismissDisableTwoFactor()
        viewModel.askToDisableTwoFactor()
        assertEquals("a dialog opened again starts quiet", DisableTwoFactorUi(), viewModel.state.value.disableTwoFactor)
    }

    @Test
    fun `a right code turns two-factor off, flips the switch and closes the dialog`() = runTest {
        val viewModel = viewModel(testUser(AccountType.COMPANY, twoFactor = true))
        accounts.disableAnswer = {}
        viewModel.askToDisableTwoFactor()
        viewModel.disableCodeField.type(" 654321")

        viewModel.disableTwoFactor()

        assertEquals("the code is sent trimmed", listOf("disableTwoFactor(654321)"), accounts.calls)
        assertNull(viewModel.state.value.disableTwoFactor)
        assertFalse(viewModel.state.value.isTwoFactorEnabled)
        assertEquals(false, sessionManager.state.value.user?.isTwoFactorEnabled)
        assertEquals(false, sessionManager.state.value.user?.hasTwoFactorSecret)
    }

    @Test
    fun `a wrong code keeps the dialog open and shows the server's words`() = runTest {
        val viewModel = viewModel(testUser(AccountType.GUARD, twoFactor = true))
        val shown = record(messenger)
        accounts.disableAnswer = { throw httpFailure(400, "Invalid verification code.") }
        viewModel.askToDisableTwoFactor()
        viewModel.disableCodeField.type("000000")

        viewModel.disableTwoFactor()

        assertEquals(DisableTwoFactorUi(canSubmit = true), viewModel.state.value.disableTwoFactor)
        assertTrue(viewModel.state.value.isTwoFactorEnabled)
        assertEquals(listOf(AppMessage(uiText("Invalid verification code."), MessageKind.ERROR)), shown)
    }

    @Test
    fun `while the code is checked the dialog cannot be left or sent twice`() = runTest {
        val viewModel = viewModel(testUser(AccountType.GUARD, twoFactor = true))
        val gate = CompletableDeferred<Unit>()
        accounts.disableAnswer = { gate.await() }
        viewModel.askToDisableTwoFactor()
        viewModel.disableCodeField.type("123456")

        viewModel.disableTwoFactor()
        viewModel.disableTwoFactor()
        viewModel.dismissDisableTwoFactor()

        assertEquals(1, accounts.calls.size)
        assertEquals(DisableTwoFactorUi(isSubmitting = true), viewModel.state.value.disableTwoFactor)

        gate.complete(Unit)
        assertNull(viewModel.state.value.disableTwoFactor)
    }

    @Test
    fun `the code is asked for afresh every time, and the dialog can be closed`() = runTest {
        val viewModel = viewModel(testUser(AccountType.GUARD, twoFactor = true))
        viewModel.askToDisableTwoFactor()
        viewModel.disableCodeField.type("123456")

        viewModel.dismissDisableTwoFactor()
        assertNull(viewModel.state.value.disableTwoFactor)

        viewModel.askToDisableTwoFactor()
        // The field is empty at once, so a tap that beats the next frame sends nothing.
        viewModel.disableTwoFactor()
        assertEquals(emptyList<String>(), accounts.calls)
        // What the next frame does in the app: tells observers that the field was cleared.
        Snapshot.sendApplyNotifications()

        assertEquals("", viewModel.disableCodeField.text.toString())
        assertNotNull(viewModel.state.value.disableTwoFactor)
        assertFalse(viewModel.state.value.disableTwoFactor!!.canSubmit)
    }

    @Test
    fun `the toggling call is never sent while two-factor is off`() = runTest {
        val viewModel = viewModel(testUser(AccountType.GUARD, twoFactor = false))
        viewModel.askToDisableTwoFactor()
        viewModel.disableCodeField.type("123456")

        viewModel.disableTwoFactor()

        assertEquals(emptyList<String>(), accounts.calls)
    }
}
