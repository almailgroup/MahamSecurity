package solutions.maham.designsystem

import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.take
import kotlinx.coroutines.flow.toList
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.network.ApiException
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.ErrorText
import solutions.maham.designsystem.text.UiText
import solutions.maham.designsystem.text.toErrorText
import solutions.maham.designsystem.text.toMessage
import solutions.maham.designsystem.text.uiText

class MessagesTest {

    private fun http(status: Int, message: String? = null, fields: Map<String, String> = emptyMap()) =
        ApiException.Http(status, message, fields)

    @Test
    fun `the server's own message is shown as it is`() {
        assertEquals(uiText("Invalid credentials"), http(400, "Invalid credentials").toMessage())
    }

    @Test
    fun `a single validation message is shown alone and several as a list`() {
        assertEquals(uiText("Email is required"), http(422, "ignored", mapOf("email" to " Email is required ")).toMessage())
        assertEquals(
            uiText("• Email is required\n• Password is required"),
            http(422, null, linkedMapOf("email" to "Email is required", "password" to "Password is required", "x" to " "))
                .toMessage(),
        )
    }

    @Test
    fun `a failure without a message gets the general text`() {
        assertEquals(uiText(R.string.unknown_error_title), http(404).toMessage())
        assertEquals(uiText(R.string.unknown_error_title), http(400, "  ").toMessage())
        assertEquals(uiText(R.string.unknown_error_title), ApiException.InvalidResponse().toMessage())
        assertEquals(uiText(R.string.unknown_error_title), IllegalStateException("internal detail").toMessage())
    }

    @Test
    fun `a server fault never shows the server's text`() {
        assertEquals(uiText(R.string.server_error_description), http(500, "stack trace").toMessage())
        assertEquals(uiText(R.string.server_error_description), http(503).toMessage())
    }

    @Test
    fun `no connection and a timeout have their own texts`() {
        assertEquals(uiText(R.string.internet_error_description), ApiException.NoConnection().toMessage())
        assertEquals(uiText(R.string.timeout_error_message), ApiException.Timeout().toMessage())
    }

    @Test
    fun `the end of the session is not a message`() {
        assertNull(ApiException.SessionEnded().toMessage())
    }

    @Test
    fun `a screen that cannot load gets a title and a text`() {
        assertEquals(
            ErrorText(uiText(R.string.internet_error_title), uiText(R.string.internet_error_description)),
            ApiException.NoConnection().toErrorText(),
        )
        assertEquals(
            ErrorText(uiText(R.string.server_error_title), uiText(R.string.server_error_description)),
            http(502).toErrorText(),
        )
        assertEquals(
            ErrorText(uiText(R.string.unknown_error_title), uiText(R.string.timeout_error_message)),
            ApiException.Timeout().toErrorText(),
        )
        assertEquals(
            ErrorText(uiText(R.string.unknown_error_title), uiText("Site not found")),
            http(404, "Site not found").toErrorText(),
        )
        assertEquals(
            ErrorText(uiText(R.string.unknown_error_title), uiText(R.string.unknown_error_description)),
            http(404).toErrorText(),
        )
        assertEquals(
            ErrorText(uiText(R.string.unknown_error_title), uiText(R.string.unknown_error_description)),
            ApiException.InvalidResponse().toErrorText(),
        )
    }

    @Test
    fun `text built from a resource keeps its arguments`() {
        assertEquals(UiText.Resource(R.string.update_available_title, listOf("2.1")), uiText(R.string.update_available_title, "2.1"))
    }

    @Test
    fun `messages are delivered in order, each one once`() = runTest {
        val messenger = AppMessenger()

        messenger.show(uiText("first"))
        messenger.showSuccess(uiText("second"))
        messenger.showError(ApiException.Timeout())

        assertEquals(
            listOf(
                AppMessage(uiText("first"), MessageKind.INFO),
                AppMessage(uiText("second"), MessageKind.SUCCESS),
                AppMessage(uiText(R.string.timeout_error_message), MessageKind.ERROR),
            ),
            messenger.messages.take(3).toList(),
        )
    }

    @Test
    fun `the end of the session is not announced`() = runTest {
        val messenger = AppMessenger()

        messenger.showError(ApiException.SessionEnded())
        messenger.show(uiText("next"))

        assertEquals(AppMessage(uiText("next")), messenger.messages.first())
    }
}
