package solutions.maham.feature.attendance.records

import androidx.annotation.StringRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import coil3.compose.AsyncImage
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.attendance.sessions
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.ApprovalStatus
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.DailyAttendanceStatus
import solutions.maham.core.model.PunchLocation
import solutions.maham.core.model.SelfieReminder
import solutions.maham.core.time.at
import solutions.maham.core.time.formatShiftTime
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Spacing

/*
 * What the attendance screens share: the names and colours of the statuses, how days and
 * times are written, and the small views for a check-in's time log, place and picture.
 */

@get:StringRes
internal val DailyAttendanceStatus.labelRes: Int
    get() = when (this) {
        DailyAttendanceStatus.PRESENT -> R.string.attendance_status_present
        DailyAttendanceStatus.ABSENT -> R.string.attendance_approval_absent
        DailyAttendanceStatus.LEAVE -> R.string.leave
        DailyAttendanceStatus.HOLIDAY -> R.string.attendance_status_holiday
        DailyAttendanceStatus.WEEK_OFF -> R.string.week_off
        DailyAttendanceStatus.SCHEDULED -> R.string.schedule
    }

/** The colours the Flutter app gives the statuses of a day. */
internal val DailyAttendanceStatus.color: Color
    get() = when (this) {
        DailyAttendanceStatus.PRESENT -> Color(0xFF4CAF50)
        DailyAttendanceStatus.ABSENT -> Color(0xFFF1023B)
        DailyAttendanceStatus.LEAVE -> Color(0xFF9486BE)
        DailyAttendanceStatus.HOLIDAY -> Color(0xFF9DB339)
        DailyAttendanceStatus.WEEK_OFF -> Color(0xFFC2BAC8)
        DailyAttendanceStatus.SCHEDULED -> Color(0xFF876A14)
    }

// "Approve" for an approved request is the Flutter app's wording; the key is kept.
@get:StringRes
internal val ApprovalStatus.labelRes: Int
    get() = when (this) {
        ApprovalStatus.PENDING -> R.string.pending
        ApprovalStatus.APPROVED -> R.string.approve
        ApprovalStatus.REJECTED -> R.string.rejected
        ApprovalStatus.ESCALATED -> R.string.escalated
    }

internal val ApprovalStatus.color: Color
    get() = when (this) {
        ApprovalStatus.PENDING -> Color(0xFFF5AF19)
        ApprovalStatus.APPROVED -> Color(0xFF00AA73)
        ApprovalStatus.REJECTED -> Color(0xFFF1023B)
        ApprovalStatus.ESCALATED -> Color(0xFF3B82F6)
    }

/** The colours of the marks that are not a status. */
internal object AttendanceColors {
    /** An approval the site has accepted and the company has not answered yet. */
    val AwaitingCompany = Color(0xFF1E3A8A)

    /** Anything entered or asked for by hand: manual times, selfie reminders, pending requests. */
    val Manual = Color(0xFFEF6C00)

    val HalfDay = Color(0xFFEF6C00)
}

/** A selfie is stored as a path in the bucket; older records hold the whole address. */
internal fun MediaUrls.pictureUrl(path: String?): String? = if (path?.startsWith("http") == true) path else url(path)

/** How the attendance screens write days and times: on the company's clock, in the app's language. */
@Immutable
internal class AttendanceFormats(private val zone: ZoneId, private val locale: Locale) {

    private fun format(instant: Instant, pattern: String): String =
        instant.at(zone).format(DateTimeFormatter.ofPattern(pattern, locale))

    /** `09:05 AM` */
    fun time(instant: Instant): String = format(instant, "hh:mm a")

    /** `09:05:12 AM`, for the time log. */
    fun exactTime(instant: Instant): String = format(instant, "hh:mm:ss a")

    /** `Nov 3, Mon`, a line of the user's own list. */
    fun listDay(instant: Instant): String = format(instant, "MMM d, EEE")

    /** `Nov, 03, 2026`, the day of a card. */
    fun cardDay(instant: Instant): String = format(instant, "MMM, dd, yyyy")

