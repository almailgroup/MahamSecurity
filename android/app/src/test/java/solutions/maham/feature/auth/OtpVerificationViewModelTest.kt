package solutions.maham.feature.auth

import androidx.lifecycle.SavedStateHandle
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.model.OtpPurpose
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.ScriptedAuthRepository.VerifyCall
import solutions.maham.navigation.MainDispatcherRule

@OptIn(ExperimentalCoroutinesApi::class)
class OtpVerificationViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val route = OtpVerificationRoute(token = "token-1", type = 2, destination = "owner@alnoor.com", sentToMobile = false)
    private val auth = ScriptedAuthRepository()
    private val messenger = AppMessenger()

    private fun viewModel(savedState: SavedStateHandle = SavedStateHandle()) =
        OtpVerificationViewModel(route, savedState, auth, messenger)

    @Test
    fun `the screen says where the code went`() = runTest {
        val state = viewModel().state.value

        assertEquals("owner@alnoor.com", state.destination)
        assertFalse(state.sentToMobile)
        assertNull(state.verified)
    }

    @Test
    fun `the code can be sent again after sixty seconds, not before`() = runTest {
        val viewModel = viewModel()
        assertEquals(60, viewModel.state.value.secondsUntilResend)
        assertFalse(viewModel.state.value.canResend)

        advanceTimeBy(1_000)
        runCurrent()
        assertEquals(59, viewModel.state.value.secondsUntilResend)

        viewModel.resend()
        assertEquals(emptyList<Pair<String, Int>>(), auth.resendCalls)

        advanceTimeBy(59_000)
        runCurrent()
        assertEquals(0, viewModel.state.value.secondsUntilResend)
        assertTrue(viewModel.state.value.canResend)

        advanceTimeBy(10_000)
        runCurrent()
        assertEquals(0, viewModel.state.value.secondsUntilResend)
    }

    @Test
    fun `the code is four digits`() = runTest {
        val viewModel = viewModel()
        assertFalse(viewModel.state.value.canSubmit)

        viewModel.codeField.type("123")
        assertFalse(viewModel.state.value.canSubmit)

        viewModel.codeField.type("1234")
        assertTrue(viewModel.state.value.canSubmit)
    }

    @Test
    fun `Continue before the code is complete says what it needs, and only after the tap`() = runTest {
        val viewModel = viewModel()
        viewModel.codeField.type("12")
        assertNull(viewModel.state.value.codeError)

        viewModel.showAllErrors()
        assertEquals(R.string.error_otp_code_invalid, viewModel.state.value.codeError)

        viewModel.codeField.type("")
        assertEquals(R.string.error_otp_code_required, viewModel.state.value.codeError)

        viewModel.codeField.type("1234")
        assertNull(viewModel.state.value.codeError)
        assertEquals(emptyList<VerifyCall>(), auth.verifyCalls)
    }

    @Test
    fun `continue checks the code for a password reset and offers the next step`() = runTest {
        val viewModel = viewModel()
        auth.verifyAnswer = { "verified-token" }
        viewModel.codeField.type("1234")

        viewModel.submit()

        assertEquals(listOf(VerifyCall("1234", "token-1", OtpPurpose.FORGOT_PASSWORD, type = 2)), auth.verifyCalls)
        assertEquals(ResetPasswordRoute(token = "verified-token", type = 2), viewModel.state.value.verified)
        assertFalse(viewModel.state.value.canSubmit)
        assertFalse(viewModel.state.value.canResend)
    }

    @Test
    fun `a wrong or expired code shows the server's words and can be tried again`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)
        auth.verifyAnswer = { throw httpFailure(422, "OTP verification failed") }
        viewModel.codeField.type("9999")

        viewModel.submit()

        assertEquals(listOf(AppMessage(uiText("OTP verification failed"), MessageKind.ERROR)), shown)
        assertNull(viewModel.state.value.verified)
        assertTrue(viewModel.state.value.canSubmit)
    }

    @Test
    fun `resending starts the wait over, says so, and the next check uses the new token`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)
        auth.resendAnswer = { "token-2" }
        auth.verifyAnswer = { "verified-token" }
        advanceTimeBy(60_000)
        runCurrent()

        viewModel.resend()

        assertEquals(listOf("token-1" to 2), auth.resendCalls)
        assertEquals(60, viewModel.state.value.secondsUntilResend)
        assertEquals(listOf(AppMessage(uiText(R.string.successfully_resent_code), MessageKind.SUCCESS)), shown)

        viewModel.codeField.type("4321")
        viewModel.submit()

        assertEquals("token-2", auth.verifyCalls.single().token)
    }

    @Test
    fun `a resend the server refuses shows why, without a success message, and the wait still starts over`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)
        auth.resendAnswer = { throw httpFailure(429, "Too many requests. Try again later.") }
        auth.verifyAnswer = { "verified-token" }
        advanceTimeBy(60_000)
        runCurrent()

        viewModel.resend()

        assertEquals(listOf(AppMessage(uiText("Too many requests. Try again later."), MessageKind.ERROR)), shown)
        assertEquals(60, viewModel.state.value.secondsUntilResend)
        assertFalse(viewModel.state.value.isResending)

        viewModel.codeField.type("1234")
        viewModel.submit()
        assertEquals("token-1", auth.verifyCalls.single().token)
    }

    @Test
    fun `the token of a resend survives the screen being rebuilt from saved state`() = runTest {
        val savedState = SavedStateHandle()
        val first = viewModel(savedState)
        auth.resendAnswer = { "token-2" }
        advanceTimeBy(60_000)
        runCurrent()
        first.resend()

        val restored = viewModel(savedState)
        auth.verifyAnswer = { "verified-token" }
        restored.codeField.type("1234")
        restored.submit()

        assertEquals("token-2", auth.verifyCalls.single().token)
    }
}
