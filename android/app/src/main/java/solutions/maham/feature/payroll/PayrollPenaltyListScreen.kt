package solutions.maham.feature.payroll

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryScrollableTabRow
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.YearMonth
import solutions.maham.R
import solutions.maham.core.payroll.PayrollPenaltyTab
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.CountBadge
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.TabLabel
import solutions.maham.designsystem.component.clearAction
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.attendancerequests.ApprovalDecisionSheet
import solutions.maham.feature.attendancerequests.AttendanceApprovalCard
import solutions.maham.feature.attendancerequests.ManualAnswerOverlays
import solutions.maham.feature.attendancerequests.ManualEntryCard
import solutions.maham.feature.attendancerequests.RequestRevokeDialogView
import solutions.maham.feature.penalties.PenaltyCard
import solutions.maham.feature.penalties.PenaltyReviewDialogView
import solutions.maham.feature.penalties.RevokePenaltyDialog
import solutions.maham.feature.penalties.rememberPenaltyFormats
import solutions.maham.feature.selfie.CenteredContent
import solutions.maham.feature.tasks.TaskPenaltyCard
import solutions.maham.feature.tasks.rememberTaskFormats

/**
 * "Penalty List" of a payroll month: the workforce tabs with what waits in each, the five
 * module tabs, one search for all of them, and the tab's rows with their own decisions.
 */
@Composable
internal fun PayrollPenaltyListScreen(
    viewModel: PayrollPenaltyListViewModel,
    onBack: () -> Unit,
    onOpenPenalty: (penaltyId: String) -> Unit,
    onOpenTask: (taskId: String) -> Unit,
    onOpenApproval: (requestId: String) -> Unit,
    onOpenManualEntry: (requestId: String) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val review by viewModel.review.dialog.collectAsStateWithLifecycle()
    val decision by viewModel.decision.decision.collectAsStateWithLifecycle()
    val approvalRevoke by viewModel.approvalRevoke.dialog.collectAsStateWithLifecycle()
    val formats = rememberPayrollFormats(state.zone)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is PayrollPenaltyListEvent.OpenPenalty -> onOpenPenalty(event.penaltyId)
                is PayrollPenaltyListEvent.OpenTask -> onOpenTask(event.taskId)
                is PayrollPenaltyListEvent.OpenApproval -> onOpenApproval(event.requestId)
                is PayrollPenaltyListEvent.OpenManualEntry -> onOpenManualEntry(event.requestId)
            }
        }
    }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { viewModel.resumed() }
    MahamScreen(title = stringResource(R.string.penalty_list), onBack = onBack) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canUse) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            val month = formats.month(YearMonth.of(state.period.year, state.period.month), "MMMM yyyy")
            Text(
                text = "${stringResource(R.string.payroll_penalty_list_hint)} $month",
                modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.medium),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            WorkforceTabs(state, viewModel::selectWorkforce)
            ModuleTabs(state, viewModel::selectTab)
            SearchField(
                state = viewModel.search,
                modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.medium),
            )
            if (state.access.canView(state.tab)) {
                TabRows(state, viewModel, Modifier.fillMaxSize())
            } else {
                AccessDeniedState(onGoBack = onBack, modifier = Modifier.fillMaxSize())
            }
        }
    }
    review?.let { PenaltyReviewDialogView(it, viewModel.review) }
    decision?.let { ApprovalDecisionSheet(it, viewModel.decision, state.zone) }
    approvalRevoke?.let { RequestRevokeDialogView(it, viewModel.approvalRevoke) }
    ManualAnswerOverlays(viewModel.manualApprove, viewModel.manualReject, viewModel.manualCancel, viewModel.manualRevoke, state.zone)
    state.taskRevoke?.let { dialog ->
        RevokePenaltyDialog(
            reason = viewModel.taskRevokeReason,
            reasonError = dialog.error,
            choices = null,
            chosen = null,
            attendanceMissing = false,
            isWorking = state.isRevokingTask,
            onChoose = {},
            onConfirm = viewModel::confirmTaskRevoke,
            onDismiss = viewModel::dismissTaskRevoke,
        )
    }
}

