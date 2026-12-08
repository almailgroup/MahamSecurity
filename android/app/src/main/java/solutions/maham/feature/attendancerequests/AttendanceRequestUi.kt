package solutions.maham.feature.attendancerequests

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.TextFieldBuffer
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.attendance.ApprovalHistoryRules
import solutions.maham.core.attendance.AttendanceApprovalType
import solutions.maham.core.attendance.AttendanceRejectionAction
import solutions.maham.core.attendance.AttendanceRequestRules
import solutions.maham.core.attendance.ManualActionText
import solutions.maham.core.attendance.ManualEntryAction
import solutions.maham.core.attendance.ManualEntryStatus
import solutions.maham.core.attendance.RequestAmountProblem
import solutions.maham.core.attendance.RequestReasonProblem
import solutions.maham.core.model.ApprovalHistoryEntry
import solutions.maham.core.model.ApprovalHistoryGroup
import solutions.maham.core.model.ManualDayRequest
import solutions.maham.core.model.SelfieExistingAction
import solutions.maham.core.model.SelfieReminderShift
import solutions.maham.core.selfie.ApprovalStep
import solutions.maham.core.time.at
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.ClockPickerDialog
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.penalties.text
import solutions.maham.feature.selfie.ExistingActionCard
import solutions.maham.feature.selfie.actorText

/*
 * What the approval and the manual entry screens share: the person, the steps and statuses,
 * the shift's other actions, the history of the shift's requests, notes and the fields of an
 * answer.
 */

internal const val DASH = "—"

/** A moment on the company's clock in [pattern], or a dash. */
internal fun Instant?.requestText(pattern: String, zone: ZoneId, locale: Locale): String =
    this?.at(zone)?.format(DateTimeFormatter.ofPattern(pattern, locale)) ?: DASH

internal fun String?.filled(): String? = this?.trim()?.ifEmpty { null }

/** "Night (21:00 - 06:00)" or the name alone; null without a name. */
internal fun SelfieReminderShift?.text(): String? {
    val shift = this ?: return null
    val name = shift.shiftName.filled() ?: return null
    val start = shift.startTime.filled()
    val end = shift.endTime.filled()
    return if (start == null && end == null) name else "$name (${start.orEmpty()} - ${end.orEmpty()})"
}

/** "Deduct penalty from salary (KWD 5) · 08:00 - 16:00", as the Flutter screens join them. */
internal fun joinActionTimes(action: String, times: String?): String = if (times.isNullOrEmpty()) action else "$action · $times"

/** The photo, the name and the email of the person a request is about. */
@Composable
internal fun RequestPersonHeader(name: String?, email: String?, imageUrl: String?, modifier: Modifier = Modifier) {
    Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
        Avatar(name = name, imageUrl = imageUrl)
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = name.filled() ?: stringResource(R.string.unknown_guard),
                modifier = Modifier.semantics { heading() },
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold,
            )
            email.filled()?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
        }
    }
}

@Composable
internal fun approvalTypeText(type: Int?): String = stringResource(
    when (AttendanceApprovalType.of(type)) {
        AttendanceApprovalType.LATE_CHECK_IN -> R.string.attendance_approval_late_check_in
        AttendanceApprovalType.EARLY_CHECK_OUT -> R.string.attendance_approval_early_check_out
        null -> R.string.unknown
    },
)

@Composable
internal fun approvalTypeTitle(type: Int?): String = stringResource(
    when (AttendanceApprovalType.of(type)) {
        AttendanceApprovalType.LATE_CHECK_IN -> R.string.attendance_approval_late_check_in_title
        AttendanceApprovalType.EARLY_CHECK_OUT -> R.string.attendance_approval_early_check_out_title
        null -> R.string.unknown
    },
)

/** A step of an approval request; a step not taken yet is pending. */
@Composable
internal fun ApprovalStepChip(status: Int?) {
    val (label, tone) = when (ApprovalStep.of(status)) {
        ApprovalStep.APPROVED -> R.string.attendance_approval_approved to StatusTone.SUCCESS
        ApprovalStep.REJECTED -> R.string.attendance_approval_rejected to StatusTone.DANGER
        ApprovalStep.ESCALATED -> R.string.escalated to StatusTone.INFO
        ApprovalStep.PENDING -> R.string.attendance_approval_pending to StatusTone.PENDING
    }
    StatusChip(label = stringResource(label), tone = tone)
}

