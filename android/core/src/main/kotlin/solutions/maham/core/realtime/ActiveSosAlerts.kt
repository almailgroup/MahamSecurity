package solutions.maham.core.realtime

import kotlin.time.Clock
import kotlin.time.Duration.Companion.minutes
import kotlin.time.Instant
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import solutions.maham.core.model.SosAlert
import solutions.maham.core.network.ApiJson
import solutions.maham.core.session.SessionEndListener

/**
 * The SOS alerts that are still fresh, newest first. They arrive over the socket, one
 * [SocketEvents.SOS_ALERT] per alert, and leave the list ten minutes after they were raised.
 *
 * After [requestActiveAlerts] the server sends the fresh alerts again. The first one to arrive
 * replaces the list, the rest add to it. When there is none the server stays silent, so the
 * list is not emptied by asking; old entries drop out through [removeExpired].
 */
class ActiveSosAlerts(
    private val socket: SocketClient,
    private val now: () -> Instant = { Clock.System.now() },
    private val json: Json = ApiJson,
) : SessionEndListener {

    private val current = MutableStateFlow<List<SosAlert>>(emptyList())

    val alerts: StateFlow<List<SosAlert>> = current.asStateFlow()

    @Volatile
    private var awaitingSnapshot = false

    /** Asks the server for the fresh alerts. Call when the socket connects and on a manual refresh. */
    fun requestActiveAlerts() {
        awaitingSnapshot = true
        if (socket.isConnected) socket.send(SocketEvents.GET_ACTIVE_SOS_ALERTS)
    }

    /** Takes the payload of a [SocketEvents.SOS_ALERT] or [SocketEvents.GET_ACTIVE_SOS_ALERTS] event. */
    fun onMessage(payload: JsonElement?) {
        if (payload.isRemoval()) {
            val named = (payload as JsonObject)["data"]?.takeUnless { it is JsonNull } ?: payload
            val removed = parse(named).mapTo(HashSet()) { it.id }
            if (removed.isNotEmpty()) current.update { alerts -> alerts.filterNot { it.id in removed } }
            return
        }

        val incoming = parse(payload)
        val replaces = awaitingSnapshot
        if (incoming.isEmpty()) {
            if (replaces) {
                awaitingSnapshot = false
                current.value = emptyList()
            }
            return
        }
        awaitingSnapshot = false
        current.update { alerts ->
            val merged = if (replaces) incoming else (alerts.associateBy { it.id } + incoming.associateBy { it.id }).values
            merged.filterNot(::isExpired).sortedWith(NEWEST_FIRST)
        }
    }

    /** Drops the alerts that have turned ten minutes old. Called every half minute. */
    fun removeExpired() {
        current.update { alerts -> if (alerts.any(::isExpired)) alerts.filterNot(::isExpired) else alerts }
    }

    override suspend fun onSessionEnded() {
        awaitingSnapshot = false
        current.value = emptyList()
    }

    private fun isExpired(alert: SosAlert): Boolean {
        val raisedAt = alert.raisedAt ?: return false
        return now() - raisedAt >= LIFETIME
    }

    private fun JsonElement?.isRemoval(): Boolean {
        val type = ((this as? JsonObject)?.get("type") as? JsonPrimitive)?.content?.lowercase()
        return type in REMOVAL_TYPES
    }

    /** One alert, a list of alerts, or either of them wrapped under one of the [WRAPPERS]. */
    private fun parse(data: JsonElement?): List<SosAlert> = when (data) {
        is JsonArray -> data.mapNotNull { (it as? JsonObject)?.let(::decode) }
        is JsonObject -> {
            WRAPPERS.firstNotNullOfOrNull { key ->
                data[key]?.takeIf { it is JsonArray || it is JsonObject }?.let(::parse)?.takeIf { it.isNotEmpty() }
            } ?: listOfNotNull(decode(data))
        }
        else -> emptyList()
    }

    // An entry without an id cannot be told apart from the next one, nor opened.
    private fun decode(source: JsonObject): SosAlert? = try {
        json.decodeFromJsonElement(SosAlert.serializer(), source).takeUnless { it.id.isNullOrBlank() }
    } catch (_: SerializationException) {
        null
    }

    companion object {
        val LIFETIME = 10.minutes

        private val WRAPPERS = listOf("data", "alerts", "activeAlerts", "result")
        private val REMOVAL_TYPES = setOf("remove", "removed", "delete", "deleted")

        // Alerts without a time go last.
        private val NEWEST_FIRST = compareByDescending<SosAlert> { it.raisedAt != null }.thenByDescending { it.raisedAt }
    }
}
