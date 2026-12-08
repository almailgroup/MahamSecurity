package solutions.maham.feature.payroll

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.payroll.PayrollDashboardTile
import solutions.maham.core.payroll.PayrollMonthBadge
import solutions.maham.core.payroll.PayrollMonthCard
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.KeyActionButton
import solutions.maham.designsystem.component.ListRow
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MenuIcon
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.RefreshBox
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Manage Payslips": the year, the month strip, the month's actions and its totals. */
@Composable
internal fun ManagePayslipsScreen(viewModel: ManagePayslipsViewModel, onBack: () -> Unit, onOpen: (PayrollMonthDestination) -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) { viewModel.events.collect(onOpen) }
    MahamScreen(title = stringResource(R.string.manage_payslips), onBack = onBack) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canUse) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        when (val phase = state.phase) {
            ManagePayslipsPhase.Loading -> LoadingState(modifier = area)
            is ManagePayslipsPhase.Failed -> ErrorState(error = phase.error, modifier = area, onRetry = viewModel::retry)
            ManagePayslipsPhase.Loaded -> RefreshBox(isRefreshing = false, onRefresh = viewModel::refresh, modifier = area) {
                Box(modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                    Dashboard(state, viewModel)
                }
            }
        }
    }
    if (state.showsYearPicker) {
        OptionSheet(
            title = stringResource(R.string.select_year),
            options = state.years,
            label = Int::toString,
            isSelected = { it == state.selected.year },
            onPick = viewModel::selectYear,
            onDismiss = viewModel::dismissYearPicker,
        )
    }
}

@Composable
private fun Dashboard(state: ManagePayslipsUiState, viewModel: ManagePayslipsViewModel) {
    val formats = rememberPayrollFormats(state.zone)
    Column(
        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(vertical = Spacing.normal),
        verticalArrangement = Arrangement.spacedBy(Spacing.normal),
    ) {
        PickerField(
            label = stringResource(R.string.select_year),
            value = state.selected.year.toString(),
            onClick = viewModel::openYearPicker,
            onClear = null,
            modifier = Modifier.padding(horizontal = Spacing.normal),
            iconRes = R.drawable.ic_calendar,
        )
        val listState = rememberLazyListState()
        val selectedIndex = state.cards.indexOfFirst { it.isSelected }
        LaunchedEffect(selectedIndex, state.selected.year) { if (selectedIndex >= 0) listState.scrollToItem(selectedIndex) }
        LazyRow(
            state = listState,
            contentPadding = PaddingValues(horizontal = Spacing.normal),
            horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
        ) {
            items(state.cards, key = { it.month.toString() }) { card ->
                MonthCard(
                    card = card,
                    range = "${formats.day(card.month.atDay(1), "MMM dd")} - ${formats.day(card.month.atEndOfMonth(), "MMM dd")}",
                    onClick = { viewModel.select(card) },
                )
            }
        }
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            KeyActionButton(
                text = stringResource(R.string.process_payroll),
                icon = painterResource(R.drawable.ic_pay),
                onClick = viewModel::processPayroll,
                enabled = state.canProcess,
            )
            SecondaryButton(
                text = stringResource(if (state.workforce == TaskWorkforce.SITE_SUPERVISORS) R.string.review_all_site_supervisors else R.string.review_all_employees),
                onClick = viewModel::reviewAll,
                modifier = Modifier.fillMaxWidth(),
                leadingIcon = painterResource(R.drawable.ic_eye),
            )
        }
        MahamCard(modifier = Modifier.padding(horizontal = Spacing.normal).fillMaxWidth(), contentPadding = PaddingValues(0.dp)) {
            PayrollDashboardTile.entries.forEach { tile ->
                val (title, icon) = when (tile) {
                    PayrollDashboardTile.LEAVE_SUMMARY -> R.string.leave_summary to R.drawable.ic_leave
                    PayrollDashboardTile.BANK_DETAILS -> R.string.bank_details_next_line_title to R.drawable.ic_pay
                    PayrollDashboardTile.BONUSES -> R.string.bonus_and_penalty_deductions to R.drawable.ic_add
                    PayrollDashboardTile.PENALTIES -> R.string.penalty_list to R.drawable.ic_warning
                }
                ListRow(
                    title = stringResource(title).oneLine(),
                    leading = { MenuIcon(icon) },
                    trailing = { MenuIcon(R.drawable.ic_arrow_right) },
                    enabled = tile in state.enabledTiles,
                    onClick = { viewModel.open(tile) },
                )
            }
        }
        Totals(state)
    }
}

/** Some titles are written over two lines for the Flutter tiles; a row has room for one. */
private fun String.oneLine(): String = replace('\n', ' ')

@Composable
private fun MonthCard(card: PayrollMonthCard, range: String, onClick: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    Surface(
        onClick = onClick,
        enabled = card.isSelectable,
        modifier = Modifier
            .widthIn(min = 148.dp)
            .heightIn(min = Sizes.touchTarget)
            .semantics { selected = card.isSelected },
        shape = MaterialTheme.shapes.medium,
        color = if (card.isSelected) colors.primaryContainer else colors.surfaceContainerLowest,
        contentColor = if (card.isSelected) colors.onPrimaryContainer else colors.onSurface,
        border = BorderStroke(if (card.isSelected) 2.dp else 1.dp, if (card.isSelected) colors.primary else colors.outlineVariant),
    ) {
        Column(modifier = Modifier.padding(Spacing.medium), verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Text(
                text = "${monthTitle(card.month.monthValue)} ${card.month.year}",
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
            )
            Text(range, style = MaterialTheme.typography.bodyMedium)
            badgeLabel(card.badge)?.let { (label, tone) -> StatusChip(label = label, tone = tone) }
        }
    }
}

@Composable
private fun badgeLabel(badge: PayrollMonthBadge): Pair<String, StatusTone>? = when (badge) {
    PayrollMonthBadge.COMPLETED -> stringResource(R.string.status_completed) to StatusTone.SUCCESS
    PayrollMonthBadge.PARTIAL -> stringResource(R.string.status_partial) to StatusTone.IN_PROGRESS
    PayrollMonthBadge.NO_EMPLOYEES -> stringResource(R.string.status_no_employees) to StatusTone.NEUTRAL
    PayrollMonthBadge.PENDING -> stringResource(R.string.status_pending) to StatusTone.PENDING
    PayrollMonthBadge.CURRENT -> stringResource(R.string.status_current) to StatusTone.INFO
    PayrollMonthBadge.UPCOMING -> stringResource(R.string.status_upcoming) to StatusTone.NEUTRAL
    PayrollMonthBadge.UNKNOWN -> null
}

@Composable
private fun Totals(state: ManagePayslipsUiState) {
    val summary = state.summary
    MahamCard(modifier = Modifier.padding(horizontal = Spacing.normal).fillMaxWidth()) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Total(stringResource(R.string.total_employees), summary?.totalPeople?.toString().orEmpty(), Modifier.weight(1f))
            Total(stringResource(R.string.employee_tonbe_paid), summary?.peopleToBePaid?.toString().orEmpty(), Modifier.weight(1f))
            Total(stringResource(R.string.bank_transfer), kwdRounded(summary?.totalBankTransfer), Modifier.weight(1f))
        }
    }
}

@Composable
private fun Total(title: String, value: String, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier.semantics(mergeDescendants = true) {},
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
    ) {
        Text(title, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
        Text(value, style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold), textAlign = TextAlign.Center)
    }
}