@Composable
internal fun approvalStepText(step: ApprovalStep): String = stringResource(
    when (step) {
        ApprovalStep.PENDING -> R.string.attendance_approval_pending
        ApprovalStep.APPROVED -> R.string.attendance_approval_approved
        ApprovalStep.REJECTED -> R.string.attendance_approval_rejected
        ApprovalStep.ESCALATED -> R.string.escalated
    },
)

/** "SITE APPROVAL [Approved]" and "COMPANY APPROVAL [Pending]". */
@Composable
internal fun ApprovalStepLines(siteStatus: Int?, companyStatus: Int?) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        StepLine(stringResource(R.string.attendance_approval_site_approval)) { ApprovalStepChip(siteStatus) }
        StepLine(stringResource(R.string.attendance_approval_company_approval)) { ApprovalStepChip(companyStatus) }
    }
}

@Composable
private fun StepLine(label: String, chip: @Composable () -> Unit) {
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
        Text(label, modifier = Modifier.weight(1f), style = MaterialTheme.typography.labelLarge)
        chip()
    }
}

@Composable
internal fun rejectionActionText(action: AttendanceRejectionAction): String = stringResource(
    when (action) {
        AttendanceRejectionAction.FULL_DAY_ABSENT -> R.string.attendance_approval_full_day_absent
        AttendanceRejectionAction.HALF_DAY_LEAVE -> R.string.attendance_approval_half_day_leave
        AttendanceRejectionAction.PENALTY -> R.string.attendance_approval_penalty_deduction
    },
)

/** The status of a manual entry request. */
@Composable
internal fun ManualStatusChip(status: Int?) {
    val (label, tone) = when (ManualEntryStatus.of(status)) {
        ManualEntryStatus.APPLIED -> R.string.attendance_approval_approved to StatusTone.SUCCESS
        ManualEntryStatus.REJECTED -> R.string.attendance_approval_rejected to StatusTone.DANGER
        ManualEntryStatus.CANCELLED -> R.string.cancelled to StatusTone.NEUTRAL
        ManualEntryStatus.SUPERSEDED -> R.string.replaced to StatusTone.PENDING
        ManualEntryStatus.REVOKED -> R.string.penalty_status_revoked to StatusTone.PENDING
        ManualEntryStatus.PENDING, null -> R.string.attendance_approval_pending to StatusTone.PENDING
    }
    StatusChip(label = stringResource(label), tone = tone)
}

@Composable
internal fun manualStatusText(status: ManualEntryStatus): String = stringResource(
    when (status) {
        ManualEntryStatus.PENDING -> R.string.attendance_approval_pending
        ManualEntryStatus.APPLIED -> R.string.attendance_approval_approved
        ManualEntryStatus.REJECTED -> R.string.attendance_approval_rejected
        ManualEntryStatus.CANCELLED -> R.string.cancelled
        ManualEntryStatus.SUPERSEDED -> R.string.replaced
        ManualEntryStatus.REVOKED -> R.string.penalty_status_revoked
    },
)

/** What a manual request does to the day; no action is a change of times alone. */
@Composable
internal fun manualActionText(action: Int?, penalty: Double?): String = when (ManualEntryAction.of(action)) {
    ManualEntryAction.PENALTY -> penalty?.let { stringResource(R.string.manual_entry_action_penalty_amount, AttendanceRequestRules.formatAmount(it)) }
        ?: stringResource(R.string.attendance_deduct_penalty)
    ManualEntryAction.HALF_DAY -> stringResource(R.string.attendance_approval_half_day)
    ManualEntryAction.ABSENT -> stringResource(R.string.attendance_approval_absent)
    ManualEntryAction.DELETE_ATTENDANCE -> stringResource(R.string.manual_entry_action_delete)
    ManualEntryAction.EDIT_ATTENDANCE -> stringResource(R.string.manual_entry_attendance_edited)
    null -> stringResource(R.string.manual_entry_action_times)
}

@Composable
internal fun ManualActionText.text(): String = manualActionText(action, penaltyAmount)

/** The heading of a manual request among the day's or the shift's requests. */
@Composable
internal fun manualActionTitle(action: Int?): String = stringResource(
    when (ManualEntryAction.of(action)) {
        ManualEntryAction.PENALTY -> R.string.attendance_approval_penalty_deduction
        ManualEntryAction.HALF_DAY -> R.string.attendance_approval_half_day
        ManualEntryAction.ABSENT -> R.string.attendance_approval_absent
        ManualEntryAction.DELETE_ATTENDANCE -> R.string.manual_entry_action_delete
        ManualEntryAction.EDIT_ATTENDANCE -> R.string.manual_entry_attendance_edited
        null -> R.string.manual_entry_action_times
    },
)

