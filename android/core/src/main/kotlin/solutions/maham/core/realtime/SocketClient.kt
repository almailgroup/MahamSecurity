package solutions.maham.core.realtime

import kotlinx.coroutines.flow.SharedFlow
import kotlinx.serialization.json.JsonElement

/** @property payload the first argument of the event, or null when it came without one. */
data class SocketMessage(val event: String, val payload: JsonElement?)

/** The names of the socket events the app uses, as the server spells them. */
object SocketEvents {
    /** Server to app: the account was switched off or deleted; the payload carries the reason. */
    const val FORCE_LOGOUT = "forceLogout"

    /** Server to app: `{ "count": n }`, the unread notifications. Sent on connecting and on every change. */
    const val NOTIFICATION_COUNT = "notificationCount"

    /** Server to app: `{ "type": "new" | "read" | ..., "data": ... }`. */
    const val NOTIFICATION = "notification"

    /** Server to app: the permissions of the user's role have changed. */
    const val ROLE_UPDATED = "roleUpdated"

    /** App to server: send the alerts of the last ten minutes again, each as a [SOS_ALERT]. */
    const val GET_ACTIVE_SOS_ALERTS = "getActiveSosAlerts"

    /** Server to app: an SOS alert was raised, or removed. */
    const val SOS_ALERT = "sosAlert"

    /** Everything the app listens for. */
    val INCOMING = listOf(FORCE_LOGOUT, NOTIFICATION_COUNT, NOTIFICATION, ROLE_UPDATED, GET_ACTIVE_SOS_ALERTS, SOS_ALERT)
}

/**
 * The live connection to the server. It reconnects by itself; [connections] tells when it is
 * up again, which is when requests that were lost have to be sent again.
 */
interface SocketClient {

    val isConnected: Boolean

    /** One signal per successful connect and reconnect. Not replayed. */
    val connections: SharedFlow<Unit>

    /** The events of [SocketEvents.INCOMING]. Not replayed. */
    val messages: SharedFlow<SocketMessage>

    /** Opens the connection for the signed-in user. Does nothing when it is open or opening. */
    fun connect()

    /** Closes the connection and stops reconnecting. */
    fun disconnect()

    /** Sends an event without a payload. Dropped while not connected. */
    fun send(event: String)
}
