package solutions.maham.data.socket

import android.app.Application
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import solutions.maham.core.realtime.SocketEvents

/** Runs on Robolectric because the socket library speaks the platform's `org.json`. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36], application = Application::class)
class SocketJsonTest {

    @Test
    fun `an object keeps its members, nested ones included`() {
        val payload = JSONObject("""{"type":"new","data":{"_id":"sos-1","count":3,"tags":["a","b"],"gone":null}}""")

        val json = payload.toJsonElement()!!.jsonObject

        assertEquals("new", json["type"]?.jsonPrimitive?.content)
        val data = json.getValue("data").jsonObject
        assertEquals("sos-1", data["_id"]?.jsonPrimitive?.content)
        assertEquals("3", data["count"]?.jsonPrimitive?.content)
        assertEquals(listOf("a", "b"), data.getValue("tags").jsonArray.map { it.jsonPrimitive.content })
        assertEquals(JsonNull, data["gone"])
    }

    @Test
    fun `a list, a text, a number and a flag are taken as they are`() {
        assertEquals(2, JSONArray("""[{"_id":"a"},{"_id":"b"}]""").toJsonElement()!!.jsonArray.size)
        assertEquals(JsonPrimitive("hello"), "hello".toJsonElement())
        assertEquals(JsonPrimitive(7), 7.toJsonElement())
        assertEquals(JsonPrimitive(true), true.toJsonElement())
    }

    @Test
    fun `no argument is no payload, and the library's null is a JSON null`() {
        assertNull(null.toJsonElement())
        assertEquals(JsonNull, JSONObject.NULL.toJsonElement())
    }

    @Test
    fun `without a token or a server there is nothing to connect to`() {
        val signedOut = SocketIoClient(url = "https://socket.example.com", accessToken = { null })
        signedOut.connect()
        assertFalse(signedOut.isConnected)

        val noServer = SocketIoClient(url = "", accessToken = { "token" })
        noServer.connect()
        noServer.send(SocketEvents.GET_ACTIVE_SOS_ALERTS)
        noServer.disconnect()
        assertFalse(noServer.isConnected)
    }
}
