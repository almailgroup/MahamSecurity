package solutions.maham.feature.attendance.records

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryScrollableTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.format.TextStyle
import solutions.maham.R
import solutions.maham.core.attendance.AttendancePeriod
import solutions.maham.core.attendance.OwnAttendanceLine
import solutions.maham.core.attendance.formatWorkedMinutes
import solutions.maham.core.model.DailyAttendance
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamIconButton
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.TabLabel
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.platform.openMapAt

/** The attendance of the signed-in guard or site supervisor. */
@Composable
fun OwnAttendanceScreen(viewModel: OwnAttendanceViewModel, messenger: AppMessenger, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val context = LocalContext.current
    OwnAttendanceContent(
        state = state,
        onBack = onBack,
        onSelectPeriod = viewModel::select,
        onRetry = viewModel::retry,
        onOpenMap = { latitude, longitude ->
            if (!context.openMapAt(latitude, longitude)) messenger.show(uiText(R.string.attendance_map_unavailable))
        },
    )
}

// What a line of the list has opened: the exact times of the day, or its places.
private enum class DayView { TIME_LOG, PLACES }

@Composable
internal fun OwnAttendanceContent(
    state: OwnAttendanceUiState,
    onBack: () -> Unit,
    onSelectPeriod: (Int) -> Unit,
    onRetry: () -> Unit,
    onOpenMap: (latitude: Double, longitude: Double) -> Unit,
    modifier: Modifier = Modifier,
) {
    val formats = rememberAttendanceFormats(state.zone)
    // Kept by the day's id: the list may be loaded again while a dialog is open.
    var shownDayId by rememberSaveable { mutableStateOf<String?>(null) }
    var shownView by rememberSaveable { mutableStateOf(DayView.TIME_LOG) }

    MahamScreen(title = stringResource(R.string.attendance), modifier = modifier, onBack = onBack) { padding ->
        Column(modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)) {
            PeriodTabs(periods = state.periods, selected = state.selected, onSelect = onSelectPeriod)
            when (val content = state.content) {
                OwnAttendanceContent.Loading -> LoadingState()
                is OwnAttendanceContent.Failed -> ErrorState(error = content.error, onRetry = onRetry)
                is OwnAttendanceContent.Days ->
                    if (content.days.isEmpty()) {
                        EmptyState(
                            title = stringResource(R.string.no_attendance_data_found_for_this_month),
                            icon = painterResource(R.drawable.ic_calendar),
                        )
                    } else {
                        OwnAttendanceList(
                            days = content.days,
                            formats = formats,
                            onShowTimeLog = { day ->
                                shownDayId = day.id
                                shownView = DayView.TIME_LOG
                            },
                            onShowPlaces = { day ->
                                shownDayId = day.id
                                shownView = DayView.PLACES
                            },
                        )
                    }
            }
        }
    }

    val shownDay = (state.content as? OwnAttendanceContent.Days)?.days
        ?.firstOrNull { it.id != null && it.id == shownDayId }
        ?: return
    when (shownView) {
        DayView.TIME_LOG -> TimeLogDialog(day = shownDay, formats = formats, onDismiss = { shownDayId = null })
        DayView.PLACES -> PunchPlacesSheet(
            personName = state.userName,
            day = shownDay,
            formats = formats,
            onOpenMap = onOpenMap,
            onDismiss = { shownDayId = null },
        )
    }
}

@Composable
private fun PeriodTabs(periods: List<AttendancePeriod>, selected: Int, onSelect: (Int) -> Unit) {
    val locale = currentLocale
    PrimaryScrollableTabRow(
        selectedTabIndex = selected,
        containerColor = MaterialTheme.colorScheme.surface,
        contentColor = MaterialTheme.colorScheme.onSurface,
    ) {
        periods.forEachIndexed { index, period ->
            val label = period.month?.month?.getDisplayName(TextStyle.SHORT, locale)?.uppercase(locale)
                ?: stringResource(R.string.thirty_days)
            Tab(
                selected = index == selected,
                onClick = { onSelect(index) },
                text = { TabLabel(label, style = MaterialTheme.typography.titleSmall) },
            )
        }
    }
}

@Composable
private fun OwnAttendanceList(
    days: List<DailyAttendance>,
    formats: AttendanceFormats,
    onShowTimeLog: (DailyAttendance) -> Unit,
    onShowPlaces: (DailyAttendance) -> Unit,
) {
    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
        LazyColumn(modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxSize()) {
            item(key = "header") {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(MaterialTheme.colorScheme.surfaceContainerHighest)
                        .padding(horizontal = Spacing.normal, vertical = Spacing.small),
                    horizontalArrangement = Arrangement.spacedBy(Spacing.small),
                ) {
                    val style = MaterialTheme.typography.labelMedium
                    Text(stringResource(R.string.date), modifier = Modifier.weight(1f), style = style)
                    Text(stringResource(R.string.gross_hours).uppercase(currentLocale), style = style)
                    Text(
                        text = stringResource(R.string.log),
                        modifier = Modifier.widthIn(min = Sizes.touchTarget),
                        style = style,
                        textAlign = TextAlign.Center,
                    )
                }
            }
            itemsIndexed(days, key = { index, day -> day.id ?: "day-$index" }) { index, day ->
                if (index > 0) HorizontalDivider()
                OwnAttendanceRow(
                    day = day,
                    formats = formats,
                    onShowTimeLog = { onShowTimeLog(day) },
                    onShowPlaces = { onShowPlaces(day) },
                )
            }
        }
    }
}

@Composable
private fun OwnAttendanceRow(
    day: DailyAttendance,
    formats: AttendanceFormats,
    onShowTimeLog: () -> Unit,
    onShowPlaces: () -> Unit,
) {
    val line = remember(day) { OwnAttendanceLine.of(day) }
    // A marked day is tinted with the colour of its status, as in the Flutter list.
    val tint = line.mark?.color?.copy(alpha = 0.18f)
    val timeLogs = stringResource(R.string.time_logs)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .then(if (tint != null) Modifier.background(tint) else Modifier)
            // A worked day opens its time log from anywhere on the row, not only from the small icon.
            .then(
                if (line is OwnAttendanceLine.Worked) {
                    Modifier.clickable(onClickLabel = timeLogs, role = Role.Button, onClick = onShowTimeLog)
                } else {
                    Modifier
                },
            )
            .heightIn(min = Sizes.listRowMinHeight)
            .padding(start = Spacing.normal, end = Spacing.xSmall),
        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(
            modifier = Modifier.weight(1f).padding(vertical = Spacing.small).semantics(mergeDescendants = true) {},
            verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
        ) {
            Text(
                text = day.date?.let(formats::listDay) ?: "—",
                style = MaterialTheme.typography.bodyMedium,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            val label = (line as? OwnAttendanceLine.Worked)?.label
            if (label != null) StatusLabel(label)
        }
        when (line) {
            is OwnAttendanceLine.Outcome ->
                line.status?.let { status -> StatusLabel(status, modifier = Modifier.padding(end = Spacing.medium)) }
            is OwnAttendanceLine.Worked -> {
                if (line.hasPunches) {
                    MahamIconButton(
                        icon = painterResource(R.drawable.ic_location),
                        contentDescription = stringResource(R.string.attendance_view_places),
                        onClick = onShowPlaces,
                    )
                }
                Text(formatWorkedMinutes(line.effectiveMinutes), style = MaterialTheme.typography.bodyMedium)
                MahamIconButton(
                    icon = painterResource(R.drawable.ic_info),
                    contentDescription = timeLogs,
                    onClick = onShowTimeLog,
                )
            }
        }
    }
}
