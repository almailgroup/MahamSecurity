package solutions.maham.core.realtime

import kotlin.time.Duration.Companion.minutes
import kotlin.time.Duration.Companion.seconds
import kotlin.time.Instant
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ActiveSosAlertsTest {

    private val socket = FakeSocketClient()
    private var now = Instant.parse("2026-03-10T12:00:00Z")
    private val alerts = ActiveSosAlerts(socket, now = { now })

    private fun ids() = alerts.alerts.value.map { it.id }

    private fun alert(id: String, createdAt: String = "2026-03-10T11:59:00.000Z", extra: String = "") =
        """{"type":"new","data":{"_id":"$id","message":"Help","createdAt":"$createdAt"$extra}}"""

    @Test
    fun `asking for the alerts sends the request only while connected`() {
        alerts.requestActiveAlerts()
        assertTrue(socket.sent.isEmpty())

        socket.connect()
        alerts.requestActiveAlerts()

        assertEquals(listOf(SocketEvents.GET_ACTIVE_SOS_ALERTS), socket.sent)
    }

    @Test
    fun `an alert is read with its sender and its place`() {
        alerts.onMessage(
            json(
                alert(
                    "sos-1",
                    extra = ""","address":{"fullAddress":"Gate 2, Marina Mall"},
                        "sender":{"_id":"u-1","name":"omar","profileImage":"profile/omar.jpg","userType":8}""",
                ),
            ),
        )

        val alert = alerts.alerts.value.single()
        assertEquals("sos-1", alert.id)
        assertEquals("Help", alert.message)
        assertEquals("Gate 2, Marina Mall", alert.address?.fullAddress)
        assertEquals("omar", alert.sender?.name)
        assertEquals(8, alert.sender?.userType)
        assertEquals(Instant.parse("2026-03-10T11:59:00Z"), alert.raisedAt)
    }

    @Test
    fun `alerts add up, newest first, and the same alert is not listed twice`() {
        alerts.onMessage(json(alert("sos-1", "2026-03-10T11:55:00.000Z")))
        alerts.onMessage(json(alert("sos-2", "2026-03-10T11:58:00.000Z")))
        alerts.onMessage(json(alert("sos-1", "2026-03-10T11:55:00.000Z")))

        assertEquals(listOf("sos-2", "sos-1"), ids())
    }

    @Test
    fun `after asking, the first answer replaces the list and the rest add to it`() {
        alerts.onMessage(json(alert("old")))
        socket.connect()

        alerts.requestActiveAlerts()
        alerts.onMessage(json(alert("sos-1", "2026-03-10T11:55:00.000Z")))
        alerts.onMessage(json(alert("sos-2", "2026-03-10T11:58:00.000Z")))

        assertEquals(listOf("sos-2", "sos-1"), ids())
    }

    @Test
    fun `an empty answer after asking empties the list, and otherwise changes nothing`() {
        alerts.onMessage(json(alert("sos-1")))

        alerts.onMessage(json("""{"data":[]}"""))
        assertEquals(listOf("sos-1"), ids())

        alerts.requestActiveAlerts()
        alerts.onMessage(json("""{"data":[]}"""))
        assertTrue(ids().isEmpty())
    }

    @Test
    fun `a list of alerts is accepted bare or wrapped`() {
        alerts.onMessage(json("""[{"_id":"a"},{"_id":"b"},{"name":"no id"},"junk"]"""))
        assertEquals(setOf("a", "b"), ids().toSet())

        alerts.onMessage(json("""{"alerts":[{"_id":"c"}]}"""))
        alerts.onMessage(json("""{"activeAlerts":{"_id":"d"}}"""))
        alerts.onMessage(json("""{"result":[{"_id":"e"}]}"""))
        alerts.onMessage(json("""{"_id":"f"}"""))

        assertEquals(setOf("a", "b", "c", "d", "e", "f"), ids().toSet())
    }

    @Test
    fun `an alert without a time goes last and never expires`() {
        alerts.onMessage(json("""{"_id":"undated"}"""))
        alerts.onMessage(json(alert("dated")))

        now += 30.minutes
        alerts.removeExpired()

        assertEquals(listOf("undated"), ids())
    }

    @Test
    fun `a removal takes the named alert off the list`() {
        alerts.onMessage(json(alert("sos-1")))
        alerts.onMessage(json(alert("sos-2")))

        alerts.onMessage(json("""{"type":"Removed","data":{"_id":"sos-1"}}"""))
        assertEquals(listOf("sos-2"), ids())

        alerts.onMessage(json("""{"type":"delete","_id":"sos-2"}"""))
        assertTrue(ids().isEmpty())
    }

    @Test
    fun `an alert leaves the list ten minutes after it was raised`() {
        alerts.onMessage(json(alert("sos-1", "2026-03-10T11:51:00.000Z")))
        alerts.onMessage(json(alert("sos-2", "2026-03-10T11:59:00.000Z")))

        now += 59.seconds
        alerts.removeExpired()
        assertEquals(listOf("sos-2", "sos-1"), ids())

        now += 1.seconds
        alerts.removeExpired()
        assertEquals(listOf("sos-2"), ids())
    }

    @Test
    fun `an alert that is already ten minutes old on arrival is not listed`() {
        alerts.onMessage(json(alert("stale", "2026-03-10T11:40:00.000Z")))

        assertTrue(ids().isEmpty())
    }

    @Test
    fun `alternate time member is used when the creation time is missing`() {
        alerts.onMessage(json("""{"_id":"sos-1","alertTime":"2026-03-10T11:58:00.000Z"}"""))

        assertEquals(Instant.parse("2026-03-10T11:58:00Z"), alerts.alerts.value.single().raisedAt)
    }

    @Test
    fun `the end of the session empties the list`() = runTest {
        alerts.onMessage(json(alert("sos-1")))

        alerts.onSessionEnded()

        assertTrue(ids().isEmpty())
    }
}
