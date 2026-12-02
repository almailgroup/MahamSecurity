package solutions.maham.feature.penalties

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.TextFieldBuffer
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.model.Penalty
import solutions.maham.core.penalty.ApproveAmountError
import solutions.maham.core.penalty.PenaltyReviewBody
import solutions.maham.core.penalty.PenaltyReviewRules
import solutions.maham.core.penalty.PenaltyRevokeBody
import solutions.maham.core.repository.PenaltyRepository
import solutions.maham.core.selfie.ApprovalActionLabel
import solutions.maham.core.selfie.RevokeAttendanceAction
import solutions.maham.core.selfie.RevokeChoices
import solutions.maham.core.task.RevokeReasonError
import solutions.maham.core.task.TaskPenaltyRules
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Spacing

/*
 * The decisions on a penalty that the list and the details share, and the revoke dialog that
 * the penalties, the task penalties and the selfie requests share.
 */

/** The name of an earlier attendance decision, as the approval screens word it. */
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

/**
 * "Revoke Penalty": the reason, which must hold a Latin letter as the server requires, and,
 * when the penalty decides the attendance of its day, what the day becomes.
 *
 * @param choices null when the attendance of the day is not touched.
 * @param attendanceMissing a choice was required and none was made.
 */
@Composable
internal fun RevokePenaltyDialog(
    reason: TextFieldState,
    reasonError: RevokeReasonError?,
    choices: RevokeChoices?,
    chosen: RevokeAttendanceAction?,
    attendanceMissing: Boolean,
    isWorking: Boolean,
    onChoose: (RevokeAttendanceAction) -> Unit,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = { if (!isWorking) onDismiss() },
        title = { Text(stringResource(R.string.revoke_penalty)) },
        text = {
            Column(modifier = Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                Text(stringResource(R.string.revoke_penalty_confirm))
                if (choices != null) {
                    Text(
                        "${stringResource(if (choices.approveOnly) R.string.attendance_approve_only_question else R.string.attendance_followup_question)} *",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurface,
                    )
                    Column(modifier = Modifier.selectableGroup()) {
                        choices.choices.forEach { choice ->
                            val label = when (choice) {
                                RevokeAttendanceAction.APPROVE -> stringResource(R.string.approve_this_attendance)
                                RevokeAttendanceAction.KEEP_PREVIOUS -> choices.previousAction?.let {
                                    stringResource(R.string.keep_previous_attendance_action_named, it.text())
                                } ?: stringResource(R.string.keep_previous_attendance_action)
                            }
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 48.dp)
                                    .selectable(selected = chosen == choice, role = Role.RadioButton, onClick = { onChoose(choice) }),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                RadioButton(selected = chosen == choice, onClick = null)
                                Text(label, modifier = Modifier.padding(start = Spacing.small), style = MaterialTheme.typography.bodyMedium)
                            }
                        }
                    }
                    if (attendanceMissing) {
                        Text(stringResource(R.string.attendance_action_required), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
                    }
                }
                MahamTextField(
                    state = reason,
                    label = "${stringResource(R.string.revoke_reason)} *",
                    placeholder = stringResource(R.string.enter_revoke_reason),
                    error = reasonError?.let {
                        stringResource(if (it == RevokeReasonError.REQUIRED) R.string.revoke_reason_required else R.string.revoke_reason_invalid)
                    },
                    lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 2, maxHeightInLines = 4),
                    readOnly = isWorking,
                )
            }
        },
        confirmButton = {
            MahamTextButton(text = stringResource(R.string.revoke), onClick = onConfirm, loading = isWorking, destructive = true)
        },
        dismissButton = {
            MahamTextButton(text = stringResource(R.string.cancel), onClick = onDismiss, enabled = !isWorking)
        },
        shape = MaterialTheme.shapes.large,
        containerColor = MaterialTheme.colorScheme.surfaceContainerLow,
    )
}

