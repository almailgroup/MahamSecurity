package solutions.maham.feature.leave

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.util.Locale
import solutions.maham.R
import solutions.maham.core.model.LeaveBalance
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.KeyActionButton
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.RefreshBox
import solutions.maham.designsystem.component.TabLabel
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Leave Balance and History": a tile per leave type of the policy, and every request of the person. */
@Composable
internal fun LeaveBalancesScreen(
    balances: LeaveBalancesViewModel,
    history: OwnLeaveViewModel,
    onBack: () -> Unit,
    onApply: () -> Unit,
    onOpenLeave: (String) -> Unit,
) {
    var tab by rememberSaveable { mutableIntStateOf(BALANCE_TAB) }
    val state by balances.state.collectAsStateWithLifecycle()
    val historyState by history.state.collectAsStateWithLifecycle()
    OwnLeaveEvents(history, onOpenLeave)
    MahamScreen(title = stringResource(R.string.leave_balance_and_history), onBack = onBack) { padding ->
        Column(modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)) {
            PrimaryTabRow(selectedTabIndex = tab, containerColor = MaterialTheme.colorScheme.surface) {
                Tab(selected = tab == BALANCE_TAB, onClick = { tab = BALANCE_TAB }, text = { TabLabel(stringResource(R.string.leave_balance)) })
                Tab(selected = tab == HISTORY_TAB, onClick = { tab = HISTORY_TAB }, text = { TabLabel(stringResource(R.string.leave_history)) })
            }
            if (tab == BALANCE_TAB) {
                BalanceTab(state, balances, Modifier.fillMaxSize())
            } else {
                OwnLeaveList(
                    state = historyState,
                    viewModel = history,
                    formats = rememberLeaveFormats(historyState.zone),
                    emptyTitle = stringResource(R.string.no_leave_history_found),
                    modifier = Modifier.fillMaxSize(),
                )
            }
        }
    }
    state.shown?.let { balance ->
        BalanceSheet(
            balance = balance,
            onDismiss = balances::dismiss,
            onApply = {
                balances.dismiss()
                onApply()
            },
        )
    }
    OwnLeaveDialogs(history)
}

private const val BALANCE_TAB = 0
private const val HISTORY_TAB = 1

@Composable
private fun BalanceTab(state: LeaveBalancesUiState, viewModel: LeaveBalancesViewModel, modifier: Modifier = Modifier) {
    val balances = state.balances
    val error = state.error
    RefreshBox(isRefreshing = state.isLoading && balances != null, onRefresh = viewModel::load, modifier = modifier) {
        when {
            balances.isNullOrEmpty() && error != null -> ErrorState(error = error, onRetry = viewModel::load)
            balances == null -> LoadingState()
            balances.isEmpty() -> EmptyState(title = stringResource(R.string.no_leave_types_found), icon = painterResource(R.drawable.ic_leave))
            else -> LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(Spacing.large),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                items(balances) { balance ->
                    Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                        BalanceTile(balance, onClick = { viewModel.show(balance) }, modifier = Modifier.widthIn(max = Sizes.contentMaxWidth))
                    }
                }
            }
        }
    }
}

/** A number of days with one decimal, as the Flutter tiles write it; Latin digits as there. */
private fun oneDecimal(days: Double?): String = String.format(Locale.ROOT, "%.1f", days ?: 0.0)

/** The share of the quota that is used, for the bar of a tile. */
private fun usedShare(balance: LeaveBalance): Float {
    val quota = balance.quota ?: 0.0
    return if (quota > 0) ((balance.used ?: 0.0) / quota).coerceIn(0.0, 1.0).toFloat() else 0f
}

@Composable
private fun BalanceTile(balance: LeaveBalance, onClick: () -> Unit, modifier: Modifier = Modifier) {
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = onClick) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(balance.leaveName.orEmpty(), modifier = Modifier.weight(1f), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Icon(painterResource(R.drawable.ic_arrow_right), contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Row {
                BalanceFigure(stringResource(R.string.available), oneDecimal(balance.left), Modifier.weight(1f), emphasised = true)
                BalanceFigure(stringResource(R.string.consumed_title), oneDecimal(balance.used), Modifier.weight(1f))
                BalanceFigure(stringResource(R.string.annual_quota), oneDecimal(balance.quota), Modifier.weight(1f))
            }
            LinearProgressIndicator(
                progress = { usedShare(balance) },
                modifier = Modifier.fillMaxWidth().height(6.dp),
                strokeCap = StrokeCap.Round,
            )
        }
    }
}

@Composable
internal fun BalanceFigure(label: String, value: String, modifier: Modifier = Modifier, emphasised: Boolean = false) {
    Column(modifier = modifier.semantics(mergeDescendants = true) {}, verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(label, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(
            value,
            style = if (emphasised) MaterialTheme.typography.titleLarge else MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold,
        )
    }
}

/** The balance of one leave type as a ring, with "Apply Leave". */
@Composable
private fun BalanceSheet(balance: LeaveBalance, onDismiss: () -> Unit, onApply: () -> Unit) {
    val quota = balance.quota ?: 0.0
    val left = if (quota > 0) ((quota - (balance.used ?: 0.0)) / quota).coerceIn(0.0, 1.0).toFloat() else 1f
    MahamBottomSheet(onDismiss = onDismiss, title = stringResource(R.string.leave_type_balance, balance.leaveName.orEmpty())) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.large),
            verticalArrangement = Arrangement.spacedBy(Spacing.large),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Box(contentAlignment = Alignment.Center, modifier = Modifier.semantics(mergeDescendants = true) {}) {
                CircularProgressIndicator(
                    progress = { left },
                    modifier = Modifier.size(150.dp),
                    strokeWidth = 10.dp,
                    strokeCap = StrokeCap.Round,
                )
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(oneDecimal(balance.left), style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
                    Text(
                        stringResource(R.string.daynavailable).replace('\n', ' '),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        textAlign = TextAlign.Center,
                    )
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.normal)) {
                SheetFigure(oneDecimal(balance.used), stringResource(R.string.consumed_title), Modifier.weight(1f))
                SheetFigure(oneDecimal(balance.quota), stringResource(R.string.annual_quota), Modifier.weight(1f))
            }
            KeyActionButton(text = stringResource(R.string.apply_leave), icon = painterResource(R.drawable.ic_leave), onClick = onApply)
        }
    }
}

@Composable
private fun SheetFigure(value: String, label: String, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .background(MaterialTheme.colorScheme.surfaceContainerHigh, MaterialTheme.shapes.medium)
            .padding(Spacing.medium)
            .semantics(mergeDescendants = true) {},
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(value, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        Text(label, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
    }
}
