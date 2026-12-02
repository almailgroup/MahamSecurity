package solutions.maham.feature.penalties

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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.penalty.PenaltyStatus
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.CountBadge
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ExportMenuButton
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterDateRow
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Penalties": the tabs, the list and its decisions. */
@Composable
internal fun PenaltiesScreen(
    viewModel: PenaltiesViewModel,
    onBack: () -> Unit,
    onOpenDetails: (penaltyId: String) -> Unit,
    onAdd: (TaskWorkforce) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val review by viewModel.review.dialog.collectAsStateWithLifecycle()
    val formats = rememberPenaltyFormats(state.zone)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is PenaltiesEvent.OpenDetails -> onOpenDetails(event.penaltyId)
                is PenaltiesEvent.Add -> onAdd(event.workforce)
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.penalties),
        onBack = onBack,
        actions = {
            if (state.canExport) ExportMenuButton(isExporting = state.isExporting, onExport = viewModel::export)
        },
        floatingActionButton = {
            if (state.rights.canView && state.canAdd) {
                FloatingActionButton(onClick = viewModel::add) {
                    Icon(painterResource(R.drawable.ic_add), contentDescription = stringResource(R.string.add_penalty))
                }
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.rights.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            if (state.rights.showsWorkforceTabs) WorkforceTabs(state, viewModel)
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small),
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
                itemSpacing = Spacing.normal,
                empty = { EmptyState(title = stringResource(R.string.no_penalties_found), icon = painterResource(R.drawable.ic_pay)) },
            ) { penalty ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    PenaltyCard(
                        penalty = penalty,
                        formats = formats,
                        imageUrl = viewModel.imageUrl(penalty.guard?.profileImage),
                        canDecide = state.rights.canDecide(penalty),
                        canRevoke = state.rights.canRevoke(penalty),
                        onOpen = if (state.rights.canOpen) ({ viewModel.open(penalty) }) else null,
                        onApprove = { viewModel.approve(penalty) },
                        onReject = { viewModel.reject(penalty) },
                        onRevoke = { viewModel.revoke(penalty) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.filterSheet?.let { PenaltyFilterSheetView(it, formats, viewModel) }
    review?.let { PenaltyReviewDialogView(it, viewModel.review) }
}

@Composable
private fun WorkforceTabs(state: PenaltiesUiState, viewModel: PenaltiesViewModel) {
    SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small)) {
        TaskWorkforce.entries.forEachIndexed { index, workforce ->
            SegmentedButton(
                selected = state.workforce == workforce,
                onClick = { viewModel.selectWorkforce(workforce) },
                shape = SegmentedButtonDefaults.itemShape(index = index, count = TaskWorkforce.entries.size),
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = stringResource(if (workforce == TaskWorkforce.EMPLOYEES) R.string.employees else R.string.site_supervisors),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f, fill = false),
                    )
                    CountBadge(count = state.counts.of(workforce))
                }
            }
        }
    }
}

private enum class PenaltyDateField { FROM, TO }

@Composable
private fun PenaltyFilterSheetView(sheet: PenaltyFilterSheet, formats: PenaltyFormats, viewModel: PenaltiesViewModel) {
    var pickingDate by rememberSaveable { mutableStateOf<PenaltyDateField?>(null) }
    val draft = sheet.draft
    val all = stringResource(R.string.all)
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        when (sheet.page) {
            PenaltyFilterPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                FilterHeading(subtitle = "${stringResource(R.string.penalties)} ${stringResource(R.string.filter)}")
                if (sheet.showsSite) {
                    PickerField(
                        label = stringResource(R.string.select_site_management),
                        value = draft.site?.let { it.name?.trim()?.ifEmpty { null } ?: it.label },
                        onClick = { viewModel.showFilterPage(PenaltyFilterPage.SITE) },
                        onClear = { viewModel.chooseSite(null) },
                    )
                    if (sheet.showsSupervisor) {
                        PickerField(
                            label = stringResource(R.string.select_site_supervisor),
                            value = draft.siteSupervisor?.name,
                            onClick = { viewModel.showFilterPage(PenaltyFilterPage.SUPERVISOR) },
                            onClear = { viewModel.chooseSupervisor(null) },
                        )
                    }
                }
                PickerField(
                    label = stringResource(R.string.status),
                    value = draft.status?.label() ?: all,
                    onClick = { viewModel.showFilterPage(PenaltyFilterPage.STATUS) },
                    onClear = null,
                )
                FilterDateRow(
                    from = draft.fromDate?.let(formats::day),
                    to = draft.toDate?.let(formats::day),
                    onPickFrom = { pickingDate = PenaltyDateField.FROM },
                    onPickTo = { pickingDate = PenaltyDateField.TO },
                    onClearFrom = { viewModel.chooseFromDate(null) },
                    onClearTo = { viewModel.chooseToDate(null) },
                )
                FilterButtons(canClear = sheet.canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
            }
            PenaltyFilterPage.STATUS -> {
                val labels = PenaltyStatus.entries.associateWith { it.label() }
                OptionPage(
                    title = stringResource(R.string.status),
                    options = listOf(null) + PenaltyStatus.entries,
                    label = { it?.let(labels::getValue) ?: all },
                    isSelected = { it == draft.status },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = viewModel::chooseStatus,
                    onBack = { viewModel.showFilterPage(PenaltyFilterPage.FORM) },
                )
            }
            PenaltyFilterPage.SITE -> if (sheet.sitesLoading) {
                SheetSpinner()
            } else {
                OptionPage(
                    title = stringResource(R.string.sites_management),
                    options = sheet.sites,
                    label = { it.name?.trim()?.ifEmpty { null } ?: it.label },
                    isSelected = { it.id == draft.site?.id },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = true,
                    onPick = viewModel::chooseSite,
                    onBack = { viewModel.showFilterPage(PenaltyFilterPage.FORM) },
                )
            }
            PenaltyFilterPage.SUPERVISOR -> if (sheet.supervisorsLoading) {
                SheetSpinner()
            } else {
                OptionPage(
                    title = stringResource(R.string.site_supervisor_list),
                    options = sheet.supervisors,
                    label = { it.name.ifEmpty { "—" } },
                    isSelected = { it.id == draft.siteSupervisor?.id },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = true,
                    onPick = viewModel::chooseSupervisor,
                    onBack = { viewModel.showFilterPage(PenaltyFilterPage.FORM) },
                )
            }
        }
    }
    when (pickingDate) {
        PenaltyDateField.FROM -> DayPickerDialog(
            selected = draft.fromDate,
            earliest = sheet.earliestDay,
            latest = draft.toDate ?: sheet.today,
            onPick = {
                viewModel.chooseFromDate(it)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
        )
        PenaltyDateField.TO -> DayPickerDialog(
            selected = draft.toDate,
            earliest = draft.fromDate ?: sheet.earliestDay,
            latest = sheet.today,
            onPick = {
                viewModel.chooseToDate(it)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
        )
        null -> Unit
    }
}

/** A pick list of a sheet whose options are still being read. */
@Composable
internal fun SheetSpinner() {
    Box(modifier = Modifier.fillMaxWidth().padding(Spacing.xLarge), contentAlignment = Alignment.Center) {
        CircularProgressIndicator()
    }
}