/** The name of an action choice of the manual entry forms. */
@Composable
internal fun manualChoiceText(action: ManualEntryAction?): String = when (action) {
    ManualEntryAction.PENALTY -> stringResource(R.string.attendance_deduct_penalty)
    null -> stringResource(R.string.manual_entry_action_times)
    else -> manualActionTitle(action.value)
}

/** A short explanation on a muted ground. */
@Composable
internal fun RequestNote(text: String, modifier: Modifier = Modifier, iconRes: Int = R.drawable.ic_info) {
    Surface(shape = MaterialTheme.shapes.small, color = MaterialTheme.colorScheme.surfaceContainer, modifier = modifier.fillMaxWidth()) {
        Row(modifier = Modifier.padding(Spacing.medium), horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Icon(painterResource(iconRes), contentDescription = null, modifier = Modifier.size(18.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
            Text(text, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
internal fun RequestSectionTitle(text: String, modifier: Modifier = Modifier) {
    Text(text, modifier = modifier.semantics { heading() }, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
}

/** A spinner in the middle of a part of a screen. */
@Composable
internal fun SectionSpinner() {
    Box(modifier = Modifier.fillMaxWidth().padding(Spacing.xLarge), contentAlignment = Alignment.Center) {
        CircularProgressIndicator(modifier = Modifier.size(28.dp), strokeWidth = 2.dp)
    }
}

/** "SHIFT CONTEXT": whose shift, which day, which shift. */
@Composable
internal fun ShiftContextCard(employee: String, day: String, shift: String) {
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            Text(stringResource(R.string.attendance_approval_shift_context), style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold)
            DetailRow(stringResource(R.string.employee), employee)
            DetailRow(stringResource(R.string.date), day)
            DetailRow(stringResource(R.string.shift), shift)
        }
    }
}

/** "EXISTING ACTIONS (2)": the other decisions of the request's shift. */
@Composable
internal fun ExistingActionsList(actions: List<SelfieExistingAction>, zone: ZoneId, locale: Locale) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        RequestSectionTitle(stringResource(R.string.attendance_approval_existing_actions_count, actions.size.toString()))
        if (actions.isEmpty()) {
            Text(stringResource(R.string.attendance_approval_no_existing_actions_found), style = MaterialTheme.typography.bodyMedium)
        } else {
            RequestNote(stringResource(R.string.attendance_approval_existing_actions_warning), iconRes = R.drawable.ic_warning)
            actions.forEachIndexed { index, action -> ExistingActionCard(action, index, zone, locale, readsRequestType = true) }
        }
    }
}

/** "Manual entry requests for this day": every manual request filed for the person's shift that day. */
@Composable
internal fun ManualDayRequests(requests: List<ManualDayRequest>, note: String, zone: ZoneId, locale: Locale) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        RequestSectionTitle(stringResource(R.string.manual_entry_day_requests_title))
        if (requests.isEmpty()) {
            Text(stringResource(R.string.attendance_approval_no_existing_actions_found), style = MaterialTheme.typography.bodyMedium)
        } else {
            RequestNote(note)
            requests.forEach { ManualDayRequestCard(it, zone, locale) }
        }
    }
}

@Composable
private fun ManualDayRequestCard(request: ManualDayRequest, zone: ZoneId, locale: Locale) {
    val times = if (request.actionType == ManualEntryAction.ABSENT.value) null else AttendanceRequestRules.sessionTimes(request.checkInTime, request.checkOutTime)
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
                Text(
                    manualActionTitle(request.actionType),
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.SemiBold,
                )
                ManualStatusChip(request.shownStatus)
            }
            Text(
                "${stringResource(R.string.attendance_approval_action_column)}: ${joinActionTimes(manualActionText(request.actionType, request.penaltyAmount), times)}",
                style = MaterialTheme.typography.bodyMedium,
            )
            request.performedAt?.let { Text(it.requestText("dd-MM-yyyy hh:mm a", zone, locale), style = MaterialTheme.typography.bodySmall) }
            Text(
                stringResource(R.string.attendance_approval_by_lower, actorText(request.performedByName, request.performedByUserType)),
                style = MaterialTheme.typography.bodySmall,
            )
        }
    }
}

