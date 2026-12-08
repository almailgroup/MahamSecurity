package solutions.maham.feature.payroll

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
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.YearMonth
import solutions.maham.R
import solutions.maham.core.leave.LeaveCategory
import solutions.maham.core.leave.LeaveDuration
import solutions.maham.core.leave.LeaveStatus
import solutions.maham.core.model.Leave
import solutions.maham.core.payroll.PayrollLeaveRules
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.BottomActionBar
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.CheckboxRow
import solutions.maham.designsystem.component.ChoiceChip
import solutions.maham.designsystem.component.ChoiceChips
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.KeyActionButton
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.StackedButtons
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.leave.formatDays
import solutions.maham.feature.leave.labelRes
import solutions.maham.feature.leave.statusWord

/** "Leave Summary - March 2026": the month's leaves of the dashboard's workforce. */
@Composable
internal fun PayrollLeaveSummaryScreen(viewModel: PayrollLeaveSummaryViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberPayrollFormats(state.zone)
    val period = state.period
    MahamScreen(
        title = "${stringResource(R.string.leave_summary_label)} - ${formats.month(YearMonth.of(period.year, period.month), "MMMM yyyy")}",
        onBack = onBack,
        bottomBar = {
            if (state.canUse && state.showsBulkActions) {
                BottomActionBar {
                    DecisionPair(
                        onApprove = { viewModel.askTicked(approve = true) },
                        onReject = { viewModel.askTicked(approve = false) },
                        enabled = !state.isWorking,
                    )
                }
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canUse) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            SearchField(state = viewModel.search, modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small))
            ChoiceChips(modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.medium)) {
                PayrollLeaveRules.STATUS_CHOICES.forEach { status ->
                    ChoiceChip(
                        label = statusTitle(status),
                        selected = state.status == status,
                        onClick = { viewModel.selectStatus(status) },
                        role = Role.RadioButton,
                    )
                }
            }
            if (state.canSelectAll) {
                CheckboxRow(
                    label = stringResource(R.string.select_all),
                    checked = state.isAllSelected,
                    onCheckedChange = { viewModel.toggleAll() },
                    enabled = !state.isWorking,
                )
            }
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { leave -> leave.id ?: leave.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.status != null || viewModel.search.text.isNotEmpty() },
                empty = { EmptyState(title = stringResource(R.string.no_leave_list_found), icon = painterResource(R.drawable.ic_leave)) },
            ) { leave ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    LeaveSummaryCard(
                        leave = leave,
                        state = state,
                        viewModel = viewModel,
                        formats = formats,
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.confirmation?.let { confirmation ->
        ConfirmationDialog(
            title = stringResource(if (confirmation.approve) R.string.approve else R.string.reject),
            message = stringResource(if (confirmation.approve) R.string.approve_desc else R.string.are_you_sure_you_want_to_reject_the_leave_if),
            confirmLabel = stringResource(if (confirmation.approve) R.string.approve else R.string.reject),
            onConfirm = viewModel::confirm,
            onDismiss = viewModel::dismissConfirmation,
            destructive = !confirmation.approve,
            confirmLoading = state.isWorking,
        )
    }
}

@Composable
private fun LeaveSummaryCard(
    leave: Leave,
    state: PayrollLeaveSummaryUiState,
    viewModel: PayrollLeaveSummaryViewModel,
    formats: PayrollFormats,
    modifier: Modifier = Modifier,
) {
    val person = leave.userId
    val name = person?.name?.trim().orEmpty().replaceFirstChar { it.uppercase() }
    val status = LeaveStatus.of(leave.status)
    val decidable = state.isDecidable(leave)
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            if (decidable) {
                val select = stringResource(R.string.select)
                CheckboxRow(
                    label = select,
                    checked = leave.id in state.selectedIds,
                    onCheckedChange = { viewModel.toggle(leave) },
                    // Every card's box says "Select"; the name tells them apart when read aloud.
                    modifier = Modifier.semantics { contentDescription = "$select, $name" },
                    enabled = !state.isWorking,
                    contentPadding = PaddingValues(0.dp),
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
                Avatar(name = name, imageUrl = viewModel.imageUrl(person?.profileImage))
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Text(name.ifEmpty { "-" }, style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold))
                    person?.email?.takeIf { it.isNotBlank() }?.let {
                        Text(it, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    status?.let { StatusChip(label = statusTitle(it), tone = summaryTone(it)) }
                }
            }
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                DetailRow(
                    stringResource(R.string.leave_type),
                    LeaveCategory.of(leave.leaveType)?.let { stringResource(it.labelRes) } ?: "-",
                )
                DetailRow(stringResource(R.string.total_days), leave.totalDays?.let(::formatDays).orEmpty())
                leave.approvedAt?.let { DetailRow(stringResource(R.string.approved_date), formats.instant(it, "MMMM dd, yyyy")) }
            }
            if (decidable) {
                val reason = viewModel.reason(leave)
                val needed = state.reasonErrors[leave.id]
                MahamTextField(
                    state = reason,
                    label = stringResource(R.string.rejection_reason),
                    placeholder = stringResource(R.string.rejection_reason_hint),
                    error = if (needed != null && reason.text.trim().length < needed) stringResource(R.string.rejection_reason_empty_error) else null,
                    enabled = !state.isWorking,
                    lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 2, maxHeightInLines = 4),
                )
                DecisionPair(
                    onApprove = { viewModel.askApprove(leave) },
                    onReject = { viewModel.askReject(leave) },
                    enabled = state.canDecideAlone(leave),
                )
            } else {
                (leave.companyRejectionReason?.trim()?.takeIf { it.isNotEmpty() } ?: leave.rejectionReason?.trim()?.takeIf { it.isNotEmpty() })?.let {
                    DetailRow(stringResource(R.string.rejection_reason), it)
                }
            }
            val days = leave.leaveDate.filter { it.date != null }
            if (days.isNotEmpty()) {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
                    Text(stringResource(R.string.leave_date), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    ChoiceChips {
                        days.forEach { day ->
                            val date = day.date?.let { formats.day(it.dayAt(state.zone), "MMMM dd, yyyy") }.orEmpty()
                            val part = day.durationType?.let { stringResource(LeaveDuration.of(it).labelRes) }
                            StatusChip(label = if (part == null) date else "$date ($part)", tone = StatusTone.INFO)
                        }
                    }
                }
            }
        }
    }
}

