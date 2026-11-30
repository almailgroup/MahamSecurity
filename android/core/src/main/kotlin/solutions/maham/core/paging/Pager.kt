package solutions.maham.core.paging

import java.util.concurrent.atomic.AtomicInteger
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import solutions.maham.core.network.ApiResult

/**
 * One page as a list endpoint returns it.
 *
 * @property total the size of the whole list (`meta.total`), when the server sends it.
 */
data class Page<T>(val items: List<T>, val total: Int? = null)

fun <T> ApiResult<List<T>>.toPage(): Page<T> = Page(data, total)

/** What a paged list is doing right now. */
enum class PagingPhase {
    IDLE,

    /** The first page is being loaded and there is nothing to show yet. */
    LOADING_FIRST,

    /** The first page is being loaded again while the old items stay on screen. */
    REFRESHING,

    LOADING_MORE,
}

/**
 * A paged list as a screen draws it.
 *
 * @property error the failure of the last load. With no [items] it replaces the list; with
 *   items it belongs to the row at the end of the list, and loading goes on only after
 *   [Pager.retry].
 * @property endReached true when the server has no further page.
 */
data class PagedList<T>(
    val items: List<T> = emptyList(),
    val phase: PagingPhase = PagingPhase.IDLE,
    val error: Throwable? = null,
    val endReached: Boolean = false,
) {
    val isEmpty: Boolean
        get() = items.isEmpty() && phase == PagingPhase.IDLE && error == null && endReached

    val canLoadMore: Boolean
        get() = phase == PagingPhase.IDLE && error == null && !endReached && items.isNotEmpty()
}

/**
 * Loads a list page by page. Pages are counted from 1, as the server counts them.
 *
 * A ViewModel owns one pager per list, exposes [state] and calls [refresh] when the screen
 * opens, when the user pulls to refresh and when a filter changes:
 *
 * ```
 * private val pager = Pager { page, size ->
 *     apiCall { service.sites(queryParams { page(page, size); put("search", query) }) }.toPage()
 * }
 * ```
 *
 * A refresh always wins: the result of a load that was running when it started is dropped.
 */
class Pager<T>(
    private val pageSize: Int = DEFAULT_PAGE_SIZE,
    private val fetch: suspend (page: Int, pageSize: Int) -> Page<T>,
) {
    init {
        require(pageSize > 0) { "pageSize must be positive" }
    }

    private val current = MutableStateFlow(PagedList<T>())

    val state: StateFlow<PagedList<T>> = current.asStateFlow()

    // Raised by every refresh, so that a slower, older load can tell it has been overtaken.
    private val generation = AtomicInteger()

    @Volatile
    private var loadedPages = 0

    // Which load a retry has to repeat when items are on screen: a refresh or the next page.
    @Volatile
    private var refreshFailed = false

    /** Loads the first page again. Items already shown stay until the new page has arrived. */
    suspend fun refresh() {
        val mine = generation.incrementAndGet()
        current.update {
            it.copy(
                phase = if (it.items.isEmpty()) PagingPhase.LOADING_FIRST else PagingPhase.REFRESHING,
                error = null,
            )
        }
        load(mine, page = 1, isRefresh = true) { page -> page.items }
    }

    /** Loads the next page. Does nothing while a load is running, after the end, or after a failure. */
    suspend fun loadMore() {
        if (!current.value.canLoadMore) return
        append()
    }

    /** Repeats the load that failed: the first page when nothing is shown, else the next page. */
    suspend fun retry() {
        val state = current.value
        if (state.error == null || state.phase != PagingPhase.IDLE) return
        if (state.items.isEmpty() || refreshFailed) refresh() else append()
    }

    /** Changes the loaded items in place, for an item that was edited or removed on another screen. */
    fun edit(change: (List<T>) -> List<T>) {
        current.update { it.copy(items = change(it.items)) }
    }

    private suspend fun append() {
        val mine = generation.get()
        var claimed = false
        current.update {
            claimed = it.phase == PagingPhase.IDLE
            if (claimed) it.copy(phase = PagingPhase.LOADING_MORE, error = null) else it
        }
        if (!claimed) return
        load(mine, page = loadedPages + 1, isRefresh = false) { page -> current.value.items + page.items }
    }

    private suspend fun load(mine: Int, page: Int, isRefresh: Boolean, merge: (Page<T>) -> List<T>) {
        val result = try {
            fetch(page, pageSize)
        } catch (cancelled: CancellationException) {
            settle(mine) { it.copy(phase = PagingPhase.IDLE) }
            throw cancelled
        } catch (failure: Exception) {
            settle(mine) {
                refreshFailed = isRefresh
                it.copy(phase = PagingPhase.IDLE, error = failure)
            }
            return
        }
        settle(mine) {
            val items = merge(result)
            loadedPages = page
            PagedList(
                items = items,
                endReached = result.items.isEmpty() ||
                    (result.total?.let { total -> items.size >= total } ?: (result.items.size < pageSize)),
            )
        }
    }

    private fun settle(mine: Int, change: (PagedList<T>) -> PagedList<T>) {
        current.update { if (generation.get() == mine) change(it) else it }
    }

    companion object {
        /** The page size most Flutter lists ask for. */
        const val DEFAULT_PAGE_SIZE = 10
    }
}
