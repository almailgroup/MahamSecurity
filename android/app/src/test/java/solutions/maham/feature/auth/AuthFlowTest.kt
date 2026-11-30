package solutions.maham.feature.auth

import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.lifecycle.createSavedStateHandle
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.model.OtpPurpose
import solutions.maham.core.model.PasswordResetChallenge
import solutions.maham.core.model.SignInResult
import solutions.maham.core.navigation.AppRoute
import solutions.maham.core.navigation.entryRoute
import solutions.maham.core.repository.SignInIdentifier
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.session.SessionEvents
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.SessionStorage
import solutions.maham.core.settings.IntroFlag
import solutions.maham.core.settings.LanguageManager
import solutions.maham.core.storage.InMemoryPreferenceStore
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageEffect
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.auth.ScriptedAuthRepository.ResetCall
import solutions.maham.feature.auth.ScriptedAuthRepository.SignInCall
import solutions.maham.feature.auth.ScriptedAuthRepository.VerifyCall
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.OfflineAccountRepository
import solutions.maham.navigation.RecordingLocaleApplier
import solutions.maham.navigation.SignedOutNavHost
import solutions.maham.navigation.guard
import solutions.maham.testing.ScreenTest

/**
 * The screens before the shell as the app wires them: the real feature in the real signed-out
 * navigation, following a real session. Only the server and Hilt are replaced.
 */
class AuthFlowTest : ScreenTest() {

    private val auth = ScriptedAuthRepository()
    private val messenger = AppMessenger()
    private val store = InMemoryPreferenceStore()
    private val introFlag = IntroFlag(store)
    private val languageManager = LanguageManager(store, RecordingLocaleApplier())
    private val sessionManager =
        SessionManager(auth, OfflineAccountRepository(), InMemoryTokenStore(), SessionStorage(store), SessionEvents())

    private val viewModels = object : AuthViewModels {
        @Composable override fun intro() = viewModel { IntroViewModel(introFlag, languageManager) }

        @Composable override fun signIn() = viewModel { SignInViewModel(sessionManager, languageManager, messenger) }

        @Composable override fun twoFactor() = viewModel { TwoFactorViewModel(sessionManager, messenger) }

        @Composable override fun forgotPassword() = viewModel { ForgotPasswordViewModel(auth, messenger) }

        @Composable
        override fun otpVerification(route: OtpVerificationRoute) =
            viewModel { OtpVerificationViewModel(route, createSavedStateHandle(), auth, messenger) }

        @Composable
        override fun resetPassword(route: ResetPasswordRoute) = viewModel { ResetPasswordViewModel(route, auth, messenger) }
    }

    private fun startApp(introDone: Boolean = true) {
        runBlocking {
            if (introDone) introFlag.complete()
            sessionManager.restore()
        }
        val features = FeatureRegistry.of(listOf(AppFeature { app -> AuthFeature().register(app, viewModels) }))
        compose.setContent {
            MahamTheme {
                val session by sessionManager.state.collectAsState()
                val introPending by introFlag.pending.collectAsState()
                val messages = remember { SnackbarHostState() }
                MessageEffect(messenger.messages, messages)
                // What the root of the app does: the session and the intro flag pick the screen.
                when (val entry = features.entryFor(entryRoute(session, introPending))) {
                    AppRoute.Intro, AppRoute.SignIn, AppRoute.TwoFactorChallenge -> SignedOutNavHost(
                        entry = entry,
                        features = features,
                        onCancelTwoFactor = sessionManager::cancelTwoFactor,
                        messages = messages,
                    )
                    else -> Text("the shell")
                }
            }
        }
    }

    private fun field(index: Int = 0) = compose.onAllNodes(hasSetTextAction())[index]

    private fun tap(label: Int) = compose.onNodeWithText(string(label)).performScrollTo().assertIsEnabled().performClick()

    private fun tapInDialog(label: Int) =
        compose.onNode(hasText(string(label)) and hasAnyAncestor(isDialog())).performClick()

    private fun assertOn(title: Int) = compose.onNodeWithText(string(title)).assertIsDisplayed()

    @Test
    fun `a fresh install shows the intro once, then sign-in, where back closes the app`() {
        startApp(introDone = false)
        assertOn(R.string.your_smart_security_companion)

        compose.onNodeWithText(string(R.string.skip)).performClick()

        assertOn(R.string.welcome)
        assertFalse(introFlag.pending.value)
        assertFalse(backIsHandled())
    }

    @Test
    fun `a sign-in opens the shell`() {
        auth.signInAnswer = { SignInResult.SignedIn(guard()) }
        startApp()

        field(0).performTextInput("55512345")
        field(1).performTextInput("secret")
        tap(R.string.continue_button_label)

        compose.onNodeWithText("the shell").assertIsDisplayed()
        assertEquals(listOf(SignInCall(SignInIdentifier.Mobile("965", "55512345"), "secret")), auth.signInCalls)
    }