/** "Employees" and "Site supervisors", each with what waits in all its tabs. */
@Composable
private fun WorkforceTabs(state: PayrollPenaltyListUiState, onSelect: (TaskWorkforce) -> Unit) {
    PrimaryTabRow(
        selectedTabIndex = state.workforce.ordinal,
        modifier = Modifier.padding(top = Spacing.small),
        containerColor = MaterialTheme.colorScheme.surface,
    ) {
        TaskWorkforce.entries.forEach { workforce ->
            CountedTab(
                label = stringResource(if (workforce == TaskWorkforce.EMPLOYEES) R.string.employees else R.string.site_supervisors),
                count = state.count(workforce),
                selected = workforce == state.workforce,
                onClick = { onSelect(workforce) },
            )
        }
    }
}

@Composable
private fun ModuleTabs(state: PayrollPenaltyListUiState, onSelect: (PayrollPenaltyTab) -> Unit) {
    val tabs = state.tabs
    PrimaryScrollableTabRow(
        selectedTabIndex = tabs.indexOf(state.tab).coerceAtLeast(0),
        containerColor = MaterialTheme.colorScheme.surface,
        edgePadding = Spacing.normal,
    ) {
        tabs.forEach { tab ->
            CountedTab(
                label = stringResource(tab.titleRes),
                count = state.count(tab),
                selected = tab == state.tab,
                onClick = { onSelect(tab) },
            )
        }
    }
}

/** A tab with its waiting count; the count is read out with the label. */
@Composable
private fun CountedTab(label: String, count: Int?, selected: Boolean, onClick: () -> Unit) {
    val description = if (count != null && count > 0) "$label, $count" else label
    Tab(
        selected = selected,
        onClick = onClick,
        modifier = Modifier.heightIn(min = Sizes.touchTarget).semantics(mergeDescendants = true) { contentDescription = description },
        text = {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalAlignment = Alignment.CenterVertically) {
                TabLabel(label, Modifier.weight(1f, fill = false), style = MaterialTheme.typography.titleSmall)
                if (count != null) CountBadge(count)
            }
        },
    )
}

private val PayrollPenaltyTab.titleRes: Int
    get() = when (this) {
        PayrollPenaltyTab.PENALTIES -> R.string.penalties
        PayrollPenaltyTab.SELFIE -> R.string.selfie_penalties
        PayrollPenaltyTab.TASKS -> R.string.task_penalties
        PayrollPenaltyTab.APPROVALS -> R.string.payroll_attendance_approvals
        PayrollPenaltyTab.MANUAL_ENTRIES -> R.string.payroll_manual_attendance_entry
    }

