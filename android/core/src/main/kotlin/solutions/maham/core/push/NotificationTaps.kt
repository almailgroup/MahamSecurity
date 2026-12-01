package solutions.maham.core.push

import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import solutions.maham.core.network.ApiException
import solutions.maham.core.notification.NotificationDestination
import solutions.maham.core.repository.NotificationRepository
import solutions.maham.core.session.SessionEndListener
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user

/**
 * Taps on notifications in the system tray, on their way to the screen they lead to. The
 * activity posts each tap, whatever state the app was in; the signed-in shell takes them with
 * [deliver]. A tap that started the app therefore waits until the stored session is restored.
 *
 * @param session the session as it is now. A function, because the session manager is built
 *   with this holder among its end listeners.
 */
class NotificationTaps(
    private val session: () -> SessionState,
    private val notifications: NotificationRepository,
) : SessionEndListener {

    private val pending = MutableStateFlow<PushPayload?>(null)

    /**
     * A tap on a notification. It is dropped while nobody is signed in: signing in leads to
     * Home, as in the Flutter app. A newer tap replaces one that is still waiting.
     */
    fun post(tap: PushPayload) {
        when (session()) {
            SessionState.Launching, is SessionState.SignedIn -> pending.value = tap
            SessionState.SignedOut, is SessionState.TwoFactorPending -> Unit
        }
    }

    /**
     * Hands the destination of each tap to [open], once, for the user signed in at that moment,
     * and marks the notification as read without waiting for the answer. A tap on a
     * notification meant for another account, which a shared phone can still have in its tray,
     * opens nothing. Runs until cancelled.
     */
    suspend fun deliver(open: (NotificationDestination) -> Unit): Nothing = coroutineScope {
        pending.collect { tap ->
            if (tap == null || !pending.compareAndSet(tap, null)) return@collect
            val user = session().user ?: return@collect
            if (tap.recipientId.let { it != null && it != user.id }) return@collect
            open(NotificationDestination.ofPush(tap, user.accountType))
            tap.notificationId?.let { id -> launch { markRead(id) } }
        }
        error("A state flow never completes")
    }

    private suspend fun markRead(notificationId: String) {
        try {
            notifications.markRead(notificationId)
        } catch (cancellation: CancellationException) {
            throw cancellation
        } catch (_: ApiException) {
            // It stays unread in the list, where the user can open it again.
        }
    }

    /** A tap must not outlive the session it was meant for. */
    override suspend fun onSessionEnded() {
        pending.value = null
    }
}
