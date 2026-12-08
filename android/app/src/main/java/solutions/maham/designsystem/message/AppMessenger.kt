package solutions.maham.designsystem.message

import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.receiveAsFlow
import solutions.maham.designsystem.text.UiText
import solutions.maham.designsystem.text.toMessage

enum class MessageKind { INFO, SUCCESS, ERROR }

/**
 * A button on a message, such as "Open" on "File downloaded successfully". [perform] runs when
 * the user taps it while the message is on screen.
 */
class MessageAction(val label: UiText, val perform: () -> Unit)

data class AppMessage(val text: UiText, val kind: MessageKind = MessageKind.INFO, val action: MessageAction? = null)

/**
 * The one way to tell the user something in passing: "Saved", "No Internet Connection".
 *
 * Inject it into a ViewModel and call [show], [showSuccess] or [showError]. The message appears
 * in a banner at the top of whatever screen is in front, under its top bar, also when the
 * screen that caused it has already been left. Messages wait in line and are shown one after
 * another.
 */
@Singleton
class AppMessenger @Inject constructor() {

    private val queue = Channel<AppMessage>(Channel.BUFFERED)

    /** Collected by the root of the UI and by nothing else: each message is delivered once. */
    val messages: Flow<AppMessage> = queue.receiveAsFlow()

    fun show(text: UiText, kind: MessageKind = MessageKind.INFO, action: MessageAction? = null) {
        queue.trySend(AppMessage(text, kind, action))
    }

    fun showSuccess(text: UiText, action: MessageAction? = null) = show(text, MessageKind.SUCCESS, action)

    /** Shows the failure in the app's usual words. Shows nothing when the session has ended. */
    fun showError(error: Throwable) {
        error.toMessage()?.let { show(it, MessageKind.ERROR) }
    }
}
