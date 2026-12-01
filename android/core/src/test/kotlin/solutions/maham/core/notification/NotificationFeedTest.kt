package solutions.maham.core.notification

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AppNotification
import solutions.maham.core.network.ApiException
import solutions.maham.core.paging.PagingPhase
import solutions.maham.core.repository.NotificationRepository

@OptIn(ExperimentalCoroutinesApi::class)
class NotificationFeedTest {

    /** A server holding [stored], newest first, that pages it the way the real one does. */
    private class FakeServer(var stored: List<AppNotification>) : NotificationRepository {
        val pagesAsked = mutableListOf<Int>()
        var failure: Exception? = null
        var gate: CompletableDeferred<Unit>? = null

        override suspend fun list(page: Int, pageSize: Int): List<AppNotification> {
            pagesAsked += page
            gate?.await()
            failure?.let { throw it }
            return stored.drop((page - 1) * pageSize).take(pageSize)
        }

        fun deleteOnServer(id: String) {
            stored = stored.filterNot { it.id == id }
        }

        override suspend fun markRead(notificationId: String) = Unit

        override suspend fun markAllRead() = Unit

        override suspend fun delete(notificationId: String) = Unit

        override suspend fun deleteAll() = Unit

        override suspend fun registerPushToken(pushToken: String, deviceId: String) = Unit
    }

    private fun notifications(count: Int) = (1..count).map { AppNotification(id = "n-$it", isRead = false) }

    private fun feedOver(count: Int, pageSize: Int = 3): Pair<NotificationFeed, FakeServer> {
        val server = FakeServer(notifications(count))
        return NotificationFeed(server, pageSize) to server
    }

    private fun NotificationFeed.ids() = state.value.items.map { it.id }

    @Test
    fun `the first page is loaded, and a full page means there may be more`() = runTest {
        val (feed, server) = feedOver(7)

        feed.refresh()

        assertEquals(listOf("n-1", "n-2", "n-3"), feed.ids())
        assertFalse(feed.state.value.endReached)
        assertEquals(PagingPhase.IDLE, feed.state.value.phase)
        assertEquals(listOf(1), server.pagesAsked)
    }

    @Test
    fun `a short page is the end, and an empty list is empty`() = runTest {
        val (short, _) = feedOver(2)
        short.refresh()
        assertTrue(short.state.value.endReached)
        assertFalse(short.state.value.isEmpty)

        val (empty, _) = feedOver(0)
        empty.refresh()
        assertTrue(empty.state.value.isEmpty)
    }

    @Test
    fun `further pages are appended until a short one`() = runTest {
        val (feed, server) = feedOver(7)
        feed.refresh()

        feed.loadMore()
        assertEquals(6, feed.ids().size)
        assertFalse(feed.state.value.endReached)

        feed.loadMore()
        assertEquals((1..7).map { "n-$it" }, feed.ids())
        assertTrue(feed.state.value.endReached)

        feed.loadMore()
        assertEquals(listOf(1, 2, 3), server.pagesAsked)
    }

    @Test
    fun `the phases show what is loading`() = runTest(UnconfinedTestDispatcher()) {
        val (feed, server) = feedOver(7)
        server.gate = CompletableDeferred()

        val first = launch { feed.refresh() }
        assertEquals(PagingPhase.LOADING_FIRST, feed.state.value.phase)
        server.gate?.complete(Unit)
        first.join()

        server.gate = CompletableDeferred()
        val more = launch { feed.loadMore() }
        assertEquals(PagingPhase.LOADING_MORE, feed.state.value.phase)
        // A second request while one is running is not sent.
        feed.loadMore()
        server.gate?.complete(Unit)
        more.join()
        assertEquals(listOf(1, 2), server.pagesAsked)

        server.gate = CompletableDeferred()
        val again = launch { feed.refresh() }
        assertEquals(PagingPhase.REFRESHING, feed.state.value.phase)
        assertEquals(6, feed.ids().size)
        server.gate?.complete(Unit)
        again.join()
        assertEquals(3, feed.ids().size)
    }

