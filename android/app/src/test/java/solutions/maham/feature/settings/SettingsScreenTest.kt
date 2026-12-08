package solutions.maham.feature.settings

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertIsOff
import androidx.compose.ui.test.assertIsOn
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.isToggleable
import androidx.compose.ui.test.onAllNodesWithContentDescription
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.menu.SettingsMenu
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.LegalDocumentType
import solutions.maham.core.model.User
import solutions.maham.core.network.ApiException
import solutions.maham.core.session.Access
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.settings.ThemeAccent
import solutions.maham.core.settings.ThemeMode
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.profile.ProfileRoute
import solutions.maham.navigation.CommonSettingRoute
import solutions.maham.navigation.ManagePoliciesRoute
import solutions.maham.navigation.MyPolicyRoute
import solutions.maham.navigation.SupportTicketsRoute
import solutions.maham.testing.ScreenTest

class SettingsScreenTest : ScreenTest() {

    private val opened = mutableListOf<Any>()
    private var toggled = 0
    private val modes = mutableListOf<ThemeMode>()
    private val accents = mutableListOf<ThemeAccent>()

    private fun state(type: AccountType, twoFactor: Boolean = false, summary: DashboardSummary? = null): SettingsUiState {
        val user = User(id = "u", name = "Aisha Rahman", accountType = type)
        return SettingsUiState(
            account = SettingsAccount("Aisha Rahman", imageUrl = null, accountType = type),
            sections = SettingsMenu.sections(Access(type, emptySet()), user, summary),
            isTwoFactorEnabled = twoFactor,
        )
    }

    @Composable
    private fun Settings(
        state: SettingsUiState,
        codeField: TextFieldState = TextFieldState(),
        onDisable: () -> Unit = {},
        onIncompleteDisable: () -> Unit = {},
        onDismissDisable: () -> Unit = {},
    ) {
        SettingsContent(
            state = state,
            disableCodeField = codeField,
            onOpen = { opened += it },
            onToggleTwoFactor = { toggled++ },
            onSelectThemeMode = { modes += it },
            onSelectAccent = { accents += it },
            onDisableTwoFactor = onDisable,
            onIncompleteDisableTwoFactor = onIncompleteDisable,
            onDismissDisableTwoFactor = onDismissDisable,
        )
    }

    private fun show(dark: Boolean = false, content: @Composable () -> Unit) {
        compose.setContent { MahamTheme(darkTheme = dark, content = content) }
    }

    private fun showStressed(content: @Composable () -> Unit) {
        compose.setContent {
            val density = LocalDensity.current
            CompositionLocalProvider(
                LocalLayoutDirection provides LayoutDirection.Rtl,
                LocalDensity provides Density(density.density, fontScale = 2f),
            ) {
                MahamTheme(darkTheme = true, content = content)
            }
        }
    }

    private fun inDialog(text: String) = compose.onNode(hasText(text) and hasAnyAncestor(isDialog()))

    @Test
    fun `the tab has a title, no back arrow, and the account row leads to the profile menu`() {
        show { Settings(state(AccountType.GUARD)) }

        compose.onNodeWithText(string(R.string.settings)).assertIsDisplayed()
        compose.onAllNodesWithContentDescription(string(R.string.go_back)).assertCountEquals(0)
        compose.onNodeWithText(string(R.string.security_employee)).assertIsDisplayed()

        compose.onNodeWithText("Aisha Rahman").performClick()

        assertEquals(listOf<Any>(ProfileRoute), opened)
    }

    @Test
    fun `the three sections of a guard with their lines`() {
        show { Settings(state(AccountType.GUARD)) }

        listOf(
            R.string.privacy_security, R.string.two_factor_authentication, R.string.app_settings, R.string.my_policy,
            R.string.language, R.string.change_password, R.string.change_theme, R.string.help_legal, R.string.support,
            R.string.give_feedback, R.string.legal,
        ).forEach { compose.onNodeWithText(string(it)).performScrollTo().assertIsDisplayed() }
        compose.onAllNodesWithText(string(R.string.common_setting)).assertCountEquals(0)
    }

