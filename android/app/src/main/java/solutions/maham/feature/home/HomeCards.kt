package solutions.maham.feature.home

import androidx.annotation.DrawableRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Duration
import kotlin.time.Duration.Companion.seconds
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.attendance.PunchBlocker
import solutions.maham.core.attendance.PunchNextStep
import solutions.maham.core.home.AttendancePhase
import solutions.maham.core.home.AvailabilityOverview
import solutions.maham.core.home.AvailabilityState
import solutions.maham.core.home.GuardShortcut
import solutions.maham.core.home.HomeShortcut
import solutions.maham.core.model.EmployeeAvailability
import solutions.maham.core.repository.Workforce
import solutions.maham.core.time.TimeAgo
import solutions.maham.core.time.at
import solutions.maham.core.time.dayAt
import solutions.maham.core.time.formatShiftTime
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.CardIcon
import solutions.maham.designsystem.component.ContactLink
import solutions.maham.designsystem.component.ContactLinkButton
import solutions.maham.designsystem.component.ControlLabel
import solutions.maham.designsystem.component.KeyActionButton
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamIconButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.SegmentedChoice
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.text.asString
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.text.labelRes
import solutions.maham.designsystem.text.rememberNow
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.notifications.NotificationTexts

private val HALF_A_MINUTE = 30.seconds

/**
 * Today's date and time on the company's clock, the time worked in the running check-in, where
 * the user stands in words, and the button that starts a check-in or a check-out. What stopped
 * the last tap on the button is said under it, with the button of its next step.
 *
 * @param onDetails opens the attendance details of the given day record.
 */
@Composable
internal fun AttendanceCard(
    attendance: AttendanceCardUi,
    zone: ZoneId,
    onDetails: (recordId: String) -> Unit,
    onAction: () -> Unit,
    onNextStep: (PunchNextStep) -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = MaterialTheme.colorScheme
    val locale = currentLocale
    val now by rememberNow(every = 1.seconds)
    val status = attendance.status
    val recordId = status.latestRecordId

    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium), horizontalAlignment = Alignment.CenterHorizontally) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                Icon(painterResource(R.drawable.ic_calendar), contentDescription = null)
                Text(
                    text = now.at(zone).format(DateTimeFormatter.ofPattern("EEEE d, MMM y", locale)),
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.titleMedium,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                if (!recordId.isNullOrEmpty()) {
                    MahamIconButton(
                        icon = painterResource(R.drawable.ic_arrow_right),
                        contentDescription = stringResource(R.string.view_details),
                        onClick = { onDetails(recordId) },
                        showLabel = true,
                    )
                }
            }
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, colors.outlineVariant, MaterialTheme.shapes.medium)
                    .padding(Spacing.normal),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = now.at(zone).format(DateTimeFormatter.ofPattern("hh:mm:ss a", locale)),
                    style = MaterialTheme.typography.headlineMedium,
                    textAlign = TextAlign.Center,
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
                Text(stringResource(R.string.total_hours), style = MaterialTheme.typography.bodyMedium)
                Text(status.workedUntil(now).asClock(), style = MaterialTheme.typography.titleSmall)
            }
            if (attendance.isKnown) StatusChip(label = stringResource(status.phase.labelRes), tone = status.phase.tone)
            if (attendance.showsAction) {
                KeyActionButton(
                    text = stringResource(if (status.isCheckedIn) R.string.attendance_check_out else R.string.attendance_check_in),
                    icon = painterResource(R.drawable.ic_clock),
                    onClick = onAction,
                    destructive = status.isCheckedIn,
                )
            }
            attendance.blocker?.let { blocker -> PunchBlockerNote(blocker, onNextStep) }
        }
    }
}