    /** `Nov 3` */
    fun shortDay(instant: Instant): String = format(instant, "MMM d")

    /** `03-11-2026`, a day in a filter. */
    fun filterDay(day: LocalDate): String = day.format(DateTimeFormatter.ofPattern("dd-MM-yyyy", locale))

    fun shiftTime(time24: String?): String = formatShiftTime(time24.orEmpty(), locale)
}

@Composable
internal fun rememberAttendanceFormats(zone: ZoneId): AttendanceFormats {
    val locale = currentLocale
    return remember(zone, locale) { AttendanceFormats(zone, locale) }
}

/**
 * The name of a shift in the app's language when it is one of the three the server knows by
 * name, else as it was typed.
 */
@Composable
internal fun shiftLabel(shiftName: String?): String = when (shiftName?.trim()?.lowercase(Locale.ROOT)) {
    "morning" -> stringResource(R.string.morning)
    "afternoon" -> stringResource(R.string.afternoon)
    "evening" -> stringResource(R.string.evening)
    else -> shiftName?.trim().orEmpty()
}

/**
 * A small label in the colour of what it marks. The colour tints the background and the dot;
 * the text keeps the colour of the surface so that it stays readable in both themes.
 */
@Composable
internal fun ToneChip(label: String, color: Color, modifier: Modifier = Modifier) {
    Row(
        modifier = modifier
            .clip(MaterialTheme.shapes.extraSmall)
            .background(color.copy(alpha = 0.16f))
            .border(BorderStroke(1.dp, color.copy(alpha = 0.45f)), MaterialTheme.shapes.extraSmall)
            .padding(horizontal = Spacing.small, vertical = Spacing.xSmall),
        horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(color))
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.SemiBold,
            color = MaterialTheme.colorScheme.onSurface,
        )
    }
}

@Composable
internal fun StatusLabel(status: DailyAttendanceStatus, modifier: Modifier = Modifier) {
    ToneChip(label = stringResource(status.labelRes), color = status.color, modifier = modifier)
}

/** Check-in or check-out, with the arrow the Flutter app draws for it. */
internal enum class PunchSide(@StringRes val labelRes: Int, val iconRes: Int) {
    CHECK_IN(R.string.check_in, R.drawable.ic_arrow_down_left),
    CHECK_OUT(R.string.check_out, R.drawable.ic_arrow_up_right),
}

@Composable
internal fun PunchSide.color(): Color =
    if (this == PunchSide.CHECK_IN) MahamTheme.status.success else MaterialTheme.colorScheme.error

/**
 * The check-ins and check-outs of a day with the exact times, as the info button of the
 * user's own list shows them.
 */
@Composable
internal fun TimeLogDialog(day: DailyAttendance, formats: AttendanceFormats, onDismiss: () -> Unit) {
    val shift = shiftLabel(day.shifting?.shiftName)
    val heading = buildString {
        append(if (shift.isEmpty()) stringResource(R.string.shift) else stringResource(R.string.home_shift_title, shift))
        day.date?.let { append(" (${formats.shortDay(it)})") }
    }
    val hours = listOf(day.shifting?.startTime, day.shifting?.endTime)
        .map(formats::shiftTime)
        .takeIf { times -> times.any(String::isNotEmpty) }
        ?.joinToString(" - ")
    val records = day.sessions

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            shape = MaterialTheme.shapes.large,
            color = MaterialTheme.colorScheme.surfaceContainerLow,
            contentColor = MaterialTheme.colorScheme.onSurface,
        ) {
            Column(
                modifier = Modifier.padding(Spacing.normal).verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(Spacing.small),
            ) {
                Text(
                    text = stringResource(R.string.time_logs),
                    modifier = Modifier.fillMaxWidth().semantics { heading() },
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    textAlign = TextAlign.Center,
                )
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(MaterialTheme.shapes.small)
                        .background(MaterialTheme.colorScheme.surfaceContainerHighest)
                        .padding(horizontal = Spacing.medium, vertical = Spacing.small),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(heading, style = MaterialTheme.typography.labelLarge, textAlign = TextAlign.Center)
                    if (hours != null) {
                        Text(
                            text = hours,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            textAlign = TextAlign.Center,
                        )
                    }
                }
                records.forEachIndexed { index, punch ->
                    if (index > 0) HorizontalDivider()
                    TimeLogLine(punch, formats)
                }
                MahamTextButton(
                    text = stringResource(R.string.close),
                    onClick = onDismiss,
                    modifier = Modifier.align(Alignment.End),
                )
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun TimeLogLine(punch: AttendancePunch, formats: AttendanceFormats) {
    // Side by side while there is room; one under the other at large text sizes.
    FlowRow(
        modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.xSmall),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
    ) {
        PunchTime(PunchSide.CHECK_IN, punch.checkIn?.let(formats::exactTime))
        Column(horizontalAlignment = Alignment.End) {
            PunchTime(PunchSide.CHECK_OUT, punch.checkOut?.let(formats::exactTime))
            if (punch.autoCheckedOut == true && punch.checkOut != null) AutoCheckOutNote()
        }
    }
}

