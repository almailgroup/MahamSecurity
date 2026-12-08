package solutions.maham.feature.policy

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.model.PolicyDocument
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.clearAction
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "My Policy": the policies addressed to the signed-in user. */
@Composable
fun MyPoliciesScreen(viewModel: MyPoliciesViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    MyPoliciesContent(
        state = state,
        search = viewModel.search,
        onBack = onBack,
        onRefresh = viewModel::refresh,
        onLoadMore = viewModel::loadMore,
        onRetry = viewModel::retry,
        documentUrl = viewModel::documentUrl,
    )
}

@Composable
internal fun MyPoliciesContent(
    state: MyPoliciesUiState,
    search: TextFieldState,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
    onLoadMore: () -> Unit,
    onRetry: () -> Unit,
    documentUrl: (PolicyDocument) -> String?,
    modifier: Modifier = Modifier,
) {
    // Kept by id: the list may be loaded again while the sheet is open.
    var shownId by rememberSaveable { mutableStateOf<String?>(null) }
    MahamScreen(title = stringResource(R.string.my_policy), modifier = modifier, onBack = onBack) { padding ->
        Column(modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)) {
            SearchField(state = search, modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small))
            PaginatedList(
                list = state.list,
                onRefresh = onRefresh,
                onLoadMore = onLoadMore,
                onRetry = onRetry,
                modifier = Modifier.fillMaxSize(),
                key = { policy -> policy.id ?: policy.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                onClearFilters = search.clearAction(),
                empty = { EmptyState(title = stringResource(R.string.no_policy_found), icon = painterResource(R.drawable.ic_note)) },
            ) { policy ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    PolicyCard(
                        policy = policy,
                        zone = state.zone,
                        onOpen = { shownId = policy.id },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }

    state.list.items.firstOrNull { it.id != null && it.id == shownId }?.let { policy ->
        PolicyDetailsSheet(policy = policy, zone = state.zone, documentUrl = documentUrl, onDismiss = { shownId = null })
    }
}