/** Approve and reject, stacked across the width at the size of key actions. */
@Composable
private fun DecisionPair(onApprove: () -> Unit, onReject: () -> Unit, enabled: Boolean) {
    StackedButtons(modifier = Modifier.fillMaxWidth()) {
        KeyActionButton(text = stringResource(R.string.approve), icon = painterResource(R.drawable.ic_tick), onClick = onApprove, enabled = enabled)
        SecondaryButton(
            text = stringResource(R.string.reject),
            onClick = onReject,
            enabled = enabled,
            destructive = true,
            leadingIcon = painterResource(R.drawable.ic_close_circle),
            size = ButtonSize.KEY,
        )
    }
}

/** The filter's and the chips' words; null is "All". */
@Composable
private fun statusTitle(status: LeaveStatus?): String = when (status) {
    null -> stringResource(R.string.all)
    LeaveStatus.PENDING -> statusWord(R.string.pending)
    LeaveStatus.APPROVED -> statusWord(R.string.approved)
    LeaveStatus.REJECTED -> statusWord(R.string.rejected)
    LeaveStatus.CANCELLED -> statusWord(R.string.cancelled)
}

/** Unlike the leave list, the summary shows a cancelled leave in grey, as Flutter does. */
private fun summaryTone(status: LeaveStatus): StatusTone = when (status) {
    LeaveStatus.PENDING -> StatusTone.PENDING
    LeaveStatus.APPROVED -> StatusTone.SUCCESS
    LeaveStatus.REJECTED -> StatusTone.DANGER
    LeaveStatus.CANCELLED -> StatusTone.NEUTRAL
}
