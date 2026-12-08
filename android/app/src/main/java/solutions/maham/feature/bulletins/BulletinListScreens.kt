package solutions.maham.feature.bulletins

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.bulletin.BulletinKind
import solutions.maham.core.model.Bulletin
import solutions.maham.core.policy.PolicyAudience
import solutions.maham.core.policy.PolicyFilter
import solutions.maham.core.policy.PolicyStatusFilter
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.TabLabel
import solutions.maham.designsystem.component.clearAction
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.policy.labelRes

/**
 * The reader of the items addressed to the signed-in user: one screen with two tabs, News and
 * Announcements, each with its own list and search. "My News" and "My Announcements" open it
 * on their tab.
 *
 * @param viewModelOf the list of a tab; each tab keeps its own while the screen is open.
 */
@Composable
internal fun BulletinReaderScreen(initial: BulletinKind, viewModelOf: @Composable (BulletinKind) -> MyBulletinsViewModel, onBack: () -> Unit) {
    var selected by rememberSaveable { mutableStateOf(initial) }
    val viewModel = viewModelOf(selected)
    val state by viewModel.state.collectAsStateWithLifecycle()
    MyBulletinsContent(
        state = state,
        search = viewModel.search,
        onBack = onBack,
        onRefresh = viewModel::refresh,
        onLoadMore = viewModel::loadMore,
        onRetry = viewModel::retry,
        fileUrl = viewModel::fileUrl,
        onFileUnavailable = viewModel::fileUnavailable,
        tabs = { BulletinTabs(selected = selected, onSelect = { selected = it }) },
    )
}

/** News and Announcements, side by side above the search. */
@Composable
private fun BulletinTabs(selected: BulletinKind, onSelect: (BulletinKind) -> Unit) {
    PrimaryTabRow(selectedTabIndex = READER_TABS.indexOf(selected), containerColor = MaterialTheme.colorScheme.surface) {
        READER_TABS.forEach { kind ->
            Tab(selected = kind == selected, onClick = { onSelect(kind) }, text = { TabLabel(stringResource(kind.tabTitle)) })
        }
    }
}

private val READER_TABS = listOf(BulletinKind.NEWS, BulletinKind.ANNOUNCEMENT)

@Composable
internal fun MyBulletinsContent(
    state: MyBulletinsUiState,
    search: TextFieldState,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
    onLoadMore: () -> Unit,
    onRetry: () -> Unit,
    fileUrl: (String?) -> String?,
    onFileUnavailable: () -> Unit,
    modifier: Modifier = Modifier,
    tabs: @Composable () -> Unit = {},
) {
    // Kept by id: the list may be loaded again while the sheet is open.
    var shownId by rememberSaveable { mutableStateOf<String?>(null) }
    MahamScreen(title = stringResource(state.kind.myTitle), modifier = modifier, onBack = onBack) { padding ->
        Column(modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)) {
            tabs()
            SearchField(state = search, modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small))
            PaginatedList(
                list = state.list,
                onRefresh = onRefresh,
                onLoadMore = onLoadMore,
                onRetry = onRetry,
                modifier = Modifier.fillMaxSize(),
                key = { bulletin -> bulletin.id ?: bulletin.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                onClearFilters = search.clearAction(),
                empty = { EmptyState(title = stringResource(state.kind.emptyTitle), icon = painterResource(R.drawable.ic_bell)) },
            ) { bulletin ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    BulletinCard(
                        bulletin = bulletin,
                        zone = state.zone,
                        onOpen = { shownId = bulletin.id },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }

    state.list.items.firstOrNull { it.id != null && it.id == shownId }?.let { bulletin ->
        BulletinDetailsSheet(
            kind = state.kind,
            bulletin = bulletin,
            zone = state.zone,
            fileUrl = fileUrl,
            onUnavailable = onFileUnavailable,
            onDismiss = { shownId = null },
        )
    }
}

/** "Create News" and "Create Announcement": the company's own items, for the company and its roles. */
@Composable
fun CompanyBulletinsScreen(
    viewModel: CompanyBulletinsViewModel,
    onBack: () -> Unit,
    onOpenForm: (bulletinJson: String?) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is CompanyBulletinsEvent.OpenForm -> onOpenForm(event.bulletinJson)
            }
        }
    }
    CompanyBulletinsContent(
        state = state,
        search = viewModel.search,
        onBack = onBack,
        actions = CompanyBulletinsActions(
            onRefresh = viewModel::refresh,
            onLoadMore = viewModel::loadMore,
            onRetry = viewModel::retry,
            onAdd = viewModel::add,
            onEdit = viewModel::edit,
            onChangeStatus = viewModel::askToChangeStatus,
            onDelete = viewModel::askToDelete,
            onConfirm = viewModel::confirm,
            onDismissConfirmation = viewModel::dismissConfirmation,
            onOpenFilter = viewModel::openFilter,
            onDismissFilter = viewModel::dismissFilter,
            onChooseAudience = viewModel::chooseAudience,
            onChooseStatus = viewModel::chooseStatus,
            onApplyFilter = viewModel::applyFilter,
            onClearFilter = viewModel::clearFilter,
            onClearFilterAndSearch = viewModel::clearFilterAndSearch,
            fileUrl = viewModel::fileUrl,
            onFileUnavailable = viewModel::fileUnavailable,
        ),
    )
}

