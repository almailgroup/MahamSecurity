package solutions.maham.feature.payslips

import androidx.annotation.StringRes
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.layout.Column
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.designsystem.component.CardIcon
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ListRow
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** The months of one year whose payslips can be opened, with the year chosen in a sheet. */
@Composable
fun PayslipsScreen(
    viewModel: PayslipsViewModel,
    onBack: () -> Unit,
    onOpenMonth: (subjectId: String?, month: Int, year: Int) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    PayslipsContent(
        state = state,
        onBack = onBack,
        onOpenYearPicker = viewModel::openYearPicker,
        onDismissYearPicker = viewModel::dismissYearPicker,
        onSelectYear = viewModel::selectYear,
        onOpenMonth = { month -> onOpenMonth(state.subjectId, month, state.selectedYear) },
    )
}

@Composable
internal fun PayslipsContent(
    state: PayslipsUiState,
    onBack: () -> Unit,
    onOpenYearPicker: () -> Unit,
    onDismissYearPicker: () -> Unit,
    onSelectYear: (Int) -> Unit,
    onOpenMonth: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    MahamScreen(title = stringResource(R.string.payslips), modifier = modifier, onBack = onBack) { padding ->
        Box(
            modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding),
            contentAlignment = Alignment.TopCenter,
        ) {
            Column(modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxSize()) {
                YearHeader(year = state.selectedYear, enabled = state.years.isNotEmpty(), onClick = onOpenYearPicker)
                if (state.months.isEmpty()) {
                    EmptyState(title = stringResource(R.string.no_data_found), icon = painterResource(R.drawable.ic_pay))
                } else {
                    LazyColumn(modifier = Modifier.fillMaxSize()) {
                        itemsIndexed(state.months, key = { _, month -> month }) { index, month ->
                            if (index > 0) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                            ListRow(
                                title = stringResource(monthName(month)),
                                leading = { CardIcon(R.drawable.ic_pay) },
                                onClick = { onOpenMonth(month) },
                            )
                        }
                    }
                }
            }
        }
    }

    if (state.showsYearPicker) {
        MahamBottomSheet(onDismiss = onDismissYearPicker, title = stringResource(R.string.select_year)) {
            Column(modifier = Modifier.selectableGroup()) {
                state.years.forEach { year ->
                    ChoiceRow(label = year.toString(), selected = year == state.selectedYear, onClick = { onSelectYear(year) })
                }
            }
        }
    }
}

/** "Payslips for 2026" with an arrow: it opens the choice of year. */
@Composable
private fun YearHeader(year: Int, enabled: Boolean, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(enabled = enabled, role = Role.DropdownList, onClickLabel = stringResource(R.string.select_year), onClick = onClick)
            .heightIn(min = Sizes.touchTarget)
            .padding(horizontal = Spacing.normal, vertical = Spacing.medium),
        horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = "${stringResource(R.string.payslips_for)} $year",
            modifier = Modifier.semantics { heading() },
            style = MaterialTheme.typography.titleLarge,
        )
        if (enabled) Icon(painterResource(R.drawable.ic_arrow_down), contentDescription = null, modifier = Modifier.padding(top = 2.dp))
    }
}

/** The name of month 1 to 12 in the app's language. */
@StringRes
internal fun monthName(month: Int): Int = when (month) {
    1 -> R.string.january
    2 -> R.string.february
    3 -> R.string.march
    4 -> R.string.april
    5 -> R.string.may
    6 -> R.string.june
    7 -> R.string.july
    8 -> R.string.august
    9 -> R.string.september
    10 -> R.string.october
    11 -> R.string.november
    else -> R.string.december
}
