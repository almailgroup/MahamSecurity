package solutions.maham.feature.leave

import androidx.annotation.DrawableRes
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.leave.LeaveStatus
import solutions.maham.core.leave.overallStatus
import solutions.maham.core.model.Leave
import solutions.maham.core.model.LeaveBalance
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.StackedButtons
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Leave" of a guard: apply, the balances, and the requests that wait for an answer. */
@Composable
internal fun OwnLeaveScreen(viewModel: OwnLeaveViewModel, links: OwnLeaveLinks, onBack: () -> Unit) {
    MahamScreen(title = stringResource(R.string.leave), onBack = onBack) { padding ->
        OwnLeaveContent(viewModel = viewModel, links = links, modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding))
    }
    OwnLeaveDialogs(viewModel)
}

/**
 * The days left of each leave type, the two cards and the pending requests, on the guard's
 * screen and the site supervisor's own tab.
 */
@Composable
internal fun OwnLeaveContent(viewModel: OwnLeaveViewModel, links: OwnLeaveLinks, modifier: Modifier = Modifier) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberLeaveFormats(state.zone)
    OwnLeaveEvents(viewModel, links.onOpenLeave)
    Column(modifier = modifier) {
        if (state.balances.isNotEmpty()) {
            LeaveBalanceLines(
                balances = state.balances,
                modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.normal),
            )
        }
        Row(
            modifier = Modifier.fillMaxWidth().padding(Spacing.normal),
            horizontalArrangement = Arrangement.spacedBy(Spacing.normal),
        ) {
            MenuCard(
                iconRes = R.drawable.ic_leave,
                title = stringResource(R.string.apply_leave),
                subtitle = stringResource(R.string.apply_for_your_next_leave_here),
                onClick = links.onApply,
                modifier = Modifier.weight(1f),
            )
            MenuCard(
                iconRes = R.drawable.ic_calendar,
                title = stringResource(R.string.leave_balances),
                subtitle = stringResource(R.string.view_your_leave_balances_and_history),
                onClick = links.onOpenBalances,
                modifier = Modifier.weight(1f),
            )
        }
        if (state.list.items.isNotEmpty()) {
            Text(
                text = stringResource(R.string.pending_leave_list),
                modifier = Modifier.padding(horizontal = Spacing.normal).semantics { heading() },
                style = MaterialTheme.typography.titleMedium,
            )
        }
        OwnLeaveList(
            state = state,
            viewModel = viewModel,
            formats = formats,
            emptyTitle = stringResource(R.string.no_pending_leave_found),
            modifier = Modifier.fillMaxSize(),
        )
    }
}

@Composable
internal fun OwnLeaveEvents(viewModel: OwnLeaveViewModel, onOpenLeave: (String) -> Unit) {
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is OwnLeaveEvent.OpenDetails -> onOpenLeave(event.leaveId)
            }
        }
    }
}

/** The person's own requests, page by page. */
@Composable
internal fun OwnLeaveList(state: OwnLeaveUiState, viewModel: OwnLeaveViewModel, formats: LeaveFormats, emptyTitle: String, modifier: Modifier = Modifier) {
    PaginatedList(
        list = state.list,
        onRefresh = viewModel::refresh,
        onLoadMore = viewModel::loadMore,
        onRetry = viewModel::retry,
        modifier = modifier,
        key = { leave -> leave.id ?: leave.hashCode() },
        contentPadding = PaddingValues(Spacing.normal),
        itemSpacing = Spacing.normal,
        empty = { EmptyState(title = emptyTitle, icon = painterResource(R.drawable.ic_leave)) },
    ) { leave ->
        Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
            OwnLeaveCard(
                leave = leave,
                formats = formats,
                canCancel = state.canCancel(leave),
                onCancel = { viewModel.askToCancel(leave) },
                onOpen = { viewModel.open(leave) },
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
            )
        }
    }
}

