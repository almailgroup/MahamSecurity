package solutions.maham.feature.selfie

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.TextFieldBuffer
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.model.SelfieRequest
import solutions.maham.core.selfie.ApprovalActionLabel
import solutions.maham.core.selfie.ApprovalStep
import solutions.maham.core.selfie.DayFinalOwnership
import solutions.maham.core.selfie.RevokeAttendanceAction
import solutions.maham.core.selfie.SelfieRequestStatus
import solutions.maham.core.selfie.SelfieReviewAction
import solutions.maham.core.selfie.SelfieReviewDecision
import solutions.maham.core.selfie.SelfieReviewProblem
import solutions.maham.core.selfie.SelfieReviewRules
import solutions.maham.core.selfie.SelfieSender
import solutions.maham.core.task.RevokeReasonError
import solutions.maham.core.task.TaskPenaltyRules
import solutions.maham.core.time.at
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PhotoViewerDialog
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Spacing

/** A day and time of a request on the company's clock, `02 Dec 2026, 21:30`, or a dash. */
internal fun Instant?.selfieDateTime(zone: ZoneId, locale: Locale): String =
    this?.at(zone)?.format(DateTimeFormatter.ofPattern("dd MMM yyyy, HH:mm", locale)) ?: "-"

/** "Night (21:00 - 06:00)": the shift and its times as the server keeps them. */
internal fun SelfieRequest.shiftText(): String? {
    val name = shift?.shiftName?.trim()?.ifEmpty { null } ?: return null
    return "$name (${shift?.startTime.orEmpty()} - ${shift?.endTime.orEmpty()})"
}

@Composable
internal fun SelfieSender.label(): String = when (this) {
    is SelfieSender.Person -> name
    SelfieSender.System -> stringResource(R.string.selfie_reminder_sent_by_system)
    SelfieSender.Nobody -> "-"
}

/** The state badge of a request. */
@Composable
internal fun SelfieStatusChip(status: SelfieRequestStatus) {
    val (label, tone) = when (status) {
        SelfieRequestStatus.SENT -> R.string.selfie_reminder_status_sent to StatusTone.IN_PROGRESS
        SelfieRequestStatus.RESPONDED -> R.string.selfie_reminder_status_responded to StatusTone.SUCCESS
        SelfieRequestStatus.WARNING -> R.string.selfie_reminder_status_warning to StatusTone.PENDING
        SelfieRequestStatus.REASON_SUBMITTED -> R.string.selfie_reminder_status_review to StatusTone.PENDING
        SelfieRequestStatus.RESOLVED -> R.string.selfie_reminder_status_resolved to StatusTone.SUCCESS
        SelfieRequestStatus.MISSED -> R.string.selfie_reminder_status_missed to StatusTone.DANGER
    }
    StatusChip(label = stringResource(label), tone = tone)
}

@Composable
internal fun ApprovalStep.label(): String = stringResource(
    when (this) {
        ApprovalStep.PENDING -> R.string.pending
        ApprovalStep.APPROVED -> R.string.approved
        ApprovalStep.REJECTED -> R.string.rejected
        ApprovalStep.ESCALATED -> R.string.escalated
    },
)

internal val ApprovalStep.tone: StatusTone
    get() = when (this) {
        ApprovalStep.PENDING -> StatusTone.PENDING
        ApprovalStep.APPROVED -> StatusTone.SUCCESS
        ApprovalStep.REJECTED -> StatusTone.DANGER
        ApprovalStep.ESCALATED -> StatusTone.INFO
    }

/** "Site Supervisor Approval  [Pending]". */
@Composable
internal fun StepLine(label: String, step: ApprovalStep) {
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
        Text(label, modifier = Modifier.weight(1f), style = MaterialTheme.typography.bodySmall)
        StatusChip(label = step.label(), tone = step.tone)
    }
}

@Composable
internal fun DayFinalOwnership.Badge() {
    val (label, tone) = when (this) {
        DayFinalOwnership.CURRENT -> R.string.approval_current_final_action to StatusTone.SUCCESS
        DayFinalOwnership.REPLACED -> R.string.approval_replaced_by_newer to StatusTone.NEUTRAL
        DayFinalOwnership.REVOKED -> R.string.approval_action_revoked to StatusTone.PENDING
    }
    StatusChip(label = stringResource(label), tone = tone)
}

