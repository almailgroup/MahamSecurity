package solutions.maham.feature.tasks

import androidx.annotation.StringRes
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.model.TaskDay
import solutions.maham.core.task.TaskApprovalState
import solutions.maham.core.task.TaskApprovalView
import solutions.maham.core.task.TaskDayState
import solutions.maham.core.task.TaskDayStatusView
import solutions.maham.core.task.TaskPenaltyDecision
import solutions.maham.core.task.TaskPriority
import solutions.maham.core.task.TaskRescheduleNote
import solutions.maham.core.task.TaskSkipReason
import solutions.maham.core.task.TaskStatus
import solutions.maham.core.task.TaskTimeline
import solutions.maham.core.task.TaskTimelineEntry
import solutions.maham.core.task.TaskType
import solutions.maham.core.task.isSiteAssignee
import solutions.maham.core.task.taskPriority
import solutions.maham.core.time.at
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentTiles
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Spacing

/** How the task screens write days and times: on the company's clock, in the app's language. */
class TaskFormats(val zone: ZoneId, locale: Locale) {
    private val dayPattern = DateTimeFormatter.ofPattern("dd MMM yyyy", locale)
    private val weekdayPattern = DateTimeFormatter.ofPattern("EEE dd MMM yyyy", locale)
    private val timePattern = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", locale)

    fun day(instant: Instant?): String = instant?.at(zone)?.format(dayPattern) ?: "-"

    fun day(date: LocalDate): String = date.format(dayPattern)

    fun weekday(date: LocalDate): String = date.format(weekdayPattern)

    fun time(instant: Instant?): String = instant?.at(zone)?.format(timePattern) ?: "-"
}

@Composable
internal fun rememberTaskFormats(zone: ZoneId): TaskFormats {
    val locale = currentLocale
    return remember(zone, locale) { TaskFormats(zone, locale) }
}

/** An amount as the Flutter app writes it: without a fraction when it is whole. */
internal fun formatAmount(amount: Double?): String {
    val value = amount ?: 0.0
    return if (value == Math.floor(value) && !value.isInfinite()) value.toLong().toString() else value.toString()
}

@get:StringRes
internal val TaskType.labelRes: Int
    get() = when (this) {
        TaskType.DAILY -> R.string.daily
        TaskType.WEEKLY -> R.string.weekly
        TaskType.ONE_TIME -> R.string.task_type_one_time
    }

@get:StringRes
internal val TaskPriority.labelRes: Int
    get() = when (this) {
        TaskPriority.LOW -> R.string.task_priority_low
        TaskPriority.MEDIUM -> R.string.task_priority_medium
        TaskPriority.HIGH -> R.string.task_priority_high
        TaskPriority.URGENT -> R.string.task_priority_urgent
    }

internal val TaskPriority.tone: StatusTone
    get() = when (this) {
        TaskPriority.LOW -> StatusTone.SUCCESS
        TaskPriority.MEDIUM -> StatusTone.INFO
        TaskPriority.HIGH -> StatusTone.IN_PROGRESS
        TaskPriority.URGENT -> StatusTone.DANGER
    }

@get:StringRes
internal val TaskStatus.labelRes: Int
    get() = when (this) {
        TaskStatus.PENDING -> R.string.pending
        TaskStatus.IN_PROGRESS -> R.string.inprogress
        TaskStatus.COMPLETED -> R.string.complete
        TaskStatus.CANCELED -> R.string.cancel
        TaskStatus.RESCHEDULED -> R.string.rescheduled
    }

internal val TaskStatus.tone: StatusTone
    get() = when (this) {
        TaskStatus.PENDING -> StatusTone.PENDING
        TaskStatus.IN_PROGRESS -> StatusTone.INFO
        TaskStatus.COMPLETED -> StatusTone.SUCCESS
        TaskStatus.CANCELED -> StatusTone.DANGER
        TaskStatus.RESCHEDULED -> StatusTone.IN_PROGRESS
    }

@get:StringRes
internal val TaskSkipReason.labelRes: Int
    get() = when (this) {
        TaskSkipReason.LEAVE -> R.string.task_skip_on_leave
        TaskSkipReason.HOLIDAY -> R.string.task_skip_holiday
        TaskSkipReason.WEEK_OFF -> R.string.task_skip_week_off
    }