/** Which decision a [PenaltyReviewDialog] takes. */
enum class PenaltyDecision { APPROVE, REJECT, REVOKE }

/**
 * An open approve, reject or revoke dialog.
 *
 * @property amountError why the approved amount is refused, once "Yes" was pressed.
 * @property reasonMissing the reject reason is empty, once "Yes" was pressed.
 * @property choices the attendance choices of a revoke; null when the penalty does not decide
 *   its day.
 * @property showsErrors "Revoke" was pressed with something missing.
 */
data class PenaltyReviewDialog(
    val penalty: Penalty,
    val decision: PenaltyDecision,
    val amountError: ApproveAmountError? = null,
    val reasonMissing: Boolean = false,
    val choices: RevokeChoices? = null,
    val chosen: RevokeAttendanceAction? = null,
    val showsErrors: Boolean = false,
    val revokeReasonError: RevokeReasonError? = null,
    val isWorking: Boolean = false,
) {
    val attendanceMissing: Boolean
        get() = showsErrors && choices != null && chosen == null
}

/** Lets only what an amount takes be typed: digits, one point, two decimals. */
internal object PenaltyAmountInput : InputTransformation {
    override fun TextFieldBuffer.transformInput() {
        if (!TaskPenaltyRules.acceptsAmountInput(asCharSequence().toString())) revertAllChanges()
    }
}

/**
 * The approve, reject and revoke dialogs of a penalty. After a decision the penalty is read
 * again and handed to [onDecided], which shows it in place of the old one.
 */
class PenaltyReviewForm(
    private val repository: PenaltyRepository,
    private val messenger: AppMessenger,
    private val scope: CoroutineScope,
    private val onDecided: suspend (Penalty) -> Unit,
) {
    /** The approved amount. */
    val amount = TextFieldState()

    /** The reject reason, or the revoke reason. */
    val reason = TextFieldState()

    private val current = MutableStateFlow<PenaltyReviewDialog?>(null)

    val dialog: StateFlow<PenaltyReviewDialog?> = current.asStateFlow()

    fun open(penalty: Penalty, decision: PenaltyDecision) {
        reason.clearText()
        amount.setTextAndPlaceCursorAtEnd(if (decision == PenaltyDecision.APPROVE) PenaltyReviewRules.initialAmount(penalty) else "")
        val choices = if (decision == PenaltyDecision.REVOKE && penalty.isDayFinalAttendanceAction == true) {
            RevokeChoices.of(
                hasPreviousAction = penalty.hasPreviousDayFinalAction,
                previousRejectionActionType = penalty.previousDayFinalRejectionActionType,
                previousPenaltyAmount = penalty.previousDayFinalPenaltyAmount,
                previousActionLabel = penalty.previousDayFinalActionLabel,
            )
        } else {
            null
        }
        current.value = PenaltyReviewDialog(penalty = penalty, decision = decision, choices = choices, chosen = choices?.preselected)
    }

    fun choose(action: RevokeAttendanceAction) = current.update { it?.copy(chosen = action) }

    fun dismiss() = current.update { if (it?.isWorking == true) it else null }

    fun confirm() {
        val dialog = current.value ?: return
        val id = dialog.penalty.id ?: return
        if (dialog.isWorking) return
        val send: suspend () -> Unit = when (dialog.decision) {
            PenaltyDecision.APPROVE -> {
                val text = amount.text.toString()
                val error = PenaltyReviewRules.approveError(text)
                if (error != null) {
                    current.update { it?.copy(amountError = error) }
                    return
                }
                val value = text.trim().toDouble()
                suspend { repository.review(id, PenaltyReviewBody.approve(value)) }
            }
            PenaltyDecision.REJECT -> {
                val text = reason.text.toString()
                if (PenaltyReviewRules.rejectReasonMissing(text)) {
                    current.update { it?.copy(reasonMissing = true) }
                    return
                }
                suspend { repository.review(id, PenaltyReviewBody.reject(text)) }
            }
            PenaltyDecision.REVOKE -> {
                val text = reason.text.toString()
                val error = TaskPenaltyRules.revokeReasonError(text)
                if (error != null || (dialog.choices != null && dialog.chosen == null)) {
                    current.update { it?.copy(showsErrors = true, revokeReasonError = error) }
                    return
                }
                val body = PenaltyRevokeBody(revokeReason = text.trim(), attendanceAction = dialog.chosen?.value?.takeIf { dialog.choices != null })
                suspend { repository.revoke(id, body) }
            }
        }
        current.update { it?.copy(isWorking = true, amountError = null, reasonMissing = false, revokeReasonError = null) }
        scope.launch {
            try {
                send()
                val updated = repository.penalty(id)
                current.value = null
                messenger.showSuccess(uiText(dialog.decision.successText))
                onDecided(updated)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                current.update { it?.copy(isWorking = false) }
            }
        }
    }

    private val PenaltyDecision.successText: Int
        get() = when (this) {
            PenaltyDecision.APPROVE -> R.string.penalty_approved_successfully
            PenaltyDecision.REJECT -> R.string.penalty_rejected_successfully
            PenaltyDecision.REVOKE -> R.string.penalty_revoked_successfully
        }
}