@Composable
internal fun decisionLabel(decision: Int?): String = when (SelfieReviewDecision.of(decision)) {
    SelfieReviewDecision.APPROVED -> stringResource(R.string.approve)
    SelfieReviewDecision.REJECTED -> stringResource(R.string.reject)
    null -> "-"
}

@Composable
internal fun SelfieReviewAction?.label(): String = when (this) {
    SelfieReviewAction.ABSENT -> stringResource(R.string.selfie_reminder_action_absent)
    SelfieReviewAction.HALF_DAY -> stringResource(R.string.selfie_reminder_action_half_day)
    SelfieReviewAction.PENALTY -> stringResource(R.string.selfie_reminder_action_penalty)
    null -> "-"
}

@Composable
internal fun ApprovalActionLabel.text(): String = when (this) {
    ApprovalActionLabel.Pending -> stringResource(R.string.attendance_approval_pending)
    ApprovalActionLabel.Approved -> stringResource(R.string.attendance_approval_approved)
    ApprovalActionLabel.Rejected -> stringResource(R.string.attendance_approval_rejected)
    ApprovalActionLabel.Absent -> stringResource(R.string.attendance_approval_reject_full_day_absent)
    ApprovalActionLabel.HalfDay -> stringResource(R.string.attendance_approval_reject_half_day_leave)
    ApprovalActionLabel.SelfieHalfDay -> stringResource(R.string.selfie_reminder_action_half_day)
    ApprovalActionLabel.RejectedPenalty -> stringResource(R.string.attendance_approval_action_rejected_penalty)
    is ApprovalActionLabel.RejectedPenaltyAmount -> stringResource(R.string.attendance_approval_action_rejected_penalty_amount, amount)
    ApprovalActionLabel.PartiallyApproved -> stringResource(R.string.attendance_approval_action_partially_approved)
    ApprovalActionLabel.PendingEarlyCheckOut -> stringResource(R.string.attendance_approval_action_pending_early_checkout)
    ApprovalActionLabel.PendingLateCheckIn -> stringResource(R.string.attendance_approval_action_pending_late_checkin)
    ApprovalActionLabel.Revoked -> stringResource(R.string.approval_action_revoked)
    ApprovalActionLabel.Unknown -> stringResource(R.string.attendance_approval_action_unknown)
    ApprovalActionLabel.None -> "—"
    is ApprovalActionLabel.Text -> text
}

/** "Omar (Company)": who took an earlier decision, with the side they took it for. */
@Composable
internal fun actorText(name: String?, userType: Int?): String {
    val display = name?.trim()?.ifEmpty { null } ?: return "—"
    val role = when (userType) {
        AccountType.COMPANY.value -> stringResource(R.string.company_label)
        AccountType.SITE_SUPERVISOR.value -> stringResource(R.string.site_supervisor)
        AccountType.ADMIN.value, AccountType.SUB_ADMIN.value -> stringResource(R.string.admin)
        else -> null
    }
    return if (role == null) display else "$display ($role)"
}

/** "Label: value" in one wrapping line. */
@Composable
internal fun LabelledLine(label: String, value: String, modifier: Modifier = Modifier) {
    Text(
        text = "$label: $value",
        modifier = modifier,
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurface,
    )
}

/** The selfie as a small picture that opens full screen. */
@Composable
internal fun SelfieThumbnail(url: String, size: Int = 48) {
    var viewing by rememberSaveable { mutableStateOf(false) }
    val description = stringResource(R.string.selfie_reminder_uploaded_selfie)
    AsyncImage(
        model = url,
        contentDescription = description,
        modifier = Modifier
            .size(size.dp)
            .clip(MaterialTheme.shapes.small)
            .clickable(role = Role.Image, onClickLabel = description) { viewing = true },
        contentScale = ContentScale.Crop,
    )
    if (viewing) PhotoViewerDialog(model = url, description = description, onDismiss = { viewing = false })
}

