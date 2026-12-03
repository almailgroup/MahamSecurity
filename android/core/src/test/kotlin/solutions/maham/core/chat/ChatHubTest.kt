package solutions.maham.core.chat

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.realtime.ChatEvents
import solutions.maham.core.realtime.FakeSocketClient
import solutions.maham.core.realtime.SocketEvents
import solutions.maham.core.realtime.SocketMessage
import solutions.maham.core.realtime.SupportChatEvents
import solutions.maham.core.realtime.json

@OptIn(ExperimentalCoroutinesApi::class)
class ChatHubTest {

    private val socket = FakeSocketClient()
    private val hub = ChatHub(socket)

    private fun inboxRequests() = socket.sentWithPayload.filter { it.first == ChatEvents.GET_INBOX }

    @Test
    fun `each connect asks for the first inbox page, whose unread total feeds the profile badge`() = runTest(UnconfinedTestDispatcher()) {
        backgroundScope.launch { hub.run() }

        socket.connect()
        socket.receive(ChatEvents.INBOX, """{"data":[{"commonId":"a","unreadCount":2}],"meta":{"unreadTotal":7}}""")

        val request = inboxRequests().single().second
        assertEquals(1, request["page"]!!.jsonPrimitive.int)
        assertEquals(20, request["limit"]!!.jsonPrimitive.int)
        assertEquals("the server's own total wins over the rows of one page", 7, hub.unreadTotal.value)

        socket.receive(ChatEvents.INBOX, """{"data":[{"commonId":"a","unreadCount":2},{"commonId":"b","unreadCount":"3"},{"commonId":"c"}]}""")
        assertEquals("without a total the rows are added up", 5, hub.unreadTotal.value)

        socket.disconnect()
        socket.connect()
        assertEquals("a reconnect asks again", 2, inboxRequests().size)
    }

    @Test
    fun `a new message or a change of a conversation asks for the inbox again, other events do not`() = runTest(UnconfinedTestDispatcher()) {
        backgroundScope.launch { hub.run() }
        socket.connect()
        socket.sentWithPayload.clear()

        socket.receive(ChatEvents.MESSAGE, """{"_id":"m-1","commonId":"a"}""")
        socket.receive(ChatEvents.READ_DONE, """{"commonId":"a"}""")
        socket.receive(ChatEvents.GROUP_CREATED, """{"group":{"_id":"g"}}""")
        assertEquals(3, inboxRequests().size)

        socket.receive(ChatEvents.CONTACTS, """{"data":[]}""")
        socket.receive(ChatEvents.MESSAGES, """{"data":[]}""")
        socket.receive(ChatEvents.ERROR, """{"message":"no"}""")
        assertEquals(3, inboxRequests().size)
    }

    @Test
    fun `chat events reach the chat screen and other events do not`() = runTest(UnconfinedTestDispatcher()) {
        backgroundScope.launch { hub.run() }
        val seen = mutableListOf<SocketMessage>()
        backgroundScope.launch { hub.events.collect { seen += it } }
        socket.connect()

        socket.receive(ChatEvents.MESSAGE, """{"_id":"m-1"}""")
        socket.receive(SocketEvents.NOTIFICATION_COUNT, """{"count":4}""")
        socket.receive(SupportChatEvents.MESSAGE, """{"ticketObj":{}}""")

        assertEquals(listOf(ChatEvents.MESSAGE), seen.map { it.event })
    }

    @Test
    fun `signing out clears the badge`() = runTest {
        hub.onMessage(SocketMessage(ChatEvents.INBOX, json("""{"meta":{"unreadTotal":3}}""")))
        assertEquals(3, hub.unreadTotal.value)

        hub.onSessionEnded()

        assertEquals(0, hub.unreadTotal.value)
    }

    @Test
    fun `the chat and support events are handled, so none is left on the not-yet-handled list`() {
        val handled = ChatEvents.INCOMING + SupportChatEvents.INCOMING
        assertTrue(SocketEvents.INCOMING.containsAll(handled))
        assertTrue(handled.none { it in SocketEvents.NOT_HANDLED_YET })
        assertTrue("the server never sends it", "chatConversationOpened" !in SocketEvents.INCOMING)
    }
}
