package solutions.maham.feature.attendance.records

import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.format.DateTimeFormatter
import solutions.maham.R
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.PunchLocation
import solutions.maham.core.time.at
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamIconButton
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.TopBarAction
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.platform.openMapAt

/**
 * One day of the user's own attendance.
 *
 * @param onOpenHistory opens the user's attendance list.
 */
@Composable
fun OwnAttendanceDayScreen(
    viewModel: OwnAttendanceDayViewModel,
    messenger: AppMessenger,
    onBack: () -> Unit,
    onOpenHistory: () -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val context = LocalContext.current
    OwnAttendanceDayContent(
        state = state,
        onBack = onBack,
        onOpenHistory = onOpenHistory,
        onRetry = viewModel::retry,
        onOpenMap = { latitude, longitude ->
            if (!context.openMapAt(latitude, longitude)) messenger.show(uiText(R.string.attendance_map_unavailable))
        },
    )
}

@Composable
internal fun OwnAttendanceDayContent(
    state: OwnAttendanceDayUiState,
    onBack: () -> Unit,
    onOpenHistory: () -> Unit,
    onRetry: () -> Unit,
    onOpenMap: (latitude: Double, longitude: Double) -> Unit,
    modifier: Modifier = Modifier,
) {
    val formats = rememberAttendanceFormats(state.zone)
    MahamScreen(
        title = stringResource(R.string.attendance_info),
        modifier = modifier,
        onBack = onBack,
        actions = {
            TopBarAction(
                icon = painterResource(R.drawable.ic_info),
                label = stringResource(R.string.attendance),
                onClick = onOpenHistory,
            )
        },
    ) { padding ->
        Box(
            modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding),
            contentAlignment = Alignment.TopCenter,
        ) {
            when (val content = state.content) {
                OwnAttendanceDayContent.Loading -> LoadingState()
                is OwnAttendanceDayContent.Failed -> ErrorState(error = content.error, onRetry = onRetry)
                OwnAttendanceDayContent.Empty -> EmptyState(
                    title = stringResource(R.string.no_attendance_data_found_for_this_month),
                    icon = painterResource(R.drawable.ic_calendar),
                )
                is OwnAttendanceDayContent.Day -> OwnDay(day = content.day, state = state, formats = formats, onOpenMap = onOpenMap)
            }
        }
    }
}

@Composable
private fun OwnDay(
    day: DailyAttendance,
    state: OwnAttendanceDayUiState,
    formats: AttendanceFormats,
    onOpenMap: (latitude: Double, longitude: Double) -> Unit,
) {
    val locale = currentLocale
    LazyColumn(
        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxSize(),
        contentPadding = PaddingValues(bottom = Spacing.xLarge),
    ) {
        item(key = "summary") {
            Column(modifier = Modifier.padding(Spacing.large), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                day.date?.let { date ->
                    Text(
                        text = date.at(state.zone).format(DateTimeFormatter.ofPattern("d MMM EEEE", locale)),
                        style = MaterialTheme.typography.titleMedium,
                    )
                }
                val shift = day.shifting
                if (shift != null && !shift.startTime.isNullOrEmpty()) {
                    val name = shiftLabel(shift.shiftName)
                    val title = if (name.isEmpty()) stringResource(R.string.shift) else stringResource(R.string.home_shift_title, name)
                    Text(
                        text = "$title (${formats.shiftTime(shift.startTime)} - ${formats.shiftTime(shift.endTime)})",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                // The first check-in of the day and the last check-out, as the server lists them.
                Row(modifier = Modifier.fillMaxWidth().padding(top = Spacing.small)) {
                    LabelledValue(
                        label = stringResource(R.string.clock_in),
                        value = day.attendances.firstOrNull()?.checkIn?.let(formats::time).orEmpty(),
                        modifier = Modifier.weight(1f),
                    )
                    LabelledValue(
                        label = stringResource(R.string.clock_out),
                        value = day.attendances.lastOrNull()?.checkOut?.let(formats::time)
                            ?: stringResource(R.string.missing),
                        modifier = Modifier.weight(1f),
                        horizontalAlignment = Alignment.End,
                    )
                }
            }
        }
        item(key = "heading") {
            HorizontalDivider()
            Text(
                text = stringResource(R.string.time_logs),
                modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.medium).semantics { heading() },
                style = MaterialTheme.typography.titleSmall,
                textAlign = TextAlign.Center,
            )
        }
        itemsIndexed(day.attendances, key = { index, punch -> punch.id ?: "record-$index" }) { _, punch ->
            OwnRecord(punch = punch, formats = formats, onOpenMap = onOpenMap)
        }
    }
}

@Composable
private fun OwnRecord(
    punch: AttendancePunch,
    formats: AttendanceFormats,
    onOpenMap: (latitude: Double, longitude: Double) -> Unit,
) {
    Column(
        modifier = Modifier.padding(horizontal = Spacing.large).padding(bottom = Spacing.small),
        verticalArrangement = Arrangement.spacedBy(Spacing.small),
    ) {
        OwnRecordSide(
            side = PunchSide.CHECK_IN,
            time = punch.checkIn?.let(formats::exactTime).orEmpty(),
            location = punch.checkInLocation,
            onOpenMap = onOpenMap,
        )
        if (punch.checkOut != null) {
            OwnRecordSide(
                side = PunchSide.CHECK_OUT,
                time = punch.checkOut?.let(formats::exactTime).orEmpty(),
                location = punch.checkOutLocation,
                onOpenMap = onOpenMap,
            )
        } else {
            OwnRecordSide(
                side = PunchSide.CHECK_OUT,
                time = stringResource(R.string.out_missing),
                location = null,
                onOpenMap = onOpenMap,
            )
        }
    }
}

/** A check-in or a check-out with its time and address, and the way to its place on the map. */
@Composable
private fun OwnRecordSide(
    side: PunchSide,
    time: String,
    location: PunchLocation?,
    onOpenMap: (latitude: Double, longitude: Double) -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val sideName = stringResource(side.labelRes)
    val address = location?.address?.fullAddress.orEmpty()
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(MaterialTheme.shapes.small)
            .background(if (side == PunchSide.CHECK_IN) colors.surfaceContainerHighest else colors.errorContainer)
            .heightIn(min = Sizes.listRowMinHeight)
            .padding(start = Spacing.small),
        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            painter = painterResource(side.iconRes),
            contentDescription = sideName,
            modifier = Modifier.size(IconSizes.listLeading),
            tint = side.color(),
        )
        val textColor = if (side == PunchSide.CHECK_IN) colors.onSurface else colors.onErrorContainer
        Column(modifier = Modifier.weight(1f).padding(vertical = Spacing.small).semantics(mergeDescendants = true) {}) {
            Text(time, style = MaterialTheme.typography.labelLarge, color = textColor)
            if (address.isNotEmpty()) Text(address, style = MaterialTheme.typography.bodySmall, color = textColor)
        }
        val point = location?.location?.takeIf { location.hasPoint }
        val latitude = point?.latitude
        val longitude = point?.longitude
        if (latitude != null && longitude != null) {
            MahamIconButton(
                icon = painterResource(R.drawable.ic_location),
                contentDescription = "$sideName: ${stringResource(R.string.location)}",
                onClick = { onOpenMap(latitude, longitude) },
                tint = textColor,
            )
        }
    }
}