/** The time of one side of a check-in, or "MISSING". The side is read out with it. */
@Composable
internal fun PunchTime(side: PunchSide, time: String?, modifier: Modifier = Modifier) {
    val sideName = stringResource(side.labelRes)
    val shown = time ?: stringResource(R.string.missing)
    Row(
        modifier = modifier.semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            painter = painterResource(side.iconRes),
            contentDescription = sideName,
            modifier = Modifier.size(16.dp),
            tint = side.color(),
        )
        Text(
            text = shown,
            style = MaterialTheme.typography.titleSmall,
            color = if (time == null) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface,
        )
    }
}

@Composable
internal fun AutoCheckOutNote() {
    Text(
        text = stringResource(R.string.auto_check_out_upper),
        style = MaterialTheme.typography.labelSmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
    )
}

/** One check-in or check-out of a day that has a time, as the places sheet offers it. */
internal data class PunchEntry(val side: PunchSide, val time: Instant, val location: PunchLocation?)

internal fun punchEntries(day: DailyAttendance): List<PunchEntry> = day.sessions.flatMap { punch ->
    listOfNotNull(
        punch.checkIn?.let { PunchEntry(PunchSide.CHECK_IN, it, punch.checkInLocation) },
        punch.checkOut?.let { PunchEntry(PunchSide.CHECK_OUT, it, punch.checkOutLocation) },
    )
}

/**
 * Where the check-ins and check-outs of a day were made: one entry at a time with its address
 * and coordinates, and the way to see the point in the phone's maps app.
 *
 * @param personName whose day it is; part of the title.
 * @param onOpenMap called with latitude and longitude.
 */