/** The words and tone of a day's status tile. */
@Composable
internal fun TaskDayState.label(): String = when (this) {
    TaskDayState.Incomplete -> stringResource(R.string.incomplete)
    is TaskDayState.Skipped -> stringResource(reason.labelRes)
    TaskDayState.HalfDayLeave -> stringResource(R.string.task_half_day_leave)
    is TaskDayState.Plain -> status?.let { stringResource(it.labelRes) } ?: "-"
}

internal val TaskDayState.tone: StatusTone
    get() = when (this) {
        TaskDayState.Incomplete -> StatusTone.DANGER
        is TaskDayState.Skipped -> when (reason) {
            TaskSkipReason.LEAVE -> StatusTone.PENDING
            TaskSkipReason.HOLIDAY -> StatusTone.NEUTRAL
            TaskSkipReason.WEEK_OFF -> StatusTone.INFO
        }
        TaskDayState.HalfDayLeave -> StatusTone.PENDING
        is TaskDayState.Plain -> status?.tone ?: StatusTone.NEUTRAL
    }

@Composable
private fun TaskApprovalState.label(): String = stringResource(
    when (this) {
        TaskApprovalState.PENDING -> R.string.pending
        // The Flutter app names an approved day with the button's word.
        TaskApprovalState.APPROVED -> R.string.approve
        TaskApprovalState.REJECTED -> R.string.rejected
        TaskApprovalState.RESCHEDULED -> R.string.rescheduled
    },
)

private val TaskApprovalState.tone: StatusTone
    get() = when (this) {
        TaskApprovalState.PENDING -> StatusTone.PENDING
        TaskApprovalState.APPROVED -> StatusTone.SUCCESS
        TaskApprovalState.REJECTED -> StatusTone.DANGER
        TaskApprovalState.RESCHEDULED -> StatusTone.IN_PROGRESS
    }

/** A label of the Flutter forms without the colon some keys end with. */
@Composable
internal fun plainLabel(@StringRes id: Int): String = stringResource(id).replace(":", "").trim()

/** The coloured badges of a task: its type, its priority, and what else the caller adds. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun TaskBadges(type: TaskType?, priority: TaskPriority?, extra: @Composable () -> Unit = {}) {
    FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        if (type != null) StatusChip(label = stringResource(type.labelRes), tone = StatusTone.NEUTRAL)
        if (priority != null) StatusChip(label = stringResource(priority.labelRes), tone = priority.tone)
        extra()
    }
}

/** The title of a task with the person it is for. */
@Composable
internal fun TaskHeading(title: String?, assigneeName: String?, isSiteSupervisorTask: Boolean) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        if (!title.isNullOrBlank()) {
            Text(
                text = title.replaceFirstChar { it.titlecase(currentLocale) },
                modifier = Modifier.semantics { heading() },
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
            )
        }
        if (!assigneeName.isNullOrBlank()) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    painter = painterResource(if (isSiteSupervisorTask) R.drawable.ic_site else R.drawable.ic_profile),
                    contentDescription = null,
                    modifier = Modifier.size(14.dp),
                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Text(assigneeName, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

/** The start and end of a task or a day, side by side. */
@Composable
internal fun TaskDateRange(start: String, end: String) {
    Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        LabelledValue(plainLabel(R.string.start_date_title), start, Modifier.weight(1f))
        Box(modifier = Modifier.padding(horizontal = Spacing.medium).width(1.dp).height(30.dp).background(MaterialTheme.colorScheme.outlineVariant))
        LabelledValue(plainLabel(R.string.end_date_title), end, Modifier.weight(1f), alignEnd = true)
    }
}

@Composable
internal fun LabelledValue(label: String, value: String, modifier: Modifier = Modifier, alignEnd: Boolean = false) {
    Column(
        modifier = modifier.semantics(mergeDescendants = true) {},
        horizontalAlignment = if (alignEnd) Alignment.End else Alignment.Start,
    ) {
        Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.Bold)
    }
}

