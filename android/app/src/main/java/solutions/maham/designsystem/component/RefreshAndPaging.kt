package solutions.maham.designsystem.component

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyItemScope
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import solutions.maham.R
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.PagingPhase
import solutions.maham.designsystem.text.asString
import solutions.maham.designsystem.text.toMessage
import solutions.maham.designsystem.theme.Spacing

// A further page is asked for when this many items are still below the last visible one.
private const val LOAD_AHEAD = 3

/**
 * Pull-to-refresh around scrolling content. The content must scroll (a `LazyColumn`, a column
 * with `verticalScroll`, or one of the state views), or the pull is never seen.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RefreshBox(
    isRefreshing: Boolean,
    onRefresh: () -> Unit,
    modifier: Modifier = Modifier,
    content: @Composable BoxScope.() -> Unit,
) {
    PullToRefreshBox(isRefreshing = isRefreshing, onRefresh = onRefresh, modifier = modifier, content = content)
}

/**
 * A list that loads page by page, with everything around it: the spinner of the first load,
 * the error view with "Try Again", the empty view, pull-to-refresh, and a last row that shows
 * the next page loading or failing.
 *
 * The ViewModel holds a [solutions.maham.core.paging.Pager] and exposes its state:
 *
 * ```
 * val sites by viewModel.sites.collectAsStateWithLifecycle()
 * PaginatedList(
 *     list = sites,
 *     onRefresh = viewModel::refresh,
 *     onLoadMore = viewModel::loadMore,
 *     onRetry = viewModel::retry,
 *     key = { it.id },
 * ) { site -> SiteCard(site) }
 * ```
 *
 * @param header rows above the items, such as a search field; they scroll with the list.
 * @param empty what to show when the server has no items.
 * @param onClearFilters set while a filter or a search is applied: an empty list then says that
 *   nothing matches and offers "Clear" ([NoMatchesState]) in place of [empty].
 */
@Composable
fun <T> PaginatedList(
    list: PagedList<T>,
    onRefresh: () -> Unit,
    onLoadMore: () -> Unit,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
    key: ((T) -> Any)? = null,
    contentPadding: PaddingValues = PaddingValues(Spacing.normal),
    itemSpacing: Dp = Spacing.medium,
    listState: LazyListState = rememberLazyListState(),
    header: (LazyListScope.() -> Unit)? = null,
    empty: @Composable () -> Unit = { EmptyState(title = stringResource(R.string.no_data_found)) },
    onClearFilters: (() -> Unit)? = null,
    item: @Composable LazyItemScope.(T) -> Unit,
) {
    val error = list.error
    RefreshBox(
        isRefreshing = list.phase == PagingPhase.REFRESHING,
        onRefresh = onRefresh,
        modifier = modifier,
    ) {
        when {
            list.items.isNotEmpty() -> LazyColumn(
                modifier = Modifier.fillMaxSize(),
                state = listState,
                contentPadding = contentPadding,
                verticalArrangement = Arrangement.spacedBy(itemSpacing),
            ) {
                header?.invoke(this)
                items(items = list.items, key = key, itemContent = item)
                when {
                    list.phase == PagingPhase.LOADING_MORE -> item(key = FOOTER_KEY) { LoadingMoreRow() }
                    error != null -> item(key = FOOTER_KEY) { LoadMoreFailedRow(error, onRetry) }
                }
            }
            error != null -> ErrorState(error = error, onRetry = onRetry)
            list.isEmpty -> if (onClearFilters != null) NoMatchesState(onClear = onClearFilters) else empty()
            else -> LoadingState()
        }
    }

    val loadMore by rememberUpdatedState(onLoadMore)
    val nearEnd by remember(listState) {
        derivedStateOf {
            val layout = listState.layoutInfo
            val lastVisible = layout.visibleItemsInfo.lastOrNull()?.index ?: return@derivedStateOf false
            lastVisible >= layout.totalItemsCount - 1 - LOAD_AHEAD
        }
    }
    // Keyed on the item count too: a page that does not fill the screen must ask for the next.
    LaunchedEffect(nearEnd, list.canLoadMore, list.items.size) {
        if (nearEnd && list.canLoadMore) loadMore()
    }
}

private const val FOOTER_KEY = "solutions.maham.paging.footer"

@Composable
private fun LoadingMoreRow() {
    Box(modifier = Modifier.fillMaxWidth().padding(Spacing.normal), contentAlignment = Alignment.Center) {
        CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
    }
}

@Composable
private fun LoadMoreFailedRow(error: Throwable, onRetry: () -> Unit) {
    val message = error.toMessage() ?: return
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = message.asString(),
            modifier = Modifier.weight(1f),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        SecondaryButton(text = stringResource(R.string.retry), onClick = onRetry, size = ButtonSize.COMPACT)
    }
}
