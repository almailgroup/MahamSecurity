package solutions.maham.core.push

import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import solutions.maham.core.network.ApiException
import solutions.maham.core.repository.NotificationRepository
import solutions.maham.core.session.DeviceIdentity
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.TokenStore
import solutions.maham.core.session.user
import solutions.maham.core.storage.PreferenceKeys
import solutions.maham.core.storage.PreferenceStore

/**
 * Keeps the server's copy of this phone's push token current while somebody is signed in.
 *
 * The sign-in request carries the token of that moment and the sign-out removes it, as in the
 * Flutter app. When the push service replaces the token in between, the Flutter app does
 * nothing and the phone gets no notifications until the next sign-in; here the new token is
 * sent with `POST notification/push-token`. A token that could not be sent is kept and sent
 * again when the session is next restored or the socket next connects, which is when the
 * server is reachable again. The sign-out clears it with the rest of the session's preferences.
 *
 * @param reconnections a signal each time the socket has connected.
 */
class PushTokenRegistration(
    private val sessionManager: SessionManager,
    private val tokens: TokenStore,
    private val device: DeviceIdentity,
    private val notifications: NotificationRepository,
    private val store: PreferenceStore,
    private val reconnections: Flow<Unit>,
) {
    private val sending = Mutex()

    /**
     * The push service has issued [token]. While nobody is signed in it is not sent: the next
     * sign-in fetches the token of that moment anyway.
     */
    suspend fun onTokenChanged(token: String) {
        if (token.isBlank()) return
        when (sessionManager.state.value) {
            SessionState.Launching, is SessionState.SignedIn -> Unit
            SessionState.SignedOut, is SessionState.TwoFactorPending -> return
        }
        store.putString(PreferenceKeys.PENDING_PUSH_TOKEN, token)
        sendPending()
    }

    /** Call once at app start; it runs for the life of the process. */
    suspend fun run(): Nothing = coroutineScope {
        launch { reconnections.collect { sendPending() } }
        sessionManager.state
            .map { it.user?.id }
            .distinctUntilChanged()
            .collect { userId -> if (userId != null) sendPending() }
        error("The session state never completes")
    }

    private suspend fun sendPending() = sending.withLock {
        val token = store.string(PreferenceKeys.PENDING_PUSH_TOKEN) ?: return@withLock
        // The tokens go first at a sign-out; a token issued after that belongs to nobody.
        if (sessionManager.state.value !is SessionState.SignedIn || tokens.read() == null) return@withLock
        try {
            notifications.registerPushToken(token, device.deviceId())
        } catch (cancellation: CancellationException) {
            throw cancellation
        } catch (_: ApiException) {
            return@withLock
        }
        // A newer token may have arrived while this one was on its way.
        if (store.string(PreferenceKeys.PENDING_PUSH_TOKEN) == token) {
            store.putString(PreferenceKeys.PENDING_PUSH_TOKEN, null)
        }
    }
}
