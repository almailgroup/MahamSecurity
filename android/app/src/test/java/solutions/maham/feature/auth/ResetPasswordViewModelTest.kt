package solutions.maham.feature.auth

import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.ScriptedAuthRepository.ResetCall
import solutions.maham.navigation.MainDispatcherRule

class ResetPasswordViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val auth = ScriptedAuthRepository()
    private val messenger = AppMessenger()
    // Built on first use, once the rule has put the test dispatcher in place of the main one.
    private val viewModel by lazy {
        ResetPasswordViewModel(ResetPasswordRoute(token = "verified-token", type = 1), auth, messenger)
    }

    @Test
    fun `an untouched form shows no error and cannot be sent`() {
        val state = viewModel.state.value

        assertNull(state.passwordError)
        assertNull(state.confirmPasswordError)
        assertFalse(state.canSubmit)
        assertFalse(state.isDone)
    }

    @Test
    fun `the new password must follow the pattern`() {
        viewModel.passwordField.type("password")
        assertEquals(R.string.error_password_invalid_pattern, viewModel.state.value.passwordError)

        viewModel.passwordField.type("")
        assertEquals(R.string.error_password_required, viewModel.state.value.passwordError)

        viewModel.passwordField.type("Guard@123")
        assertNull(viewModel.state.value.passwordError)
        // The confirmation is still empty, and says nothing until it is edited.
        assertNull(viewModel.state.value.confirmPasswordError)
        assertFalse(viewModel.state.value.canSubmit)
    }

    @Test
    fun `the confirmation must be present and the same, also when the password changes afterwards`() {
        viewModel.passwordField.type("Guard@123")

        viewModel.confirmPasswordField.type("Guard@12")
        assertEquals(R.string.error_confirm_password_not_match, viewModel.state.value.confirmPasswordError)
        assertFalse(viewModel.state.value.canSubmit)

        viewModel.confirmPasswordField.type("")
        assertEquals(R.string.error_confirm_password_required, viewModel.state.value.confirmPasswordError)

        viewModel.confirmPasswordField.type("Guard@123")
        assertNull(viewModel.state.value.confirmPasswordError)
        assertTrue(viewModel.state.value.canSubmit)

        viewModel.passwordField.type("Guard@1234")
        assertEquals(R.string.error_confirm_password_not_match, viewModel.state.value.confirmPasswordError)
        assertFalse(viewModel.state.value.canSubmit)
    }

    @Test
    fun `continue sends both values with the verified token and reports success`() = runTest {
        auth.resetAnswer = {}
        viewModel.passwordField.type("Guard@123")
        viewModel.confirmPasswordField.type("Guard@123")

        viewModel.submit()

        assertEquals(listOf(ResetCall("verified-token", 1, "Guard@123", "Guard@123")), auth.resetCalls)
        assertTrue(viewModel.state.value.isDone)
        assertFalse(viewModel.state.value.canSubmit)
    }

    @Test
    fun `reusing the current password shows the server's words and the form stays`() = runTest {
        val shown = record(messenger)
        auth.resetAnswer = { throw httpFailure(409, "New password must differ from the old one") }
        viewModel.passwordField.type("Guard@123")
        viewModel.confirmPasswordField.type("Guard@123")

        viewModel.submit()

        assertEquals(listOf(AppMessage(uiText("New password must differ from the old one"), MessageKind.ERROR)), shown)
        assertFalse(viewModel.state.value.isDone)
        assertTrue(viewModel.state.value.canSubmit)
    }

    @Test
    fun `Continue on an untouched form shows both fields' messages`() {
        viewModel.showAllErrors()

        assertEquals(R.string.error_password_required, viewModel.state.value.passwordError)
        assertEquals(R.string.error_confirm_password_required, viewModel.state.value.confirmPasswordError)
        assertFalse(viewModel.state.value.canSubmit)
        assertEquals(emptyList<ResetCall>(), auth.resetCalls)
    }

    @Test
    fun `a form that is not valid sends nothing`() = runTest {
        viewModel.passwordField.type("Guard@123")
        viewModel.confirmPasswordField.type("Guard@124")

        viewModel.submit()

        assertEquals(emptyList<ResetCall>(), auth.resetCalls)
    }
}