/** Why the punch could not go on, in the error colours, and the way past it when there is one. */
@Composable
private fun PunchBlockerNote(blocker: PunchBlocker, onNextStep: (PunchNextStep) -> Unit) {
    val colors = MaterialTheme.colorScheme
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(colors.errorContainer, MaterialTheme.shapes.medium)
            .padding(Spacing.normal),
        verticalArrangement = Arrangement.spacedBy(Spacing.medium),
    ) {
        Row(
            modifier = Modifier.semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite },
            horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
        ) {
            Icon(
                painter = painterResource(R.drawable.ic_warning),
                contentDescription = null,
                modifier = Modifier.size(IconSizes.listLeading),
                tint = colors.onErrorContainer,
            )
            Text(
                text = stringResource(blocker.messageRes),
                modifier = Modifier.weight(1f),
                style = MaterialTheme.typography.bodyLarge,
                color = colors.onErrorContainer,
            )
        }
        blocker.nextStep?.let { step ->
            SecondaryButton(
                text = stringResource(step.labelRes),
                onClick = { onNextStep(step) },
                modifier = Modifier.fillMaxWidth(),
                leadingIcon = painterResource(step.iconRes),
            )
        }
    }
}

internal val PunchBlocker.messageRes: Int
    get() = when (this) {
        PunchBlocker.PROFILE_IMAGE_MISSING -> R.string.please_upload_profile_image_first_to_check_in
        PunchBlocker.NO_ACTIVE_SCHEDULE -> R.string.you_do_not_have_an_active_schedule_at_the_moment
        PunchBlocker.LOCATION_OFF -> R.string.please_enable_location_services_in_settings
        PunchBlocker.SCANNED_TOO_SOON -> R.string.you_already_checked_in_recently_please_wait_before_scanning_again
        PunchBlocker.OUTSIDE_SITE -> R.string.you_are_outside_the_allowed_site_location_radius_for_selfie
        PunchBlocker.LOCATION_UNAVAILABLE -> R.string.attendance_location_unavailable
    }

private val PunchNextStep.labelRes: Int
    get() = when (this) {
        PunchNextStep.EDIT_PROFILE -> R.string.edit_profile
        PunchNextStep.OPEN_LOCATION_SETTINGS -> R.string.open_settings_button_label
    }

private val PunchNextStep.iconRes: Int
    get() = when (this) {
        PunchNextStep.EDIT_PROFILE -> R.drawable.ic_profile
        PunchNextStep.OPEN_LOCATION_SETTINGS -> R.drawable.ic_location
    }

/**
 * An unread selfie reminder of today, above the attendance card: what the notification says and
 * "Capture Selfie", which opens it.
 */
@Composable
internal fun SelfieReminderCard(reminder: SelfieReminderUi, zone: ZoneId, onCapture: () -> Unit, modifier: Modifier = Modifier) {
    val resources = LocalResources.current
    val locale = currentLocale
    val now by rememberNow(every = HALF_A_MINUTE)
    val message = remember(reminder, resources, locale, zone) {
        NotificationTexts(resources, locale, zone, reminder.viewer, reminder.viewerId)
    }.message(reminder.notification, now)
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
                CardIcon(R.drawable.ic_camera)
                Text(
                    text = stringResource(R.string.selfie_verification),
                    modifier = Modifier.weight(1f).semantics { heading() },
                    style = MaterialTheme.typography.titleMedium,
                )
            }
            if (message.isNotBlank()) Text(message, style = MaterialTheme.typography.bodyLarge)
            KeyActionButton(
                text = stringResource(R.string.capture_selfie),
                icon = painterResource(R.drawable.ic_camera),
                onClick = onCapture,
            )
        }
    }
}

private val AttendancePhase.labelRes: Int
    get() = when (this) {
        AttendancePhase.NOT_CHECKED_IN -> R.string.attendance_not_checked_in
        AttendancePhase.CHECKED_IN -> R.string.attendance_checked_in
        AttendancePhase.CHECKED_OUT -> R.string.attendance_checked_out
    }

private val AttendancePhase.tone: StatusTone
    get() = when (this) {
        AttendancePhase.NOT_CHECKED_IN -> StatusTone.NEUTRAL
        AttendancePhase.CHECKED_IN -> StatusTone.SUCCESS
        AttendancePhase.CHECKED_OUT -> StatusTone.INFO
    }

