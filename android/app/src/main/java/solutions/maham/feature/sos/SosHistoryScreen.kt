package solutions.maham.feature.sos

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.Icon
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import solutions.maham.R
import solutions.maham.core.sos.SosDay
import solutions.maham.core.time.at
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ExportMenuButton
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterDateRow
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "SOS history": the alerts under day headings, with the date filter and the export. */
@Composable
internal fun SosHistoryScreen(viewModel: SosHistoryViewModel, onBack: () -> Unit, onOpenAlert: (sosId: String) -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is SosHistoryEvent.OpenAlert -> onOpenAlert(event.sosId)
            }
        }
    }
    // Coming back from an alert loads the list again.
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { viewModel.onResumed() }

    MahamScreen(
        title = stringResource(R.string.sos_alert_history_title),
        onBack = onBack,
        actions = {
            if (state.canView) {
                FilterButton(isApplied = state.filter.isApplied, onClick = viewModel::openFilter)
                if (state.list.items.isNotEmpty()) ExportMenuButton(state.isExporting, viewModel::export)
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        val locale = currentLocale
        PaginatedList(
            list = state.list,
            onRefresh = viewModel::refresh,
            onLoadMore = viewModel::loadMore,
            onRetry = viewModel::retry,
            modifier = area,
            key = { row -> row.alert.id ?: row.hashCode() },
            contentPadding = PaddingValues(Spacing.normal),
            itemSpacing = Spacing.medium,
            onClearFilters = (viewModel::clearFilter).takeIf { state.filter.isApplied },
            empty = {
                EmptyState(
                    title = stringResource(R.string.sos_alert_history_empty_title),
                    message = stringResource(R.string.sos_alert_history_empty_description),
                    icon = painterResource(R.drawable.ic_sos),
                )
            },
        ) { row ->
            Column(modifier = Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                row.heading?.let { day ->
                    Text(
                        text = day.label(locale),
                        modifier = Modifier
                            .widthIn(max = Sizes.contentMaxWidth)
                            .fillMaxWidth()
                            .padding(top = Spacing.small, bottom = Spacing.xSmall)
                            .semantics { heading() },
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                SosHistoryCard(row, state.zone, onOpen = { viewModel.open(row.alert) }, modifier = Modifier.widthIn(max = Sizes.contentMaxWidth))
            }
        }
    }

    state.filterSheet?.let { SosHistoryFilterSheetView(it, viewModel) }
}

@Composable
private fun SosDay.label(locale: java.util.Locale): String = when (this) {
    SosDay.Today -> stringResource(R.string.today)
    SosDay.Yesterday -> stringResource(R.string.yesterday)
    is SosDay.On -> date.format(DateTimeFormatter.ofPattern("dd MMM yyyy", locale))
    SosDay.Undated -> ""
}

/** One alert: who raised it (unless it was the user), the note, where and when. */
@Composable
private fun SosHistoryCard(row: SosHistoryRow, zone: ZoneId, onOpen: () -> Unit, modifier: Modifier = Modifier) {
    val alert = row.alert
    val locale = currentLocale
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = onOpen) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            if (!row.isMine) {
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalAlignment = Alignment.CenterVertically) {
                    Text(personName(alert.sender), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    personRole(alert.sender)?.let {
                        Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
            ExpandableText(
                text = "\"${alert.note ?: stringResource(R.string.emergency)}\"",
                lines = 2,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
            )
            alert.placeText()?.let { IconLine(R.drawable.ic_location, it) }
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(modifier = Modifier.weight(1f)) {
                    alert.raisedAt?.let { IconLine(R.drawable.ic_clock, it.at(zone).format(DateTimeFormatter.ofPattern("hh:mm a", locale))) }
                }
                Icon(
                    painter = painterResource(R.drawable.ic_arrow_right),
                    contentDescription = null,
                    modifier = Modifier.size(18.dp),
                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
    }
}

private enum class SosDateField { FROM, TO }

@Composable
private fun SosHistoryFilterSheetView(sheet: SosHistoryFilterSheet, viewModel: SosHistoryViewModel) {
    var picking by rememberSaveable { mutableStateOf<SosDateField?>(null) }
    val format = DateTimeFormatter.ofPattern("dd MMM yyyy", currentLocale)
    val draft = sheet.draft
    MahamBottomSheet(onDismiss = viewModel::dismissFilter) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            FilterHeading(subtitle = stringResource(R.string.sos_alert_history_title))
            FilterDateRow(
                from = draft.fromDate?.format(format),
                to = draft.toDate?.format(format),
                onPickFrom = { picking = SosDateField.FROM },
                onPickTo = { picking = SosDateField.TO },
                onClearFrom = { viewModel.chooseFromDate(null) },
                onClearTo = { viewModel.chooseToDate(null) },
            )
            FilterButtons(canClear = sheet.canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
        }
    }
    when (picking) {
        SosDateField.FROM -> DayPickerDialog(
            selected = draft.fromDate,
            earliest = sheet.earliestDay,
            latest = draft.toDate ?: sheet.today,
            onPick = {
                viewModel.chooseFromDate(it)
                picking = null
            },
            onDismiss = { picking = null },
        )
        SosDateField.TO -> DayPickerDialog(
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