/** What the list, its cards, its dialogs and its filter can do. */
internal class CompanyBulletinsActions(
    val onRefresh: () -> Unit = {},
    val onLoadMore: () -> Unit = {},
    val onRetry: () -> Unit = {},
    val onAdd: () -> Unit = {},
    val onEdit: (Bulletin) -> Unit = {},
    val onChangeStatus: (Bulletin) -> Unit = {},
    val onDelete: (Bulletin) -> Unit = {},
    val onConfirm: () -> Unit = {},
    val onDismissConfirmation: () -> Unit = {},
    val onOpenFilter: () -> Unit = {},
    val onDismissFilter: () -> Unit = {},
    val onChooseAudience: (PolicyAudience?) -> Unit = {},
    val onChooseStatus: (PolicyStatusFilter) -> Unit = {},
    val onApplyFilter: () -> Unit = {},
    val onClearFilter: () -> Unit = {},
    val onClearFilterAndSearch: () -> Unit = {},
    val fileUrl: (String?) -> String? = { null },
    val onFileUnavailable: () -> Unit = {},
)

@Composable
internal fun CompanyBulletinsContent(
    state: CompanyBulletinsUiState,
    search: TextFieldState,
    onBack: () -> Unit,
    actions: CompanyBulletinsActions,
    modifier: Modifier = Modifier,
) {
    val rights = state.rights
    val kind = state.kind
    var shownId by rememberSaveable { mutableStateOf<String?>(null) }
    MahamScreen(
        title = stringResource(kind.companyTitle),
        modifier = modifier,
        onBack = onBack,
        actions = { if (rights.canView) FilterButton(isApplied = state.filter.isApplied, onClick = actions.onOpenFilter) },
        bottomBar = {
            if (rights.canView && rights.canAdd) {
                AddButtonBar(text = stringResource(kind.addTitle), onClick = actions.onAdd)
            }
        },
    ) { padding ->
        if (!rights.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = Modifier.padding(padding))
            return@MahamScreen
        }
        Column(modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)) {
            SearchField(state = search, modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small))
            PaginatedList(
                list = state.list,
                onRefresh = actions.onRefresh,
                onLoadMore = actions.onLoadMore,
                onRetry = actions.onRetry,
                modifier = Modifier.fillMaxSize(),
                key = { bulletin -> bulletin.id ?: bulletin.hashCode() },
                // Room under the last card for the add button.
                contentPadding = PaddingValues(start = Spacing.normal, top = Spacing.normal, end = Spacing.normal, bottom = 88.dp),
                itemSpacing = Spacing.normal,
                onClearFilters = actions.onClearFilterAndSearch.takeIf { state.filter.isApplied || search.text.isNotEmpty() },
                empty = {
                    EmptyState(
                        title = stringResource(kind.emptyTitle),
                        // The add button is at the bottom of the screen, not in the corner the Flutter hints name.
                        icon = painterResource(R.drawable.ic_bell),
                    )
                },
            ) { bulletin ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    BulletinCard(
                        bulletin = bulletin,
                        zone = state.zone,
                        onOpen = { shownId = bulletin.id },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                        actions = BulletinCardActions(
                            canChangeStatus = rights.canChangeStatus,
                            canEdit = rights.canEdit,
                            canDelete = rights.canDelete,
                            onChangeStatus = { actions.onChangeStatus(bulletin) },
                            onEdit = { actions.onEdit(bulletin) },
                            onDelete = { actions.onDelete(bulletin) },
                        ),
                    )
                }
            }
        }
    }

    state.list.items.firstOrNull { it.id != null && it.id == shownId }?.let { bulletin ->
        BulletinDetailsSheet(
            kind = kind,
            bulletin = bulletin,
            zone = state.zone,
            fileUrl = actions.fileUrl,
            onUnavailable = actions.onFileUnavailable,
            onDismiss = { shownId = null },
        )
    }
    state.filterDraft?.let { draft -> BulletinFilterSheet(state, draft, actions) }
    state.confirmation?.let { confirmation -> BulletinConfirmationDialog(state, confirmation, actions) }
}