@Composable
internal fun OwnLeaveDialogs(viewModel: OwnLeaveViewModel) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    if (state.cancelling != null) {
        ConfirmationDialog(
            title = stringResource(R.string.cancel),
            message = stringResource(R.string.are_you_sure_you_want_to_cancel_this_leave),
            confirmLabel = stringResource(R.string.cancel),
            dismissLabel = stringResource(R.string.go_back),
            onConfirm = viewModel::confirmCancel,
            onDismiss = viewModel::dismissCancel,
            destructive = true,
            confirmLoading = state.isWorking,
        )
    }
}

/** One line per leave type: its name and "Available: 12 days", the words of the leave type field. */
@Composable
private fun LeaveBalanceLines(balances: List<LeaveBalance>, modifier: Modifier = Modifier) {
    val available = stringResource(R.string.available)
    val days = stringResource(R.string.days)
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            balances.forEach { balance ->
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = balance.leaveName.orEmpty(),
                        modifier = Modifier.weight(1f),
                        style = MaterialTheme.typography.bodyMedium,
                    )
                    Text(
                        text = "$available: ${formatDays(balance.left)} $days",
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            }
        }
    }
}

@Composable
private fun MenuCard(@DrawableRes iconRes: Int, title: String, subtitle: String, onClick: () -> Unit, modifier: Modifier = Modifier) {
    MahamCard(modifier = modifier.heightIn(min = 150.dp), onClick = onClick) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Box(
                modifier = Modifier.size(40.dp).background(MaterialTheme.colorScheme.secondaryContainer, CircleShape),
                contentAlignment = Alignment.Center,
            ) {
                Icon(painterResource(iconRes), contentDescription = null, modifier = Modifier.size(22.dp), tint = MaterialTheme.colorScheme.onSecondaryContainer)
            }
            Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@DrawableRes
private fun LeaveStatus.iconRes(): Int = when (this) {
    LeaveStatus.PENDING -> R.drawable.ic_clock
    LeaveStatus.APPROVED -> R.drawable.ic_tick
    LeaveStatus.REJECTED, LeaveStatus.CANCELLED -> R.drawable.ic_close_circle
}

/** One of the person's own requests: its type, state, days, site, reason and who acted, with cancel and "View Info". */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun OwnLeaveCard(
    leave: Leave,
    formats: LeaveFormats,
    canCancel: Boolean,
    onCancel: () -> Unit,
    onOpen: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val status = leave.overallStatus
    val color = toneColor(status.tone)
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                Box(
                    modifier = Modifier.size(40.dp).background(color.copy(alpha = 0.12f), CircleShape),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(painterResource(status.iconRes()), contentDescription = null, tint = color, modifier = Modifier.size(22.dp))
                }
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall),
                        verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
                        itemVerticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(leaveTypeName(leave), modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        leave.leaveCode?.trim()?.takeIf { it.isNotEmpty() }?.let { StatusChip(label = it, tone = StatusTone.NEUTRAL) }
                        LeaveStatusChip(status)
                    }
                    Text(formats.ownRange(leave), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    leave.siteName?.trim()?.takeIf { it.isNotEmpty() }?.let {
                        Text("${stringResource(R.string.site_name)}: $it", style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold)
                    }
                }
            }
            LeaveFactChips(leave.totalDays, duration = null, attachments = leave.attachments.size)
            leave.reason?.trim()?.takeIf { it.isNotEmpty() }?.let { NoteBox("${stringResource(R.string.reason)}: $it", maxLines = 2) }
            ActedBy(leave, status, showsRaisedBy = false)
            StackedButtons(modifier = Modifier.fillMaxWidth()) {
                PrimaryButton(text = stringResource(R.string.view_info), onClick = onOpen)
                if (canCancel) {
                    SecondaryButton(text = stringResource(R.string.cancel_leave), onClick = onCancel, destructive = true)
                }
            }
        }
    }
}
