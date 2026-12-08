package solutions.maham.feature.auth

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.toList
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.model.PasswordResetChallenge
import solutions.maham.core.repository.SignInIdentifier
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.navigation.MainDispatcherRule

@OptIn(ExperimentalCoroutinesApi::class)
class ForgotPasswordViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val auth = ScriptedAuthRepository()
    private val messenger = AppMessenger()
    // Built on first use, once the rule has put the test dispatcher in place of the main one.
    private val viewModel by lazy { ForgotPasswordViewModel(auth, messenger) }

    private fun TestScope.openedSteps(): List<OtpVerificationRoute> {
        val opened = mutableListOf<OtpVerificationRoute>()
        backgroundScope.launch(UnconfinedTestDispatcher(testScheduler)) { viewModel.codeSent.toList(opened) }
        return opened
    }

    @Test
    fun `the field follows the rules of sign-in`() = runTest {
        assertNull(viewModel.state.value.identifier.error)
        assertFalse(viewModel.state.value.canSubmit)

        viewModel.identifierField.type("owner@alnoor")
        assertEquals(R.string.error_email_address_invalid_format, viewModel.state.value.identifier.error)
        assertFalse(viewModel.state.value.canSubmit)

        viewModel.identifierField.type("owner@alnoor.com")
        assertNull(viewModel.state.value.identifier.error)
        assertTrue(viewModel.state.value.canSubmit)
    }

    @Test
    fun `an email request opens the code step with the token and the address`() = runTest {
        val opened = openedSteps()
        auth.resetRequestAnswer = { PasswordResetChallenge(token = "otp-token", verifyType = 1, type = 2) }
        viewModel.identifierField.type("owner@alnoor.com")

        viewModel.submit()

        assertEquals(listOf<SignInIdentifier>(SignInIdentifier.Email("owner@alnoor.com")), auth.resetRequests)
        assertEquals(
            listOf(OtpVerificationRoute(token = "otp-token", type = 2, destination = "owner@alnoor.com", sentToMobile = false)),
            opened,
        )
        assertFalse(viewModel.state.value.isSubmitting)
    }

    @Test
    fun `a mobile request sends the number with its calling code and shows it on the code step`() = runTest {
        val opened = openedSteps()
        auth.resetRequestAnswer = { PasswordResetChallenge(token = "otp-token", verifyType = 1, type = 1) }
        viewModel.identifierField.type("55512345")

        viewModel.submit()

        assertEquals(listOf<SignInIdentifier>(SignInIdentifier.Mobile("965", "55512345")), auth.resetRequests)
        assertEquals(
            listOf(OtpVerificationRoute(token = "otp-token", type = 1, destination = "+965 55512345", sentToMobile = true)),
            opened,
        )
    }

    @Test
    fun `a response without a type falls back to the type that was requested`() = runTest {
        val opened = openedSteps()
        auth.resetRequestAnswer = { PasswordResetChallenge(token = "otp-token") }
        viewModel.identifierField.type("55512345")

        viewModel.submit()

        assertEquals(1, opened.single().type)
    }

    @Test
    fun `an unknown account and too many requests show the server's words and open nothing`() = runTest {
        val opened = openedSteps()
        val shown = record(messenger)
        viewModel.identifierField.type("nobody@alnoor.com")

        auth.resetRequestAnswer = { throw httpFailure(400, "Email is invalid") }
        viewModel.submit()
        auth.resetRequestAnswer = { throw httpFailure(429, "Too many requests. Try again later.") }
        viewModel.submit()

        assertEquals(
            listOf(
                AppMessage(uiText("Email is invalid"), MessageKind.ERROR),
                AppMessage(uiText("Too many requests. Try again later."), MessageKind.ERROR),
            ),
            shown,
        )
        assertEquals(emptyList<OtpVerificationRoute>(), opened)
        assertTrue(viewModel.state.value.canSubmit)
    }

    @Test
    fun `an expired company package reads as an inactive account`() = runTest {
        val shown = record(messenger)
        auth.resetRequestAnswer = { throw httpFailure(403, "Package expired") }
        viewModel.identifierField.type("owner@alnoor.com")

        viewModel.submit()

        assertEquals(
            uiText(R.string.your_account_is_currently_inactive_please_contact_support_to_reactivate),
            shown.single().text,
        )
    }

    @Test
    fun `Continue on an empty field says what it needs and requests nothing`() = runTest {
        val opened = openedSteps()

        viewModel.showAllErrors()

        assertEquals(R.string.error_email_mobile_required, viewModel.state.value.identifier.error)
        assertEquals(emptyList<SignInIdentifier>(), auth.resetRequests)
        assertEquals(emptyList<OtpVerificationRoute>(), opened)
    }
}