/** The guard's reason and the site supervisor's notes already given, above a review. */
@Composable
private fun SubmittedReasons(row: SelfieRequest) {
    row.guardReason?.trim()?.ifEmpty { null }?.let {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            Text(stringResource(R.string.selfie_reminder_guard_reason), style = MaterialTheme.typography.bodySmall)
            Text(it, style = MaterialTheme.typography.bodyMedium)
        }
    }
    row.siteReviewNotes?.trim()?.ifEmpty { null }?.let {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            Text(stringResource(R.string.selfie_reminder_site_review_reason), style = MaterialTheme.typography.bodySmall)
            Text(it, style = MaterialTheme.typography.bodyMedium)
        }
    }
}

/** Lets only digits and points be typed into an amount. */
private object AmountInput : InputTransformation {
    override fun TextFieldBuffer.transformInput() {
        if (!SelfieReviewRules.acceptsAmountInput(asCharSequence().toString())) revertAllChanges()
    }
}

private enum class ReviewPage { FORM, OPTIONS }

/** The approve or the reject sheet of a missed request. */
@Composable
internal fun SelfieReviewSheet(dialog: SelfieReviewDialog, form: SelfieReviewForm, imageUrl: String?) {
    var page by rememberSaveable { mutableStateOf(ReviewPage.FORM) }
    val language = currentLocale.language
    val optionLabel: (PenaltyOption) -> String = { option ->
        val name = option.displayName(language).ifEmpty { "-" }
        option.amount?.let { "$name (${TaskPenaltyRules.formatAmount(it)})" } ?: name
    }
    MahamBottomSheet(onDismiss = form::dismiss, scrollsContent = false) {
        when (page) {
            ReviewPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                Text(stringResource(if (dialog.approve) R.string.approve else R.string.reject), style = MaterialTheme.typography.titleLarge)
                SubmittedReasons(dialog.row)
                imageUrl?.let {
                    Text(stringResource(R.string.selfie_reminder_uploaded_selfie), style = MaterialTheme.typography.bodySmall)
                    SelfieThumbnail(it, size = 56)
                }
                if (!dialog.approve) {
                    Text("${stringResource(R.string.selfie_reminder_review_action)} *", style = MaterialTheme.typography.labelLarge)
                    Column(modifier = Modifier.selectableGroup(), verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
                        SelfieReviewAction.entries.forEach { action ->
                            ActionCard(label = action.label(), selected = dialog.action == action, onClick = { form.chooseAction(action) })
                        }
                    }
                    ScopeNote()
                    if (dialog.action == SelfieReviewAction.PENALTY) {
                        if (dialog.loadingOptions) {
                            CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
                        } else {
                            PickerField(
                                label = stringResource(R.string.penalty_option),
                                value = dialog.option?.let(optionLabel) ?: stringResource(R.string.select_penalty_option),
                                onClick = { page = ReviewPage.OPTIONS },
                                onClear = null,
                            )
                        }
                        MahamTextField(
                            state = form.amount,
                            label = stringResource(R.string.penalty_option_amount),
                            inputTransformation = AmountInput,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        )
                    }
                }
                MahamTextField(
                    state = form.notes,
                    label = "${stringResource(if (dialog.approve) R.string.selfie_reminder_reason_label else R.string.notes)} *",
                    placeholder = stringResource(if (dialog.approve) R.string.selfie_reminder_approve_reason_placeholder else R.string.selfie_reminder_enter_reason),
                    error = form.notesProblem(dialog)?.let { problem ->
                        stringResource(
                            if (problem == SelfieReviewProblem.APPROVE_REASON) R.string.selfie_reminder_approve_reason_required else R.string.selfie_reminder_reject_reason_required,
                        )
                    },
                    lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 4),
                    readOnly = dialog.isWorking,
                )
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                    SecondaryButton(text = stringResource(R.string.cancel), onClick = form::dismiss, enabled = !dialog.isWorking, modifier = Modifier.weight(1f))
                    PrimaryButton(text = stringResource(R.string.submit), onClick = form::submit, loading = dialog.isWorking, modifier = Modifier.weight(1f))
                }
            }
            ReviewPage.OPTIONS -> OptionPage(
                title = stringResource(R.string.penalty_option),
                options = dialog.options,
                label = optionLabel,
                isSelected = { it.id == dialog.option?.id },
                emptyText = stringResource(R.string.no_data_found),
                searchable = true,
                onPick = {
                    form.chooseOption(it)
                    page = ReviewPage.FORM
                },
                onBack = { page = ReviewPage.FORM },
            )
        }
    }
}

