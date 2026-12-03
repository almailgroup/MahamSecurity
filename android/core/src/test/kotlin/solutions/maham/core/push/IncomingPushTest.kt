package solutions.maham.core.push

import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.NotificationType
import solutions.maham.core.model.SignInResult
import solutions.maham.core.network.ApiException
import solutions.maham.core.repository.DashboardRepository
import solutions.maham.core.repository.SignInIdentifier
import solutions.maham.core.session.FakeAccountRepository
import solutions.maham.core.session.FakeAuthRepository
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.session.SessionEvents
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionStorage
import solutions.maham.core.session.user
import solutions.maham.core.storage.InMemoryPreferenceStore
import solutions.maham.core.support.SupportStatusChange
import solutions.maham.core.support.SupportTicketUpdates

class IncomingPushTest {

    private class CountingDashboard : DashboardRepository {
        var calls = 0

        override suspend fun summary(): DashboardSummary {
            calls++
            return DashboardSummary()
        }
    }

    private val tokens = InMemoryTokenStore()
    private val auth = FakeAuthRepository(tokens)
    private val accounts = FakeAccountRepository()
    private val dashboard = CountingDashboard()
    private val manager = SessionManager(auth, accounts, tokens, SessionStorage(InMemoryPreferenceStore()), SessionEvents())
    private val supportTickets = SupportTicketUpdates()
    private val incoming = IncomingPush(manager, PendingCounts(dashboard) { manager.state.value.user }, supportTickets)

    private fun message(type: NotificationType?, title: String? = "Leave applied", vararg members: Pair<String, String>) =
        PushMessage(
            title = title,
            body = "Omar applied for leave.",
            data = buildMap {
                type?.let { put("notificationType", it.value.toString()) }
                put("_id", "n-1")
                putAll(members)
            },
            messageId = "0:1700000000%abc",
        )

    private suspend fun signIn(type: AccountType) {
        manager.restore()
        auth.signInAnswer = { SignInResult.SignedIn(user(type)) }
        accounts.permissionsAnswer = { emptyList() }
        manager.signIn(SignInIdentifier.Email("someone@example.com"), "password")
    }

    @Test
    fun `a message with a title is shown on the general channel, bundled by its type`() {
        val alert = incoming.alertFor(message(NotificationType.LEAVE_APPLIED))!!

        assertEquals("Leave applied", alert.title)
        assertEquals("Omar applied for leave.", alert.body)
        assertEquals(PushChannel.GENERAL, alert.channel)
        assertEquals("4", alert.group)
        assertEquals("n-1", alert.payload.notificationId)
    }

    @Test
    fun `a message without a title shows nothing`() {
        assertNull(incoming.alertFor(message(NotificationType.LEAVE_APPLIED, title = null)))
    }

    @Test
    fun `the same message gets the same notification, another one its own`() {
        val first = incoming.alertFor(message(NotificationType.LEAVE_APPLIED))!!
        val again = incoming.alertFor(message(NotificationType.LEAVE_APPLIED))!!
        val other = incoming.alertFor(message(NotificationType.LEAVE_APPLIED, "Leave applied", "_id" to "n-2"))!!

        assertEquals(first.id, again.id)
        assertTrue(first.id != other.id)
    }

    @Test
    fun `an SOS alert is shown on the emergency channel, unbundled`() {
        val alert = incoming.alertFor(message(NotificationType.SOS_NOTIFICATION, "SOS Alert Triggered!"))!!

        assertEquals(PushChannel.EMERGENCY, alert.channel)
        assertNull(alert.group)
    }

    @Test
    fun `the alarm follows the Flutter rule`() {
        fun emergency(type: NotificationType?, title: String?, vararg members: Pair<String, String>) =
            IncomingPush.isEmergency(message(type, title, *members).payload, title)

        assertTrue(emergency(NotificationType.SOS_NOTIFICATION, null))
        assertTrue(emergency(NotificationType.LEAVE_APPLIED, "Leave", "channel_id" to "emergency_channel"))
        assertTrue(emergency(null, "Alert", "sound" to "emergency_alert"))
        // A reply to an alert has SOS in its title.
        assertTrue(emergency(NotificationType.SOS_RESPOND, "New Response on SOS Alert"))
        assertFalse(emergency(NotificationType.SOS_RESPOND, "New response"))
        assertFalse(emergency(NotificationType.LEAVE_APPLIED, "Leave applied", "channel_id" to "other"))
    }

    @Test
    fun `an approved profile update fetches the profile again`() = runTest {
        signIn(AccountType.GUARD)
        accounts.profileAnswer = { user(AccountType.GUARD, name = "New Name") }
        val before = accounts.profileCalls

        incoming.applyChanges(message(NotificationType.PROFILE_UPDATE_APPROVED).payload)

        assertEquals(before + 1, accounts.profileCalls)
        assertEquals("New Name", manager.state.value.user?.name)
    }

    @Test
    fun `a notification about waiting work fetches the waiting counts again`() = runTest {
        signIn(AccountType.COMPANY)

        incoming.applyChanges(message(NotificationType.LEAVE_APPLIED).payload)
        assertEquals(1, dashboard.calls)

        // An SOS alert is in no menu count; a message without a type changes nothing.
        incoming.applyChanges(message(NotificationType.SOS_NOTIFICATION).payload)
        incoming.applyChanges(message(null).payload)
        assertEquals(1, dashboard.calls)
    }

    @Test
    fun `a failed refresh changes nothing and is not thrown`() = runTest {
        signIn(AccountType.GUARD)
        val before = manager.state.value
        accounts.profileAnswer = { throw ApiException.NoConnection() }

        incoming.applyChanges(message(NotificationType.PROFILE_UPDATE_APPROVED).payload)

        assertEquals(before, manager.state.value)
    }

    @Test
    fun `nothing is fetched while nobody is signed in`() = runTest {
        manager.restore()

        incoming.applyChanges(message(NotificationType.PROFILE_UPDATE_APPROVED).payload)
        incoming.applyChanges(message(NotificationType.LEAVE_APPLIED).payload)

        assertEquals(0, accounts.profileCalls)
        assertEquals(0, dashboard.calls)
    }

    @OptIn(ExperimentalCoroutinesApi::class)
    @Test
    fun `a reply in a ticket's conversation updates the ticket's status on the lists`() = runTest {
        signIn(AccountType.GUARD)
        val reported = mutableListOf<SupportStatusChange>()
        val listening = launch(start = CoroutineStart.UNDISPATCHED) {
            supportTickets.statusChanges.collect { reported += it }
        }

        incoming.applyChanges(message(NotificationType.SUPPORT_TICKET_CHAT, "Reply", "ticketId" to "t-1", "status" to "2").payload)
        // Without a status there is nothing to show.
        incoming.applyChanges(message(NotificationType.SUPPORT_TICKET_CHAT, "Reply", "ticketId" to "t-2").payload)
        runCurrent()

        assertEquals(listOf(SupportStatusChange("t-1", 2)), reported)
        listening.cancel()
    }
}
