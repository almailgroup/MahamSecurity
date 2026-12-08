package solutions.maham.feature.settings

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.network.ApiException
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedAccountRepository

class ChangePasswordViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val accounts = ScriptedAccountRepository()
    private val messenger = AppMessenger()
    // Built on first use, once the rule has put the test dispatcher in place of the main one.
    private val viewModel by lazy { ChangePasswordViewModel(accounts, messenger) }

    private fun fill(current: String = "Old@1234", new: String = "Guard@123", confirmation: String = new) {
        viewModel.currentPasswordField.type(current)
        viewModel.newPasswordField.type(new)
        viewModel.confirmPasswordField.type(confirmation)
    }

    @Test
    fun `an untouched form shows no error and cannot be sent`() {
        assertEquals(ChangePasswordUiState(), viewModel.state.value)
    }

    @Test
    fun `the current password only has to be there`() {
        viewModel.currentPasswordField.type("x")
        assertNull(viewModel.state.value.currentPasswordError)

        viewModel.currentPasswordField.type("")
        assertEquals(R.string.error_password_required, viewModel.state.value.currentPasswordError)
    }

    @Test
    fun `the new password must follow the pattern and differ from the current one`() {
        viewModel.currentPasswordField.type("Guard@123")

        viewModel.newPasswordField.type("password")
        assertEquals(R.string.error_password_invalid_pattern, viewModel.state.value.newPasswordError)

        viewModel.newPasswordField.type("Guard@123")
        assertEquals(R.string.error_new_password_same_as_current, viewModel.state.value.newPasswordError)

        viewModel.newPasswordField.type("Guard@1234")
        assertNull(viewModel.state.value.newPasswordError)
    }

    @Test
    fun `the confirmation must be present and the same, also when the new password changes afterwards`() {
        viewModel.newPasswordField.type("Guard@123")

        viewModel.confirmPasswordField.type("Guard@12")
        assertEquals(R.string.error_confirm_password_not_match, viewModel.state.value.confirmPasswordError)

        viewModel.confirmPasswordField.type("")
        assertEquals(R.string.error_confirm_password_required, viewModel.state.value.confirmPasswordError)

        viewModel.confirmPasswordField.type("Guard@123")
        assertNull(viewModel.state.value.confirmPasswordError)

        viewModel.newPasswordField.type("Guard@1234")
        assertEquals(R.string.error_confirm_password_not_match, viewModel.state.value.confirmPasswordError)
    }

    @Test
    fun `the form can be sent only when all three fields are right`() {
        fill()
        assertTrue(viewModel.state.value.canSubmit)

        viewModel.currentPasswordField.type("")
        assertFalse(viewModel.state.value.canSubmit)

        fill(current = "Guard@123", new = "Guard@123")
        assertFalse("the same password again", viewModel.state.value.canSubmit)

        fill(confirmation = "Guard@12")
        assertFalse(viewModel.state.value.canSubmit)
    }

    @Test
    fun `Continue on an untouched form shows the message of all three fields`() {
        viewModel.showAllErrors()

        val state = viewModel.state.value
        assertEquals(R.string.error_password_required, state.currentPasswordError)
        assertEquals(R.string.error_password_required, state.newPasswordError)
        assertEquals(R.string.error_confirm_password_required, state.confirmPasswordError)
        assertFalse(state.canSubmit)
        assertEquals(emptyList<String>(), accounts.calls)
    }

    @Test
    fun `nothing is sent while the form is not right`() = runTest {
        fill(new = "weak")

        viewModel.submit()

        assertEquals(emptyList<String>(), accounts.calls)
    }

    @Test
    fun `all three passwords are sent, and success is announced`() = runTest {
        accounts.changePasswordAnswer = {}
        fill()

        viewModel.submit()

        assertEquals(listOf("changePassword(Old@1234, Guard@123, Guard@123)"), accounts.calls)
        assertTrue(viewModel.state.value.isDone)
        assertFalse(viewModel.state.value.isSubmitting)
        assertFalse("not a second time", viewModel.state.value.canSubmit)
    }

    @Test
    fun `while it is being sent the form waits`() = runTest {
        val gate = CompletableDeferred<Unit>()
        accounts.changePasswordAnswer = { gate.await() }
        fill()

        viewModel.submit()
        viewModel.submit()

        assertTrue(viewModel.state.value.isSubmitting)
        assertFalse(viewModel.state.value.canSubmit)
        assertEquals(1, accounts.calls.size)

        gate.complete(Unit)
        assertTrue(viewModel.state.value.isDone)
    }

    @Test
    fun `a wrong current password shows the server's words and the form can be sent again`() = runTest {
        val shown = record(messenger)
        accounts.changePasswordAnswer = { throw httpFailure(400, "Current password is incorrect.") }
        fill()

        viewModel.submit()

        assertFalse(viewModel.state.value.isDone)
        assertTrue(viewModel.state.value.canSubmit)
        assertEquals(listOf(AppMessage(uiText("Current password is incorrect."), MessageKind.ERROR)), shown)
    }

    @Test
    fun `a role without the permission, and no connection, are told in the usual words`() = runTest {
        val shown = record(messenger)
        fill()

        accounts.changePasswordAnswer = {
            throw httpFailure(406, "You do not have the required permissions to access this module.")
        }
        viewModel.submit()
        accounts.changePasswordAnswer = { throw ApiException.NoConnection() }
        viewModel.submit()

        assertEquals(
            listOf(
                AppMessage(uiText("You do not have the required permissions to access this module."), MessageKind.ERROR),
                AppMessage(uiText(R.string.internet_error_description), MessageKind.ERROR),
            ),
            shown,
        )
    }
}