/** One of the three things a rejection does to the guard's day. */
@Composable
private fun ActionCard(label: String, selected: Boolean, onClick: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 48.dp)
            .clip(MaterialTheme.shapes.medium)
            .border(BorderStroke(if (selected) 2.dp else 1.dp, if (selected) colors.primary else colors.outline), MaterialTheme.shapes.medium)
            .selectable(selected = selected, role = Role.RadioButton, onClick = onClick),
        color = if (selected) colors.primaryContainer.copy(alpha = 0.35f) else colors.surface,
    ) {
        Row(modifier = Modifier.padding(horizontal = Spacing.small, vertical = Spacing.xSmall), verticalAlignment = Alignment.CenterVertically) {
            RadioButton(selected = selected, onClick = null)
            Text(label, modifier = Modifier.padding(start = Spacing.small), style = MaterialTheme.typography.titleSmall)
        }
    }
}

/** What an action does to the other requests of the guard's shift that day. */
@Composable
private fun ScopeNote() {
    Surface(shape = MaterialTheme.shapes.small, color = MaterialTheme.colorScheme.surfaceContainer, modifier = Modifier.fillMaxWidth()) {
        Row(modifier = Modifier.padding(Spacing.small), horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Icon(
                painter = painterResource(R.drawable.ic_info),
                contentDescription = null,
                modifier = Modifier.size(16.dp),
                tint = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Text(
                stringResource(R.string.attendance_approval_action_scope_note),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

/** "Revoke Penalty": what the day becomes, and the reason. */
@Composable
internal fun SelfieRevokeDialogView(dialog: SelfieRevokeDialog, form: SelfieRevokeForm) {
    AlertDialog(
        onDismissRequest = form::dismiss,
        title = { Text(stringResource(R.string.revoke_penalty)) },
        text = {
            Column(modifier = Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                Text(stringResource(R.string.revoke_penalty_confirm))
                Text(
                    "${stringResource(if (dialog.choices.approveOnly) R.string.attendance_approve_only_question else R.string.attendance_followup_question)} *",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurface,
                )
                Column(modifier = Modifier.selectableGroup()) {
                    dialog.choices.choices.forEach { choice ->
                        val label = when (choice) {
                            RevokeAttendanceAction.APPROVE -> stringResource(R.string.approve_this_attendance)
                            RevokeAttendanceAction.KEEP_PREVIOUS -> dialog.choices.previousAction?.let {
                                stringResource(R.string.keep_previous_attendance_action_named, it.text())
                            } ?: stringResource(R.string.keep_previous_attendance_action)
                        }
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 48.dp)
                                .selectable(selected = dialog.chosen == choice, role = Role.RadioButton, onClick = { form.choose(choice) }),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            RadioButton(selected = dialog.chosen == choice, onClick = null)
                            Text(label, modifier = Modifier.padding(start = Spacing.small), style = MaterialTheme.typography.bodyMedium)
                        }
                    }
                }
                if (dialog.attendanceMissing) {
                    Text(stringResource(R.string.attendance_action_required), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
                }
                MahamTextField(
                    state = form.reason,
                    label = "${stringResource(R.string.revoke_reason)} *",
                    placeholder = stringResource(R.string.enter_revoke_reason),
                    error = dialog.reasonError?.let {
                        stringResource(if (it == RevokeReasonError.REQUIRED) R.string.revoke_reason_required else R.string.revoke_reason_invalid)
                    },
                    lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 2, maxHeightInLines = 4),
                    readOnly = dialog.isWorking,
                )
            }
        },
        confirmButton = {
            MahamTextButton(text = stringResource(R.string.revoke), onClick = form::confirm, loading = dialog.isWorking, destructive = true)
        },
        dismissButton = {
            MahamTextButton(text = stringResource(R.string.cancel), onClick = form::dismiss, enabled = !dialog.isWorking)
        },
        shape = MaterialTheme.shapes.large,
        containerColor = MaterialTheme.colorScheme.surfaceContainerLow,
    )
}

/** Centres a card in a list that is wider than the cards, as on a tablet. */
@Composable
internal fun CenteredContent(content: @Composable () -> Unit) {
    Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) { content() }
}