/** The rows of the tab on screen, with pull to refresh. */
@Composable
private fun TabRows(state: PayrollPenaltyListUiState, viewModel: PayrollPenaltyListViewModel, modifier: Modifier) {
    val padding = PaddingValues(Spacing.normal)
    val cardModifier = Modifier.widthIn(max = Sizes.contentMaxWidth)
    when (state.tab) {
        PayrollPenaltyTab.PENALTIES, PayrollPenaltyTab.SELFIE -> {
            val penaltyFormats = rememberPenaltyFormats(state.zone)
            val rights = state.access.penalties
            PaginatedList(
                list = if (state.tab == PayrollPenaltyTab.SELFIE) state.lists.selfie else state.lists.penalties,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = modifier,
                key = { row -> row.id ?: row.hashCode() },
                contentPadding = padding,
                itemSpacing = Spacing.normal,
                onClearFilters = viewModel.search.clearAction(),
                empty = { EmptyState(title = stringResource(R.string.no_penalties_found), icon = painterResource(R.drawable.ic_pay)) },
            ) { penalty ->
                CenteredContent {
                    PenaltyCard(
                        penalty = penalty,
                        formats = penaltyFormats,
                        imageUrl = viewModel.imageUrl(penalty.guard?.profileImage),
                        canDecide = rights.canDecide(penalty),
                        canRevoke = rights.canRevoke(penalty),
                        onOpen = if (rights.canOpen) ({ viewModel.openPenalty(penalty) }) else null,
                        onApprove = { viewModel.approvePenalty(penalty) },
                        onReject = { viewModel.rejectPenalty(penalty) },
                        onRevoke = { viewModel.revokePenalty(penalty) },
                        modifier = cardModifier,
                    )
                }
            }
        }
        PayrollPenaltyTab.TASKS -> {
            val taskFormats = rememberTaskFormats(state.zone)
            PaginatedList(
                list = state.lists.tasks,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = modifier,
                key = { row -> row.id ?: row.hashCode() },
                contentPadding = padding,
                itemSpacing = Spacing.normal,
                onClearFilters = viewModel.search.clearAction(),
                empty = { EmptyState(title = stringResource(R.string.no_task_penalties_found), icon = painterResource(R.drawable.ic_task)) },
            ) { row ->
                CenteredContent {
                    TaskPenaltyCard(
                        record = row,
                        formats = taskFormats,
                        canRevoke = state.canRevoke(row),
                        onOpen = { viewModel.openTask(row) },
                        onRevoke = { viewModel.askToRevokeTask(row) },
                        modifier = cardModifier,
                    )
                }
            }
        }
        PayrollPenaltyTab.APPROVALS -> {
            val rights = state.access.approvals
            PaginatedList(
                list = state.lists.approvals,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = modifier,
                key = { row -> row.id ?: row.hashCode() },
                contentPadding = padding,
                itemSpacing = Spacing.normal,
                onClearFilters = viewModel.search.clearAction(),
                empty = {
                    EmptyState(
                        title = stringResource(R.string.no_attendance_approvals),
                        message = stringResource(R.string.no_attendance_approvals_desc),
                        icon = painterResource(R.drawable.ic_clock),
                    )
                },
            ) { row ->
                CenteredContent {
                    AttendanceApprovalCard(
                        approval = row,
                        isDetails = false,
                        canAnswer = rights.canAnswer(row),
                        canRevoke = rights.canRevoke(row),
                        zone = state.zone,
                        imageUrl = viewModel.imageUrl(row.person?.profileImage),
                        onOpen = { viewModel.openApproval(row) },
                        onApprove = { viewModel.approveRequest(row) },
                        onReject = { viewModel.rejectRequest(row) },
                        onRevoke = { viewModel.revokeRequest(row) },
                        modifier = cardModifier,
                    )
                }
            }
        }
        PayrollPenaltyTab.MANUAL_ENTRIES -> {
            val rights = state.access.manualEntries
            PaginatedList(
                list = state.lists.manualEntries,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = modifier,
                key = { row -> row.id ?: row.hashCode() },
                contentPadding = padding,
                itemSpacing = Spacing.normal,
                onClearFilters = viewModel.search.clearAction(),
                empty = {
                    EmptyState(
                        title = stringResource(R.string.attendance_approval_manual_entry),
                        message = stringResource(R.string.no_attendance_approvals_desc),
                        icon = painterResource(R.drawable.ic_calendar),
                    )
                },
            ) { row ->
                CenteredContent {
                    ManualEntryCard(
                        request = row,
                        isDetails = false,
                        showsSite = rights.showsSite,
                        canAnswer = rights.canAnswer(row),
                        canCancel = rights.canCancel(row),
                        canRevoke = rights.canRevoke(row),
                        zone = state.zone,
                        imageUrl = viewModel.imageUrl(row.person?.profileImage),
                        onOpen = { viewModel.openManualEntry(row) },
                        onApprove = { viewModel.approveManualEntry(row) },
                        onReject = { viewModel.rejectManualEntry(row) },
                        onCancel = {},
                        onRevoke = { viewModel.revokeManualEntry(row) },
                        modifier = cardModifier,
                    )
                }
            }
        }
    }
}
