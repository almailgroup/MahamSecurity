package solutions.maham.core.realtime

import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject

/** A socket that connects at once and delivers what the test hands it. */
internal class FakeSocketClient : SocketClient {
    override var isConnected = false
        private set

    override val connections = MutableSharedFlow<Unit>(extraBufferCapacity = 16)
    override val messages = MutableSharedFlow<SocketMessage>(extraBufferCapacity = 16)

    val sent = mutableListOf<String>()
    var connectCalls = 0
        private set
    var disconnectCalls = 0
        private set

    override fun connect() {
        connectCalls++
        if (isConnected) return
        isConnected = true
        connections.tryEmit(Unit)
    }

    override fun disconnect() {
        disconnectCalls++
        isConnected = false
    }

    override fun send(event: String) {
        if (isConnected) sent += event
    }

    /** What was sent with a payload, in order, while connected. */
    val sentWithPayload = mutableListOf<Pair<String, JsonObject>>()

    override fun send(event: String, payload: JsonObject) {
        if (isConnected) sentWithPayload += event to payload
    }

    /** The server sends [event] with the JSON [payload]. */
    fun receive(event: String, payload: String? = null) {
        messages.tryEmit(SocketMessage(event, payload?.let(::json)))
    }
}

internal fun json(text: String): JsonElement = Json.parseToJsonElement(text)
