package solutions.maham.feature.leave

import androidx.annotation.StringRes
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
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
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.leave.LeaveCategory
import solutions.maham.core.leave.LeaveDuration
import solutions.maham.core.leave.LeaveStatus
import solutions.maham.core.leave.LeaveStepStatus
import solutions.maham.core.leave.firstDay
import solutions.maham.core.leave.lastDay
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Leave
import solutions.maham.core.model.LeaveTypeOption
import solutions.maham.core.time.at
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.DialogMessage
import solutions.maham.designsystem.component.MahamDialog
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.RecentReasonChips
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.text.labelRes
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Spacing

/** How the leave screens write days and times: on the company's clock, in the app's language. */
class LeaveFormats(val zone: ZoneId, locale: Locale) {
    private val cardDay = DateTimeFormatter.ofPattern("MMM d, yyyy", locale)
    private val ownDay = DateTimeFormatter.ofPattern("MMMM d, yyyy", locale)
    private val detailsDay = DateTimeFormatter.ofPattern("d MMM yyyy", locale)
    private val shortDay = DateTimeFormatter.ofPattern("dd MMM", locale)
    private val numericDay = DateTimeFormatter.ofPattern("dd-MM-yyyy", locale)
    private val filterDay = DateTimeFormatter.ofPattern("dd MMM yyyy", locale)
    private val time = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", locale)

    /** "Dec 9, 2026", or "Dec 9, 2026 - Dec 11, 2026" for a leave of several days. */
    fun cardRange(leave: Leave): String = range(leave, cardDay)

    /** The same with the month written out, as the person's own cards show it. */
    fun ownRange(leave: Leave): String = range(leave, ownDay)

    /** "9 Dec 2026 - 11 Dec 2026", or "-" for a leave without days. */
    fun detailsRange(leave: Leave): String {
        val first = leave.firstDay(zone) ?: return "-"
        val last = leave.lastDay(zone) ?: first
        return if (first == last) first.format(detailsDay) else "${first.format(detailsDay)} - ${last.format(detailsDay)}"
    }

    private fun range(leave: Leave, pattern: DateTimeFormatter): String {
        val first = leave.firstDay(zone) ?: return "-"
        val last = leave.lastDay(zone) ?: first
        return if (first == last) first.format(pattern) else "${first.format(pattern)} - ${last.format(pattern)}"
    }

    fun detailsDay(instant: Instant?): String = instant?.dayAt(zone)?.format(detailsDay) ?: "-"

    fun short(date: LocalDate?): String = date?.format(shortDay) ?: "--"

    fun numeric(date: LocalDate): String = date.format(numericDay)

    fun filter(date: LocalDate): String = date.format(filterDay)

    fun time(instant: Instant?): String = instant?.at(zone)?.format(time) ?: "-"
}

@Composable
internal fun rememberLeaveFormats(zone: ZoneId): LeaveFormats {
    val locale = currentLocale
    return remember(zone, locale) { LeaveFormats(zone, locale) }
}

/** A number of days as the Flutter app writes it: without a fraction when it is whole. */
internal fun formatDays(days: Double?): String {
    val value = days ?: 0.0
    return if (value == Math.floor(value) && !value.isInfinite()) value.toLong().toString() else value.toString()
}

/** "1 day", "2.5 days". */
@Composable
internal fun dayCount(days: Double?): String =
    "${formatDays(days)} ${stringResource(if ((days ?: 0.0) == 1.0) R.string.day else R.string.days)}"

/** A status word of the Flutter enums, which some languages write in capitals, as a word. */
@Composable
internal fun statusWord(@StringRes id: Int): String {
    val locale = currentLocale
    return stringResource(id).lowercase(locale).replaceFirstChar { it.titlecase(locale) }
}

@get:StringRes
internal val LeaveStatus.labelRes: Int
    get() = when (this) {
        LeaveStatus.PENDING -> R.string.pending
        LeaveStatus.APPROVED -> R.string.approved
        LeaveStatus.REJECTED -> R.string.rejected
        LeaveStatus.CANCELLED -> R.string.canceled
    }

