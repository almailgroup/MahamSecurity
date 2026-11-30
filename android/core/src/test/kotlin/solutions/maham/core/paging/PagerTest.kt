package solutions.maham.core.paging

import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.cancelAndJoin
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.network.ApiResult

@OptIn(ExperimentalCoroutinesApi::class)
class PagerTest {

    private class Source(private val size: Int, private val reportsTotal: Boolean = true) {
        val calls = mutableListOf<Pair<Int, Int>>()
        var failure: Exception? = null

        fun page(page: Int, pageSize: Int): Page<Int> {
            calls += page to pageSize
            failure?.let { throw it }
            val items = (0 until size).drop((page - 1) * pageSize).take(pageSize)
            return Page(items, size.takeIf { reportsTotal })
        }
    }

    @Test
    fun `refresh loads the first page`() = runTest {
        val source = Source(size = 25)
        val pager = Pager(pageSize = 10, fetch = source::page)

        pager.refresh()

        assertEquals(PagedList((0 until 10).toList()), pager.state.value)
        assertEquals(listOf(1 to 10), source.calls)
        assertTrue(pager.state.value.canLoadMore)
    }

    @Test
    fun `load more appends pages until the total is reached`() = runTest {
        val source = Source(size = 25)
        val pager = Pager(pageSize = 10, fetch = source::page)

        pager.refresh()
        pager.loadMore()
        assertEquals((0 until 20).toList(), pager.state.value.items)
        assertFalse(pager.state.value.endReached)

        pager.loadMore()
        assertEquals((0 until 25).toList(), pager.state.value.items)
        assertTrue(pager.state.value.endReached)

        pager.loadMore()
        assertEquals(listOf(1 to 10, 2 to 10, 3 to 10), source.calls)
    }

    @Test
    fun `a total equal to a whole number of pages ends without an extra request`() = runTest {
        val source = Source(size = 20)
        val pager = Pager(pageSize = 10, fetch = source::page)

        pager.refresh()
        pager.loadMore()

        assertTrue(pager.state.value.endReached)
        assertEquals(2, source.calls.size)
    }

    @Test
    fun `without a total a short page is the end`() = runTest {
        val source = Source(size = 13, reportsTotal = false)
        val pager = Pager(pageSize = 10, fetch = source::page)

        pager.refresh()
        assertFalse(pager.state.value.endReached)
        pager.loadMore()

        assertTrue(pager.state.value.endReached)
        assertEquals(13, pager.state.value.items.size)
    }

    @Test
    fun `without a total a full last page needs one empty page to end`() = runTest {
        val source = Source(size = 10, reportsTotal = false)
        val pager = Pager(pageSize = 10, fetch = source::page)

        pager.refresh()
        assertFalse(pager.state.value.endReached)
        pager.loadMore()

        assertTrue(pager.state.value.endReached)
        assertEquals(10, pager.state.value.items.size)
    }

    @Test
    fun `an empty list is empty and ended`() = runTest {
        val pager = Pager(fetch = Source(size = 0)::page)

        assertFalse(pager.state.value.isEmpty)
        pager.refresh()

        assertTrue(pager.state.value.isEmpty)
        assertFalse(pager.state.value.canLoadMore)
    }

    @Test
    fun `the phase tells a first load from a refresh and from a further page`() = runTest {
        val gate = CompletableDeferred<Unit>()
        val source = Source(size = 30)
        val pager = Pager(pageSize = 10) { page, size ->
            gate.await()
            source.page(page, size)
        }

        val first = launch { pager.refresh() }
        runCurrent()
        assertEquals(PagingPhase.LOADING_FIRST, pager.state.value.phase)
        gate.complete(Unit)
        first.join()
        assertEquals(PagingPhase.IDLE, pager.state.value.phase)
    }

    @Test
    fun `a refresh with items on screen keeps them until the new page arrives`() = runTest {
        var gate = CompletableDeferred<Unit>().apply { complete(Unit) }
        var offset = 0
        val pager = Pager(pageSize = 2) { page, size ->
            gate.await()
            Page(List(size) { offset + (page - 1) * size + it }, total = 100)
        }
        pager.refresh()

        gate = CompletableDeferred()
        offset = 50
        val refresh = launch { pager.refresh() }
        runCurrent()
        assertEquals(PagedList(listOf(0, 1), PagingPhase.REFRESHING), pager.state.value)
        gate.complete(Unit)
        refresh.join()

        assertEquals(PagedList(listOf(50, 51)), pager.state.value)
    }

