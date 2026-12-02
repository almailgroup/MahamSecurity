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
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.model.TaskPenaltyRecord
import solutions.maham.core.task.RevokeReasonError
import solutions.maham.core.task.TaskPenaltyDecision
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterDateRow
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.FlowButtons
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Task Penalties": the decisions on incomplete task days. */
@Composable
fun TaskPenaltiesScreen(viewModel: TaskPenaltiesViewModel, onBack: () -> Unit, onOpenTask: (taskId: String) -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberTaskFormats(state.zone)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is TaskPenaltiesEvent.OpenTask -> onOpenTask(event.taskId)
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.task_penalties),
        onBack = onBack,
        actions = {
            if (state.canView && state.filter.isApplied) {
                MahamTextButton(text = stringResource(R.string.clear_filters), onClick = viewModel::clearFilter)
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            if (state.showsWorkforceTabs) {
                SingleChoiceSegmentedButtonRow(
                    modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small),
                ) {
                    TaskWorkforce.entries.forEachIndexed { index, workforce ->
                        SegmentedButton(
                            selected = state.workforce == workforce,
                            onClick = { viewModel.selectWorkforce(workforce) },
                            shape = SegmentedButtonDefaults.itemShape(index = index, count = TaskWorkforce.entries.size),
                        ) {
                            Text(
                                text = stringResource(if (workforce == TaskWorkforce.EMPLOYEES) R.string.employees else R.string.site_supervisors),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }
            }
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
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                empty = { EmptyState(title = stringResource(R.string.no_task_penalties_found), icon = painterResource(R.drawable.ic_task)) },
            ) { row ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    TaskPenaltyCard(
                        record = row,
                        formats = formats,
                        canRevoke = state.canRevoke(row),
                        onOpen = { viewModel.open(row) },
                        onRevoke = { viewModel.askToRevoke(row) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.filterSheet?.let { TaskPenaltyFilterSheetView(it, formats, viewModel) }
    state.revoke?.let { RevokeDialog(it, state.isWorking, viewModel) }
}

@Composable
private fun TaskPenaltyCard(
    record: TaskPenaltyRecord,
    formats: TaskFormats,
    canRevoke: Boolean,
    onOpen: () -> Unit,
    onRevoke: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val decision = TaskPenaltyDecision.of(record.incompletePenaltyDecision)
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = onOpen) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.Top) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(record.guard?.name ?: "—", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Text(
                        text = record.task?.title ?: "—",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                StatusChip(label = stringResource(decision.labelRes), tone = decision.tone)
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                LabelledValue(stringResource(R.string.penalty_amount_label), formatAmount(record.incompletePenaltyAmount), Modifier.weight(1f))
                LabelledValue(stringResource(R.string.decided_by_label), record.decidedBy?.name ?: "—", Modifier.weight(1f), alignEnd = true)
            }
            val comments = record.incompletePenaltyComments
            if (!comments.isNullOrBlank()) {
                Text(
                    text = "${stringResource(R.string.comments_label)}: $comments",
                    style = MaterialTheme.typography.bodySmall,
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                Text(
                    text = "${stringResource(R.string.tasks_title)}: ${formats.day(record.startDate)}",
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                if (record.incompletePenaltyDecidedAt != null) {
                    Text(formats.time(record.incompletePenaltyDecidedAt), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            if (canRevoke) {
                FlowButtons {
                    MahamTextButton(text = stringResource(R.string.revoke), onClick = onRevoke, destructive = true)
                }
            }
        }
    }
}

private val TaskPenaltyDecision?.labelRes: Int
    get() = when (this) {
        TaskPenaltyDecision.APPLIED -> R.string.penalty_applied
        TaskPenaltyDecision.WAIVED -> R.string.penalty_skipped
        TaskPenaltyDecision.REVOKED -> R.string.penalty_status_revoked
        null -> R.string.penalty_status_pending
    }

private val TaskPenaltyDecision?.tone: StatusTone
    get() = when (this) {
        TaskPenaltyDecision.APPLIED -> StatusTone.DANGER
        TaskPenaltyDecision.WAIVED -> StatusTone.INFO
        TaskPenaltyDecision.REVOKED -> StatusTone.PENDING
        null -> StatusTone.NEUTRAL
    }

/** The reason, which must hold a Latin letter, as the server requires. */
@Composable
private fun RevokeDialog(dialog: RevokeTaskPenaltyDialog, isWorking: Boolean, viewModel: TaskPenaltiesViewModel) {
    AlertDialog(
        onDismissRequest = { if (!isWorking) viewModel.dismissRevoke() },
        title = { Text(stringResource(R.string.revoke_penalty)) },
        text = {
            Column(modifier = Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                Text(stringResource(R.string.revoke_penalty_confirm))
                MahamTextField(
                    state = viewModel.revokeReason,
                    label = "${stringResource(R.string.revoke_reason)} *",
                    placeholder = stringResource(R.string.enter_revoke_reason),
                    error = dialog.error?.let {
                        stringResource(if (it == RevokeReasonError.REQUIRED) R.string.revoke_reason_required else R.string.revoke_reason_invalid)
                    },
                    lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 2, maxHeightInLines = 4),
                )
            }
        },
        confirmButton = {
            MahamTextButton(text = stringResource(R.string.revoke), onClick = viewModel::confirmRevoke, loading = isWorking, destructive = true)
        },
        dismissButton = {
            MahamTextButton(text = stringResource(R.string.cancel), onClick = viewModel::dismissRevoke, enabled = !isWorking)
        },
        shape = MaterialTheme.shapes.large,
        containerColor = MaterialTheme.colorScheme.surfaceContainerLow,
    )
}

private enum class PenaltyFilterPage { FORM, DECISIONS }

private enum class PenaltyDateField { FROM, TO }

@Composable
private fun TaskPenaltyFilterSheetView(sheet: TaskPenaltyFilterSheet, formats: TaskFormats, viewModel: TaskPenaltiesViewModel) {
    var page by rememberSaveable { mutableStateOf(PenaltyFilterPage.FORM) }
    var pickingDate by rememberSaveable { mutableStateOf<PenaltyDateField?>(null) }
    val draft = sheet.draft
    val all = stringResource(R.string.all)
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        when (page) {
            PenaltyFilterPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                FilterHeading(subtitle = "${stringResource(R.string.penalties)} ${stringResource(R.string.filter)}")
                PickerField(
                    label = stringResource(R.string.status),
                    value = draft.decision?.let { stringResource(it.labelRes) } ?: all,
                    onClick = { page = PenaltyFilterPage.DECISIONS },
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
            PenaltyFilterPage.DECISIONS -> {
                val labels = TaskPenaltyDecision.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.status),
                    options = listOf(null) + TaskPenaltyDecision.entries,
                    label = { it?.let(labels::getValue) ?: all },
                    isSelected = { it == draft.decision },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = {
                        viewModel.chooseDecision(it)
                        page = PenaltyFilterPage.FORM
                    },
                    onBack = { page = PenaltyFilterPage.FORM },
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
