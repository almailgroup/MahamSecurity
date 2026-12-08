package solutions.maham.feature.auth

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.country.Countries
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.SignInResult
import solutions.maham.core.model.User
import solutions.maham.core.network.ApiException
import solutions.maham.core.repository.SignInIdentifier
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.settings.LanguageManager
import solutions.maham.core.storage.InMemoryPreferenceStore
import solutions.maham.core.storage.PreferenceKeys
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.ScriptedAuthRepository.SignInCall
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.navigation.RecordingLocaleApplier
import solutions.maham.navigation.guard

class SignInViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val auth = ScriptedAuthRepository()
    private val messenger = AppMessenger()
    private val store = InMemoryPreferenceStore()
    private val locales = RecordingLocaleApplier()
    private val languageManager = LanguageManager(store, locales)
    private lateinit var sessionManager: SessionManager
    private lateinit var shown: List<AppMessage>

    private suspend fun TestScope.viewModel(): SignInViewModel {
        sessionManager = signedOutSession(auth)
        shown = record(messenger)
        return SignInViewModel(sessionManager, languageManager, messenger)
    }

    private fun SignInViewModel.fill(identifier: String = "guard@alnoor.com", password: String = "secret") {
        identifierField.type(identifier)
        passwordField.type(password)
    }

    @Test
    fun `an untouched form shows no error and cannot be sent`() = runTest {
        val state = viewModel().state.value

        assertEquals(IdentifierKind.NONE, state.identifier.kind)
        assertNull(state.identifier.error)
        assertNull(state.passwordError)
        assertFalse(state.canSubmit)
        assertFalse(state.isSubmitting)
    }

    @Test
    fun `a field shows its error once it has been edited, also when emptied again`() = runTest {
        val viewModel = viewModel()

        viewModel.identifierField.type("guard")
        assertEquals(R.string.error_email_address_invalid_format, viewModel.state.value.identifier.error)
        assertNull(viewModel.state.value.passwordError)

        viewModel.identifierField.type("")
        viewModel.passwordField.type("x")
        viewModel.passwordField.type("")

        assertEquals(R.string.error_email_mobile_required, viewModel.state.value.identifier.error)
        assertEquals(R.string.error_password_required, viewModel.state.value.passwordError)
        assertFalse(viewModel.state.value.canSubmit)
    }

    @Test
    fun `an email address and any password can be sent`() = runTest {
        val viewModel = viewModel()

        viewModel.fill(identifier = "guard@alnoor.com", password = "x")

        val state = viewModel.state.value
        assertEquals(IdentifierKind.EMAIL, state.identifier.kind)
        assertNull(state.identifier.error)
        assertTrue(state.canSubmit)
    }

    @Test
    fun `digits are a mobile number of the chosen country, Kuwait at first`() = runTest {
        val viewModel = viewModel()

        viewModel.fill(identifier = "5551234")
        assertEquals(IdentifierKind.MOBILE, viewModel.state.value.identifier.kind)
        assertEquals(Countries.default, viewModel.state.value.identifier.country)
        assertEquals(R.string.error_mobile_invalid_format, viewModel.state.value.identifier.error)
        assertFalse(viewModel.state.value.canSubmit)

        viewModel.identifierField.type("55512345")
        assertNull(viewModel.state.value.identifier.error)
        assertTrue(viewModel.state.value.canSubmit)

        // India takes ten digits, so the same eight are no longer a number.
        viewModel.selectCountry(Countries.byIsoCode("IN")!!)
        assertEquals("IN", viewModel.state.value.identifier.country.isoCode)
        assertEquals(R.string.error_mobile_invalid_format, viewModel.state.value.identifier.error)
        assertFalse(viewModel.state.value.canSubmit)
    }

    @Test
    fun `an email sign-in sends the trimmed address and the password as typed`() = runTest {
        val viewModel = viewModel()
        auth.signInAnswer = { SignInResult.SignedIn(guard()) }

        viewModel.fill(identifier = "  guard@alnoor.com ", password = " pass word ")
        viewModel.submit()

        assertEquals(listOf(SignInCall(SignInIdentifier.Email("guard@alnoor.com"), " pass word ")), auth.signInCalls)
    }

    @Test
    fun `a mobile sign-in sends the number with the calling code of the chosen country`() = runTest {
        val viewModel = viewModel()
        auth.signInAnswer = { SignInResult.SignedIn(guard()) }

        viewModel.selectCountry(Countries.byIsoCode("IN")!!)
        viewModel.fill(identifier = "9876543210")
        viewModel.submit()

        val sent = auth.signInCalls.single().identifier as SignInIdentifier.Mobile
        assertEquals(SignInIdentifier.Mobile(dialCode = "91", number = "9876543210"), sent)
        assertEquals("+91 9876543210", sent.formatted)
    }

    @Test
    fun `Continue on an untouched form shows every field's message and sends nothing`() = runTest {
        val viewModel = viewModel()

        viewModel.showAllErrors()

        assertEquals(R.string.error_email_mobile_required, viewModel.state.value.identifier.error)
        assertEquals(R.string.error_password_required, viewModel.state.value.passwordError)
        assertFalse(viewModel.state.value.canSubmit)
        assertEquals(emptyList<SignInCall>(), auth.signInCalls)

        viewModel.fill()
        assertNull(viewModel.state.value.identifier.error)
        assertNull(viewModel.state.value.passwordError)
        assertTrue(viewModel.state.value.canSubmit)
    }

    @Test
    fun `a form that is not valid sends nothing`() = runTest {
        val viewModel = viewModel()

        viewModel.fill(identifier = "guard@alnoor", password = "secret")
        viewModel.submit()

        assertEquals(emptyList<SignInCall>(), auth.signInCalls)
    }

    @Test
    fun `the form is locked while the request runs and a second tap sends nothing`() = runTest {
        val viewModel = viewModel()
        val answer = CompletableDeferred<SignInResult>()
        auth.signInAnswer = { answer.await() }
        viewModel.fill()

        viewModel.submit()
        viewModel.submit()

        assertTrue(viewModel.state.value.isSubmitting)
        assertFalse(viewModel.state.value.canSubmit)
        assertEquals(1, auth.signInCalls.size)

        answer.complete(SignInResult.TwoFactorRequired)
        assertFalse(viewModel.state.value.isSubmitting)
        assertTrue(viewModel.state.value.canSubmit)
    }

    @Test
    fun `a full sign-in opens the session and keeps the form locked while the shell takes over`() = runTest {
        val viewModel = viewModel()
        val user = User(id = "u1", accountType = AccountType.SITE_SUPERVISOR)
        auth.signInAnswer = { SignInResult.SignedIn(user) }
        viewModel.fill()

        viewModel.submit()

        assertEquals(SessionState.SignedIn(user), sessionManager.state.value)
        assertTrue(viewModel.state.value.isSubmitting)
        assertEquals(emptyList<AppMessage>(), shown)
    }

    @Test
    fun `an account with two-factor moves the session to the challenge and keeps what was typed`() = runTest {
        val viewModel = viewModel()
        auth.signInAnswer = { SignInResult.TwoFactorRequired }
        viewModel.fill(identifier = "55512345", password = "secret")

        viewModel.submit()

        val pending = sessionManager.state.value as SessionState.TwoFactorPending
        assertEquals(SignInIdentifier.Mobile("965", "55512345"), pending.identifier)
        assertEquals("secret", pending.password)
        assertEquals("55512345", viewModel.identifierField.text.toString())
        assertFalse(viewModel.state.value.isSubmitting)
        assertEquals(emptyList<AppMessage>(), shown)
    }

    @Test
    fun `an account type that may not use the app is told so and stays signed out`() = runTest {
        val viewModel = viewModel()
        auth.signInAnswer = { SignInResult.AccountTypeRefused(AccountType.SITE_MANAGEMENT) }
        viewModel.fill()

        viewModel.submit()

        assertEquals(SessionState.SignedOut, sessionManager.state.value)
        assertEquals(
            listOf(AppMessage(uiText(R.string.this_user_has_not_logged_in_through_the_app), MessageKind.ERROR)),
            shown,
        )
        assertTrue(viewModel.state.value.canSubmit)
    }

    @Test
    fun `wrong credentials show the server's words`() = runTest {
        val viewModel = viewModel()
        auth.signInAnswer = { throw httpFailure(404, "Password does not match") }
        viewModel.fill()

        viewModel.submit()

        assertEquals(listOf(AppMessage(uiText("Password does not match"), MessageKind.ERROR)), shown)
        assertEquals(SessionState.SignedOut, sessionManager.state.value)
        assertTrue(viewModel.state.value.canSubmit)
    }

    @Test
    fun `every 403 reads as an inactive account, whatever the server said`() = runTest {
        val viewModel = viewModel()
        auth.signInAnswer = { throw httpFailure(403, "Your company package has expired") }
        viewModel.fill()

        viewModel.submit()

        assertEquals(
            listOf(
                AppMessage(
                    uiText(R.string.your_account_is_currently_inactive_please_contact_support_to_reactivate),
                    MessageKind.ERROR,
                ),
            ),
            shown,
        )
    }

    @Test
    fun `no connection, a timeout and a server fault show the shared texts`() = runTest {
        val viewModel = viewModel()
        viewModel.fill()

        auth.signInAnswer = { throw ApiException.NoConnection() }
        viewModel.submit()
        auth.signInAnswer = { throw ApiException.Timeout() }
        viewModel.submit()
        auth.signInAnswer = { throw httpFailure(500, "boom") }
        viewModel.submit()

        assertEquals(
            listOf(
                uiText(R.string.internet_error_description),
                uiText(R.string.timeout_error_message),
                uiText(R.string.server_error_description),
            ),
            shown.map { it.text },
        )
    }

    @Test
    fun `choosing a language applies and stores it on the device`() = runTest {
        val viewModel = viewModel()

        viewModel.selectLanguage(AppLanguage.URDU)

        assertEquals(AppLanguage.URDU, viewModel.state.value.language)
        assertEquals(listOf("ur"), locales.applied)
        assertEquals("ur", store.string(PreferenceKeys.LANGUAGE_CODE))
    }
}