internal val LeaveStatus.tone: StatusTone
    get() = when (this) {
        LeaveStatus.PENDING -> StatusTone.PENDING
        LeaveStatus.APPROVED -> StatusTone.SUCCESS
        LeaveStatus.REJECTED -> StatusTone.DANGER
        LeaveStatus.CANCELLED -> StatusTone.IN_PROGRESS
    }

@get:StringRes
internal val LeaveStepStatus.labelRes: Int
    get() = when (this) {
        LeaveStepStatus.PENDING -> R.string.pending
        LeaveStepStatus.APPROVED -> R.string.approved
        LeaveStepStatus.REJECTED -> R.string.rejected
        LeaveStepStatus.ESCALATED -> R.string.escalated
    }

internal val LeaveStepStatus.tone: StatusTone
    get() = when (this) {
        LeaveStepStatus.PENDING -> StatusTone.PENDING
        LeaveStepStatus.APPROVED -> StatusTone.SUCCESS
        LeaveStepStatus.REJECTED -> StatusTone.DANGER
        LeaveStepStatus.ESCALATED -> StatusTone.INFO
    }

@get:StringRes
internal val LeaveCategory.labelRes: Int
    get() = when (this) {
        LeaveCategory.PAID -> R.string.paid_leave
        LeaveCategory.UNPAID -> R.string.unpaid_leave
        LeaveCategory.COMP_OFF -> R.string.comp_off
        LeaveCategory.FLOATER -> R.string.floater_leave
    }

@get:StringRes
internal val LeaveDuration.labelRes: Int
    get() = when (this) {
        LeaveDuration.FIRST_HALF -> R.string.first_half
        LeaveDuration.SECOND_HALF -> R.string.second_half
        LeaveDuration.FULL_DAY -> R.string.full_day
    }

/** The leave type of a leave: the policy's name, else the kind of leave. */
@Composable
internal fun leaveTypeName(leave: Leave): String =
    leave.leaveName?.trim()?.takeIf { it.isNotEmpty() }
        ?: stringResource((LeaveCategory.of(leave.leaveType) ?: LeaveCategory.UNPAID).labelRes)

/** "Sick (SL)", or the name alone. */
@Composable
internal fun leaveTypeWithCode(leave: Leave): String {
    val name = leaveTypeName(leave)
    val code = leave.leaveCode?.trim()
    return if (code.isNullOrEmpty()) name else "$name ($code)"
}

/** The kind of a policy's leave type, as the Flutter form reads its number; none for one it does not know. */
@Composable
internal fun typeCategoryLabel(type: LeaveTypeOption): String? = LeaveCategory.of(type.leaveType)?.let { stringResource(it.labelRes) }

/** Who applied: the employee, or the account type of the company side that did it for them. */
@StringRes
internal fun appliedByRoleRes(appliedByType: Int?): Int = when (val type = AccountType.fromValue(appliedByType)) {
    AccountType.GUARD, AccountType.UNKNOWN -> R.string.employee
    AccountType.COMPANY -> R.string.company
    else -> type.labelRes ?: R.string.employee
}

@Composable
internal fun LeaveStatusChip(status: LeaveStatus, modifier: Modifier = Modifier) {
    StatusChip(label = statusWord(status.labelRes), tone = status.tone, modifier = modifier)
}

/** A tile with a small label and a step's state, as the company's cards show the site's and the company's steps. */
@Composable
internal fun StepTile(label: String, step: LeaveStepStatus, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .background(MaterialTheme.colorScheme.onSurface.copy(alpha = 0.04f), MaterialTheme.shapes.medium)
            .padding(horizontal = Spacing.xMedium, vertical = Spacing.small)
            .semantics(mergeDescendants = true) {},
        verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
    ) {
        Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        StatusChip(label = statusWord(step.labelRes), tone = step.tone)
    }
}