@Composable
internal fun PunchPlacesSheet(
    personName: String?,
    day: DailyAttendance,
    formats: AttendanceFormats,
    onOpenMap: (latitude: Double, longitude: Double) -> Unit,
    onDismiss: () -> Unit,
) {
    val entries = remember(day) { punchEntries(day) }
    var selected by rememberSaveable(day.id) { mutableIntStateOf(0) }
    val title = listOfNotNull(stringResource(R.string.map_view), personName?.takeIf { it.isNotBlank() })
        .joinToString(" - ")

    MahamBottomSheet(onDismiss = onDismiss, title = title) {
        Row(
            modifier = Modifier
                .horizontalScroll(rememberScrollState())
                .padding(horizontal = Spacing.normal)
                .selectableGroup(),
            horizontalArrangement = Arrangement.spacedBy(Spacing.small),
        ) {
            entries.forEachIndexed { index, entry ->
                PunchEntryChoice(
                    entry = entry,
                    time = formats.time(entry.time),
                    selected = index == selected,
                    onClick = { selected = index },
                )
            }
        }
        val entry = entries.getOrNull(selected) ?: return@MahamBottomSheet
        val point = entry.location?.location?.takeIf { entry.location.hasPoint }
        Column(
            modifier = Modifier.padding(Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.small),
        ) {
            Text(
                text = stringResource(
                    R.string.attendance_time_with_label,
                    stringResource(entry.side.labelRes),
                    formats.time(entry.time),
                ),
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold,
            )
            if (entry.location == null) {
                Text(
                    text = stringResource(R.string.attendance_no_place),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            } else {
                Text(
                    text = entry.location.address?.fullAddress?.takeIf { it.isNotBlank() } ?: "-",
                    style = MaterialTheme.typography.bodyMedium,
                )
            }
            if (point != null) {
                val latitude = point.latitude ?: return@Column
                val longitude = point.longitude ?: return@Column
                Text(
                    text = "${stringResource(R.string.coordinates)}: $latitude, $longitude",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                SecondaryButton(
                    text = stringResource(R.string.sos_alert_details_open_in_maps),
                    onClick = { onOpenMap(latitude, longitude) },
                    modifier = Modifier.fillMaxWidth(),
                    leadingIcon = painterResource(R.drawable.ic_location),
                )
            }
        }
    }
}

@Composable
private fun PunchEntryChoice(entry: PunchEntry, time: String, selected: Boolean, onClick: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    Row(
        modifier = Modifier
            .clip(MaterialTheme.shapes.small)
            .background(if (selected) colors.primaryContainer else colors.surface)
            .border(
                BorderStroke(1.dp, if (selected) colors.primary else colors.outlineVariant),
                MaterialTheme.shapes.small,
            )
            .selectable(selected = selected, role = Role.Tab, onClick = onClick)
            .heightIn(min = 56.dp)
            .padding(Spacing.small),
        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            painter = painterResource(entry.side.iconRes),
            contentDescription = null,
            modifier = Modifier.size(20.dp),
            tint = entry.side.color(),
        )
        Column {
            Text(
                text = stringResource(entry.side.labelRes),
                style = MaterialTheme.typography.labelSmall,
                color = if (selected) colors.onPrimaryContainer else colors.onSurfaceVariant,
            )
            Text(
                text = time,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold,
                color = if (selected) colors.onPrimaryContainer else colors.onSurface,
            )
        }
    }
}

/** A picture over the whole window; two fingers zoom and move it. */
@Composable
internal fun PhotoDialog(imageUrl: String, description: String, onDismiss: () -> Unit) {
    var scale by remember { mutableFloatStateOf(1f) }
    var offset by remember { mutableStateOf(Offset.Zero) }
    Dialog(onDismissRequest = onDismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Box(modifier = Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.9f))) {
            AsyncImage(
                model = imageUrl,
                contentDescription = description,
                modifier = Modifier
                    .fillMaxSize()
                    .padding(Spacing.normal)
                    .pointerInput(Unit) {
                        detectTransformGestures { _, pan, zoom, _ ->
                            scale = (scale * zoom).coerceIn(MIN_ZOOM, MAX_ZOOM)
                            // A picture at its own size stays where it is.
                            offset = if (scale > 1f) offset + pan else Offset.Zero
                        }
                    }
                    .graphicsLayer {
                        scaleX = scale
                        scaleY = scale
                        translationX = offset.x
                        translationY = offset.y
                    },
                contentScale = ContentScale.Fit,
            )
            IconButton(onClick = onDismiss, modifier = Modifier.align(Alignment.TopEnd).padding(Spacing.small)) {
                Icon(
                    painter = painterResource(R.drawable.ic_close_circle),
                    contentDescription = stringResource(R.string.close),
                    tint = Color.White,
                )
            }
        }
    }
}

private const val MIN_ZOOM = 0.9f
private const val MAX_ZOOM = 3f

@StringRes
private fun reminderSourceRes(source: Int?): Int = when (source) {
    1 -> R.string.scheduled
    2 -> R.string.manual
    else -> R.string.unknown
}

/**
 * The selfie reminders of a day: when each was sent, when it was answered, and the picture
 * that came back.
 *
 * @param mediaUrl turns the stored path of a picture into its address.
 */
