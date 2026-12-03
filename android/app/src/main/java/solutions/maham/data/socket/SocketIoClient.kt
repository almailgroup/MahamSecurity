package solutions.maham.data.socket

import io.socket.client.IO
import io.socket.client.Manager
import io.socket.client.Socket
import io.socket.engineio.client.transports.WebSocket
import java.net.URI
import java.util.concurrent.ConcurrentHashMap
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import solutions.maham.core.realtime.SocketClient
import solutions.maham.core.realtime.SocketEvents
import solutions.maham.core.realtime.SocketMessage

/**
 * The Socket.IO connection to the server, set up as the Flutter app sets it up: web socket
 * transport only, the access token in the `authorization` header without `Bearer`, and up to a
 * thousand reconnect attempts one second apart.
 *
 * @param url the socket server (`BuildConfig.SOCKET_URL`); with an empty one nothing connects.
 * @param accessToken the current access token, read from memory. It is asked again before
 *   every reconnect attempt, because the token is renewed while the app runs and the server
 *   refuses a handshake with the old one.
 */
class SocketIoClient(
    private val url: String,
    private val accessToken: () -> String?,
) : SocketClient {

    // The socket library calls back on its own threads, which cannot suspend.
    private val connectionSignals = MutableSharedFlow<Unit>(extraBufferCapacity = 8, onBufferOverflow = BufferOverflow.DROP_OLDEST)
    private val incoming = MutableSharedFlow<SocketMessage>(extraBufferCapacity = 64, onBufferOverflow = BufferOverflow.DROP_OLDEST)

    override val connections: SharedFlow<Unit> = connectionSignals.asSharedFlow()
    override val messages: SharedFlow<SocketMessage> = incoming.asSharedFlow()

    // The library keeps a reference to this map and reads it at every handshake.
    private val headers = ConcurrentHashMap<String, List<String>>()

    private val lock = Any()
    private var socket: Socket? = null

    override val isConnected: Boolean
        get() = synchronized(lock) { socket?.connected() == true }

    override fun connect() {
        synchronized(lock) {
            if (url.isBlank() || !useCurrentToken()) return
            val existing = socket
            if (existing != null) {
                // Returns at once while connected or while the library is reconnecting.
                existing.connect()
                return
            }
            val created = try {
                IO.socket(URI.create(url), options())
            } catch (_: IllegalArgumentException) {
                return
            }
            created.on(Socket.EVENT_CONNECT) { connectionSignals.tryEmit(Unit) }
            created.io().on(Manager.EVENT_RECONNECT_ATTEMPT) { useCurrentToken() }
            SocketEvents.INCOMING.forEach { event ->
                created.on(event) { arguments -> incoming.tryEmit(SocketMessage(event, arguments.firstOrNull().toJsonElement())) }
            }
            socket = created
            created.connect()
        }
    }

    override fun disconnect() {
        synchronized(lock) {
            socket?.run {
                off()
                io().off()
                disconnect()
            }
            socket = null
            headers.clear()
        }
    }

    override fun send(event: String) {
        synchronized(lock) { socket?.takeIf { it.connected() } }?.emit(event)
    }

    override fun send(event: String, payload: JsonObject) {
        val connected = synchronized(lock) { socket?.takeIf { it.connected() } } ?: return
        val argument = try {
            JSONObject(payload.toString())
        } catch (_: JSONException) {
            return
        }
        connected.emit(event, argument)
    }

    private fun options(): IO.Options = IO.Options().apply {
        transports = arrayOf(WebSocket.NAME)
        forceNew = true
        reconnection = true
        reconnectionAttempts = RECONNECT_ATTEMPTS
        reconnectionDelay = RECONNECT_DELAY_MS
        timeout = CONNECT_TIMEOUT_MS
        extraHeaders = headers
    }

    /** False when nobody is signed in, in which case there is nothing to connect as. */
    private fun useCurrentToken(): Boolean {
        val token = accessToken()?.takeIf { it.isNotEmpty() } ?: return false
        headers[AUTHORIZATION] = listOf(token)
        return true
    }

    private companion object {
        const val AUTHORIZATION = "authorization"
        const val RECONNECT_ATTEMPTS = 1000
        const val RECONNECT_DELAY_MS = 1000L
        const val CONNECT_TIMEOUT_MS = 60_000L
    }
}

/** An event argument as the socket library hands it over, in the JSON model the app reads. */
internal fun Any?.toJsonElement(): JsonElement? = when (this) {
    null -> null
    is JSONObject, is JSONArray -> try {
        Json.parseToJsonElement(toString())
    } catch (_: SerializationException) {
        null
    }
    is String -> JsonPrimitive(this)
    is Number -> JsonPrimitive(this)
    is Boolean -> JsonPrimitive(this)
    // What is left is the library's marker for a JSON null.
    else -> JsonNull
}
