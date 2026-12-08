package solutions.maham.feature.settings

import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertIsOff
import androidx.compose.ui.test.assertIsOn
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.isToggleable
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextReplacement
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.chat.ChatHub
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.grace.CompanyGraceBaseline
import solutions.maham.core.grace.GraceConfigDraft
import solutions.maham.core.grace.GraceScope
import solutions.maham.core.grace.GraceWorkforce
import solutions.maham.core.legal.LegalChanges
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.LegalDocument
import solutions.maham.core.model.LegalDocumentType
import solutions.maham.core.model.LegalTranslations
import solutions.maham.core.model.Permission
import solutions.maham.core.model.TwoFactorSetup
import solutions.maham.core.model.User
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.settings.LanguageManager
import solutions.maham.core.settings.ThemeManager
import solutions.maham.core.storage.InMemoryPreferenceStore
import solutions.maham.core.storage.PreferenceKeys
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageEffect
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.grace.AttendanceGraceFeature
import solutions.maham.feature.grace.AttendanceGraceViewModel
import solutions.maham.feature.grace.AttendanceGraceViewModels
import solutions.maham.feature.profile.ProfileFeature
import solutions.maham.feature.profile.ProfileViewModel
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.EditLegalDocumentRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.RecordingLocaleApplier
import solutions.maham.navigation.RecordingThemeApplier
import solutions.maham.navigation.SignedInNavHost
import solutions.maham.testing.FakeSocketClient
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedAccountRepository
import solutions.maham.testing.ScriptedAttendanceGraceRepository
import solutions.maham.testing.ScriptedDashboardRepository
import solutions.maham.testing.ScriptedEmployeeRepository
import solutions.maham.testing.ScriptedLegalRepository
import solutions.maham.testing.ScriptedSiteRepository
import solutions.maham.testing.ScriptedSiteSupervisorRepository
import solutions.maham.testing.SignOutAuthRepository
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

/**
 * The profile menu and the settings as the app wires them: the real features in the real
 * signed-in navigation, on a real session. Only the server and Hilt are replaced.
 */
class AccountFlowTest : ScreenTest() {

    private val accounts = ScriptedAccountRepository()
    private val auth = SignOutAuthRepository()
    private val dashboard = ScriptedDashboardRepository()
    private val legal = ScriptedLegalRepository()
    private val legalChanges = LegalChanges()
    private val grace = ScriptedAttendanceGraceRepository()
    private val messenger = AppMessenger()
    private val store = InMemoryPreferenceStore()
    private val localeApplier = RecordingLocaleApplier()
    private val languageManager = LanguageManager(store, localeApplier)
    private val themeManager = ThemeManager(store, RecordingThemeApplier())
    private lateinit var sessionManager: SessionManager
    private lateinit var pendingCounts: PendingCounts
    private var navigation by mutableStateOf(MainNavigationState())

    private val settingsViewModels = object : SettingsViewModels {
        @Composable
        override fun settings() = viewModel {
            SettingsViewModel(sessionManager, pendingCounts, themeManager, accounts, testMediaUrls, messenger)
        }

        @Composable
        override fun language() = viewModel {
            LanguageViewModel(
                languageManager,
                accounts,
                sessionManager,
                messenger,
                CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate),
            )
        }

        @Composable override fun changePassword() = viewModel { ChangePasswordViewModel(accounts, messenger) }

        @Composable
        override fun twoFactorSetup() = viewModel { TwoFactorSetupViewModel(accounts, sessionManager, messenger) }

        @Composable override fun legal() = viewModel { LegalViewModel(sessionManager) }

        @Composable
        override fun legalDocument(route: LegalDocumentRoute) =
            viewModel { LegalDocumentViewModel(route, legal, sessionManager, languageManager, legalChanges) }

