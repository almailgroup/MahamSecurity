package solutions.maham.feature.tasks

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
import androidx.compose.material3.MaterialTheme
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
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.task.TaskStatus
import solutions.maham.core.task.TaskType
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/**
 * "Tasks and Logs": the task days assigned to a guard or a site supervisor. On the bottom bar
 * [onBack] is null; opened from a notification it leads back.
 */
@Composable
fun AssignedTasksScreen(viewModel: AssignedTasksViewModel, onBack: (() -> Unit)?, onOpenDay: (dayId: String) -> Unit) {
    // Each time the screen comes back: a check-in made meanwhile shows the day's tasks.
    LaunchedEffect(viewModel) { viewModel.refresh() }
    MahamScreen(title = stringResource(R.string.tasks), onBack = onBack) { padding ->
        AssignedTasksContent(
            viewModel = viewModel,
            onOpenDay = onOpenDay,
            searchable = false,
            modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding),
        )
    }
}

/**
 * The list itself, which a site supervisor's task list also shows on its "Site" tab with a
 * search and a filter.
 */
@Composable
internal fun AssignedTasksContent(
    viewModel: AssignedTasksViewModel,
    onOpenDay: (dayId: String) -> Unit,
    searchable: Boolean,
    modifier: Modifier = Modifier,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberTaskFormats(state.zone)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is AssignedTasksEvent.OpenDay -> onOpenDay(event.dayId)
            }
        }
    }
    Column(modifier = modifier) {
        if (searchable) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                SearchField(state = viewModel.search, modifier = Modifier.weight(1f))
                FilterButton(isApplied = state.filter.isApplied, onClick = viewModel::openFilter)
            }
        }
        PaginatedList(
            list = state.list,
            onRefresh = viewModel::refresh,
            onLoadMore = viewModel::loadMore,
            onRetry = viewModel::retry,
            modifier = Modifier.fillMaxSize(),
            key = { day -> day.id ?: day.hashCode() },
            contentPadding = PaddingValues(Spacing.normal),
            itemSpacing = Spacing.normal,
            empty = { EmptyState(title = stringResource(R.string.no_tasks_list_found), icon = painterResource(R.drawable.ic_task)) },
        ) { day ->
            Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                TaskDayCard(
                    day = day,
                    status = state.statusOf(day),
                    approval = state.approvalOf(day),
                    formats = formats,
                    showsHistory = false,
                    attemptIndex = 0,
                    onSelectAttempt = {},
                    fileUrl = viewModel::fileUrl,
                    onOpenFile = {},
                    showsOverlayBadge = true,
                    onClick = { viewModel.open(day) },
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                )
            }
        }
    }
    state.filterSheet?.let { sheet -> AssignedTaskFilterSheetView(sheet, viewModel) }
}

private enum class AssignedFilterPage { FORM, TYPES, STATUSES, APPROVALS }

private enum class AssignedDateField { FROM, TO }

