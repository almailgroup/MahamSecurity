package solutions.maham.feature.schedule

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
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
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
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.LocalDate
import java.time.ZoneId
import java.util.Locale
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.ShiftTimes
import solutions.maham.core.time.dayAt
import solutions.maham.core.time.formatShiftTime
import solutions.maham.designsystem.component.CardIcon
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/**
 * "Shift": the schedules of the signed-in guard or site supervisor.
 *
 * @param onBack null on the bottom bar tab, which has no back arrow.
 */
@Composable
fun MyScheduleScreen(viewModel: MyScheduleViewModel, onBack: (() -> Unit)?, onOpenDetails: (schedulingId: String) -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is MyScheduleEvent.OpenDetails -> onOpenDetails(event.schedulingId)
            }
        }
    }
    MyScheduleContent(
        state = state,
        search = viewModel.search,
        onBack = onBack,
        actions = MyScheduleActions(
            onRefresh = viewModel::refresh,
            onLoadMore = viewModel::loadMore,
            onRetry = viewModel::retry,
            onOpen = viewModel::open,
            onOpenFilter = viewModel::openFilter,
            onDismissFilter = viewModel::dismissFilter,
            onChooseFromDate = viewModel::chooseFromDate,
            onChooseToDate = viewModel::chooseToDate,
            onApplyFilter = viewModel::applyFilter,
            onClearFilter = viewModel::clearFilter,
        ),
    )
}

/** What the list, its cards and its filter sheet can do. */
internal class MyScheduleActions(
    val onRefresh: () -> Unit = {},
    val onLoadMore: () -> Unit = {},
    val onRetry: () -> Unit = {},
    val onOpen: (AssignedShift) -> Unit = {},
    val onOpenFilter: () -> Unit = {},
    val onDismissFilter: () -> Unit = {},
    val onChooseFromDate: (LocalDate?) -> Unit = {},
    val onChooseToDate: (LocalDate?) -> Unit = {},
    val onApplyFilter: () -> Unit = {},
    val onClearFilter: () -> Unit = {},
)

