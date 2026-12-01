package solutions.maham.core.push

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AppNotification
import solutions.maham.core.model.NotificationType
import solutions.maham.core.network.ApiException
import solutions.maham.core.notification.NotificationDestination
import solutions.maham.core.repository.NotificationRepository
import solutions.maham.core.repository.SignInIdentifier
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.signedIn

@OptIn(ExperimentalCoroutinesApi::class)
class NotificationTapsTest {

    private class RecordingNotifications : NotificationRepository {
        val read = mutableListOf<String>()
        var failure: ApiException? = null

        override suspend fun markRead(notificationId: String) {
            failure?.let { throw it }
            read += notificationId
        }

        override suspend fun list(page: Int, pageSize: Int): List<AppNotification> = emptyList()

        override suspend fun markAllRead() = Unit

        override suspend fun delete(notificationId: String) = Unit

        override suspend fun deleteAll() = Unit

        override suspend fun registerPushToken(pushToken: String, deviceId: String) = Unit
    }

    private var session: SessionState = SessionState.Launching
    private val notifications = RecordingNotifications()
    private val taps = NotificationTaps({ session }, notifications)
    private val opened = mutableListOf<NotificationDestination>()

    private fun TestScope.startDelivering() {
        backgroundScope.launch(UnconfinedTestDispatcher(testScheduler)) { taps.deliver { opened += it } }
    }

    private fun leaveTap(recipient: String? = "user-1", id: String = "n-1") = PushPayload(
        buildMap {
            put("notificationType", NotificationType.APPROVE_LEAVE.value.toString())
            put("_id", id)
            put("leaveId", "leave-1")
            recipient?.let { put("userId", it) }
        },
    )

    @Test
    fun `a tap that started the app waits for the session and opens once`() = runTest {
        taps.post(leaveTap())
        session = signedIn(AccountType.GUARD)

        startDelivering()

        assertEquals(listOf<NotificationDestination>(NotificationDestination.LeaveDetails("leave-1")), opened)
        assertEquals(listOf("n-1"), notifications.read)

        // The shell coming back, after a rotation for instance, does not open it again.
        startDelivering()
        assertEquals(1, opened.size)
    }

    @Test
    fun `a tap while signed in opens at once, for the viewer's account type`() = runTest {
        session = signedIn(AccountType.GUARD)
        startDelivering()

        taps.post(
            PushPayload(mapOf("notificationType" to NotificationType.ATTENDANCE_APPROVAL_GRANTED.value.toString(), "userId" to "user-1")),
        )

        assertEquals(listOf<NotificationDestination>(NotificationDestination.Home), opened)
        // Without an id there is nothing to mark as read.
        assertTrue(notifications.read.isEmpty())
    }

    @Test
    fun `the same notification tapped twice opens twice`() = runTest {
        session = signedIn(AccountType.GUARD)
        startDelivering()

        taps.post(leaveTap())
        taps.post(leaveTap())

        assertEquals(2, opened.size)
    }

    @Test
    fun `a tap while nobody is signed in is dropped`() = runTest {
        session = SessionState.SignedOut
        taps.post(leaveTap())
        session = SessionState.TwoFactorPending(SignInIdentifier.Email("someone@example.com"), "password")
        taps.post(leaveTap())

        session = signedIn(AccountType.GUARD)
        startDelivering()

        assertTrue(opened.isEmpty())
    }

    @Test
    fun `a tap does not outlive the session it was meant for`() = runTest {
        taps.post(leaveTap())
        taps.onSessionEnded()
        session = signedIn(AccountType.GUARD)

        startDelivering()

        assertTrue(opened.isEmpty())
    }

    @Test
    fun `a tap meant for another account opens nothing, one sent to a group opens`() = runTest {
        session = signedIn(AccountType.GUARD)
        startDelivering()

        taps.post(leaveTap(recipient = "someone-else"))
        assertTrue(opened.isEmpty())
        assertTrue(notifications.read.isEmpty())

        taps.post(leaveTap(recipient = null, id = "n-2"))
        assertEquals(listOf<NotificationDestination>(NotificationDestination.LeaveDetails("leave-1")), opened)
        assertEquals(listOf("n-2"), notifications.read)
    }

    @Test
    fun `a failure to mark it read does not stop the screen from opening`() = runTest {
        session = signedIn(AccountType.GUARD)
        notifications.failure = ApiException.NoConnection()
        startDelivering()

        taps.post(leaveTap())

        assertEquals(1, opened.size)
    }
}