    @Test
    fun `a failed first load shows the error and retry loads the first page`() = runTest {
        val source = Source(size = 5)
        val failure = IllegalStateException("offline")
        source.failure = failure
        val pager = Pager(pageSize = 10, fetch = source::page)

        pager.refresh()
        assertSame(failure, pager.state.value.error)
        assertTrue(pager.state.value.items.isEmpty())
        assertFalse(pager.state.value.isEmpty)

        source.failure = null
        pager.retry()

        assertNull(pager.state.value.error)
        assertEquals((0 until 5).toList(), pager.state.value.items)
        assertEquals(listOf(1 to 10, 1 to 10), source.calls)
    }

    @Test
    fun `a failed further page keeps the items and stops loading until retry`() = runTest {
        val source = Source(size = 25)
        val pager = Pager(pageSize = 10, fetch = source::page)
        pager.refresh()

        source.failure = IllegalStateException("offline")
        pager.loadMore()
        assertEquals(10, pager.state.value.items.size)
        assertFalse(pager.state.value.canLoadMore)

        // A list that reaches its end again must not hammer a failing server.
        pager.loadMore()
        assertEquals(2, source.calls.size)

        source.failure = null
        pager.retry()

        assertEquals((0 until 20).toList(), pager.state.value.items)
        assertEquals(listOf(1 to 10, 2 to 10, 2 to 10), source.calls)
    }

    @Test
    fun `retry after a failed refresh repeats the refresh, not the next page`() = runTest {
        val source = Source(size = 25)
        val pager = Pager(pageSize = 10, fetch = source::page)
        pager.refresh()
        pager.loadMore()

        source.failure = IllegalStateException("offline")
        pager.refresh()
        assertEquals(20, pager.state.value.items.size)

        source.failure = null
        pager.retry()

        assertEquals((0 until 10).toList(), pager.state.value.items)
        assertEquals(1 to 10, source.calls.last())
    }

    @Test
    fun `retry does nothing without an error`() = runTest {
        val source = Source(size = 25)
        val pager = Pager(pageSize = 10, fetch = source::page)
        pager.refresh()

        pager.retry()

        assertEquals(1, source.calls.size)
    }

    @Test
    fun `a refresh overtakes a page that is still loading`() = runTest {
        val slowPage = CompletableDeferred<Page<Int>>()
        val pager = Pager(pageSize = 2) { page, _ ->
            if (page == 2) slowPage.await() else Page(listOf(1, 2), total = 10)
        }
        pager.refresh()

        val more = launch { pager.loadMore() }
        runCurrent()
        assertEquals(PagingPhase.LOADING_MORE, pager.state.value.phase)
        pager.refresh()
        slowPage.complete(Page(listOf(98, 99), total = 10))
        more.join()

        assertEquals(PagedList(listOf(1, 2)), pager.state.value)
    }

    @Test
    fun `only one further page loads at a time`() = runTest {
        val gate = CompletableDeferred<Unit>()
        val source = Source(size = 50)
        val pager = Pager(pageSize = 10) { page, size ->
            if (page > 1) gate.await()
            source.page(page, size)
        }
        pager.refresh()

        val first = launch { pager.loadMore() }
        val second = launch { pager.loadMore() }
        runCurrent()
        gate.complete(Unit)
        first.join()
        second.join()

        assertEquals(20, pager.state.value.items.size)
        assertEquals(2, source.calls.size)
    }

    @Test
    fun `a cancelled load leaves the list idle and passes the cancellation on`() = runTest {
        val gate = CompletableDeferred<Unit>()
        val pager = Pager<Int>(pageSize = 10) { _, _ ->
            gate.await()
            Page(emptyList())
        }

        val load = launch { pager.refresh() }
        runCurrent()
        load.cancelAndJoin()

        assertEquals(PagedList<Int>(), pager.state.value)
        assertTrue(load.isCancelled)
    }

    @Test
    fun `a cancellation thrown by the fetch is not shown as an error`() = runTest {
        val pager = Pager<Int> { _, _ -> throw CancellationException("gone") }

        val thrown = runCatching { pager.refresh() }.exceptionOrNull()

        assertTrue(thrown is CancellationException)

        assertNull(pager.state.value.error)
    }

    @Test
    fun `edit changes the loaded items in place`() = runTest {
        val pager = Pager(pageSize = 10, fetch = Source(size = 3)::page)
        pager.refresh()

        pager.edit { items -> items - 1 }

        assertEquals(listOf(0, 2), pager.state.value.items)
    }

    @Test
    fun `an api result becomes a page with its total`() {
        assertEquals(Page(listOf("a"), total = 7), ApiResult(listOf("a"), total = 7).toPage())
    }

    @Test
    fun `a page size below one is refused`() {
        assertThrows(IllegalArgumentException::class.java) { Pager<Int>(pageSize = 0) { _, _ -> Page(emptyList()) } }
    }
}
