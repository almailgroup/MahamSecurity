package solutions.maham.core.realtime

import kotlin.time.Duration.Companion.minutes
import kotlin.time.Duration.Companion.seconds
import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.SignInResult
import solutions.maham.core.network.ApiException
import solutions.maham.core.repository.DashboardRepository
import solutions.maham.core.repository.SignInIdentifier
import solutions.maham.core.session.FakeAccountRepository
import solutions.maham.core.session.FakeAuthRepository
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.session.SessionEvents
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.SessionStorage
import solutions.maham.core.session.user
import solutions.maham.core.storage.InMemoryPreferenceStore

@OptIn(ExperimentalCoroutinesApi::class)
class RealtimeSessionTest {

    private class CountingDashboard : DashboardRepository {
        var calls = 0

        override suspend fun summary(): DashboardSummary {
            calls++
            return DashboardSummary(pendingLeaveRequests = calls)
        }
    }

    private val tokens = InMemoryTokenStore()
    private val auth = FakeAuthRepository(tokens)
    private val accounts = FakeAccountRepository()
    private val socket = FakeSocketClient()
    private val unread = UnreadNotifications()
    private var now = Instant.parse("2026-03-10T12:00:00Z")
    private val sosAlerts = ActiveSosAlerts(socket, now = { now })
    private val dashboard = CountingDashboard()
    private val manager = SessionManager(
        auth = auth,
        accounts = accounts,
        tokens = tokens,
        storage = SessionStorage(InMemoryPreferenceStore()),
        events = SessionEvents(),
        endListeners = setOf(unread, sosAlerts),
    )
    private val pendingCounts = PendingCounts(dashboard) { manager.state.value.user }
    private val realtime = RealtimeSession(socket, manager, pendingCounts, unread, sosAlerts)

    private fun TestScope.start() {
        backgroundScope.launch(UnconfinedTestDispatcher(testScheduler)) { realtime.run() }
    }

    private suspend fun signIn(type: AccountType, vararg permissions: String) {
        manager.restore()
        auth.signInAnswer = { SignInResult.SignedIn(user(type)) }
        accounts.permissionsAnswer = { permissions.toList() }
        manager.signIn(SignInIdentifier.Email("someone@example.com"), "password")
    }

    @Test
    fun `the socket is open while somebody is signed in and closed otherwise`() = runTest {
        start()
        manager.restore()
        assertFalse(socket.isConnected)

        signIn(AccountType.GUARD)
        assertTrue(socket.isConnected)

        manager.signOut()
        assertFalse(socket.isConnected)
    }

    @Test
    fun `each connection asks for the fresh SOS alerts`() = runTest {
        start()
        signIn(AccountType.COMPANY)

        assertEquals(listOf(SocketEvents.GET_ACTIVE_SOS_ALERTS), socket.sent)
    }

    @Test
    fun `the unread count follows the socket and ends with the session`() = runTest {
        start()
        signIn(AccountType.GUARD)
        assertNull(unread.count.value)

        socket.receive(SocketEvents.NOTIFICATION_COUNT, """{"count":7}""")
        assertEquals(7, unread.count.value)

        socket.receive(SocketEvents.NOTIFICATION_COUNT, """{"count":"3"}""")
        assertEquals(3, unread.count.value)

        socket.receive(SocketEvents.NOTIFICATION_COUNT, """{"total":9}""")
        assertEquals(3, unread.count.value)

        manager.signOut()
        assertNull(unread.count.value)
    }

    @Test
    fun `SOS alerts reach the list from both events`() = runTest {
        start()
        signIn(AccountType.COMPANY)

        socket.receive(SocketEvents.SOS_ALERT, """{"type":"new","data":{"_id":"sos-1","createdAt":"2026-03-10T11:59:00.000Z"}}""")
        socket.receive(SocketEvents.GET_ACTIVE_SOS_ALERTS, """{"data":[{"_id":"sos-2","createdAt":"2026-03-10T11:58:00.000Z"}]}""")

        assertEquals(listOf("sos-1", "sos-2"), sosAlerts.alerts.value.map { it.id })
    }

    @Test
    fun `old SOS alerts are dropped every half minute`() = runTest {
        start()
        signIn(AccountType.COMPANY)
        socket.receive(SocketEvents.SOS_ALERT, """{"type":"new","data":{"_id":"sos-1","createdAt":"2026-03-10T11:59:00.000Z"}}""")

        now += 10.minutes
        advanceTimeBy(31.seconds)

        assertTrue(sosAlerts.alerts.value.isEmpty())
    }