/** `HH:mm:ss`, the hours running past 24 for a shift that long. */
internal fun Duration.asClock(): String {
    val seconds = inWholeSeconds.coerceAtLeast(0)
    return String.format(Locale.ROOT, "%02d:%02d:%02d", seconds / 3600, seconds / 60 % 60, seconds % 60)
}

/** @param onDetails opens the details of the schedule with the given id. */
@Composable
internal fun ScheduleCard(
    schedule: ScheduleCardUi,
    zone: ZoneId,
    onDetails: (schedulingId: String) -> Unit,
    modifier: Modifier = Modifier,
) {
    MahamCard(modifier = modifier.fillMaxWidth()) {
        when (schedule) {
            ScheduleCardUi.Loading -> Box(
                modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.xLarge),
                contentAlignment = Alignment.Center,
            ) {
                CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
            }
            ScheduleCardUi.Empty -> ScheduleNotice(title = stringResource(R.string.no_schedule_found_for_today))
            ScheduleCardUi.Offline -> ScheduleNotice(
                title = stringResource(R.string.internet_error_title),
                description = stringResource(R.string.internet_error_description),
            )
            is ScheduleCardUi.Shifts -> {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = stringResource(R.string.today_schedule),
                        modifier = Modifier.weight(1f).semantics { heading() },
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    val detailsId = schedule.detailsId
                    if (!detailsId.isNullOrEmpty()) {
                        MahamIconButton(
                            icon = painterResource(R.drawable.ic_info),
                            contentDescription = stringResource(R.string.shift_details),
                            onClick = { onDetails(detailsId) },
                            showLabel = true,
                        )
                    }
                }
                schedule.entries.forEachIndexed { index, entry ->
                    if (index > 0) {
                        HorizontalDivider(
                            modifier = Modifier.padding(vertical = Spacing.medium),
                            color = MaterialTheme.colorScheme.outlineVariant,
                        )
                    } else {
                        Spacer(Modifier.height(Spacing.medium))
                    }
                    ScheduleEntry(entry, zone)
                }
            }
        }
    }
}

@Composable
private fun ScheduleNotice(title: String, description: String? = null) {
    Column(
        modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.normal),
        verticalArrangement = Arrangement.spacedBy(Spacing.small),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Icon(
            painter = painterResource(R.drawable.ic_calendar),
            contentDescription = null,
            modifier = Modifier.size(40.dp),
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Text(title, style = MaterialTheme.typography.titleSmall, textAlign = TextAlign.Center)
        if (description != null) {
            Text(
                text = description,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
            )
        }
    }
}

@Composable
private fun ScheduleEntry(entry: ScheduleEntryUi, zone: ZoneId) {
    val locale = currentLocale
    val title = if (entry.shiftName.isEmpty()) {
        stringResource(R.string.today_schedule)
    } else {
        stringResource(R.string.home_shift_title, entry.shiftName)
    }
    // The days of the running schedule when its shift is not known, else the hours of the shift.
    val days = entry.period?.let { period ->
        listOfNotNull(period.from, period.to).joinToString(" - ") { it.dayAt(zone).toString() }
    }
    val time = when {
        !days.isNullOrEmpty() -> days
        entry.startTime.isEmpty() && entry.endTime.isEmpty() -> ""
        else -> stringResource(
            R.string.time_range,
            formatShiftTime(entry.startTime, locale),
            formatShiftTime(entry.endTime, locale),
        )
    }
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        ScheduleLine(R.drawable.ic_clock, title, time)
        ScheduleLine(R.drawable.ic_assignment, stringResource(R.string.site), entry.siteName)
        ScheduleLine(R.drawable.ic_location, stringResource(R.string.work_location), entry.address, ContactLink.map(entry.location))
    }
}

@Composable
private fun ScheduleLine(@DrawableRes icon: Int, title: String, text: String, link: ContactLink? = null) {
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        Box(
            modifier = Modifier.size(32.dp).background(MaterialTheme.colorScheme.surfaceContainerHigh, CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Icon(painterResource(icon), contentDescription = null, modifier = Modifier.size(20.dp))
        }
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            Text(title, style = MaterialTheme.typography.titleSmall)
            if (text.isNotEmpty()) Text(text, style = MaterialTheme.typography.bodyMedium)
            link?.let { ContactLinkButton(it) }
        }
    }
}