@Composable
private fun BulletinConfirmationDialog(state: CompanyBulletinsUiState, confirmation: BulletinConfirmation, actions: CompanyBulletinsActions) {
    when (confirmation) {
        is BulletinConfirmation.ChangeStatus -> {
            val isActive = confirmation.bulletin.isActive
            // The dialog names the status the item will get, as in the Flutter app.
            val next = stringResource(if (isActive) R.string.in_active else R.string.active)
            ConfirmationDialog(
                title = next,
                message = stringResource(state.kind.statusQuestion(isActive)),
                confirmLabel = next,
                onConfirm = actions.onConfirm,
                onDismiss = actions.onDismissConfirmation,
                confirmLoading = state.isWorking,
            )
        }
        is BulletinConfirmation.Delete -> ConfirmationDialog(
            title = stringResource(R.string.delete),
            message = stringResource(R.string.delete_desc),
            confirmLabel = stringResource(R.string.delete),
            onConfirm = actions.onConfirm,
            onDismiss = actions.onDismissConfirmation,
            destructive = true,
            confirmLoading = state.isWorking,
        )
    }
}

/** Narrows the list by who the items are for and by status. Nothing changes before "Apply". */
@Composable
private fun BulletinFilterSheet(state: CompanyBulletinsUiState, draft: PolicyFilter, actions: CompanyBulletinsActions) {
    MahamBottomSheet(onDismiss = actions.onDismissFilter) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal)) {
            FilterHeading(subtitle = stringResource(state.kind.listName))
        }
        FilterGroup(stringResource(R.string.visible_to)) {
            ChoiceRow(label = stringResource(R.string.all), selected = draft.audience == null, onClick = { actions.onChooseAudience(null) })
            PolicyAudience.entries.forEach { audience ->
                ChoiceRow(
                    label = stringResource(audience.labelRes),
                    selected = draft.audience == audience,
                    onClick = { actions.onChooseAudience(audience) },
                )
            }
        }
        FilterGroup(stringResource(R.string.status)) {
            PolicyStatusFilter.entries.forEach { status ->
                ChoiceRow(
                    label = stringResource(status.labelRes),
                    selected = draft.status == status,
                    onClick = { actions.onChooseStatus(status) },
                )
            }
        }
        Column(modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small)) {
            FilterButtons(canClear = state.filter.isApplied, onClear = actions.onClearFilter, onApply = actions.onApplyFilter)
        }
    }
}

@Composable
private fun FilterGroup(title: String, content: @Composable () -> Unit) {
    Text(
        text = title,
        modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.medium).semantics { heading() },
        style = MaterialTheme.typography.titleSmall,
    )
    Column(modifier = Modifier.selectableGroup()) { content() }
}

private val PolicyStatusFilter.labelRes: Int
    get() = when (this) {
        PolicyStatusFilter.ALL -> R.string.all
        PolicyStatusFilter.ACTIVE -> R.string.active
        PolicyStatusFilter.INACTIVE -> R.string.in_active
    }