/** A tile with a small label, a status in its tone and an optional caption under it. */
@Composable
internal fun StatusTile(label: String, value: String, tone: StatusTone, modifier: Modifier = Modifier, caption: String? = null) {
    Column(
        modifier = modifier
            .background(MaterialTheme.colorScheme.onSurface.copy(alpha = 0.04f), MaterialTheme.shapes.medium)
            .padding(horizontal = Spacing.xMedium, vertical = Spacing.small)
            .semantics(mergeDescendants = true) {},
        verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
    ) {
        Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        StatusChip(label = value, tone = tone)
        if (!caption.isNullOrBlank()) {
            Text(caption, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

/** The status and approval tiles of a day, and its penalty when one was decided. */
@Composable
internal fun TaskDayTiles(day: TaskDay, status: TaskDayStatusView, approval: TaskApprovalView, formats: TaskFormats) {
    val rescheduledFrom = status.rescheduledFrom?.let { from ->
        val reason = status.rescheduledFromReason
        if (reason != null) {
            stringResource(R.string.task_rescheduled_from_with_reason, formats.weekday(from), stringResource(reason.labelRes))
        } else {
            stringResource(R.string.task_rescheduled_from, formats.weekday(from))
        }
    }
    val approvalCaption = listOfNotNull(
        approval.approvedAt?.let { stringResource(R.string.task_approved_on, formats.time(it)) },
        approval.rescheduledAt?.let { stringResource(R.string.task_rescheduled_on, formats.time(it)) },
    ).joinToString("\n").ifEmpty { null }
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
            StatusTile(
                label = plainLabel(R.string.status_title),
                value = status.state.label(),
                tone = status.state.tone,
                caption = rescheduledFrom,
                modifier = Modifier.weight(1f),
            )
            StatusTile(
                label = stringResource(R.string.approval_status),
                value = approval.state.label(),
                tone = approval.state.tone,
                caption = approvalCaption,
                modifier = Modifier.weight(1f),
            )
        }
        when (TaskPenaltyDecision.of(day.incompletePenaltyDecision)) {
            TaskPenaltyDecision.APPLIED -> StatusTile(
                label = stringResource(R.string.task_penalty),
                value = stringResource(R.string.attendance_action_with_amount, stringResource(R.string.penalty_applied), formatAmount(day.incompletePenaltyAmount)),
                tone = StatusTone.DANGER,
            )
            TaskPenaltyDecision.WAIVED -> StatusTile(
                label = stringResource(R.string.task_penalty),
                value = stringResource(R.string.penalty_waived),
                tone = StatusTone.NEUTRAL,
            )
            TaskPenaltyDecision.REVOKED, null -> Unit
        }
    }
}

/** "Attempt 1", "Attempt 2"… of a day that was moved; picking one shows its history. */
@Composable
internal fun AttemptSelector(count: Int, selected: Int, onSelect: (Int) -> Unit) {
    if (count <= 1) return
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
        SmallHeading(stringResource(R.string.attempt_history))
        Row(
            modifier = Modifier.horizontalScroll(rememberScrollState()).selectableGroup(),
            horizontalArrangement = Arrangement.spacedBy(Spacing.small),
        ) {
            repeat(count) { index ->
                FilterChip(
                    selected = index == selected,
                    onClick = { onSelect(index) },
                    label = { Text(stringResource(R.string.attempt_count_item, index + 1)) },
                )
            }
        }
    }
}

@Composable
internal fun SmallHeading(text: String) {
    Text(
        text = text.uppercase(currentLocale),
        modifier = Modifier.semantics { heading() },
        style = MaterialTheme.typography.labelMedium,
        fontWeight = FontWeight.Bold,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
    )
}

/** Why the shown attempt was moved, and when. */
@Composable
internal fun RescheduleNoteCard(note: TaskRescheduleNote, formats: TaskFormats) {
    val accent = MahamTheme.status.inProgress
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(accent.copy(alpha = 0.08f), MaterialTheme.shapes.medium)
            .padding(Spacing.medium)
            .semantics(mergeDescendants = true) {},
        verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Text(
                text = stringResource(R.string.rescheduled_reason).uppercase(currentLocale),
                modifier = Modifier.weight(1f),
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.Bold,
            )
            if (note.at != null) {
                Text(formats.time(note.at), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        Text(note.reason, style = MaterialTheme.typography.bodySmall)
    }
}

/** The status history of the shown attempt: each step with its note, time and files. */
@Composable
internal fun TaskTimelineView(entries: List<TaskTimelineEntry>, formats: TaskFormats, fileUrl: (String) -> String?, onOpenFile: (AttachmentItem) -> Unit) {
    if (entries.isEmpty()) return
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        SmallHeading(stringResource(R.string.status_history))
        entries.forEach { entry ->
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                val color = toneColor(entry.status?.tone ?: StatusTone.INFO)
                Box(
                    modifier = Modifier
                        .padding(top = 3.dp)
                        .size(14.dp)
                        .background(color, CircleShape),
                )
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Text(
                        text = entry.status?.let { stringResource(it.labelRes) } ?: "${stringResource(R.string.status_title)} ${entry.rawStatus ?: "-"}",
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                    )
                    if (!entry.note.isNullOrBlank()) {
                        Text(entry.note.orEmpty(), style = MaterialTheme.typography.bodySmall)
                    }
                    if (entry.at != null) {
                        Text(formats.time(entry.at), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    val files = entry.files.mapNotNull { path -> fileUrl(path)?.let { AttachmentItem.of(it) } }
                    if (files.isNotEmpty()) AttachmentTiles(items = files, onOpen = onOpenFile, tileSize = 60.dp)
                }
            }
        }
    }
}

@Composable
private fun toneColor(tone: StatusTone): Color {
    val status = MahamTheme.status
    return when (tone) {
        StatusTone.NEUTRAL -> MaterialTheme.colorScheme.onSurfaceVariant
        StatusTone.PENDING -> status.pending
        StatusTone.IN_PROGRESS -> status.inProgress
        StatusTone.SUCCESS -> status.success
        StatusTone.INFO -> status.info
        StatusTone.DANGER -> status.danger
    }
}

/**
 * A task day as a card: the task, its days, the status and approval of the shown attempt, and,
 * with [showsHistory], the description, the attempts, why one was moved and the history.
 *
 * @param footer the buttons under the card, which the caller lays out in a row.
 */
@Composable
internal fun TaskDayCard(
    day: TaskDay,
    status: TaskDayStatusView,
    approval: TaskApprovalView,
    formats: TaskFormats,
    showsHistory: Boolean,
    attemptIndex: Int,
    onSelectAttempt: (Int) -> Unit,
    fileUrl: (String) -> String?,
    onOpenFile: (AttachmentItem) -> Unit,
    modifier: Modifier = Modifier,
    showsOverlayBadge: Boolean = false,
    onClick: (() -> Unit)? = null,
    footer: (@Composable () -> Unit)? = null,
) {
    val task = day.task
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = onClick) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            TaskHeading(task?.title, task?.assignee?.name, task?.isSiteAssignee == true)
            TaskBadges(TaskType.of(day.type), task?.taskPriority) {
                if (showsOverlayBadge && status.isOverlay) StatusChip(label = status.state.label(), tone = status.state.tone)
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            TaskDateRange(formats.day(day.startDate), formats.day(day.endDate))
            val description = task?.description
            if (showsHistory && !description.isNullOrBlank()) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Text(stringResource(R.string.description), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(description, style = MaterialTheme.typography.bodySmall)
                }
            }
            TaskDayTiles(day, status, approval, formats)
            if (showsHistory) {
                AttemptSelector(count = day.attempts.size, selected = attemptIndex, onSelect = onSelectAttempt)
                TaskRescheduleNote.of(day, attemptIndex)?.let { RescheduleNoteCard(it, formats) }
                TaskTimelineView(TaskTimeline.of(day, attemptIndex), formats, fileUrl, onOpenFile)
            }
            if (footer != null) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                FlowButtons(footer)
            }
        }
    }
}

/** Buttons that share a row while they fit and wrap at large text sizes, as the action row under a card. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun FlowButtons(content: @Composable () -> Unit) {
    FlowRow(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(Spacing.small, Alignment.End),
        verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
    ) {
        content()
    }
}