/** The open dialog of a [PenaltyReviewForm]. */
@Composable
internal fun PenaltyReviewDialogView(dialog: PenaltyReviewDialog, form: PenaltyReviewForm) {
    when (dialog.decision) {
        PenaltyDecision.REVOKE -> RevokePenaltyDialog(
            reason = form.reason,
            reasonError = dialog.revokeReasonError,
            choices = dialog.choices,
            chosen = dialog.chosen,
            attendanceMissing = dialog.attendanceMissing,
            isWorking = dialog.isWorking,
            onChoose = form::choose,
            onConfirm = form::confirm,
            onDismiss = form::dismiss,
        )
        PenaltyDecision.APPROVE, PenaltyDecision.REJECT -> {
            val approve = dialog.decision == PenaltyDecision.APPROVE
            AlertDialog(
                onDismissRequest = { if (!dialog.isWorking) form.dismiss() },
                title = { Text(stringResource(if (approve) R.string.approve else R.string.reject)) },
                text = {
                    Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
                        if (approve) {
                            MahamTextField(
                                state = form.amount,
                                label = stringResource(R.string.penalty_company_approved_amount),
                                error = dialog.amountError?.let { approveErrorText(it) },
                                inputTransformation = PenaltyAmountInput,
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                readOnly = dialog.isWorking,
                            )
                        } else {
                            MahamTextField(
                                state = form.reason,
                                label = stringResource(R.string.reject_reason),
                                placeholder = stringResource(R.string.enter_reject_reason),
                                error = stringResource(R.string.rejection_reason_empty_error).takeIf { dialog.reasonMissing },
                                lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 2, maxHeightInLines = 4),
                                readOnly = dialog.isWorking,
                            )
                        }
                    }
                },
                confirmButton = {
                    MahamTextButton(text = stringResource(R.string.yes_label), onClick = form::confirm, loading = dialog.isWorking, destructive = !approve)
                },
                dismissButton = {
                    MahamTextButton(text = stringResource(R.string.cancel), onClick = form::dismiss, enabled = !dialog.isWorking)
                },
                shape = MaterialTheme.shapes.large,
                containerColor = MaterialTheme.colorScheme.surfaceContainerLow,
            )
        }
    }
}

@Composable
private fun approveErrorText(error: ApproveAmountError): String = when (error) {
    ApproveAmountError.REQUIRED -> stringResource(R.string.required)
    ApproveAmountError.INVALID -> stringResource(R.string.penalty_enter_valid_amount)
    ApproveAmountError.OUT_OF_RANGE -> stringResource(R.string.task_penalty_amount_range)
}
