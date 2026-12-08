package solutions.maham.feature.peer

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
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
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.format.DateTimeFormatter
import solutions.maham.R
import solutions.maham.core.peer.PeerVerificationStatus
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterDateRow
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.RefreshBox
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.TopBarAction
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Peer Verification" of the company, its roles and site supervisors. */
@Composable
internal fun PeerVerificationListScreen(
    viewModel: PeerVerificationListViewModel,
    onBack: () -> Unit,
    onOpenDetails: (peerVerificationId: String) -> Unit,
    onAssign: () -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is PeerVerificationListEvent.OpenDetails -> onOpenDetails(event.peerVerificationId)
                PeerVerificationListEvent.OpenAssign -> onAssign()
            }
        }
    }
    val rights = state.rights
    MahamScreen(
        title = stringResource(R.string.peer_verification),
        onBack = onBack,
        actions = {
            if (rights.canList && state.filter.isApplied) {
                TopBarAction(
                    icon = painterResource(R.drawable.ic_close_circle),
                    label = stringResource(R.string.clear_filters),
                    onClick = viewModel::clearFilter,
                )
            }
        },
        bottomBar = {
            if (rights.canList && rights.canAssign) {
                AddButtonBar(text = stringResource(R.string.assign_peer_verification), onClick = viewModel::add)
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!rights.canList) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small),
                horizontalArrangement = Arrangement.spacedBy(Spacing.betweenButtons),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                SearchField(state = viewModel.search, modifier = Modifier.weight(1f))
                FilterButton(isApplied = state.filter.isApplied, onClick = viewModel::openFilter)
            }
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { row -> row.id ?: row.hashCode() },
                contentPadding = PaddingValues(start = Spacing.normal, end = Spacing.normal, top = Spacing.normal, bottom = 88.dp),
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.filter.isApplied || viewModel.search.text.isNotEmpty() },
                empty = { EmptyState(title = stringResource(R.string.no_peer_verifications_found), icon = painterResource(R.drawable.ic_camera)) },
            ) { row ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    PeerVerificationCard(
                        row = row,
                        zone = state.zone,
                        assigned = false,
                        onClick = { viewModel.open(row) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.filterSheet?.let { PeerFilterSheetView(it, viewModel) }
}

/** "Peer Verification" of a guard: the checks to answer. */
@Composable
internal fun AssignedPeerVerificationsScreen(
    viewModel: AssignedPeerVerificationsViewModel,
    onBack: () -> Unit,
    onOpenCapture: (peerVerificationId: String) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is AssignedPeerVerificationsEvent.OpenCapture -> onOpenCapture(event.peerVerificationId)
            }
        }
    }
    MahamScreen(title = stringResource(R.string.peer_verification), onBack = onBack) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        RefreshBox(isRefreshing = state.isRefreshing, onRefresh = viewModel::refresh, modifier = area) {
            val error = state.error
            when {
                state.isLoading -> LoadingState()
                error != null && state.items.isEmpty() -> ErrorState(error = error, onRetry = viewModel::retry)
                state.items.isEmpty() -> EmptyState(
                    title = stringResource(R.string.no_peer_verification_assignments),
                    icon = painterResource(R.drawable.ic_camera),
                )
                else -> LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(Spacing.normal),
                    verticalArrangement = Arrangement.spacedBy(Spacing.medium),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    items(state.items, key = { it.id ?: it.hashCode() }) { row ->
                        PeerVerificationCard(
                            row = row,
                            zone = state.zone,
                            assigned = true,
                            onClick = { viewModel.open(row) },
                            modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                        )
                    }
                }
            }
        }
    }
}

private enum class PeerFilterPage { FORM, STATUS, SITE }

private enum class PeerDateField { FROM, TO }

@Composable
private fun PeerFilterSheetView(sheet: PeerVerificationFilterSheet, viewModel: PeerVerificationListViewModel) {
    var page by rememberSaveable { mutableStateOf(PeerFilterPage.FORM) }
    var picking by rememberSaveable { mutableStateOf<PeerDateField?>(null) }
    val format = DateTimeFormatter.ofPattern("dd MMM yyyy", currentLocale)
    val draft = sheet.draft
    val allStatuses = stringResource(R.string.peer_verification_all_statuses)
    val allSites = stringResource(R.string.peer_verification_all_sites)
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        when (page) {
            PeerFilterPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                FilterHeading(subtitle = stringResource(R.string.peer_verification))
                PickerField(
                    label = stringResource(R.string.status),
                    value = draft.status?.label() ?: allStatuses,
                    onClick = { page = PeerFilterPage.STATUS },
                    onClear = null,
                )
                if (sheet.sites.isNotEmpty() || draft.site != null) {
                    PickerField(
                        label = stringResource(R.string.site_name),
                        value = draft.site?.name ?: allSites,
                        onClick = { page = PeerFilterPage.SITE },
                        onClear = null,
                    )
                }
                FilterDateRow(
                    from = draft.fromDate?.format(format),
                    to = draft.toDate?.format(format),
                    onPickFrom = { picking = PeerDateField.FROM },
                    onPickTo = { picking = PeerDateField.TO },
                    onClearFrom = { viewModel.chooseFromDate(null) },
                    onClearTo = { viewModel.chooseToDate(null) },
                )
                FilterButtons(canClear = sheet.canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
            }
            PeerFilterPage.STATUS -> {
                val labels = PeerVerificationStatus.entries.associateWith { it.label() }
                OptionPage(
                    title = stringResource(R.string.select_status),
                    options = listOf(null) + PeerVerificationStatus.entries,
                    label = { it?.let(labels::getValue) ?: allStatuses },
                    isSelected = { it == draft.status },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = {
                        viewModel.chooseStatus(it)
                        page = PeerFilterPage.FORM
                    },
                    onBack = { page = PeerFilterPage.FORM },
                )
            }
            PeerFilterPage.SITE -> OptionPage(
                title = stringResource(R.string.peer_verification_select_site),
                options = listOf(null) + sheet.sites,
                label = { site -> site?.let { it.name ?: it.id.orEmpty() } ?: allSites },
                isSelected = { it?.id == draft.site?.id },
                emptyText = stringResource(R.string.no_data_found),
                searchable = true,
                onPick = {
                    viewModel.chooseSite(it)
                    page = PeerFilterPage.FORM
                },
                onBack = { page = PeerFilterPage.FORM },
            )
        }
    }
    when (picking) {
        PeerDateField.FROM -> DayPickerDialog(
            selected = draft.fromDate,
            earliest = sheet.earliestDay,
            latest = draft.toDate ?: sheet.today,
            onPick = {
                viewModel.chooseFromDate(it)
                picking = null
            },
            onDismiss = { picking = null },
        )
        PeerDateField.TO -> DayPickerDialog(
            selected = draft.toDate,
            earliest = draft.fromDate ?: sheet.earliestDay,
            latest = sheet.today,
            onPick = {
                viewModel.chooseToDate(it)
                picking = null
            },
            onDismiss = { picking = null },
        )
        null -> Unit
    }
}