/** Small outlined facts under a card: the days, a half day, the number of files. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun LeaveFactChips(days: Double?, duration: String?, attachments: Int) {
    FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        StatusChip(label = dayCount(days), tone = StatusTone.NEUTRAL)
        if (duration != null) StatusChip(label = duration, tone = StatusTone.NEUTRAL)
        if (attachments > 0) StatusChip(label = stringResource(R.string.attachment_count, attachments), tone = StatusTone.NEUTRAL)
    }
}

/** A short text on a faint background: the reason of a leave, or why it was rejected. */
@Composable
internal fun NoteBox(text: String, error: Boolean = false, maxLines: Int = Int.MAX_VALUE) {
    val colors = MaterialTheme.colorScheme
    Text(
        text = text,
        modifier = Modifier
            .fillMaxWidth()
            .background(if (error) colors.error.copy(alpha = 0.06f) else colors.surfaceContainerHighest, MaterialTheme.shapes.small)
            .padding(Spacing.small),
        style = MaterialTheme.typography.bodySmall,
        color = if (error) colors.error else colors.onSurfaceVariant,
        maxLines = maxLines,
    )
}

/** A notice of the form in a coloured box, such as a missing policy. */
@Composable
internal fun WarningBox(text: String, color: Color, modifier: Modifier = Modifier) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .background(color.copy(alpha = 0.1f), MaterialTheme.shapes.medium)
            .padding(Spacing.medium),
        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
        verticalAlignment = Alignment.Top,
    ) {
        Icon(painterResource(R.drawable.ic_warning), contentDescription = null, tint = color, modifier = Modifier.size(20.dp))
        Text(text, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Medium, color = MaterialTheme.colorScheme.onSurface)
    }
}

/** The colour of a status tone, for the round icon in front of a card. */
@Composable
internal fun toneColor(tone: StatusTone): Color {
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

/** What waits for the user's confirmation on a leave. */
sealed interface LeaveConfirmation {
    val leaveId: String

    data class Approve(override val leaveId: String) : LeaveConfirmation

    /** @property recentReasons the last reasons this person typed, offered as choices. */
    data class Reject(override val leaveId: String, val recentReasons: List<String> = emptyList()) : LeaveConfirmation

    data class Cancel(override val leaveId: String) : LeaveConfirmation
}

/**
 * The dialog of [confirmation]: approve, reject with a reason, or cancel.
 *
 * @param reason the field of the rejection's reason, which the ViewModel holds.
 * @param reasonMissing the reason was left empty when "Reject" was tapped.
 */
@Composable
internal fun LeaveConfirmationDialog(
    confirmation: LeaveConfirmation,
    reason: TextFieldState,
    reasonMissing: Boolean,
    isWorking: Boolean,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
) {
    when (confirmation) {
        is LeaveConfirmation.Approve -> ConfirmationDialog(
            title = stringResource(R.string.approve),
            message = stringResource(R.string.approve_desc),
            confirmLabel = stringResource(R.string.approve),
            onConfirm = onConfirm,
            onDismiss = onDismiss,
            confirmLoading = isWorking,
        )
        is LeaveConfirmation.Cancel -> ConfirmationDialog(
            title = stringResource(R.string.cancel),
            message = stringResource(R.string.are_you_sure_you_want_to_cancel_this_leave),
            confirmLabel = stringResource(R.string.cancel),
            dismissLabel = stringResource(R.string.go_back),
            onConfirm = onConfirm,
            onDismiss = onDismiss,
            destructive = true,
            confirmLoading = isWorking,
        )
        is LeaveConfirmation.Reject -> RejectDialog(reason, confirmation.recentReasons, reasonMissing, isWorking, onConfirm, onDismiss)
    }
}

@Composable
private fun RejectDialog(
    reason: TextFieldState,
    recentReasons: List<String>,
    reasonMissing: Boolean,
    isWorking: Boolean,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
) {
    MahamDialog(
        title = stringResource(R.string.reject),
        onDismissRequest = { if (!isWorking) onDismiss() },
        buttons = {
            PrimaryButton(text = stringResource(R.string.reject), onClick = onConfirm, loading = isWorking, destructive = true)
            SecondaryButton(text = stringResource(R.string.cancel), onClick = onDismiss, enabled = !isWorking)
        },
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            DialogMessage(stringResource(R.string.are_you_sure_you_want_to_reject_the_leave_if))
            RecentReasonChips(recentReasons, reason, enabled = !isWorking)
            MahamTextField(
                state = reason,
                label = stringResource(R.string.reject_reason),
                error = if (reasonMissing) stringResource(R.string.reject_reason_cannot_be_empty) else null,
                lineLimits = TextFieldLineLimits.MultiLine(maxHeightInLines = 4),
                readOnly = isWorking,
            )
        }
    }
}