    @Test
    fun `after a delete the next entries are found without skipping or repeating any`() = runTest {
        val (feed, server) = feedOver(8)
        feed.refresh()
        feed.loadMore()
        assertEquals((1..6).map { "n-$it" }, feed.ids())

        // The user deletes one of the six on screen; the server's pages move up by one.
        server.deleteOnServer("n-2")
        feed.remove("n-2")
        server.pagesAsked.clear()
        feed.loadMore()

        assertEquals(listOf("n-1", "n-3", "n-4", "n-5", "n-6", "n-7", "n-8"), feed.ids())
        assertTrue(feed.state.value.endReached)
        // Five on screen: the next unseen entry sits on page two, which overlaps what is shown.
        assertEquals(listOf(2, 3), server.pagesAsked)
    }

    @Test
    fun `after a delete a page's worth of unseen entries is gathered across pages`() = runTest {
        val (feed, server) = feedOver(12)
        feed.refresh()
        server.deleteOnServer("n-1")
        feed.remove("n-1")

        feed.loadMore()

        assertEquals(listOf("n-2", "n-3", "n-4", "n-5", "n-6"), feed.ids())
        assertFalse(feed.state.value.endReached)
    }

    @Test
    fun `a failed first load shows the error, and retry loads again`() = runTest {
        val (feed, server) = feedOver(4)
        server.failure = ApiException.NoConnection()

        feed.refresh()
        assertTrue(feed.state.value.error is ApiException.NoConnection)
        assertTrue(feed.ids().isEmpty())

        server.failure = null
        feed.retry()
        assertNull(feed.state.value.error)
        assertEquals(3, feed.ids().size)
    }

    @Test
    fun `a failed further page keeps the list and stops loading until retry`() = runTest {
        val (feed, server) = feedOver(7)
        feed.refresh()
        server.failure = ApiException.Timeout()

        feed.loadMore()
        assertTrue(feed.state.value.error is ApiException.Timeout)
        assertEquals(3, feed.ids().size)
        feed.loadMore()
        assertEquals(listOf(1, 2), server.pagesAsked)

        server.failure = null
        feed.retry()
        assertNull(feed.state.value.error)
        assertEquals(6, feed.ids().size)
    }

    @Test
    fun `a failed refresh keeps the list, and retry refreshes`() = runTest {
        val (feed, server) = feedOver(7)
        feed.refresh()
        feed.loadMore()
        server.failure = ApiException.NoConnection()

        feed.refresh()
        assertEquals(6, feed.ids().size)
        assertTrue(feed.state.value.error is ApiException.NoConnection)

        server.failure = null
        server.pagesAsked.clear()
        feed.retry()
        assertEquals(listOf(1), server.pagesAsked)
        assertEquals(3, feed.ids().size)
    }

    @Test
    fun `a refresh overtakes a slower page`() = runTest(UnconfinedTestDispatcher()) {
        val (feed, server) = feedOver(7)
        feed.refresh()
        val slow = CompletableDeferred<Unit>()
        server.gate = slow
        val more = launch { feed.loadMore() }

        server.gate = null
        feed.refresh()
        slow.complete(Unit)
        more.join()

        assertEquals(listOf("n-1", "n-2", "n-3"), feed.ids())
        assertEquals(PagingPhase.IDLE, feed.state.value.phase)
    }

    @Test
    fun `entries are marked read one by one or all at once`() = runTest {
        val (feed, _) = feedOver(3)
        feed.refresh()

        feed.markRead("n-2")
        assertEquals(listOf(true, false, true), feed.state.value.items.map { it.isUnread })

        feed.markAllRead()
        assertTrue(feed.state.value.items.none { it.isUnread })
    }

    @Test
    fun `clearing leaves an empty list that asks for nothing more`() = runTest {
        val (feed, server) = feedOver(7)
        feed.refresh()

        feed.clear()

        assertTrue(feed.state.value.isEmpty)
        feed.loadMore()
        assertEquals(listOf(1), server.pagesAsked)
    }
}