    @Test
    fun `lines open their screens`() {
        show { Settings(state(AccountType.COMPANY, summary = DashboardSummary(pendingEmployeeSupportTickets = 4))) }

        compose.onNodeWithText(string(R.string.common_setting)).performScrollTo().performClick()
        compose.onNodeWithText(string(R.string.language)).performScrollTo().performClick()
        compose.onNodeWithText(string(R.string.change_password)).performScrollTo().performClick()
        compose.onNodeWithText(string(R.string.legal)).performScrollTo().performClick()
        compose.onNodeWithText("4").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.support)).performScrollTo().performClick()

        assertEquals(
            listOf(CommonSettingRoute, LanguageRoute, ChangePasswordRoute, LegalRoute, SupportTicketsRoute),
            opened,
        )
    }

    @Test
    fun `the policy group of the company opens in place`() {
        show { Settings(state(AccountType.COMPANY)) }

        compose.onNodeWithText(string(R.string.policy)).performScrollTo().performClick()
        compose.onNodeWithText(string(R.string.create_policy)).performScrollTo().performClick()
        compose.onNodeWithText(string(R.string.my_policy)).performScrollTo().performClick()

        assertEquals(listOf<Any>(ManagePoliciesRoute, MyPolicyRoute), opened)
    }

    @Test
    fun `the two-factor switch shows the account and reports a tap without moving by itself`() {
        show { Settings(state(AccountType.GUARD, twoFactor = false)) }
        val switch = compose.onNode(isToggleable())

        switch.assertIsOff().performClick()

        assertEquals(1, toggled)
        switch.assertIsOff()
    }

    @Test
    fun `the switch is on while two-factor is on`() {
        show { Settings(state(AccountType.GUARD, twoFactor = true)) }

        compose.onNode(isToggleable()).assertIsOn()
    }

    @Test
    fun `change theme opens a sheet with the accents and the modes`() {
        show { Settings(state(AccountType.GUARD).copy(themeMode = ThemeMode.DARK, accent = ThemeAccent.GREEN)) }

        compose.onNodeWithText(string(R.string.change_theme)).performScrollTo().performClick()

        compose.onNodeWithContentDescription(string(R.string.theme_accent_green)).assertIsSelected()
        compose.onNodeWithContentDescription(string(R.string.theme_accent_orange)).performClick()
        compose.onNodeWithText(string(R.string.dark_mode)).assertIsSelected()
        compose.onNodeWithText(string(R.string.light_mode)).performClick()
        compose.onNodeWithText(string(R.string.theme_follows_device)).performClick()

        assertEquals(listOf(ThemeAccent.YELLOW), accents)
        assertEquals(listOf(ThemeMode.LIGHT, ThemeMode.SYSTEM), modes)
        assertEquals("the sheet opens nothing", emptyList<Any>(), opened)
    }

    @Test
    fun `the dialog that turns two-factor off takes six digits and has both answers`() {
        val field = TextFieldState()
        var disabled = 0
        var incomplete = 0
        var dismissed = 0
        show {
            Settings(
                state(AccountType.GUARD, twoFactor = true).copy(
                    disableTwoFactor = DisableTwoFactorUi(canSubmit = field.text.length == 6),
                ),
                codeField = field,
                onDisable = { disabled++ },
                onIncompleteDisable = { incomplete++ },
                onDismissDisable = { dismissed++ },
            )
        }
        val disable = compose.onNode(hasText(string(R.string.disable)) and hasAnyAncestor(isDialog()) and hasClickAction())

        inDialog(string(R.string.disable2fa_authentication)).assertIsDisplayed()
        inDialog(string(R.string.please_enter_the_verification_code_from_your_google_authenticator_app)).assertIsDisplayed()
        // Without the code the button stays tappable and asks for it instead of turning anything off.
        disable.assertIsEnabled().performClick()
        assertEquals(0, disabled)
        assertEquals(1, incomplete)

        compose.onNode(hasSetTextAction() and hasAnyAncestor(isDialog())).performTextInput("12a34 5678")
        compose.waitForIdle()

        assertEquals("digits only, six at most", "123456", field.text.toString())
        disable.assertIsEnabled().performClick()
        inDialog(string(R.string.close)).performClick()
        assertEquals(1, disabled)
        assertEquals(1, incomplete)
        assertEquals(1, dismissed)
    }

    @Test
    fun `the dialog shows what is wrong with the code`() {
        show {
            Settings(
                state(AccountType.GUARD, twoFactor = true).copy(
                    disableTwoFactor = DisableTwoFactorUi(codeError = R.string.please_enter_valid_verification_code),
                ),
            )
        }

        inDialog(string(R.string.please_enter_valid_verification_code)).assertIsDisplayed()
    }

    @Test
    fun `the company's settings draw in the dark, right to left and at twice the text size`() {
        showStressed { Settings(state(AccountType.COMPANY, twoFactor = true)) }

        compose.onNodeWithText(string(R.string.settings)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.attendance_grace_settings)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.legal)).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `the language screen offers the four languages and reports the choice`() {
        var selected by mutableStateOf(AppLanguage.ENGLISH)
        show { LanguageContent(selected = selected, onSelect = { selected = it }, onBack = {}) }

        compose.onNodeWithText(string(R.string.change_language)).assertIsDisplayed()
        compose.onNodeWithText("English").assertIsSelected()
        compose.onNodeWithText("हिन्दी").assertIsDisplayed()
        compose.onNodeWithText("اردو").assertIsDisplayed()

        compose.onNodeWithText("العربية").performClick()

        assertEquals(AppLanguage.ARABIC, selected)
        compose.onNodeWithText("العربية").assertIsSelected()
    }

    @Composable
    private fun ChangePassword(
        state: ChangePasswordUiState,
        onSubmit: () -> Unit = {},
        onIncomplete: () -> Unit = {},
        onDone: () -> Unit = {},
    ) {
        ChangePasswordContent(
            state = state,
            currentPasswordField = TextFieldState(),
            newPasswordField = TextFieldState(),
            confirmPasswordField = TextFieldState(),
            onSubmit = onSubmit,
            onIncomplete = onIncomplete,
            onDone = onDone,
            onBack = {},
        )
    }

    @Test
    fun `change password shows three fields, and Continue asks for what is missing until the form is right`() {
        var submitted = 0
        var incomplete = 0
        var state by mutableStateOf(ChangePasswordUiState())
        show { ChangePassword(state, onSubmit = { submitted++ }, onIncomplete = { incomplete++ }) }
        val submit = compose.onNode(hasText(string(R.string.continue_button_label)) and hasClickAction())

        compose.onNodeWithText(string(R.string.change_password_screen_title)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.change_password_desc)).assertIsDisplayed()
        listOf(R.string.current_password_field_label, R.string.new_password_field_label, R.string.confirm_password_field_label)
            .forEach { compose.onNodeWithText(string(it)).performScrollTo().assertIsDisplayed() }
        submit.performScrollTo().assertIsEnabled().performClick()
        assertEquals(0, submitted)
        assertEquals(1, incomplete)

        state = ChangePasswordUiState(canSubmit = true)
        submit.assertIsEnabled().performClick()
        assertEquals(1, submitted)
        assertEquals(1, incomplete)
    }

    @Test
    fun `change password shows the errors under the fields`() {
        showStressed {
            ChangePassword(
                ChangePasswordUiState(
                    currentPasswordError = R.string.error_password_required,
                    newPasswordError = R.string.error_new_password_same_as_current,
                    confirmPasswordError = R.string.error_confirm_password_not_match,
                ),
            )
        }

        listOf(
            R.string.error_password_required,
            R.string.error_new_password_same_as_current,
            R.string.error_confirm_password_not_match,
        ).forEach { compose.onNodeWithText(string(it)).performScrollTo().assertIsDisplayed() }
    }

    @Test
    fun `a changed password is announced and the one button closes the screen`() {
        var done = 0
        show { ChangePassword(ChangePasswordUiState(isDone = true), onDone = { done++ }) }

        inDialog(string(R.string.change_password_success_title)).assertIsDisplayed()
        inDialog(string(R.string.change_password_success_description)).assertIsDisplayed()
        compose.onNode(hasText(string(R.string.continue_button_label)) and hasAnyAncestor(isDialog()) and hasClickAction())
            .performClick()
        assertEquals(1, done)
    }

    private val setupEvents = mutableListOf<String>()

    @Composable
    private fun Setup(state: TwoFactorSetupUiState, codeField: TextFieldState = TextFieldState(), onDone: () -> Unit = {}) {
        TwoFactorSetupContent(
            state = state,
            codeField = codeField,
            onNext = { setupEvents += "next" },
            onPrevious = { setupEvents += "previous" },
            onJumpTo = { setupEvents += "jump ${it.name}" },
            onSubmit = { setupEvents += "submit" },
            onSecretCopied = { setupEvents += "copied" },
            onBack = {},
            onDone = onDone,
        )
    }

    @Test
    fun `two-factor set-up starts with the app to download and only a Next button`() {
        show { Setup(TwoFactorSetupUiState()) }

        compose.onNodeWithText(string(R.string.enable2fa_authentication)).assertIsDisplayed()
        listOf(R.string.download_app, R.string.scan_qr_code, R.string.backup_key, R.string.verify)
            .forEach { compose.onNodeWithText(string(it)).assertIsDisplayed() }
        compose.onNodeWithText(string(R.string.download_and_install_the_google_authenticator_app)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.get_it_on_google_play)).assertIsDisplayed()
        compose.onAllNodesWithText(string(R.string.previous)).assertCountEquals(0)

        compose.onNodeWithText(string(R.string.next)).performClick()
        assertEquals(listOf("next"), setupEvents)
    }

    @Test
    fun `the QR step shows the key to type and both buttons, and earlier steps can be tapped`() {
        show {
            Setup(TwoFactorSetupUiState(step = TwoFactorStep.SCAN_QR_CODE, qrCode = "not a picture", secret = "DUMMYBASE32KEY"))
        }

        compose.onNodeWithText(string(R.string.scan_this_qr_code_in_the_google_authenticator_app)).assertIsDisplayed()
        compose.onNodeWithText("DUMMYBASE32KEY").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.copy)).performScrollTo().assertIsEnabled()

        compose.onNodeWithText(string(R.string.download_app)).performClick()
        compose.onNodeWithText(string(R.string.previous)).performClick()
        compose.onNodeWithText(string(R.string.next)).performClick()
        // A step that is still ahead cannot be jumped to.
        compose.onNodeWithText(string(R.string.backup_key)).performClick()

        assertEquals(listOf("jump DOWNLOAD_APP", "previous", "next"), setupEvents)
    }

    @Test
    fun `while the secret is on its way the code area waits and nothing can be copied`() {
        show { Setup(TwoFactorSetupUiState(step = TwoFactorStep.SCAN_QR_CODE, isLoadingSecret = true)) }

        compose.onNodeWithContentDescription(string(R.string.loading)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.copy)).performScrollTo().assertIsNotEnabled()
    }

    @Test
    fun `the backup step explains what the key is for and shows it again`() {
        showStressed { Setup(TwoFactorSetupUiState(step = TwoFactorStep.BACKUP_KEY, secret = "DUMMYBASE32KEY")) }

        compose.onNodeWithText(string(R.string.please_save_this_key_on_paper_this_key_will_allow))
            .performScrollTo()
            .assertIsDisplayed()
        compose.onNodeWithText("DUMMYBASE32KEY").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `the last step takes the code and has Submit in place of Next`() {
        val field = TextFieldState()
        show {
            Setup(
                TwoFactorSetupUiState(step = TwoFactorStep.VERIFY, codeError = R.string.please_enter_verification_code),
                codeField = field,
            )
        }

        compose.onNodeWithText(string(R.string.please_enter_verification_code)).assertIsDisplayed()
        compose.onNode(hasSetTextAction()).performTextInput("9876543")
        compose.waitForIdle()
        assertEquals("987654", field.text.toString())

        compose.onAllNodesWithText(string(R.string.next)).assertCountEquals(0)
        compose.onNodeWithText(string(R.string.submit)).performClick()
        assertEquals(listOf("submit"), setupEvents)
    }

    @Test
    fun `success is announced and the button closes the screen`() {
        var done = 0
        show { Setup(TwoFactorSetupUiState(step = TwoFactorStep.VERIFY, isDone = true), onDone = { done++ }) }

        inDialog(string(R.string.two_factor_authenticator_has_been_set_up_successfully)).assertIsDisplayed()
        inDialog(string(R.string.continue_label)).performClick()
        assertEquals(1, done)
    }

    @Test
    fun `a QR address that is not a picture decodes to nothing`() {
        assertNull(decodeImageDataUrl(null))
        assertNull(decodeImageDataUrl(""))
        assertNull(decodeImageDataUrl("data:image/png;base64,"))
        assertNull(decodeImageDataUrl("data:image/png;base64,%%%not-base64%%%"))
    }

    @Test
    fun `a QR address with a picture decodes to it`() {
        // A 1x1 PNG.
        val pixel = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="

        val image = decodeImageDataUrl("data:image/png;base64,$pixel")

        assertNotNull(image)
        assertEquals(1, image?.width)
    }

    @Test
    fun `the legal list has the three pages, or the access-denied view`() {
        val openedPages = mutableListOf<LegalDocumentType>()
        var allowed by mutableStateOf(true)
        show { LegalContent(canView = allowed, onBack = {}, onOpenDocument = { openedPages += it }) }

        compose.onNodeWithText(string(R.string.privacy_policy)).performClick()
        compose.onNodeWithText(string(R.string.terms_and_conditions)).performClick()
        compose.onNodeWithText(string(R.string.end_user_license)).performClick()
        assertEquals(LegalDocumentType.entries.toList(), openedPages)

        allowed = false
        compose.onNodeWithText(string(R.string.access_denied)).assertIsDisplayed()
        compose.onAllNodesWithText(string(R.string.privacy_policy)).assertCountEquals(0)
    }

    private fun page(content: LegalContent, canEdit: Boolean = false, canView: Boolean = true) = LegalDocumentUiState(
        type = LegalDocumentType.TERMS_AND_CONDITIONS,
        language = AppLanguage.ENGLISH,
        content = content,
        canView = canView,
        canEdit = canEdit,
    )

    @Test
    fun `a legal page is drawn from its HTML under a tab per language`() {
        val languages = mutableListOf<AppLanguage>()
        show {
            LegalDocumentContent(
                state = page(LegalContent.Loaded("<h2>Terms</h2><p>You agree to <b>guard</b> well.</p>")),
                onSelectLanguage = { languages += it },
                onRetry = {},
                onBack = {},
                onEdit = {},
            )
        }

        compose.onNodeWithText(string(R.string.terms_and_conditions)).assertIsDisplayed()
        compose.onNodeWithText("You agree to guard well.", substring = true).assertIsDisplayed()
        compose.onNodeWithText("English").assertIsSelected()
        compose.onAllNodesWithContentDescription(string(R.string.edit)).assertCountEquals(0)

        compose.onNodeWithText("العربية").performClick()
        assertEquals(listOf(AppLanguage.ARABIC), languages)
    }

    @Test
    fun `a page that was never written says so by name`() {
        show {
            LegalDocumentContent(page(LegalContent.Loaded("<p><br></p>")), onSelectLanguage = {}, onRetry = {}, onBack = {}, onEdit = {})
        }

        compose.onNodeWithText(string(R.string.legal_data_placeholder, string(R.string.terms_and_conditions)))
            .assertIsDisplayed()
    }

    @Test
    fun `a page that could not load offers to try again, and the editor is offered to who may edit`() {
        var retried = 0
        var edit = 0
        show {
            LegalDocumentContent(
                state = page(LegalContent.Failed(ApiException.NoConnection()), canEdit = true),
                onSelectLanguage = {},
                onRetry = { retried++ },
                onBack = {},
                onEdit = { edit++ },
            )
        }

        compose.onNodeWithText(string(R.string.internet_error_title)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.try_again_button_label)).performScrollTo().performClick()
        compose.onNodeWithContentDescription(string(R.string.edit)).performClick()

        assertEquals(1, retried)
        assertEquals(1, edit)
    }

    @Test
    fun `a legal page a role may not read shows the access-denied view and no tabs`() {
        show {
            LegalDocumentContent(
                state = page(LegalContent.Loading, canEdit = true, canView = false),
                onSelectLanguage = {},
                onRetry = {},
                onBack = {},
                onEdit = {},
            )
        }

        compose.onNodeWithText(string(R.string.access_denied)).assertIsDisplayed()
        compose.onAllNodesWithText("English").assertCountEquals(0)
        compose.onAllNodesWithContentDescription(string(R.string.edit)).assertCountEquals(0)
    }
}