@Composable
internal fun SelfieRemindersSheet(
    reminders: List<SelfieReminder>,
    formats: AttendanceFormats,
    mediaUrl: (String?) -> String?,
    onDismiss: () -> Unit,
) {
    var shown by rememberSaveable { mutableStateOf<Int?>(null) }
    fun time(instant: Instant?) = instant?.let(formats::time) ?: "--:--"

    MahamBottomSheet(
        onDismiss = onDismiss,
        title = stringResource(R.string.all_selfie_reminders_count, reminders.size.toString()),
    ) {
        reminders.forEachIndexed { index, reminder ->
            if (index > 0) HorizontalDivider(modifier = Modifier.padding(horizontal = Spacing.normal))
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable(role = Role.Button) { shown = index }
                    .heightIn(min = 56.dp)
                    .padding(horizontal = Spacing.normal, vertical = Spacing.small),
                horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = stringResource(R.string.reminder_number, (index + 1).toString()),
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        text = "${stringResource(reminderSourceRes(reminder.source))} • " +
                            "${time(reminder.sentAt)} - ${time(reminder.selfieUploadedAt)}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                Icon(
                    painter = painterResource(R.drawable.ic_image),
                    contentDescription = null,
                    tint = AttendanceColors.Manual,
                )
            }
        }
    }

    val index = shown ?: return
    val reminder = reminders.getOrNull(index) ?: return
    SelfieReminderDialog(
        number = index + 1,
        reminder = reminder,
        sent = time(reminder.sentAt),
        uploaded = time(reminder.selfieUploadedAt),
        imageUrl = mediaUrl(reminder.selfieImageUrl),
        onDismiss = { shown = null },
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun SelfieReminderDialog(
    number: Int,
    reminder: SelfieReminder,
    sent: String,
    uploaded: String,
    imageUrl: String?,
    onDismiss: () -> Unit,
) {
    Dialog(onDismissRequest = onDismiss) {
        Surface(
            shape = MaterialTheme.shapes.large,
            color = MaterialTheme.colorScheme.surfaceContainerLow,
            contentColor = MaterialTheme.colorScheme.onSurface,
        ) {
            Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
                Column(
                    modifier = Modifier.padding(Spacing.normal),
                    verticalArrangement = Arrangement.spacedBy(Spacing.small),
                ) {
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
                        verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
                    ) {
                        Text(
                            text = stringResource(R.string.reminder_number, number.toString()),
                            modifier = Modifier.semantics { heading() },
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                        )
                        ToneChip(stringResource(reminderSourceRes(reminder.source)), AttendanceColors.Manual)
                    }
                    FlowRow(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalArrangement = Arrangement.spacedBy(Spacing.small),
                    ) {
                        LabelledValue(stringResource(R.string.reminder_sent_status), sent)
                        LabelledValue(stringResource(R.string.uploaded_status), uploaded)
                    }
                }
                if (imageUrl != null) {
                    AsyncImage(
                        model = imageUrl,
                        contentDescription = stringResource(R.string.selfie_reminder_uploaded_selfie),
                        modifier = Modifier.fillMaxWidth().heightIn(max = 400.dp),
                        contentScale = ContentScale.Crop,
                    )
                }
                MahamTextButton(
                    text = stringResource(R.string.close),
                    onClick = onDismiss,
                    modifier = Modifier.align(Alignment.End).padding(Spacing.small),
                )
            }
        }
    }
}

/** A small upper-case label over its value. The two are read as one. */
@Composable
internal fun LabelledValue(
    label: String,
    value: String,
    modifier: Modifier = Modifier,
    horizontalAlignment: Alignment.Horizontal = Alignment.Start,
) {
    Column(modifier = modifier.semantics(mergeDescendants = true) {}, horizontalAlignment = horizontalAlignment) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Text(
            text = value,
            style = MaterialTheme.typography.titleSmall,
            fontWeight = FontWeight.Bold,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
    }
}