@Composable
internal fun MyScheduleContent(
    state: MyScheduleUiState,
    search: TextFieldState,
    onBack: (() -> Unit)?,
    actions: MyScheduleActions,
    modifier: Modifier = Modifier,
) {
    MahamScreen(
        title = stringResource(R.string.shift),
        modifier = modifier,
        onBack = onBack,
        actions = { FilterButton(isApplied = state.isFilterApplied, onClick = actions.onOpenFilter) },
    ) { padding ->
        Column(modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)) {
            SearchField(
                state = search,
                modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small),
            )
            PaginatedList(
                list = state.list,
                onRefresh = actions.onRefresh,
                onLoadMore = actions.onLoadMore,
                onRetry = actions.onRetry,
                modifier = Modifier.fillMaxSize(),
                key = { schedule -> schedule.id ?: schedule.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                empty = {
                    EmptyState(title = stringResource(R.string.no_shift_list_found), icon = painterResource(R.drawable.ic_shift))
                },
            ) { schedule ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    ScheduleCard(
                        schedule = schedule,
                        zone = state.zone,
                        onViewInfo = { actions.onOpen(schedule) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }

    state.filterSheet?.let { sheet -> ScheduleFilterSheet(sheet, actions) }
}

@Composable
private fun ScheduleCard(schedule: AssignedShift, zone: ZoneId, onViewInfo: () -> Unit, modifier: Modifier = Modifier) {
    val locale = currentLocale
    MahamCard(modifier = modifier.fillMaxWidth(), contentPadding = PaddingValues(0.dp)) {
        Row(
            modifier = Modifier.padding(Spacing.normal),
            horizontalArrangement = Arrangement.spacedBy(Spacing.normal),
        ) {
            CardIcon(R.drawable.ic_shift)
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                Text(
                    text = shiftTitle(schedule.shift, locale),
                    modifier = Modifier.semantics { heading() },
                    style = MaterialTheme.typography.titleSmall,
                )
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                DetailRow(stringResource(R.string.shift), shiftTimes(schedule.shift))
                DetailRow(stringResource(R.string.name), schedule.site?.name.orEmpty())
                DetailRow(stringResource(R.string.email), schedule.site?.email.orEmpty())
                DetailRow(stringResource(R.string.mobile), schedule.site?.mobile.orEmpty())
                DetailRow(stringResource(R.string.from_date), schedule.fromDate.scheduleDay(zone))
                DetailRow(stringResource(R.string.to_date), schedule.toDate.scheduleDay(zone))
                DetailRow(stringResource(R.string.address), schedule.site?.address?.fullAddress.orEmpty())
            }
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        MahamTextButton(text = stringResource(R.string.view_info), onClick = onViewInfo, modifier = Modifier.fillMaxWidth())
    }
}

/** The filter of the list: a range of days. Nothing changes in the list before "Apply". */
@Composable
private fun ScheduleFilterSheet(sheet: MyScheduleFilterSheet, actions: MyScheduleActions) {
    var picking by rememberSaveable { mutableStateOf<ScheduleDateField?>(null) }
    MahamBottomSheet(onDismiss = actions.onDismissFilter, scrollsContent = false) {
        Column(
            modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.medium),
        ) {
            Column {
                Text(
                    text = stringResource(R.string.filter),
                    modifier = Modifier.semantics { heading() },
                    style = MaterialTheme.typography.titleLarge,
                )
                Text(
                    text = "${stringResource(R.string.shift)} ${stringResource(R.string.filter)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                PickerField(
                    label = stringResource(R.string.from_date),
                    value = sheet.draft.fromDate?.toString(),
                    onClick = { picking = ScheduleDateField.FROM },
                    onClear = { actions.onChooseFromDate(null) },
                    modifier = Modifier.weight(1f),
                    iconRes = R.drawable.ic_calendar,
                )
                PickerField(
                    label = stringResource(R.string.to_date),
                    value = sheet.draft.toDate?.toString(),
                    onClick = { picking = ScheduleDateField.TO },
                    onClear = { actions.onChooseToDate(null) },
                    modifier = Modifier.weight(1f),
                    iconRes = R.drawable.ic_calendar,
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                if (sheet.canClear) {
                    SecondaryButton(
                        text = stringResource(R.string.clear_filters),
                        onClick = actions.onClearFilter,
                        modifier = Modifier.weight(1f),
                    )
                }
                PrimaryButton(text = stringResource(R.string.apply), onClick = actions.onApplyFilter, modifier = Modifier.weight(1f))
            }
        }
    }

    when (picking) {
        ScheduleDateField.FROM -> DayPickerDialog(
            selected = sheet.draft.fromDate,
            earliest = sheet.earliestDay,
            latest = sheet.latestFromDay,
            initial = sheet.today.within(sheet.earliestDay, sheet.latestFromDay),
            onPick = { day ->
                actions.onChooseFromDate(day)
                picking = null
            },
            onDismiss = { picking = null },
        )
        ScheduleDateField.TO -> DayPickerDialog(
            selected = sheet.draft.toDate,
            earliest = sheet.earliestToDay,
            latest = sheet.latestDay,
            initial = sheet.today.within(sheet.earliestToDay, sheet.latestDay),
            onPick = { day ->
                actions.onChooseToDate(day)
                picking = null
            },
            onDismiss = { picking = null },
        )
        null -> Unit
    }
}

private enum class ScheduleDateField { FROM, TO }

private fun LocalDate.within(first: LocalDate, last: LocalDate): LocalDate = when {
    isBefore(first) -> first
    isAfter(last) -> last
    else -> this
}

/** "Morning Shift", or "Shift" when the schedule names no shift. */
@Composable
internal fun shiftTitle(shift: ShiftTimes?, locale: Locale): String {
    val name = shift?.shiftName?.trim()?.capitalized(locale).orEmpty()
    return if (name.isEmpty()) stringResource(R.string.shift) else stringResource(R.string.home_shift_title, name)
}

/** "09:00 AM to 05:00 PM" on the twelve-hour clock; empty when the shift has no times. */
@Composable
internal fun shiftTimes(shift: ShiftTimes?): String {
    val start = shift?.startTime.orEmpty()
    val end = shift?.endTime.orEmpty()
    if (start.isEmpty() && end.isEmpty()) return ""
    val locale = currentLocale
    return stringResource(R.string.time_range, formatShiftTime(start, locale), formatShiftTime(end, locale))
}

/** A day of a schedule on the company's clock, as `2026-11-12`. */
internal fun Instant?.scheduleDay(zone: ZoneId): String = this?.dayAt(zone)?.toString().orEmpty()

/** The first letter in upper case, as the Flutter screens show names. */
internal fun String.capitalized(locale: Locale): String = replaceFirstChar { it.titlecase(locale) }
