package solutions.maham.feature.auth

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test
import org.robolectric.annotation.Config
import solutions.maham.R
import solutions.maham.core.country.Countries
import solutions.maham.core.country.Country
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.testing.ScreenTest

class AuthScreenTest : ScreenTest() {

    private fun show(dark: Boolean = false, content: @Composable () -> Unit) {
        compose.setContent { MahamTheme(darkTheme = dark, content = content) }
    }

    /** Dark, right-to-left and at twice the text size at once: the hardest case for a layout. */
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

    @Composable
    private fun SignIn(
        state: SignInUiState = SignInUiState(),
        onSelectCountry: (Country) -> Unit = {},
        onSelectLanguage: (AppLanguage) -> Unit = {},
        onForgotPassword: () -> Unit = {},
        onSubmit: () -> Unit = {},
        onIncomplete: () -> Unit = {},
    ) {
        SignInContent(
            state = state,
            identifierField = TextFieldState(),
            passwordField = TextFieldState(),
            onSelectCountry = onSelectCountry,
            onSelectLanguage = onSelectLanguage,
            onForgotPassword = onForgotPassword,
            onSubmit = onSubmit,
            onIncomplete = onIncomplete,
        )
    }

    @Test
    fun `sign-in keeps Continue tappable, an unfinished form asks for what is missing and a finished one is sent`() {
        var state by mutableStateOf(SignInUiState())
        var submitted = 0
        var incomplete = 0
        show { SignIn(state = state, onSubmit = { submitted++ }, onIncomplete = { incomplete++ }) }

        compose.onNodeWithText(string(R.string.welcome)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.sign_in_desc)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.email_mobile_title)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.password_field_label)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.continue_button_label)).assertIsEnabled().performScrollTo().performClick()
        assertEquals(0, submitted)
        assertEquals(1, incomplete)

        state = SignInUiState(canSubmit = true)
        compose.onNodeWithText(string(R.string.continue_button_label)).assertIsEnabled().performScrollTo().performClick()

        assertEquals(1, submitted)
        assertEquals(1, incomplete)
    }

    @Test
    fun `sign-in shows the field errors and locks while the request runs`() {
        var submitted = 0
        show {
            SignIn(
                state = SignInUiState(
                    identifier = EmailOrMobileUi(error = R.string.error_email_mobile_required),
                    passwordError = R.string.error_password_required,
                    isSubmitting = true,
                ),
                onSubmit = { submitted++ },
            )
        }

        compose.onNodeWithText(string(R.string.error_email_mobile_required)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.error_password_required)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.forgot_password)).assertIsNotEnabled()

        compose.onNodeWithText(string(R.string.continue_button_label)).performClick()
        assertEquals(0, submitted)
    }

    @Test
    fun `a mobile number shows the calling code, which opens the country list`() {
        var chosen: Country? = null
        show {
            SignIn(
                state = SignInUiState(identifier = EmailOrMobileUi(kind = IdentifierKind.MOBILE, country = Countries.default)),
                onSelectCountry = { chosen = it },
            )
        }

        compose.onNodeWithText("+965", useUnmergedTree = true).assertIsDisplayed()
        compose.onNodeWithContentDescription("${string(R.string.country)}: Kuwait +965").performClick()

        compose.onNodeWithText(string(R.string.country_list)).assertIsDisplayed()
        compose.onNode(hasSetTextAction() and hasText(string(R.string.search_country_by_name_or_code)))
            .performTextInput("india")
        compose.onNodeWithText("India").performClick()

        assertEquals("IN", chosen?.isoCode)
        compose.onNodeWithText(string(R.string.country_list)).assertDoesNotExist()
    }

    @Test
    fun `an email address shows no calling code`() {
        show { SignIn(state = SignInUiState(identifier = EmailOrMobileUi(kind = IdentifierKind.EMAIL))) }

        compose.onNodeWithText("+965", useUnmergedTree = true).assertDoesNotExist()
    }

    @Test
    fun `sign-in leads to the forgotten password step and to the language list`() {
        var forgot = 0
        var language: AppLanguage? = null
        show { SignIn(onForgotPassword = { forgot++ }, onSelectLanguage = { language = it }) }

        compose.onNodeWithText(string(R.string.forgot_password)).performScrollTo().performClick()
        assertEquals(1, forgot)

        compose.onNodeWithContentDescription(string(R.string.change_language)).performClick()
        compose.onNodeWithText(AppLanguage.HINDI.nativeName).performClick()

        assertEquals(AppLanguage.HINDI, language)
        compose.onNodeWithText(AppLanguage.HINDI.nativeName).assertDoesNotExist()
    }

    @Test
    fun `the two-factor challenge asks for the code and back cancels it`() {
        var cancelled = 0
        var submitted = 0
        show {
            TwoFactorContent(
                state = TwoFactorUiState(codeError = R.string.please_enter_valid_verification_code, canSubmit = true),
                codeField = TextFieldState(),
                onSubmit = { submitted++ },
                onIncomplete = {},
                onBack = { cancelled++ },
            )
        }

        compose.onNodeWithText(string(R.string.two_factor_authentication)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.please_enter_the_verification_code_from_your_google_authenticator_app))
            .assertIsDisplayed()
        compose.onNodeWithText(string(R.string.please_enter_valid_verification_code)).assertIsDisplayed()

        compose.onNodeWithText(string(R.string.verify)).performClick()
        compose.onNodeWithContentDescription(string(R.string.go_back)).performClick()

        assertEquals(1, submitted)
        assertEquals(1, cancelled)
    }

    @Test
    fun `the authenticator code field takes six digits and nothing else`() {
        val code = TextFieldState()
        show { TwoFactorContent(state = TwoFactorUiState(), codeField = code, onSubmit = {}, onIncomplete = {}, onBack = {}) }

        compose.onNode(hasSetTextAction()).performTextInput("12a 34-5678")

        assertEquals("123456", code.text.toString())
    }

    @Test
    fun `forgot password asks where to send the code`() {
        var submitted = 0
        var back = 0
        show {
            ForgotPasswordContent(
                state = ForgotPasswordUiState(canSubmit = true),
                identifierField = TextFieldState(),
                onSelectCountry = {},
                onSubmit = { submitted++ },
                onIncomplete = {},
                onBack = { back++ },
            )
        }

        compose.onNodeWithText(string(R.string.forgot_password_screen_title)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.forgot_password_screen_description)).assertIsDisplayed()

        compose.onNodeWithText(string(R.string.continue_button_label)).performClick()
        compose.onNodeWithContentDescription(string(R.string.go_back)).performClick()

        assertEquals(1, submitted)
        assertEquals(1, back)
    }

    @Composable
    private fun Otp(
        state: OtpVerificationUiState,
        codeField: TextFieldState = TextFieldState(),
        onResend: () -> Unit = {},
        onContinue: (ResetPasswordRoute) -> Unit = {},
    ) {
        OtpVerificationContent(
            state = state,
            codeField = codeField,
            onSubmit = {},
            onIncomplete = {},
            onResend = onResend,
            onContinue = onContinue,
            onBack = {},
        )
    }

    private val otpState = OtpVerificationUiState(destination = "+965 55512345", sentToMobile = true)

    @Test
    fun `the code step says under the boxes what the code still needs`() {
        show { Otp(state = otpState.copy(codeError = R.string.error_otp_code_invalid)) }

        compose.onNodeWithText(string(R.string.error_otp_code_invalid)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.continue_button_label)).assertIsEnabled()
    }

    @Test
    fun `the code step says where the code went and counts down to the resend`() {
        var resent = 0
        var state by mutableStateOf(otpState.copy(secondsUntilResend = 7))
        show { Otp(state = state, onResend = { resent++ }) }

        compose.onNodeWithText(string(R.string.otp_verification_screen_title)).assertIsDisplayed()
        compose.onNodeWithText("+965 55512345", substring = true).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.otp_verification_screen_description_mobile), substring = true).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.resend_in) + string(R.string.resend_timer, "07")).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.resend_code_link)).assertDoesNotExist()

        state = otpState.copy(secondsUntilResend = 0)
        compose.onNodeWithText(string(R.string.resend_in), substring = true).assertDoesNotExist()
        compose.onNodeWithText(string(R.string.resend_code_link)).performClick()

        assertEquals(1, resent)
    }

    @Test
    fun `the code field takes four digits and nothing else`() {
        val code = TextFieldState()
        show { Otp(state = otpState, codeField = code) }

        compose.onNode(hasSetTextAction()).performTextInput("1a2b3c4d5")

        assertEquals("1234", code.text.toString())
        listOf("1", "2", "3", "4").forEach { compose.onNodeWithText(it, useUnmergedTree = true).assertIsDisplayed() }
    }

    @Test
    fun `an accepted code is confirmed, and Continue is the only way on`() {
        val next = ResetPasswordRoute(token = "verified-token", type = 1)
        var opened: ResetPasswordRoute? = null
        show { Otp(state = otpState.copy(verified = next), onContinue = { opened = it }) }

        compose.onNodeWithText(string(R.string.otp_verified_successfully)).assertIsDisplayed()
        pressBack()
        compose.onNodeWithText(string(R.string.otp_verified_successfully)).assertIsDisplayed()

        // The form's own button has the same label; the one in the dialog is meant.
        compose.onNode(hasText(string(R.string.continue_label)) and hasAnyAncestor(isDialog())).performClick()

        assertEquals(next, opened)
    }

    @Test
    fun `the new password step shows its errors and ends with the way back to sign-in`() {
        var state by mutableStateOf(
            ResetPasswordUiState(
                passwordError = R.string.error_password_invalid_pattern,
                confirmPasswordError = R.string.error_confirm_password_not_match,
            ),
        )
        var done = 0
        var submitted = 0
        var incomplete = 0
        show {
            ResetPasswordContent(
                state = state,
                passwordField = TextFieldState(),
                confirmPasswordField = TextFieldState(),
                onSubmit = { submitted++ },
                onIncomplete = { incomplete++ },
                onDone = { done++ },
                onBack = {},
            )
        }

        compose.onNodeWithText(string(R.string.reset_password_screen_title)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.error_password_invalid_pattern)).assertExists()
        compose.onNodeWithText(string(R.string.error_confirm_password_not_match)).assertExists()
        // An unfinished form keeps Continue tappable; the tap asks for what is missing.
        compose.onNodeWithText(string(R.string.continue_button_label)).assertIsEnabled().performScrollTo().performClick()
        assertEquals(0, submitted)
        assertEquals(1, incomplete)

        state = ResetPasswordUiState(isDone = true)
        compose.onNodeWithText(string(R.string.reset_password_success_title)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.continue_login_button_label)).performClick()

        assertEquals(1, done)
    }

    @Test
    fun `the intro walks through three pages and ends with Get Started`() {
        var finished = 0
        show { IntroContent(language = AppLanguage.ENGLISH, onSelectLanguage = {}, onFinish = { finished++ }) }

        compose.onNodeWithText(string(R.string.your_smart_security_companion)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.skip)).assertIsDisplayed()

        compose.onNodeWithText(string(R.string.continue_label)).performClick()
        compose.onNodeWithText(string(R.string.track_manage_your_duty)).assertIsDisplayed()

        compose.onNodeWithText(string(R.string.continue_label)).performClick()
        compose.onNodeWithText(string(R.string.secure_every_entry)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.skip)).assertDoesNotExist()
        assertEquals(0, finished)

        compose.onNodeWithText(string(R.string.get_started)).performClick()
        assertEquals(1, finished)
    }

    @Test
    fun `the intro can be skipped and its language changed`() {
        var finished = 0
        var language: AppLanguage? = null
        show { IntroContent(language = AppLanguage.ENGLISH, onSelectLanguage = { language = it }, onFinish = { finished++ }) }

        compose.onNodeWithText(AppLanguage.ENGLISH.nativeName).performClick()
        compose.onNodeWithText(AppLanguage.ARABIC.nativeName).performClick()
        assertEquals(AppLanguage.ARABIC, language)

        compose.onNodeWithText(string(R.string.skip)).performClick()
        assertEquals(1, finished)
    }

    @Test
    fun `every form keeps its button reachable in dark mode, right-to-left, at twice the text size`() {
        var screen by mutableStateOf(0)
        showStressed {
            when (screen) {
                0 -> SignIn(
                    state = SignInUiState(
                        identifier = EmailOrMobileUi(kind = IdentifierKind.MOBILE, error = R.string.error_mobile_invalid_format),
                        passwordError = R.string.error_password_required,
                    ),
                )
                1 -> TwoFactorContent(state = TwoFactorUiState(), codeField = TextFieldState(), onSubmit = {}, onIncomplete = {}, onBack = {})
                2 -> ForgotPasswordContent(
                    state = ForgotPasswordUiState(),
                    identifierField = TextFieldState(),
                    onSelectCountry = {},
                    onSubmit = {},
                    onIncomplete = {},
                    onBack = {},
                )
                3 -> Otp(state = otpState.copy(secondsUntilResend = 0))
                4 -> ResetPasswordContent(
                    state = ResetPasswordUiState(passwordError = R.string.error_password_invalid_pattern),
                    passwordField = TextFieldState(),
                    confirmPasswordField = TextFieldState(),
                    onSubmit = {},
                    onIncomplete = {},
                    onDone = {},
                    onBack = {},
                )
                else -> IntroContent(language = AppLanguage.URDU, onSelectLanguage = {}, onFinish = {})
            }
        }

        val buttons = listOf(
            R.string.continue_button_label,
            R.string.verify,
            R.string.continue_button_label,
            R.string.continue_button_label,
            R.string.continue_button_label,
        )
        buttons.forEachIndexed { index, label ->
            screen = index
            compose.onNodeWithText(string(label)).performScrollTo().assertIsDisplayed()
        }
        screen = buttons.size
        compose.onNodeWithText(string(R.string.continue_label)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.skip)).assertIsDisplayed()
    }

    @Test
    @Config(qualifiers = "ar")
    fun `the screens draw in Arabic`() {
        show { SignIn(state = SignInUiState(identifier = EmailOrMobileUi(kind = IdentifierKind.MOBILE))) }

        assertNotEquals("Welcome,", string(R.string.welcome))
        compose.onNodeWithText(string(R.string.welcome)).assertIsDisplayed()
        // The picker data has Arabic country names; the calling code keeps its digits.
        compose.onNodeWithContentDescription("${string(R.string.country)}: الكويت +965").assertIsDisplayed()
    }
}