    @Test
    fun `a new notification about waiting work fetches the waiting counts again`() = runTest {
        start()
        signIn(AccountType.COMPANY)

        // 4 is "leave applied".
        socket.receive(SocketEvents.NOTIFICATION, """{"type":"new","data":{"notificationType":4}}""")
        assertEquals(1, dashboard.calls)
        assertEquals(1, pendingCounts.summary.value?.pendingLeaveRequests)

        socket.receive(SocketEvents.NOTIFICATION, """{"type":"new","data":{"data":{"notificationType":"8"}}}""")
        assertEquals(2, dashboard.calls)
    }

    @Test
    fun `other notification events leave the waiting counts alone`() = runTest {
        start()
        signIn(AccountType.COMPANY)

        // 1 is an SOS, which no menu counts.
        socket.receive(SocketEvents.NOTIFICATION, """{"type":"new","data":{"notificationType":1}}""")
        socket.receive(SocketEvents.NOTIFICATION, """{"type":"read","data":{"_id":"n-1","notificationType":4}}""")
        socket.receive(SocketEvents.NOTIFICATION, """{"type":"new","data":{}}""")
        socket.receive(SocketEvents.NOTIFICATION, """{"type":"new","data":{"notificationType":999}}""")
        socket.receive(SocketEvents.NOTIFICATION, null)

        assertEquals(0, dashboard.calls)
    }

    @Test
    fun `a changed role makes a company role fetch its permissions again`() = runTest {
        start()
        signIn(AccountType.COMPANY_ROLE, "site_list")
        accounts.permissionsAnswer = { listOf("site_list", "leave_list") }

        socket.receive(SocketEvents.ROLE_UPDATED, "{}")

        assertEquals(setOf("site_list", "leave_list"), (manager.state.value as SessionState.SignedIn).permissions)
    }

    @Test
    fun `a changed role is nothing to an account without permissions, and a failed fetch keeps the keys`() = runTest {
        start()
        signIn(AccountType.GUARD)
        val before = accounts.permissionCalls
        socket.receive(SocketEvents.ROLE_UPDATED, "{}")
        assertEquals(before, accounts.permissionCalls)

        manager.signOut()
        signIn(AccountType.COMPANY_ROLE, "site_list")
        accounts.permissionsAnswer = { throw ApiException.NoConnection() }
        socket.receive(SocketEvents.ROLE_UPDATED, "{}")

        assertEquals(setOf("site_list"), (manager.state.value as SessionState.SignedIn).permissions)
    }

    @Test
    fun `a forced logout ends the session, but only when it carries a payload`() = runTest {
        start()
        signIn(AccountType.GUARD)

        socket.receive(SocketEvents.FORCE_LOGOUT, null)
        assertTrue(manager.state.value is SessionState.SignedIn)

        socket.receive(SocketEvents.FORCE_LOGOUT, """{"reason":"Account deactivated"}""")
        assertEquals(SessionState.SignedOut, manager.state.value)
        assertFalse(socket.isConnected)
    }

    @Test
    fun `an event is either handled or marked as not handled yet, never both`() {
        assertTrue(SocketEvents.INCOMING.intersect(SocketEvents.NOT_HANDLED_YET.toSet()).isEmpty())
        assertEquals(SocketEvents.NOT_HANDLED_YET.size, SocketEvents.NOT_HANDLED_YET.toSet().size)
    }

    @Test
    fun `an event of a feature that is not built changes nothing`() = runTest {
        start()
        signIn(AccountType.COMPANY_ROLE, "site_list")
        val before = manager.state.value

        SocketEvents.NOT_HANDLED_YET.forEach { event -> socket.receive(event, """{"count":5,"reason":"x"}""") }

        assertEquals(before, manager.state.value)
        assertNull(unread.count.value)
        assertEquals(0, dashboard.calls)
    }

    @Test
    fun `ensureConnected opens a lost socket only for a signed-in user`() = runTest {
        start()
        manager.restore()
        realtime.ensureConnected()
        assertEquals(0, socket.connectCalls)

        signIn(AccountType.GUARD)
        socket.disconnect()
        realtime.ensureConnected()

        assertTrue(socket.isConnected)
    }
}