        @Composable
        override fun legalEditor(route: EditLegalDocumentRoute) =
            viewModel { LegalDocumentEditorViewModel(route, legal, sessionManager, messenger, legalChanges) }
    }

    private val features = FeatureRegistry.of(
        listOf(
            AppFeature { app -> SettingsFeature().register(app, settingsViewModels) },
            AppFeature { app ->
                AttendanceGraceFeature().register(
                    app,
                    object : AttendanceGraceViewModels {
                        @Composable
                        override fun settings() = viewModel {
                            AttendanceGraceViewModel(
                                sessionManager,
                                grace,
                                ScriptedSiteRepository(),
                                ScriptedEmployeeRepository(),
                                ScriptedSiteSupervisorRepository(),
                                messenger,
                            )
                        }
                    },
                )
            },
            AppFeature { app ->
                ProfileFeature().register(app) {
                    viewModel { ProfileViewModel(sessionManager, pendingCounts, accounts, testMediaUrls, messenger, ChatHub(FakeSocketClient())) }
                }
            },
        ),
    )

    /** Signs [user] in and shows the shell on the Setting tab. */
    private fun open(user: User, vararg permissions: Permission) {
        sessionManager = runBlocking {
            signedInSession(user, *permissions, accounts = accounts, auth = auth, store = store)
        }
        accounts.calls.clear()
        pendingCounts = pendingCountsOf(sessionManager, dashboard)
        navigation = MainNavigationState(MainDestination.forAccountType(user.accountType), MainDestination.SETTING)
        compose.setContent {
            MahamTheme {
                val messages = remember { SnackbarHostState() }
                MessageEffect(messenger.messages, messages)
                SignedInNavHost(
                    navigation = navigation,
                    features = features,
                    onSelectTab = { destination ->
                        val offered = destination in navigation.destinations
                        if (offered) navigation = navigation.copy(selected = destination)
                        offered
                    },
                    onBackOnShell = { navigation = navigation.copy(selected = MainDestination.HOME) },
                    messages = messages,
                )
            }
        }
    }

    /** Taps a line of a scrolling screen, bringing it into view first. */
    private fun tap(id: Int) = compose.onNode(hasText(string(id)) and hasClickAction()).performScrollTo().performClick()

    /** Taps a button that does not scroll with the screen, such as one in a bottom bar. */
    private fun tapFixed(id: Int) = compose.onNode(hasText(string(id)) and hasClickAction()).performClick()

    /** A scrolling screen comes back where it was left, so its top may be out of view. */
    private fun assertOnSettings() =
        compose.onNodeWithText(string(R.string.privacy_security)).performScrollTo().assertIsDisplayed()

    private fun assertOnProfileMenu() = compose.onNodeWithText("aisha@example.com").performScrollTo().assertIsDisplayed()

    private fun inDialog(text: String) = compose.onNode(hasText(text) and hasAnyAncestor(isDialog()))

    private fun dialogButton(id: Int) =
        compose.onNode(hasText(string(id)) and hasAnyAncestor(isDialog()) and hasClickAction())

    private fun openProfileMenu() {
        compose.onNodeWithText("Aisha Rahman").performScrollTo().performClick()
        assertOnProfileMenu()
    }

    @Test
    fun `the settings tab is the real menu, and its account row opens the profile menu`() {
        dashboard.answer = { DashboardSummary(pendingProfileRequests = 6, pendingEmployeeSupportTickets = 2) }
        open(testUser(AccountType.SITE_SUPERVISOR))

        compose.onNodeWithText(string(R.string.privacy_security)).assertIsDisplayed()
        compose.onNodeWithText("2").performScrollTo().assertIsDisplayed()

        openProfileMenu()

        compose.onNodeWithText(string(R.string.site_supervisor)).assertIsDisplayed()
        compose.onNodeWithText("6").performScrollTo().assertIsDisplayed()
        assertTrue("the counts are asked for when each menu is shown", dashboard.calls >= 2)
    }

    @Test
    fun `a line whose feature is not built opens the shared screen, and back returns to the menu`() {
        open(testUser(AccountType.GUARD))
        openProfileMenu()

        tap(R.string.payslips)
        compose.onNodeWithText(string(R.string.feature_unavailable_title)).assertIsDisplayed()

        pressBack()
        assertOnProfileMenu()

        tap(R.string.user_profile)
        compose.onNodeWithText(string(R.string.feature_unavailable_title)).assertIsDisplayed()
    }

    @Test
    fun `an unbuilt settings line opens the shared screen too`() {
        open(testUser(AccountType.COMPANY))

        tap(R.string.holiday_setting)

        compose.onNodeWithText(string(R.string.feature_unavailable_title)).assertIsDisplayed()
        pressBack()
        assertOnSettings()
    }

    @Test
    fun `the company's dashboard line leaves the menu for the home tab`() {
        open(testUser(AccountType.COMPANY))
        openProfileMenu()

        tap(R.string.dashboard_title)

        assertEquals(MainDestination.HOME, navigation.selected)
        compose.onAllNodesWithText("aisha@example.com").assertCountEquals(0)
        compose.onAllNodesWithText(string(R.string.privacy_security)).assertCountEquals(0)
    }

    @Test
    fun `returning to the profile menu refreshes the counts and a role's permissions`() {
        open(testUser(AccountType.COMPANY_ROLE), Permission.SITE_LIST)
        accounts.permissionsAnswer = { listOf("site_list") }
        openProfileMenu()
        compose.waitForIdle()
        val countsOnOpen = dashboard.calls
        assertEquals(listOf("rolePermissions"), accounts.calls)

        tap(R.string.site)
        accounts.permissionsAnswer = { listOf("site_list", "employee_list") }
        pressBack()
        compose.waitForIdle()

        assertEquals(listOf("rolePermissions", "rolePermissions"), accounts.calls)
        assertEquals(countsOnOpen + 1, dashboard.calls)
        compose.onNodeWithText(string(R.string.employee)).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `signing out from the menu tells the server and ends the session`() {
        open(testUser(AccountType.GUARD))
        openProfileMenu()

        tap(R.string.logout)
        inDialog(string(R.string.logout_desc)).assertIsDisplayed()
        dialogButton(R.string.logout).performClick()
        compose.waitForIdle()

        assertEquals(1, auth.signOutCalls)
        assertEquals(SessionState.SignedOut, sessionManager.state.value)
    }

    @Test
    fun `asking for the account to be deleted needs the word, then says the request was sent`() {
        open(testUser(AccountType.GUARD))
        accounts.deletionAnswer = {}
        openProfileMenu()

        tap(R.string.deactive_account)
        compose.onNode(hasSetTextAction() and hasAnyAncestor(isDialog())).performTextInput("delete")
        dialogButton(R.string.deactive_account).performClick()
        compose.waitForIdle()

        assertEquals(listOf("requestAccountDeletion"), accounts.calls)
        compose.onNodeWithText(string(R.string.account_delete_request_submitted_successfully)).assertIsDisplayed()
        assertTrue(sessionManager.state.value is SessionState.SignedIn)
    }

    @Test
    fun `choosing a language applies it, keeps it and saves it to the profile`() {
        open(testUser(AccountType.GUARD))
        accounts.languageAnswer = {}

        tap(R.string.language)
        compose.onNodeWithText(string(R.string.change_language)).assertIsDisplayed()
        compose.onNodeWithText("English").assertIsSelected()
        compose.onNodeWithText("العربية").performClick()
        compose.waitForIdle()

        compose.onNodeWithText("العربية").assertIsSelected()
        assertEquals(listOf("ar"), localeApplier.applied)
        assertEquals("ar", runBlocking { store.string(PreferenceKeys.LANGUAGE_CODE) })
        assertEquals(listOf("updateLanguage(ar)"), accounts.calls)
        assertEquals("ar", sessionManager.state.value.user?.language)
    }

    @Test
    fun `changing the password ends back on the settings`() {
        open(testUser(AccountType.SITE_SUPERVISOR))
        accounts.changePasswordAnswer = {}

        tap(R.string.change_password)
        val fields = compose.onAllNodes(hasSetTextAction())
        fields[0].performTextInput("Old@1234")
        fields[1].performTextInput("Guard@123")
        fields[2].performTextInput("Guard@123")
        tap(R.string.continue_button_label)
        compose.waitForIdle()

        assertEquals(listOf("changePassword(Old@1234, Guard@123, Guard@123)"), accounts.calls)
        inDialog(string(R.string.change_password_success_title)).assertIsDisplayed()
        dialogButton(R.string.continue_button_label).performClick()

        assertOnSettings()
    }

    @Test
    fun `turning two-factor on goes through the four steps and comes back with the switch on`() {
        open(testUser(AccountType.GUARD, twoFactor = false))
        accounts.setupAnswer = { TwoFactorSetup(qrCodeDataUrl = null, secret = "DUMMYBASE32KEY") }
        accounts.enableAnswer = {}

        compose.onNode(isToggleable()).assertIsOff().performClick()
        compose.onNodeWithText(string(R.string.enable2fa_authentication)).assertIsDisplayed()
        assertEquals("the first step asks the server for nothing", emptyList<String>(), accounts.calls)

        tapFixed(R.string.next)
        compose.onNodeWithText("DUMMYBASE32KEY").performScrollTo().assertIsDisplayed()
        tapFixed(R.string.next)
        compose.onNodeWithText("DUMMYBASE32KEY").performScrollTo().assertIsDisplayed()
        tapFixed(R.string.next)
        compose.onNode(hasSetTextAction()).performTextInput("123456")
        tapFixed(R.string.submit)
        compose.waitForIdle()

        assertEquals(listOf("beginTwoFactorSetup", "enableTwoFactor(123456)"), accounts.calls)
        inDialog(string(R.string.two_factor_authenticator_has_been_set_up_successfully)).assertIsDisplayed()
        dialogButton(R.string.continue_label).performClick()

        compose.onNode(isToggleable()).assertIsOn()
    }

    @Test
    fun `turning two-factor off asks for a code in a dialog and flips the switch`() {
        open(testUser(AccountType.COMPANY, twoFactor = true))
        accounts.disableAnswer = {}

        compose.onNode(isToggleable()).assertIsOn().performClick()
        inDialog(string(R.string.disable2fa_authentication)).assertIsDisplayed()
        compose.onNode(hasSetTextAction() and hasAnyAncestor(isDialog())).performTextInput("654321")
        dialogButton(R.string.disable).performClick()
        compose.waitForIdle()

        assertEquals(listOf("disableTwoFactor(654321)"), accounts.calls)
        compose.onAllNodesWithText(string(R.string.disable2fa_authentication)).assertCountEquals(0)
        compose.onNode(isToggleable()).assertIsOff()
    }

    @Test
    fun `a guard reads a legal page and is offered no editor`() {
        open(testUser(AccountType.GUARD))
        legal.answer = { LegalDocument("<p>We keep your data safe.</p>") }

        tap(R.string.legal)
        tap(R.string.end_user_license)
        compose.waitForIdle()

        assertEquals(listOf(LegalDocumentType.END_USER_LICENSE to "en"), legal.calls)
        compose.onNodeWithText("We keep your data safe.", substring = true).assertIsDisplayed()
        compose.onAllNodes(hasClickAction() and hasContentDescription(string(R.string.edit)))
            .assertCountEquals(0)
    }

    @Test
    fun `the company edits a page, and the page shows the new text`() {
        open(testUser(AccountType.COMPANY))
        legal.answer = { LegalDocument("<p>Terms</p>") }
        legal.translationsAnswer = {
            LegalTranslations(
                en = LegalDocument("<p>Terms</p>"),
                ar = LegalDocument("<p>الشروط</p>"),
                hi = LegalDocument("<p>शर्तें</p>"),
                ur = LegalDocument("<p>شرائط</p>"),
            )
        }
        legal.saveAnswer = { legal.answer = { LegalDocument("<p>New terms</p>") } }

        tap(R.string.legal)
        tap(R.string.privacy_policy)
        compose.onNodeWithContentDescription(string(R.string.edit)).performClick()
        compose.waitForIdle()
        compose.onNode(hasSetTextAction()).performTextReplacement("New terms")
        compose.onNodeWithText(string(R.string.save)).performClick()
        compose.waitForIdle()

        assertEquals(
            listOf(
                LegalDocumentType.PRIVACY_POLICY to mapOf(
                    "en" to "<p>New terms</p>",
                    "ar" to "<p>الشروط</p>",
                    "hi" to "<p>शर्तें</p>",
                    "ur" to "<p>شرائط</p>",
                ),
            ),
            legal.saves,
        )
        compose.onNodeWithText("New terms", substring = true).assertIsDisplayed()
        compose.onNodeWithContentDescription(string(R.string.edit)).assertIsDisplayed()
    }

    @Test
    fun `a company role that may only read a page is offered no editor`() {
        open(testUser(AccountType.COMPANY_ROLE), Permission.COMPANY_CMS_PAGE_VIEW)
        legal.answer = { LegalDocument("<p>Terms</p>") }

        tap(R.string.legal)
        tap(R.string.privacy_policy)
        compose.waitForIdle()

        compose.onNodeWithText("Terms", substring = true).assertIsDisplayed()
        compose.onAllNodes(hasClickAction() and hasContentDescription(string(R.string.edit)))
            .assertCountEquals(0)
    }

    @Test
    fun `the company opens the grace settings from the menu and saves its first default`() {
        grace.baselines = { CompanyGraceBaseline(null, 15, 15, "DEFAULT") }
        open(testUser(AccountType.COMPANY))

        tap(R.string.attendance_grace_settings)
        compose.onNodeWithText(string(R.string.grace_company_title)).performScrollTo().assertIsDisplayed()
        tapFixed(R.string.grace_set_default)
        compose.waitForIdle()
        compose.onAllNodes(hasSetTextAction())[0].performTextReplacement("10")
        tapFixed(R.string.save)
        compose.waitForIdle()

        assertEquals(listOf(GraceConfigDraft(GraceScope.COMPANY, 10, 15, GraceWorkforce.EMPLOYEES)), grace.drafts)
        compose.onAllNodes(hasSetTextAction()).assertCountEquals(0)
    }

    @Test
    fun `a company role that may only read the grace settings sees the change disabled`() {
        open(testUser(AccountType.COMPANY_ROLE), Permission.GRACE_SETTING_VIEW)

        tap(R.string.attendance_grace_settings)
        compose.waitForIdle()

        compose.onNode(hasText(string(R.string.grace_set_default)) and hasClickAction()).assertIsNotEnabled()
    }
}
