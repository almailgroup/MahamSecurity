package solutions.maham.core.realtime

import kotlin.coroutines.cancellation.CancellationException
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.model.NotificationType
import solutions.maham.core.model.lenientInt
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState

/**
 * Keeps the socket open for as long as somebody is signed in and hands its events to whoever
 * they concern: the unread count, the SOS alerts, the waiting counts of the menus, the role's
 * permissions and the forced logout.
 */
class RealtimeSession(
    private val socket: SocketClient,
    private val sessionManager: SessionManager,
    private val pendingCounts: PendingCounts,
    private val unread: UnreadNotifications,
    private val sosAlerts: ActiveSosAlerts,
) {
    /** Call once at app start; it runs for the life of the process. */
    suspend fun run(): Nothing = coroutineScope {
        // Undispatched, so that both are listening before the first connect can deliver anything.
        launch(start = CoroutineStart.UNDISPATCHED) { socket.messages.collect { handle(it) } }
        launch(start = CoroutineStart.UNDISPATCHED) { socket.connections.collect { sosAlerts.requestActiveAlerts() } }
        launch {
            while (true) {
                delay(EXPIRY_CHECK)
                sosAlerts.removeExpired()
            }
        }
        sessionManager.state
            .map { it is SessionState.SignedIn }
            .distinctUntilChanged()
            .collect { signedIn -> if (signedIn) socket.connect() else socket.disconnect() }
        error("The session state never completes")
    }

    /** Opens the socket again if it was lost while the app was in the background. */
    fun ensureConnected() {
        if (sessionManager.state.value is SessionState.SignedIn) socket.connect()
    }

    private fun CoroutineScope.handle(message: SocketMessage) {
        val payload = message.payload
        when (message.event) {
            SocketEvents.NOTIFICATION_COUNT -> payload.member("count")?.lenientInt()?.let(unread::report)
            SocketEvents.SOS_ALERT, SocketEvents.GET_ACTIVE_SOS_ALERTS -> sosAlerts.onMessage(payload)
            SocketEvents.NOTIFICATION -> if (payload.announcesPendingWork()) launch { pendingCounts.refresh() }
            SocketEvents.ROLE_UPDATED -> launch { refreshPermissions() }
            SocketEvents.FORCE_LOGOUT -> if (payload != null && payload !is JsonNull) launch { sessionManager.forceSignOut() }
        }
    }

    /** `{ "type": "new", "data": { "notificationType": n } }`, the type sometimes one level further down. */
    private fun JsonElement?.announcesPendingWork(): Boolean {
        if ((member("type") as? JsonPrimitive)?.content != "new") return false
        val data = member("data")
        val type = (data.member("notificationType") ?: data.member("data").member("notificationType"))?.lenientInt()
        return NotificationType.fromValue(type)?.refreshesPendingCounts == true
    }

    // Only a company role has permissions to fetch; the session manager returns at once for the rest.
    private suspend fun refreshPermissions() {
        try {
            sessionManager.refreshPermissions()
        } catch (cancellation: CancellationException) {
            throw cancellation
        } catch (_: Exception) {
            // The keys in place stay; the next profile refresh fetches them again.
        }
    }

    private fun JsonElement?.member(name: String): JsonElement? = (this as? JsonObject)?.get(name)

    private companion object {
        val EXPIRY_CHECK = 30.seconds
    }
}
