package solutions.maham.core.notification

import java.util.concurrent.atomic.AtomicInteger
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import solutions.maham.core.model.AppNotification
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.paging.PagingPhase
import solutions.maham.core.repository.NotificationRepository

/**
 * The notification list, loaded page by page, that can also lose entries: the user deletes
 * notifications while the list is open.
 *
 * That is why the next page is worked out from the number of entries on screen and not from a
 * page counter. After a delete the server's pages have moved up by one entry; asking for "the
 * page after the last one" would skip it. When the count is no longer a whole number of pages,
 * the page that holds the next unseen entry overlaps what is shown, and pages are read until a
 * page's worth of unseen entries is found.
 */
class NotificationFeed(
    private val repository: NotificationRepository,
    private val pageSize: Int = Pager.DEFAULT_PAGE_SIZE,
) {
    init {
        require(pageSize > 0) { "pageSize must be positive" }
    }

    private val current = MutableStateFlow(PagedList<AppNotification>())

    val state: StateFlow<PagedList<AppNotification>> = current.asStateFlow()

    // Raised by every refresh, so that a slower, older load can tell it has been overtaken.
    private val generation = AtomicInteger()

    @Volatile
    private var refreshFailed = false

    /** Loads the first page again. Entries already shown stay until it has arrived. */
    suspend fun refresh() {
        val mine = generation.incrementAndGet()
        current.update {
            it.copy(
                phase = if (it.items.isEmpty()) PagingPhase.LOADING_FIRST else PagingPhase.REFRESHING,
                error = null,
            )
        }
        guarded(mine, isRefresh = true) {
            val page = repository.list(1, pageSize)
            settle(mine) { PagedList(items = page, endReached = page.size < pageSize) }
        }
    }

    /** Loads the next entries. Does nothing while a load is running, after the end, or after a failure. */
    suspend fun loadMore() {
        if (!current.value.canLoadMore) return
        val mine = generation.get()
        var claimed = false
        current.update {
            claimed = it.phase == PagingPhase.IDLE
            if (claimed) it.copy(phase = PagingPhase.LOADING_MORE, error = null) else it
        }
        if (!claimed) return
        guarded(mine, isRefresh = false) { append(mine) }
    }

    /** Repeats the load that failed. */
    suspend fun retry() {
        val state = current.value
        if (state.error == null || state.phase != PagingPhase.IDLE) return
        if (state.items.isEmpty() || refreshFailed) {
            refresh()
        } else {
            current.update { it.copy(error = null) }
            loadMore()
        }
    }

    fun markRead(notificationId: String) = edit { items ->
        items.map { if (it.id == notificationId) it.markedRead() else it }
    }

    fun markAllRead() = edit { items -> items.map(AppNotification::markedRead) }

    fun remove(notificationId: String) = edit { items -> items.filterNot { it.id == notificationId } }

    /** After "delete all": the server has none left, so there is nothing further to load. */
    fun clear() {
        generation.incrementAndGet()
        current.value = PagedList(endReached = true)
    }

    private fun edit(change: (List<AppNotification>) -> List<AppNotification>) {
        current.update { it.copy(items = change(it.items)) }
    }

    private suspend fun append(mine: Int) {
        val shown = current.value.items
        var page = shown.size / pageSize + 1
        val seen = shown.mapNotNullTo(HashSet()) { it.id }
        val additions = mutableListOf<AppNotification>()
        var reachedEnd = false
        // On a page boundary one request is enough. Otherwise the loop runs until it has
        // gathered a page of unseen entries; the cap stops a server that never ends.
        val isAligned = shown.size % pageSize == 0
        var scans = 0
        while (additions.size < pageSize && !reachedEnd && scans < MAX_SCANS) {
            val result = repository.list(page, pageSize)
            if (result.size < pageSize) reachedEnd = true
            for (item in result) {
                val id = item.id
                if (id != null && !seen.add(id)) continue
                additions += item
                if (!isAligned && additions.size == pageSize) break
            }
            if (isAligned) break
            page++
            scans++
        }
        val endReached = if (isAligned) reachedEnd else reachedEnd && additions.size < pageSize
        settle(mine) { it.copy(items = it.items + additions, phase = PagingPhase.IDLE, endReached = endReached) }
    }

    private suspend fun guarded(mine: Int, isRefresh: Boolean, load: suspend () -> Unit) {
        try {
            load()
        } catch (cancelled: CancellationException) {
            settle(mine) { it.copy(phase = PagingPhase.IDLE) }
            throw cancelled
        } catch (failure: Exception) {
            settle(mine) {
                refreshFailed = isRefresh
                it.copy(phase = PagingPhase.IDLE, error = failure)
            }
        }
    }

    private fun settle(mine: Int, change: (PagedList<AppNotification>) -> PagedList<AppNotification>) {
        current.update { if (generation.get() == mine) change(it) else it }
    }

    private companion object {
        const val MAX_SCANS = 50
    }
}