/**
 * "This request" and "Full shift history": the request's own changes, then every request of
 * the shift with its changes, the current one open.
 */
@Composable
internal fun ApprovalHistorySection(
    requestHistory: List<ApprovalHistoryEntry>,
    groups: List<ApprovalHistoryGroup>,
    currentId: String?,
    zone: ZoneId,
    locale: Locale,
) {
    val shown = groups.filter { it.entries.isNotEmpty() }
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        RequestSectionTitle(stringResource(R.string.attendance_approval_this_request))
        if (requestHistory.isEmpty()) {
            Text(stringResource(R.string.attendance_approval_no_updates_recorded), style = MaterialTheme.typography.bodyMedium)
        } else {
            requestHistory.forEach { entry ->
                MahamCard(modifier = Modifier.fillMaxWidth()) { HistoryLine(entry, zone, locale) }
            }
        }
        RequestSectionTitle(stringResource(R.string.attendance_approval_full_shift_history))
        if (shown.isEmpty()) {
            Text(
                stringResource(if (groups.isEmpty()) R.string.attendance_approval_no_shift_history else R.string.attendance_approval_no_updates_recorded),
                style = MaterialTheme.typography.bodyMedium,
            )
        } else {
            shown.forEach { HistoryGroup(it, isCurrent = it.requestId != null && it.requestId == currentId, zone, locale) }
        }
    }
}

@Composable
private fun HistoryGroup(group: ApprovalHistoryGroup, isCurrent: Boolean, zone: ZoneId, locale: Locale) {
    var expanded by rememberSaveable(group.requestId) { mutableStateOf(isCurrent) }
    val type = if (group.isManualEntry) manualActionTitle(group.actionType) else approvalTypeTitle(group.requestType)
    val number = group.requestNumber?.let { "#$it" }.orEmpty()
    val title = stringResource(R.string.attendance_approval_history_group_title, number, type, group.entries.size.toString()).trim()
    val toggle = stringResource(if (expanded) R.string.read_less else R.string.read_more).trim()
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = Sizes.touchTarget)
                    .clickable(role = Role.Button, onClickLabel = toggle) { expanded = !expanded },
                horizontalArrangement = Arrangement.spacedBy(Spacing.small),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Text(title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                        group.shownStatus?.let { if (group.isManualEntry) ManualStatusChip(it) else ApprovalStepChip(it) }
                        if (group.supersededByRequestNumber != null) StatusChip(label = stringResource(R.string.replaced), tone = StatusTone.NEUTRAL)
                    }
                }
                Icon(painterResource(R.drawable.ic_arrow_down), contentDescription = null, modifier = Modifier.size(20.dp).rotate(if (expanded) 180f else 0f))
            }
            if (expanded) {
                group.entries.forEach { entry ->
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    HistoryLine(entry, zone, locale)
                }
            }
        }
    }
}

/** One change: when, what it changed, the reason given, and who made it. */
@Composable
private fun HistoryLine(entry: ApprovalHistoryEntry, zone: ZoneId, locale: Locale) {
    val change = ApprovalHistoryRules.change(entry)
    val next = change.next.text()
    // The arrow points from the earlier action to the later one in either reading direction.
    val arrow = if (LocalLayoutDirection.current == LayoutDirection.Rtl) "←" else "→"
    val changeText = change.previous?.let { "${it.text()} $arrow $next" } ?: next
    Column(modifier = Modifier.semantics(mergeDescendants = true) {}, verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(entry.performedAt.requestText("hh:mm a", zone, locale), style = MaterialTheme.typography.bodySmall)
        Text(stringResource(R.string.attendance_approval_change) + changeText, style = MaterialTheme.typography.bodyMedium)
        entry.remark.filled()?.let { remark ->
            val prefix = if (ApprovalHistoryRules.isRevoke(entry)) {
                "${stringResource(R.string.revoke_reason)}: "
            } else {
                stringResource(R.string.attendance_approval_rejection_reason_colon)
            }
            Text(prefix + remark, style = MaterialTheme.typography.bodySmall)
        }
        Text(
            stringResource(R.string.attendance_approval_by_lower, actorText(entry.performedByName, entry.performedByUserType)),
            style = MaterialTheme.typography.bodySmall,
        )
    }
}

