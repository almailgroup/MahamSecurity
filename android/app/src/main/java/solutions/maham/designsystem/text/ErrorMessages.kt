package solutions.maham.designsystem.text

import solutions.maham.R
import solutions.maham.core.network.ApiException

/** A failure as a full-screen error state shows it. */
data class ErrorText(val title: UiText, val message: UiText)

/**
 * The one-line text for a failed action, as the Flutter app words it: the server's own message
 * when it sent one, a fixed text for no connection, a timeout and a server fault.
 *
 * Null means "show nothing": the session has ended and the app is already on its way to the
 * sign-in screen.
 */
fun Throwable.toMessage(): UiText? = when (this) {
    is ApiException.SessionEnded -> null
    is ApiException.NoConnection -> uiText(R.string.internet_error_description)
    is ApiException.Timeout -> uiText(R.string.timeout_error_message)
    is ApiException.Http -> serverText() ?: uiText(R.string.unknown_error_title)
    else -> uiText(R.string.unknown_error_title)
}

/** The title and text for a screen that could not load. */
fun Throwable.toErrorText(): ErrorText = when (this) {
    is ApiException.NoConnection ->
        ErrorText(uiText(R.string.internet_error_title), uiText(R.string.internet_error_description))
    is ApiException.Timeout ->
        ErrorText(uiText(R.string.unknown_error_title), uiText(R.string.timeout_error_message))
    is ApiException.Http -> when {
        isServerFault -> ErrorText(uiText(R.string.server_error_title), uiText(R.string.server_error_description))
        else -> ErrorText(
            uiText(R.string.unknown_error_title),
            serverText() ?: uiText(R.string.unknown_error_description),
        )
    }
    else -> ErrorText(uiText(R.string.unknown_error_title), uiText(R.string.unknown_error_description))
}

private val ApiException.Http.isServerFault: Boolean
    get() = status in 500..599

/** Validation messages first, one per line when there are several; then the server's message. */
private fun ApiException.Http.serverText(): UiText? {
    if (isServerFault) return uiText(R.string.server_error_description)
    val fields = fieldErrors.values.map(String::trim).filter(String::isNotEmpty)
    return when {
        fields.size == 1 -> uiText(fields.single())
        fields.size > 1 -> uiText(fields.joinToString("\n") { "• $it" })
        !serverMessage.isNullOrBlank() -> uiText(serverMessage.orEmpty())
        else -> null
    }
}