    @Test
    fun `a refused sign-in says why and stays on the form`() {
        auth.signInAnswer = { throw httpFailure(404, "Password does not match") }
        startApp()

        field(0).performTextInput("guard@alnoor.com")
        field(1).performTextInput("wrong")
        tap(R.string.continue_button_label)

        compose.onNodeWithText("Password does not match").assertIsDisplayed()
        assertOn(R.string.welcome)
        assertEquals(SessionState.SignedOut, sessionManager.state.value)
    }

    @Test
    fun `an account with two-factor is asked for the code, and the code opens the shell`() {
        auth.signInAnswer = { SignInResult.TwoFactorRequired }
        auth.twoFactorAnswer = { SignInResult.SignedIn(guard()) }
        startApp()

        field(0).performTextInput("owner@alnoor.com")
        field(1).performTextInput("secret")
        tap(R.string.continue_button_label)

        assertOn(R.string.two_factor_authentication)
        field().performTextInput("123456")
        tap(R.string.verify)

        compose.onNodeWithText("the shell").assertIsDisplayed()
        assertEquals(SignInCall(SignInIdentifier.Email("owner@alnoor.com"), "secret", code = "123456"), auth.signInCalls.last())
    }

    @Test
    fun `leaving the two-factor challenge returns to the form as it was typed`() {
        auth.signInAnswer = { SignInResult.TwoFactorRequired }
        startApp()
        field(0).performTextInput("owner@alnoor.com")
        field(1).performTextInput("secret")
        tap(R.string.continue_button_label)
        assertOn(R.string.two_factor_authentication)

        compose.onNodeWithContentDescription(string(R.string.go_back)).performClick()

        assertOn(R.string.welcome)
        compose.onNodeWithText("owner@alnoor.com").assertExists()
        assertEquals(SessionState.SignedOut, sessionManager.state.value)

        tap(R.string.continue_button_label)
        assertOn(R.string.two_factor_authentication)
        pressBack()
        assertOn(R.string.welcome)
    }

    @Test
    fun `a password reset runs from the address through the code to the new password and back to sign-in`() {
        auth.resetRequestAnswer = { PasswordResetChallenge(token = "otp-token", verifyType = 1, type = 2) }
        auth.verifyAnswer = { "verified-token" }
        auth.resetAnswer = {}
        startApp()

        tap(R.string.forgot_password)
        assertOn(R.string.forgot_password_screen_title)
        field().performTextInput("owner@alnoor.com")
        tap(R.string.continue_button_label)

        assertOn(R.string.otp_verification_screen_title)
        compose.onNodeWithText("owner@alnoor.com", substring = true).assertIsDisplayed()
        field().performTextInput("1234")
        tap(R.string.continue_button_label)
        compose.onNodeWithText(string(R.string.otp_verified_successfully)).assertIsDisplayed()
        tapInDialog(R.string.continue_label)

        assertOn(R.string.reset_password_screen_title)
        assertEquals(listOf(VerifyCall("1234", "otp-token", OtpPurpose.FORGOT_PASSWORD, type = 2)), auth.verifyCalls)
        field(0).performTextInput("Guard@123")
        field(1).performTextInput("Guard@123")
        tap(R.string.continue_button_label)

        compose.onNodeWithText(string(R.string.reset_password_success_title)).assertIsDisplayed()
        assertEquals(listOf(ResetCall("verified-token", 2, "Guard@123", "Guard@123")), auth.resetCalls)
        tapInDialog(R.string.continue_login_button_label)

        assertOn(R.string.welcome)
        assertFalse(backIsHandled())
    }

    @Test
    fun `back from the new password skips the used code`() {
        auth.resetRequestAnswer = { PasswordResetChallenge(token = "otp-token", verifyType = 1, type = 1) }
        auth.verifyAnswer = { "verified-token" }
        startApp()
        tap(R.string.forgot_password)
        field().performTextInput("55512345")
        tap(R.string.continue_button_label)
        compose.onNodeWithText("+965 55512345", substring = true).assertIsDisplayed()
        field().performTextInput("1234")
        tap(R.string.continue_button_label)
        tapInDialog(R.string.continue_label)
        assertOn(R.string.reset_password_screen_title)

        pressBack()

        assertOn(R.string.forgot_password_screen_title)
        assertTrue(backIsHandled())
        pressBack()
        assertOn(R.string.welcome)
    }

    @Test
    fun `a wrong code keeps the code step open`() {
        auth.resetRequestAnswer = { PasswordResetChallenge(token = "otp-token", verifyType = 1, type = 2) }
        auth.verifyAnswer = { throw httpFailure(422, "OTP verification failed") }
        startApp()
        tap(R.string.forgot_password)
        field().performTextInput("owner@alnoor.com")
        tap(R.string.continue_button_label)

        field().performTextInput("9999")
        tap(R.string.continue_button_label)

        compose.onNodeWithText("OTP verification failed").assertIsDisplayed()
        assertOn(R.string.otp_verification_screen_title)
    }
}
