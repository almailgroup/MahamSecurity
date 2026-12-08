package solutions.maham.feature.auth

import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.SignInResult
import solutions.maham.core.repository.SignInIdentifier
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.ScriptedAuthRepository.SignInCall
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.navigation.guard

class TwoFactorViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val identifier = SignInIdentifier.Email("owner@alnoor.com")
    private val auth = ScriptedAuthRepository().apply { signInAnswer = { SignInResult.TwoFactorRequired } }
    private val messenger = AppMessenger()
    private lateinit var sessionManager: SessionManager
    private lateinit var shown: List<AppMessage>

    /** A sign-in that stopped at the challenge. */
    private suspend fun TestScope.viewModel(): TwoFactorViewModel {
        sessionManager = signedOutSession(auth)
        sessionManager.signIn(identifier, "secret")
        shown = record(messenger)
        return TwoFactorViewModel(sessionManager, messenger)
    }

    @Test
    fun `the code needs exactly six characters, and says what is wrong once edited`() = runTest {
        val viewModel = viewModel()
        assertNull(viewModel.state.value.codeError)
        assertFalse(viewModel.state.value.canSubmit)

        viewModel.codeField.type("12345")
        assertEquals(R.string.please_enter_valid_verification_code, viewModel.state.value.codeError)
        assertFalse(viewModel.state.value.canSubmit)

        viewModel.codeField.type("")
        assertEquals(R.string.please_enter_verification_code, viewModel.state.value.codeError)

        viewModel.codeField.type("123456")
        assertNull(viewModel.state.value.codeError)
        assertTrue(viewModel.state.value.canSubmit)
    }

    @Test
    fun `verify repeats the sign-in with the code and opens the session`() = runTest {
        val viewModel = viewModel()
        auth.twoFactorAnswer = { SignInResult.SignedIn(guard()) }
        viewModel.codeField.type("123456")

        viewModel.submit()

        assertEquals(SignInCall(identifier, "secret", code = "123456"), auth.signInCalls.last())
        assertEquals(SessionState.SignedIn(guard()), sessionManager.state.value)
        assertEquals(emptyList<AppMessage>(), shown)
    }

    @Test
    fun `a wrong code shows the server's words and the challenge stays for another try`() = runTest {
        val viewModel = viewModel()
        auth.twoFactorAnswer = { throw httpFailure(400, "Invalid verification code") }
        viewModel.codeField.type("000000")

        viewModel.submit()

        assertEquals(listOf(AppMessage(uiText("Invalid verification code"), MessageKind.ERROR)), shown)
        assertTrue(sessionManager.state.value is SessionState.TwoFactorPending)
        assertFalse(viewModel.state.value.isSubmitting)
        assertTrue(viewModel.state.value.canSubmit)
    }

    @Test
    fun `an account type that may not use the app is told so`() = runTest {
        val viewModel = viewModel()
        auth.twoFactorAnswer = { SignInResult.AccountTypeRefused(AccountType.ADMIN) }
        viewModel.codeField.type("123456")

        viewModel.submit()

        assertEquals(
            listOf(AppMessage(uiText(R.string.this_user_has_not_logged_in_through_the_app), MessageKind.ERROR)),
            shown,
        )
        assertTrue(sessionManager.state.value is SessionState.TwoFactorPending)
    }

    @Test
    fun `Verify on an untouched field says the code is needed`() = runTest {
        val viewModel = viewModel()

        viewModel.showAllErrors()

        assertEquals(R.string.please_enter_verification_code, viewModel.state.value.codeError)
        assertEquals(1, auth.signInCalls.size)
    }

    @Test
    fun `an incomplete code sends nothing`() = runTest {
        val viewModel = viewModel()
        viewModel.codeField.type("123")

        viewModel.submit()

        assertEquals(1, auth.signInCalls.size)
    }

    @Test
    fun `leaving the challenge returns the session to signed out`() = runTest {
        val viewModel = viewModel()

        viewModel.cancel()

        assertEquals(SessionState.SignedOut, sessionManager.state.value)
    }

    @Test
    fun `verifying after the challenge was cancelled shows nothing`() = runTest {
        val viewModel = viewModel()
        viewModel.codeField.type("123456")
        sessionManager.cancelTwoFactor()

        viewModel.submit()

        assertEquals(emptyList<AppMessage>(), shown)
        assertFalse(viewModel.state.value.isSubmitting)
    }
}
