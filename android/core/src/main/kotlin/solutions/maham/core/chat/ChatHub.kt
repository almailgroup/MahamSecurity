package solutions.maham.core.chat

import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import solutions.maham.core.model.lenientInt
import solutions.maham.core.realtime.ChatEvents
import solutions.maham.core.realtime.SocketClient
import solutions.maham.core.realtime.SocketMessage
import solutions.maham.core.session.SessionEndListener

/**
 * The chat's share of the socket, for as long as the app runs: it hands the chat events to the
 * chat screen and keeps the number of unread chat messages for the profile menu, also while
 * the chat screen is closed (the Flutter `ChatSocketBus`).
 *
 * The inbox is asked for again whenever something may have changed it, and each answer carries
 * the unread total.
 */
class ChatHub(private val socket: SocketClient) : SessionEndListener {

    private val unread = MutableStateFlow(0)

    /** The unread chat messages of all conversations, as the server last counted them. */
    val unreadTotal: StateFlow<Int> = unread.asStateFlow()

    private val incoming = MutableSharedFlow<SocketMessage>(extraBufferCapacity = 64, onBufferOverflow = BufferOverflow.DROP_OLDEST)

    /** The chat events of [ChatEvents.INCOMING] as they arrive. Not replayed. */
    val events: SharedFlow<SocketMessage> = incoming.asSharedFlow()

    /** One signal per connect and reconnect of the socket. */
    val connections: SharedFlow<Unit>
        get() = socket.connections

    val isConnected: Boolean
        get() = socket.isConnected

    /** Call once at app start; it runs for the life of the process. */
    suspend fun run(): Nothing = coroutineScope {
        // Undispatched, so that both are listening before the first connect can deliver anything.
        launch(start = CoroutineStart.UNDISPATCHED) { socket.connections.collect { refreshInbox() } }
        socket.messages.collect { message -> if (message.event in ChatEvents.INCOMING) onMessage(message) }
        error("The socket's messages never complete")
    }

    /** Takes one chat event: the unread count of an inbox, and a fresh inbox after anything that changes it. */
    fun onMessage(message: SocketMessage) {
        if (message.event == ChatEvents.INBOX) publishUnread(message.payload)
        incoming.tryEmit(message)
        if (message.event in REFRESHES_INBOX) refreshInbox()
    }

    /** Sends a chat event. Dropped while the socket is not connected. */
    fun send(event: String, payload: JsonObject) = socket.send(event, payload)

    /** Asks for the first page of the inbox, whose answer also carries the unread total. */
    fun refreshInbox() {
        send(
            ChatEvents.GET_INBOX,
            buildJsonObject {
                put("page", 1)
                put("limit", ChatLimits.INBOX_PAGE_SIZE)
            },
        )
    }

    override suspend fun onSessionEnded() {
        unread.value = 0
    }

    // `meta.unreadTotal` when the server sends it, else the sum over the rows of the page.
    private fun publishUnread(payload: JsonElement?) {
        val body = payload as? JsonObject ?: return
        val total = ((body["meta"] as? JsonObject)?.get("unreadTotal"))?.lenientInt()
        if (total != null) {
            unread.value = total.coerceAtLeast(0)
            return
        }
        val rows = body["data"] as? JsonArray ?: return
        unread.value = rows.sumOf { row -> ((row as? JsonObject)?.get("unreadCount"))?.lenientInt() ?: 0 }.coerceAtLeast(0)
    }

    private companion object {
        val REFRESHES_INBOX = setOf(
            ChatEvents.MESSAGE,
            ChatEvents.INBOX_UPDATED,
            ChatEvents.CONVERSATION_STOPPED,
            ChatEvents.CONVERSATION_RESUMED,
            ChatEvents.READ_DONE,
            ChatEvents.CLEARED,
            ChatEvents.CONVERSATION_DELETED,
            ChatEvents.GROUP_CREATED,
            ChatEvents.GROUP_UPDATED,
            ChatEvents.GROUP_DELETED,
            ChatEvents.GROUP_REMOVED,
            ChatEvents.GROUP_MEMBERS_UPDATED,
        )
    }
}
