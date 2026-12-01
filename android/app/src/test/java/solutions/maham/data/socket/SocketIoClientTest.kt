package solutions.maham.data.socket

import android.app.Application
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import solutions.maham.core.realtime.SocketEvents

/**
 * The socket client against a local server that speaks just enough of the Socket.IO protocol
 * over a real web socket: the handshake, one event each way, and a reconnect.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36], application = Application::class)
class SocketIoClientTest {

    private val server = MockWebServer()
    private val received = LinkedBlockingQueue<String>()
    private var token: String? = "access-1"

    @Volatile
    private var dropsOnNextEvent = false
    private lateinit var client: SocketIoClient

    /** Answers the handshake and the namespace connect, then pushes the unread count as the real server does. */
    private fun acceptOneConnection() {
        server.enqueue(
            MockResponse.Builder().webSocketUpgrade(
                object : WebSocketListener() {
                    override fun onOpen(webSocket: WebSocket, response: Response) {
                        webSocket.send("""0{"sid":"engine-1","upgrades":[],"pingInterval":25000,"pingTimeout":20000,"maxPayload":1000000}""")
                    }

                    // Answers the client's goodbye, so that both ends close cleanly.
                    override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
                        webSocket.close(code, reason)
                    }

                    override fun onMessage(webSocket: WebSocket, text: String) {
                        received += text
                        // Failing here makes the server drop the connection without a goodbye,
                        // which is how a lost network looks to the client.
                        check(!(dropsOnNextEvent && text.startsWith("42"))) { "connection lost" }
                        if (text.startsWith("40")) {
                            webSocket.send("""40{"sid":"socket-1"}""")
                            webSocket.send("""42["notificationCount",{"count":7}]""")
                        }
                    }
                },
            ).build(),
        )
    }

    @Before
    fun setUp() {
        server.start()
        client = SocketIoClient(url = server.url("/").toString(), accessToken = { token })
    }

    @After
    fun tearDown() {
        client.disconnect()
        server.close()
    }

    private fun nextFromClient(): String? = received.poll(TIMEOUT.inWholeSeconds, TimeUnit.SECONDS)

    @Test
    fun `it connects over a web socket with the bare token, delivers events and sends them`() = runBlocking {
        acceptOneConnection()
        val connected = async(start = CoroutineStart.UNDISPATCHED) { withTimeout(TIMEOUT) { client.connections.first() } }
        val message = async(start = CoroutineStart.UNDISPATCHED) { withTimeout(TIMEOUT) { client.messages.first() } }

        client.connect()
        connected.await()

        val handshake = server.takeRequest()
        assertTrue(handshake.target, handshake.target.startsWith("/socket.io/?EIO=4&transport=websocket"))
        assertEquals("access-1", handshake.headers["authorization"])
        assertEquals("40", nextFromClient())
        assertTrue(client.isConnected)

        val event = message.await()
        assertEquals(SocketEvents.NOTIFICATION_COUNT, event.event)
        assertEquals("7", event.payload?.jsonObject?.get("count")?.jsonPrimitive?.content)

        client.send(SocketEvents.GET_ACTIVE_SOS_ALERTS)
        assertEquals("""42["getActiveSosAlerts"]""", nextFromClient())

        client.disconnect()
        assertFalse(client.isConnected)
    }

    @Test
    fun `a reconnect uses the token of that moment`() = runBlocking {
        acceptOneConnection()
        acceptOneConnection()
        val first = async(start = CoroutineStart.UNDISPATCHED) { withTimeout(TIMEOUT) { client.connections.first() } }
        client.connect()
        first.await()
        assertEquals("access-1", server.takeRequest().headers["authorization"])

        // The session token is renewed, then the connection breaks.
        token = "access-2"
        val again = async(start = CoroutineStart.UNDISPATCHED) { withTimeout(TIMEOUT) { client.connections.first() } }
        dropsOnNextEvent = true
        client.send(SocketEvents.GET_ACTIVE_SOS_ALERTS)
        again.await()
        dropsOnNextEvent = false

        assertEquals("access-2", server.takeRequest().headers["authorization"])
        assertTrue(client.isConnected)
    }

    @Test
    fun `connecting twice opens one connection`() = runBlocking {
        acceptOneConnection()
        val connected = async(start = CoroutineStart.UNDISPATCHED) { withTimeout(TIMEOUT) { client.connections.first() } }

        client.connect()
        client.connect()
        connected.await()
        client.connect()

        assertEquals(1, server.requestCount)
    }

    private companion object {
        val TIMEOUT = 15.seconds
    }
}