/** A total with the number that was added today below it. */
@Composable
internal fun CountCard(
    count: CountCardUi,
    title: String,
    todayTitle: String,
    @DrawableRes icon: Int,
    modifier: Modifier = Modifier,
) {
    val colors = MaterialTheme.colorScheme
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
            Box(
                modifier = Modifier.size(48.dp).background(colors.surfaceContainerHigh, MaterialTheme.shapes.small),
                contentAlignment = Alignment.Center,
            ) {
                Icon(painterResource(icon), contentDescription = null, modifier = Modifier.size(IconSizes.listLeading))
            }
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                Text(count.total.toString(), style = MaterialTheme.typography.headlineMedium)
                Text(title, style = MaterialTheme.typography.titleMedium)
            }
        }
        Spacer(Modifier.height(Spacing.normal))
        Text(
            text = buildAnnotatedString {
                withStyle(SpanStyle(color = colors.error, fontWeight = FontWeight.SemiBold)) { append(count.today.toString()) }
                append(" / ")
                append(todayTitle)
            },
            style = MaterialTheme.typography.titleSmall,
        )
    }
}

/** Shown to the company while nobody holds the CEO role, which support tickets escalate to. */
@Composable
internal fun CeoRoleWarning(modifier: Modifier = Modifier) {
    val warning = MahamTheme.status.pending
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.medium,
        color = warning.copy(alpha = 0.14f),
        contentColor = MaterialTheme.colorScheme.onSurface,
        border = BorderStroke(1.dp, warning.copy(alpha = 0.5f)),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = Spacing.medium, vertical = Spacing.small),
            horizontalArrangement = Arrangement.spacedBy(Spacing.small),
        ) {
            Icon(painterResource(R.drawable.ic_warning), contentDescription = null, modifier = Modifier.size(20.dp), tint = warning)
            val lead = stringResource(R.string.action_required)
            val explanation = stringResource(R.string.ceo_role_assignment_required_message)
            Text(
                text = buildAnnotatedString {
                    withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append(lead) }
                    append(" ")
                    append(explanation)
                },
                style = MaterialTheme.typography.bodySmall,
            )
        }
    }
}

/**
 * How many shortcut cards share a row: two, so that every label fits at the size of a button
 * label, and one when the text is set very large.
 */
@Composable
internal fun shortcutColumns(): Int = if (LocalDensity.current.fontScale > 1.5f) 1 else 2

/** The "Main Features" cards, two to a row. */
@Composable
internal fun ShortcutGrid(shortcuts: List<HomeShortcut>, onShortcut: (HomeShortcut) -> Unit, modifier: Modifier = Modifier) {
    val columns = shortcutColumns()
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        Text(
            text = stringResource(R.string.main_features),
            modifier = Modifier.semantics { heading() },
            style = MaterialTheme.typography.titleMedium,
        )
        TileRows(items = shortcuts, columns = columns) { shortcut ->
            ShortcutTile(
                label = stringResource(shortcut.labelRes),
                icon = shortcut.iconRes,
                onClick = { onShortcut(shortcut) },
                modifier = Modifier.weight(1f).fillMaxHeight(),
            )
        }
    }
}

/** The six buttons of a guard, tinted in turn, two to a row. */
@Composable
internal fun GuardShortcuts(shortcuts: List<GuardShortcut>, onShortcut: (GuardShortcut) -> Unit, modifier: Modifier = Modifier) {
    val status = MahamTheme.status
    val tints = listOf(status.info, status.success, status.inProgress)
    val columns = shortcutColumns()
    Column(modifier = modifier) {
        TileRows(items = shortcuts, columns = columns) { shortcut ->
            ShortcutTile(
                label = shortcut.label(),
                icon = shortcut.iconRes,
                onClick = { onShortcut(shortcut) },
                modifier = Modifier.weight(1f).fillMaxHeight(),
                tint = tints[shortcuts.indexOf(shortcut) % tints.size],
            )
        }
    }
}

