package solutions.maham.feature.notifications

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.toList
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AppNotification
import solutions.maham.core.model.NotificationLeave
import solutions.maham.core.model.NotificationType
import solutions.maham.core.model.PersonSummary
import solutions.maham.core.network.ApiException
import solutions.maham.core.notification.NotificationDestination
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedNotificationRepository
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

@OptIn(ExperimentalCoroutinesApi::class)
class NotificationsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val messenger = AppMessenger()
    private lateinit var server: ScriptedNotificationRepository

    private fun leave(id: String, read: Boolean = false) = AppNotification(
        id = id,
        notificationType = NotificationType.LEAVE_APPLIED.value,
        isRead = read,
        leaves = NotificationLeave(id = "leave-$id"),
    )

    private suspend fun viewModel(
        stored: List<AppNotification>,
        type: AccountType = AccountType.COMPANY,
    ): NotificationsViewModel {
        server = ScriptedNotificationRepository(stored)
        val session = signedInSession(testUser(type).copy(attendanceTimezone = "Asia/Kuwait"))
        return NotificationsViewModel(server, session, testMediaUrls, messenger)
    }

    private fun TestScope.eventsOf(viewModel: NotificationsViewModel): List<NotificationsEvent> {
        val seen = mutableListOf<NotificationsEvent>()
        backgroundScope.launch(UnconfinedTestDispatcher(testScheduler)) { viewModel.events.toList(seen) }
        return seen
    }

    private fun NotificationsViewModel.ids() = state.value.list.items.map { it.id }

    @Test
    fun `the first page is loaded on opening, for the signed-in viewer`() = runTest {
        val viewModel = viewModel((1..12).map { leave("n-$it") }, AccountType.GUARD)

        assertEquals(listOf("list(1)"), server.calls)
        assertEquals(10, viewModel.ids().size)
        assertEquals(AccountType.GUARD, viewModel.state.value.viewer)
        assertEquals("user-5", viewModel.state.value.viewerId)
        assertEquals("Asia/Kuwait", viewModel.state.value.zone.id)
        assertTrue(viewModel.state.value.showsMenu)
    }

    @Test
    fun `further pages follow, and pull to refresh starts over`() = runTest {
        val viewModel = viewModel((1..12).map { leave("n-$it") })

        viewModel.loadMore()
        assertEquals(12, viewModel.ids().size)
        assertTrue(viewModel.state.value.list.endReached)

        viewModel.refresh()
        assertEquals(10, viewModel.ids().size)
        assertEquals(listOf("list(1)", "list(2)", "list(1)"), server.calls)
    }

    @Test
    fun `an empty list has no menu`() = runTest {
        val viewModel = viewModel(emptyList())

        assertTrue(viewModel.state.value.list.isEmpty)
        assertFalse(viewModel.state.value.showsMenu)
    }

    @Test
    fun `a list that cannot be loaded shows the failure, and retry loads it`() = runTest {
        server = ScriptedNotificationRepository(listOf(leave("n-1"))).apply { failure = ApiException.NoConnection() }
        val viewModel = NotificationsViewModel(server, signedInSession(testUser(AccountType.GUARD)), testMediaUrls, messenger)
        assertTrue(viewModel.state.value.list.error is ApiException.NoConnection)

        server.failure = null
        viewModel.retry()

        assertEquals(listOf("n-1"), viewModel.ids())
    }

    @Test
    fun `tapping an unread notification opens what it is about and marks it as read`() = runTest {
        val viewModel = viewModel(listOf(leave("n-1"), leave("n-2")))
        val events = eventsOf(viewModel)

        viewModel.open(viewModel.state.value.list.items[0])

        assertEquals(
            listOf<NotificationsEvent>(NotificationsEvent.Open(NotificationDestination.LeaveDetails("leave-n-1"))),
            events,
        )
        assertEquals(listOf("list(1)", "markRead(n-1)"), server.calls)
        assertEquals(listOf(false, true), viewModel.state.value.list.items.map { it.isUnread })
    }

    @Test
    fun `tapping a read notification opens it without telling the server again`() = runTest {
        val viewModel = viewModel(listOf(leave("n-1", read = true)))
        val events = eventsOf(viewModel)

        viewModel.open(viewModel.state.value.list.items[0])

        assertEquals(1, events.size)
        assertEquals(listOf("list(1)"), server.calls)
    }

    @Test
    fun `a notification that only informs is marked as read and opens nothing`() = runTest {
        val written = AppNotification(id = "n-1", notificationType = NotificationType.SEND_NOTIFICATION.value, isRead = false)
        val viewModel = viewModel(listOf(written))
        val events = eventsOf(viewModel)

        viewModel.open(written)

        assertTrue(events.isEmpty())
        assertEquals("markRead(n-1)", server.calls.last())
    }

    @Test
    fun `the destination depends on who is reading`() = runTest {
        val scheduling = AppNotification(id = "n-1", notificationType = NotificationType.SCHEDULING_CREATED.value, isRead = true)

        val guard = viewModel(listOf(scheduling), AccountType.GUARD)
        val guardEvents = eventsOf(guard)
        guard.open(scheduling)
        val company = viewModel(listOf(scheduling), AccountType.COMPANY)
        val companyEvents = eventsOf(company)
        company.open(scheduling)

        assertEquals(listOf<NotificationsEvent>(NotificationsEvent.Open(NotificationDestination.MyShifts)), guardEvents)
        assertEquals(listOf<NotificationsEvent>(NotificationsEvent.Open(NotificationDestination.ScheduleList)), companyEvents)
    }

    @Test
    fun `unfolding a long text marks the notification as read without opening anything`() = runTest {
        val viewModel = viewModel(listOf(leave("n-1")))
        val events = eventsOf(viewModel)

        viewModel.markRead(viewModel.state.value.list.items[0])

        assertTrue(events.isEmpty())
        assertFalse(viewModel.state.value.list.items[0].isUnread)
    }

    @Test
    fun `when marking as read fails the notification stays unread and the user is told`() = runTest {
        val viewModel = viewModel(listOf(leave("n-1")))
        val shown = record(messenger)
        server.failure = httpFailure(404, "Notification not found.")

        viewModel.open(viewModel.state.value.list.items[0])

        assertTrue(viewModel.state.value.list.items[0].isUnread)
        assertEquals(listOf(uiText("Notification not found.")), shown.map { it.text })
    }

    @Test
    fun `read all marks every notification and says so`() = runTest {
        val viewModel = viewModel(listOf(leave("n-1"), leave("n-2")))
        val shown = record(messenger)

        viewModel.markAllRead()

        assertEquals("markAllRead", server.calls.last())
        assertTrue(viewModel.state.value.list.items.none { it.isUnread })
        assertEquals(listOf(uiText(R.string.all_notification_read_successfully)), shown.map { it.text })
        assertEquals(MessageKind.SUCCESS, shown.single().kind)
        assertFalse(viewModel.state.value.isWorking)
    }

    @Test
    fun `read all that fails changes nothing and shows the failure`() = runTest {
        val viewModel = viewModel(listOf(leave("n-1")))
        val shown = record(messenger)
        server.failure = ApiException.NoConnection()

        viewModel.markAllRead()

        assertTrue(viewModel.state.value.list.items[0].isUnread)
        assertEquals(listOf(uiText(R.string.internet_error_description)), shown.map { it.text })
        assertFalse(viewModel.state.value.isWorking)
    }

    @Test
    fun `deleting one asks first, and cancelling deletes nothing`() = runTest {
        val viewModel = viewModel(listOf(leave("n-1"), leave("n-2")))

        viewModel.askToDelete(viewModel.state.value.list.items[1])
        assertEquals(NotificationsDialog.DeleteOne("n-2"), viewModel.state.value.dialog)

        viewModel.dismissDialog()
        assertNull(viewModel.state.value.dialog)
        assertEquals(listOf("list(1)"), server.calls)
    }

    @Test
    fun `confirming deletes the notification, takes it off the list and says so`() = runTest {
        val viewModel = viewModel(listOf(leave("n-1"), leave("n-2")))
        val shown = record(messenger)
        viewModel.askToDelete(viewModel.state.value.list.items[1])

        viewModel.confirmDelete()

        assertEquals("delete(n-2)", server.calls.last())
        assertEquals(listOf("n-1"), viewModel.ids())
        assertNull(viewModel.state.value.dialog)
        assertEquals(listOf(uiText(R.string.notification_delete_successfully)), shown.map { it.text })
    }

    @Test
    fun `a delete that fails keeps the notification and shows the failure`() = runTest {
        val viewModel = viewModel(listOf(leave("n-1")))
        val shown = record(messenger)
        viewModel.askToDelete(viewModel.state.value.list.items[0])
        server.failure = httpFailure(404, "Notification not found.")

        viewModel.confirmDelete()

        assertEquals(listOf("n-1"), viewModel.ids())
        assertNull(viewModel.state.value.dialog)
        assertEquals(listOf(uiText("Notification not found.")), shown.map { it.text })
    }

    @Test
    fun `after a delete the next page still brings every remaining notification`() = runTest {
        val viewModel = viewModel((1..12).map { leave("n-$it") })
        viewModel.askToDelete(viewModel.state.value.list.items[2])
        viewModel.confirmDelete()

        viewModel.loadMore()

        assertEquals((1..12).filter { it != 3 }.map { "n-$it" }, viewModel.ids())
    }

    @Test
    fun `deleting the last one on screen while the server holds more loads the list again`() = runTest {
        val viewModel = viewModel((1..11).map { leave("n-$it") })
        // Ten are shown and the eleventh waits on the next page.
        (1..10).forEach { number ->
            viewModel.askToDelete(viewModel.state.value.list.items.first { it.id == "n-$number" })
            viewModel.confirmDelete()
        }

        assertEquals(listOf("n-11"), viewModel.ids())
    }

    @Test
    fun `delete all asks first, then empties the list and says so`() = runTest {
        val viewModel = viewModel((1..12).map { leave("n-$it") })
        val shown = record(messenger)

        viewModel.askToDeleteAll()
        assertEquals(NotificationsDialog.DeleteAll, viewModel.state.value.dialog)
        viewModel.confirmDelete()

        assertEquals("deleteAll", server.calls.last())
        assertTrue(viewModel.state.value.list.isEmpty)
        assertFalse(viewModel.state.value.showsMenu)
        assertEquals(listOf(uiText(R.string.all_notification_delete_successfully)), shown.map { it.text })
    }

    @Test
    fun `confirming without an open question does nothing`() = runTest {
        val viewModel = viewModel(listOf(leave("n-1")))

        viewModel.confirmDelete()

        assertEquals(listOf("list(1)"), server.calls)
    }

    @Test
    fun `the sender's picture gets its full address`() = runTest {
        val viewModel = viewModel(emptyList())
        val withPicture = AppNotification(sender = PersonSummary(name = "Omar", profileImage = "profile/omar.jpg"))

        assertEquals(
            "https://example-bucket.s3.me-south-1.amazonaws.com/profile/omar.jpg",
            viewModel.senderImageUrl(withPicture),
        )
        assertNull(viewModel.senderImageUrl(AppNotification(sender = PersonSummary(name = "Omar"))))
        assertNull(viewModel.senderImageUrl(AppNotification()))
    }
}