// Fields of an answer

/** Lets only digits and points be typed into an amount. */
internal object AmountInput : InputTransformation {
    override fun TextFieldBuffer.transformInput() {
        if (!AttendanceRequestRules.acceptsAmountInput(asCharSequence().toString())) revertAllChanges()
    }
}

/** Keeps a typed reason within what the server takes. */
internal object ReasonInput : InputTransformation {
    override fun TextFieldBuffer.transformInput() {
        if (length > AttendanceRequestRules.MAX_REASON) revertAllChanges()
    }
}

@Composable
internal fun RequestReasonProblem.text(): String = when (this) {
    RequestReasonProblem.EMPTY -> stringResource(R.string.attendance_approval_reason_empty_error)
    RequestReasonProblem.TOO_SHORT -> stringResource(R.string.reason_minimum_length)
}

@Composable
internal fun RequestAmountProblem.text(): String = when (this) {
    RequestAmountProblem.EMPTY -> stringResource(R.string.attendance_approval_penalty_amount_empty_error)
    RequestAmountProblem.INVALID -> stringResource(R.string.attendance_approval_enter_valid_amount)
}

/** The reason of a rejection or of a manual entry: required, up to 500 characters. */
@Composable
internal fun ReasonField(state: TextFieldState, problem: RequestReasonProblem?, placeholder: String, readOnly: Boolean) {
    MahamTextField(
        state = state,
        label = "${stringResource(R.string.reason)} *",
        placeholder = placeholder,
        error = problem?.text(),
        lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 6),
        maxLength = AttendanceRequestRules.MAX_REASON,
        inputTransformation = ReasonInput,
        readOnly = readOnly,
    )
}

@Composable
internal fun AmountField(state: TextFieldState, label: String, placeholder: String, problem: RequestAmountProblem?, enabled: Boolean = true) {
    MahamTextField(
        state = state,
        label = "$label *",
        placeholder = placeholder,
        error = problem?.text(),
        enabled = enabled,
        inputTransformation = AmountInput,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
    )
}

/** The radio choices of what a manual entry does to the day. */
@Composable
internal fun ManualActionChoices(label: String, choices: List<ManualEntryAction?>, selected: ManualEntryAction?, enabled: Boolean, onChoose: (ManualEntryAction?) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(label, style = MaterialTheme.typography.labelLarge)
        Column(modifier = Modifier.selectableGroup()) {
            choices.forEach { action ->
                ChoiceRow(label = manualChoiceText(action), selected = selected == action, onClick = { if (enabled) onChoose(action) })
            }
        }
    }
}

private enum class TimeSide { CHECK_IN, CHECK_OUT }

/**
 * The check-in and the check-out times of a manual entry, picked on a clock, with the one
 * error both share.
 */
@Composable
internal fun ManualTimeFields(checkIn: LocalTime?, checkOut: LocalTime?, error: String?, enabled: Boolean, onCheckIn: (LocalTime) -> Unit, onCheckOut: (LocalTime) -> Unit) {
    var picking by rememberSaveable { mutableStateOf<TimeSide?>(null) }
    val placeholder = stringResource(R.string.select_time)
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        PickerField(
            label = stringResource(R.string.checkin_time),
            value = checkIn?.let(::clockText) ?: placeholder,
            onClick = { if (enabled) picking = TimeSide.CHECK_IN },
            onClear = null,
            iconRes = R.drawable.ic_clock,
            error = error?.takeIf { checkIn == null },
        )
        PickerField(
            label = stringResource(R.string.checkout_time),
            value = checkOut?.let(::clockText) ?: placeholder,
            onClick = { if (enabled) picking = TimeSide.CHECK_OUT },
            onClear = null,
            iconRes = R.drawable.ic_clock,
            error = error?.takeIf { checkIn != null },
        )
    }
    when (picking) {
        TimeSide.CHECK_IN -> ClockPickerDialog(
            initial = checkIn,
            onPick = {
                onCheckIn(it)
                picking = null
            },
            onDismiss = { picking = null },
        )
        TimeSide.CHECK_OUT -> ClockPickerDialog(
            initial = checkOut,
            onPick = {
                onCheckOut(it)
                picking = null
            },
            onDismiss = { picking = null },
        )
        null -> Unit
    }
}

private fun clockText(time: LocalTime): String = time.format(DateTimeFormatter.ofPattern("HH:mm", Locale.ROOT))