/** Lays [items] out in rows of [columns] equal cells; a short last row keeps the cell width. */
@Composable
internal fun <T> TileRows(items: List<T>, columns: Int, tile: @Composable RowScope.(T) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        items.chunked(columns).forEach { row ->
            Row(
                modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Min),
                horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                row.forEach { item -> tile(item) }
                repeat(columns - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
    }
}

@Composable
internal fun ShortcutTile(
    label: String,
    @DrawableRes icon: Int,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    tint: Color? = null,
) {
    val colors = MaterialTheme.colorScheme
    Surface(
        onClick = onClick,
        modifier = modifier.defaultMinSize(minHeight = 96.dp),
        shape = MaterialTheme.shapes.medium,
        color = tint?.copy(alpha = 0.12f) ?: colors.surfaceContainerLowest,
        contentColor = colors.onSurface,
        border = BorderStroke(1.dp, tint?.copy(alpha = 0.4f) ?: colors.outlineVariant),
    ) {
        Column(
            modifier = Modifier.padding(horizontal = Spacing.small, vertical = Spacing.medium),
            verticalArrangement = Arrangement.spacedBy(Spacing.small, Alignment.CenterVertically),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Icon(painterResource(icon), contentDescription = null, modifier = Modifier.size(IconSizes.toolbar), tint = tint ?: colors.onSurfaceVariant)
            ControlLabel(text = label, style = MahamTheme.controlType.compact)
        }
    }
}

/** The SOS alerts of the last ten minutes. Tapping one opens its details. */
@Composable
internal fun SosAlerts(alerts: List<SosAlertUi>, zone: ZoneId, onAlert: (SosAlertUi) -> Unit, modifier: Modifier = Modifier) {
    val colors = MaterialTheme.colorScheme
    val now by rememberNow(every = HALF_A_MINUTE)
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalAlignment = Alignment.CenterVertically) {
            Icon(painterResource(R.drawable.ic_warning), contentDescription = null, modifier = Modifier.size(20.dp), tint = colors.error)
            Text(
                text = stringResource(R.string.active) + " " + stringResource(R.string.sos),
                modifier = Modifier.semantics { heading() },
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
            )
        }
        alerts.forEach { alert ->
            key(alert.id) {
                SosAlertCard(alert = alert, zone = zone, now = now, onClick = { onAlert(alert) })
            }
        }
    }
}