/** The filter of the "Site" tab: task type, status, approval and dates. */
@Composable
private fun AssignedTaskFilterSheetView(sheet: AssignedTaskFilterSheet, viewModel: AssignedTasksViewModel) {
    var page by rememberSaveable { mutableStateOf(AssignedFilterPage.FORM) }
    var pickingDate by rememberSaveable { mutableStateOf<AssignedDateField?>(null) }
    val formats = rememberTaskFormats(viewModel.state.value.zone)
    val draft = sheet.draft
    val all = stringResource(R.string.all)

    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        when (page) {
            AssignedFilterPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                FilterHeading(subtitle = "${stringResource(R.string.site)} ${stringResource(R.string.tasks_title)}")
                PickerField(
                    label = stringResource(R.string.task_type),
                    value = draft.type?.let { stringResource(it.labelRes) } ?: all,
                    onClick = { page = AssignedFilterPage.TYPES },
                    onClear = null,
                )
                PickerField(
                    label = stringResource(R.string.status),
                    value = draft.status?.let { stringResource(it.labelRes) } ?: all,
                    onClick = { page = AssignedFilterPage.STATUSES },
                    onClear = null,
                )
                PickerField(
                    label = stringResource(R.string.approval_status),
                    value = if (draft.awaitingApproval) stringResource(R.string.pending) else all,
                    onClick = { page = AssignedFilterPage.APPROVALS },
                    onClear = null,
                )
                FilterDateRow(
                    from = draft.fromDate?.let(formats::day),
                    to = draft.toDate?.let(formats::day),
                    onPickFrom = { pickingDate = AssignedDateField.FROM },
                    onPickTo = { pickingDate = AssignedDateField.TO },
                    onClearFrom = { viewModel.chooseFromDate(null) },
                    onClearTo = { viewModel.chooseToDate(null) },
                )
                FilterButtons(canClear = sheet.canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
            }
            AssignedFilterPage.TYPES -> {
                val labels = TaskType.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.task_type),
                    options = listOf(null) + TaskType.entries,
                    label = { it?.let(labels::getValue) ?: all },
                    isSelected = { it == draft.type },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = {
                        viewModel.chooseType(it)
                        page = AssignedFilterPage.FORM
                    },
                    onBack = { page = AssignedFilterPage.FORM },
                )
            }
            AssignedFilterPage.STATUSES -> {
                val labels = TaskStatus.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.status),
                    options = listOf(null) + TaskStatus.entries,
                    label = { it?.let(labels::getValue) ?: all },
                    isSelected = { it == draft.status },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = {
                        viewModel.chooseStatus(it)
                        page = AssignedFilterPage.FORM
                    },
                    onBack = { page = AssignedFilterPage.FORM },
                )
            }
            AssignedFilterPage.APPROVALS -> {
                val pending = stringResource(R.string.pending)
                OptionPage(
                    title = stringResource(R.string.approval_status),
                    options = listOf(false, true),
                    label = { if (it) pending else all },
                    isSelected = { it == draft.awaitingApproval },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = {
                        viewModel.chooseAwaitingApproval(it)
                        page = AssignedFilterPage.FORM
                    },
                    onBack = { page = AssignedFilterPage.FORM },
                )
            }
        }
    }

    when (pickingDate) {
        AssignedDateField.FROM -> DayPickerDialog(
            selected = draft.fromDate,
            earliest = sheet.earliestDay,
            latest = draft.toDate ?: sheet.latestDay,
            onPick = {
                viewModel.chooseFromDate(it)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
            initial = minOf(sheet.today, draft.toDate ?: sheet.latestDay),
        )
        AssignedDateField.TO -> DayPickerDialog(
            selected = draft.toDate,
            earliest = draft.fromDate ?: sheet.earliestDay,
            latest = sheet.latestDay,
            onPick = {
                viewModel.chooseToDate(it)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
            initial = maxOf(sheet.today, draft.fromDate ?: sheet.earliestDay),
        )
        null -> Unit
    }
}

/** The heading of a filter sheet: "Filter" and what it filters. */
@Composable
internal fun FilterHeading(subtitle: String) {
    Column {
        Text(
            text = stringResource(R.string.filter),
            modifier = Modifier.semantics { heading() },
            style = MaterialTheme.typography.titleLarge,
        )
        Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

/** The "from" and "to" fields of a filter. */
@Composable
internal fun FilterDateRow(
    from: String?,
    to: String?,
    onPickFrom: () -> Unit,
    onPickTo: () -> Unit,
    onClearFrom: () -> Unit,
    onClearTo: () -> Unit,
) {
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        PickerField(
            label = stringResource(R.string.from_date),
            value = from,
            onClick = onPickFrom,
            onClear = onClearFrom,
            modifier = Modifier.weight(1f),
            iconRes = R.drawable.ic_calendar,
        )
        PickerField(
            label = stringResource(R.string.to_date),
            value = to,
            onClick = onPickTo,
            onClear = onClearTo,
            modifier = Modifier.weight(1f),
            iconRes = R.drawable.ic_calendar,
        )
    }
}

/** "Clear Filters", while a filter is applied, and "Apply". */
@Composable
internal fun FilterButtons(canClear: Boolean, onClear: () -> Unit, onApply: () -> Unit) {
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
        if (canClear) {
            SecondaryButton(text = stringResource(R.string.clear_filters), onClick = onClear, modifier = Modifier.weight(1f))
        }
        PrimaryButton(text = stringResource(R.string.apply), onClick = onApply, modifier = Modifier.weight(1f))
    }
}