@Composable
private fun SosAlertCard(alert: SosAlertUi, zone: ZoneId, now: Instant, onClick: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    val locale = currentLocale
    val name = alert.senderName ?: stringResource(R.string.someone)
    val role = alert.role ?: alert.senderType?.labelRes?.let { stringResource(it) }
    Surface(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        color = colors.error.copy(alpha = 0.06f),
        contentColor = colors.onSurface,
        border = BorderStroke(1.dp, colors.error.copy(alpha = 0.18f)),
    ) {
        Column(modifier = Modifier.padding(Spacing.medium), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                Avatar(name = null, imageUrl = alert.senderImageUrl, size = 48.dp)
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Text(
                        text = name.replaceFirstChar { it.uppercase(locale) },
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    if (role != null) {
                        Text(role, style = MaterialTheme.typography.bodySmall, color = colors.error, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
            }
            Text(
                text = "\"${alert.message ?: stringResource(R.string.emergency)}\"",
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.SemiBold,
            )
            if (alert.address != null) {
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                    Icon(painterResource(R.drawable.ic_location), contentDescription = null, modifier = Modifier.size(16.dp), tint = colors.onSurfaceVariant)
                    Text(
                        text = alert.address,
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.onSurfaceVariant,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
            if (alert.raisedAt != null) {
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
                    Icon(painterResource(R.drawable.ic_clock), contentDescription = null, modifier = Modifier.size(16.dp), tint = colors.onSurfaceVariant)
                    Text(
                        text = alert.raisedAt.at(zone).format(DateTimeFormatter.ofPattern("MMM dd, yyyy • hh:mm a", locale)),
                        modifier = Modifier.weight(1f),
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.onSurfaceVariant,
                    )
                    Surface(shape = CircleShape, color = colors.error, contentColor = colors.onError) {
                        Text(
                            text = TimeAgo.between(alert.raisedAt, now, zone).asString(),
                            modifier = Modifier.padding(horizontal = Spacing.xMedium, vertical = Spacing.xSmall),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                        )
                    }
                }
            }
        }
    }
}

/**
 * Who is free and who will be, for the employees or the site supervisors.
 *
 * @param onViewMore opens the full availability list of the given workforce.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun AvailabilitySection(
    state: AvailabilityState,
    onWorkforce: (Workforce) -> Unit,
    onViewMore: (Workforce) -> Unit,
    modifier: Modifier = Modifier,
) {
    val supervisors = state.workforce == Workforce.SITE_SUPERVISORS
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        Text(
            text = stringResource(R.string.employee_availability),
            modifier = Modifier.semantics { heading() },
            style = MaterialTheme.typography.titleMedium,
        )
        SegmentedChoice(
            options = Workforce.entries,
            selected = state.workforce,
            label = { stringResource(if (it == Workforce.EMPLOYEES) R.string.employees else R.string.site_supervisors) },
            onSelect = onWorkforce,
        )
        if (state.isLoading && state.free.isEmpty() && state.freeingUp.isEmpty()) {
            Box(modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.xxLarge), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
            }
        } else {
            AvailabilityCard(
                title = stringResource(if (supervisors) R.string.supervisor_will_be_free else R.string.employee_will_be_free),
                people = state.freeingUp,
                supervisors = supervisors,
                onViewMore = { onViewMore(state.workforce) },
            )
            AvailabilityCard(
                title = stringResource(if (supervisors) R.string.free_site_supervisors else R.string.free_employees),
                people = state.free,
                supervisors = supervisors,
                onViewMore = { onViewMore(state.workforce) },
            )
        }
    }
}

@Composable
private fun AvailabilityCard(title: String, people: List<EmployeeAvailability>, supervisors: Boolean, onViewMore: () -> Unit) {
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(Spacing.medium))
        if (people.isEmpty()) {
            Text(
                text = stringResource(
                    if (supervisors) R.string.no_site_supervisors_match_availability else R.string.no_employees_found,
                ),
                modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.normal),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
            )
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                people.take(AvailabilityOverview.VISIBLE).forEach { person -> AvailabilityRow(person) }
            }
            if (people.size > AvailabilityOverview.VISIBLE) {
                Spacer(Modifier.height(Spacing.small))
                SecondaryButton(text = stringResource(R.string.view_more), onClick = onViewMore, modifier = Modifier.fillMaxWidth(), size = ButtonSize.COMPACT)
            }
        }
    }
}

@Composable
private fun AvailabilityRow(person: EmployeeAvailability) {
    val gap = person.gapFreeDays ?: 0
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
        Avatar(name = null, imageUrl = null, size = 38.dp)
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = person.guardName ?: stringResource(R.string.unknown),
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            if (gap > 0) {
                Text(
                    text = stringResource(
                        if (gap == 1) R.string.free_day_before_next_scheduling else R.string.free_days_before_next_scheduling,
                        gap.toString(),
                    ),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
        StatusChip(
            label = person.availabilityLabel(),
            tone = if (person.isFree) StatusTone.SUCCESS else StatusTone.PENDING,
        )
    }
}

private val DAY_LABELS = listOf(
    R.string.day1, R.string.day2, R.string.day3, R.string.day4, R.string.day5, R.string.day6, R.string.day7,
)

/** "Free Employee" for someone without a schedule, else how long the running schedule lasts. */
@Composable
private fun EmployeeAvailability.availabilityLabel(): String {
    val days = daysLeft ?: 0
    return when {
        isFree -> stringResource(R.string.free_employee)
        days in 1..DAY_LABELS.size -> stringResource(DAY_LABELS[days - 1])
        days == 0 -> stringResource(R.string.ends_today)
        else -> "$days ${stringResource(R.string.days)}"
    }
}
