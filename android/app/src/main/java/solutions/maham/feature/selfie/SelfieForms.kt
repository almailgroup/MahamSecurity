package solutions.maham.feature.selfie

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.model.CheckedInGuard
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.model.SelfieRequest
import solutions.maham.core.model.SiteOption
import solutions.maham.core.repository.LookupRepository
import solutions.maham.core.repository.SelfieReminderRepository
import solutions.maham.core.repository.TaskRepository
import solutions.maham.core.selfie.RevokeAttendanceAction
import solutions.maham.core.selfie.SelfieReminderRecords
import solutions.maham.core.selfie.SelfieReviewAction
import solutions.maham.core.selfie.SelfieReviewBody
import solutions.maham.core.selfie.SelfieReviewProblem
import solutions.maham.core.selfie.SelfieReviewRules
import solutions.maham.core.selfie.RevokeChoices
import solutions.maham.core.selfie.SelfieSendBody
import solutions.maham.core.selfie.SelfieSendTarget
import solutions.maham.core.session.RecentReasons
import solutions.maham.core.task.RevokeReasonError
import solutions.maham.core.task.TaskPenaltyRules
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

/*
 * The dialogs and the sheet of the selfie requests: approve, reject, revoke and send. Each holds
 * its fields and its state, and the screen's ViewModel owns it and lends it its scope.
 */

/**
 * The revoke dialog of a rejection that decides the guard's day.
 *
 * @property chosen what the attendance of the day becomes; required.
 * @property showsErrors "Revoke" was pressed with something missing.
 */
data class SelfieRevokeDialog(
    val row: SelfieRequest,
    val choices: RevokeChoices,
    val chosen: RevokeAttendanceAction?,
    val showsErrors: Boolean = false,
    val reasonError: RevokeReasonError? = null,
    val isWorking: Boolean = false,
) {
    val attendanceMissing: Boolean
        get() = showsErrors && chosen == null
}

class SelfieRevokeForm(
    private val repository: SelfieReminderRepository,
    private val records: SelfieReminderRecords,
    private val messenger: AppMessenger,
    private val scope: CoroutineScope,
    private val onRevoked: () -> Unit,
) {
    val reason = TextFieldState()

    private val current = MutableStateFlow<SelfieRevokeDialog?>(null)

    val dialog: StateFlow<SelfieRevokeDialog?> = current.asStateFlow()

    fun open(row: SelfieRequest) {
        reason.clearText()
        val choices = RevokeChoices.of(row)
        current.value = SelfieRevokeDialog(row, choices, choices.preselected)
    }

    fun choose(action: RevokeAttendanceAction) = current.update { it?.copy(chosen = action) }

    fun dismiss() = current.update { if (it?.isWorking == true) it else null }

    fun confirm() {
        val dialog = current.value ?: return
        val id = dialog.row.id ?: return
        if (dialog.isWorking) return
        val text = reason.text.toString()
        val reasonError = TaskPenaltyRules.revokeReasonError(text)
        val chosen = dialog.chosen
        if (reasonError != null || chosen == null) {
            current.update { it?.copy(showsErrors = true, reasonError = reasonError) }
            return
        }
        current.update { it?.copy(showsErrors = false, reasonError = null, isWorking = true) }
        scope.launch {
            try {
                repository.revoke(id, text.trim(), chosen)
                messenger.showSuccess(uiText(R.string.action_revoked_successfully))
                current.value = null
                records.markChanged()
                onRevoked()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                current.update { it?.copy(isWorking = false) }
            }
        }
    }
}

/**
 * The approve or the reject dialog of a missed request.
 *
 * @property options the active penalty options, loaded when "Penalty" is first chosen.
 * @property showsErrors "Submit" was pressed; the reason's problem shows under the field.
 * @property recentReasons the last reasons this person typed, offered as choices for a rejection.
 */
data class SelfieReviewDialog(
    val row: SelfieRequest,
    val approve: Boolean,
    val action: SelfieReviewAction = SelfieReviewAction.ABSENT,
    val options: List<PenaltyOption> = emptyList(),
    val loadingOptions: Boolean = false,
    val option: PenaltyOption? = null,
    val showsErrors: Boolean = false,
    val isWorking: Boolean = false,
    val recentReasons: List<String> = emptyList(),
)

class SelfieReviewForm(
    private val repository: SelfieReminderRepository,
    private val penalties: TaskRepository,
    private val records: SelfieReminderRecords,
    private val messenger: AppMessenger,
    private val recent: RecentReasons,
    private val scope: CoroutineScope,
    private val onReviewed: () -> Unit,
) {
    /** The reason of an approval, the notes of a rejection. */
    val notes = TextFieldState()

    val amount = TextFieldState()

    private val current = MutableStateFlow<SelfieReviewDialog?>(null)

    val dialog: StateFlow<SelfieReviewDialog?> = current.asStateFlow()

    fun openApprove(row: SelfieRequest) = open(SelfieReviewDialog(row, approve = true))

    fun openReject(row: SelfieRequest) {
        open(SelfieReviewDialog(row, approve = false))
        scope.launch { recent.all().let { reasons -> current.update { it?.copy(recentReasons = reasons) } } }
    }

    private fun open(dialog: SelfieReviewDialog) {
        notes.clearText()
        amount.clearText()
        current.value = dialog
    }

    fun dismiss() = current.update { if (it?.isWorking == true) it else null }

    /** The reason as the field shows its problem once "Submit" was pressed. */
    fun notesProblem(dialog: SelfieReviewDialog): SelfieReviewProblem? {
        if (!dialog.showsErrors) return null
        val text = notes.text.toString()
        return if (dialog.approve) {
            SelfieReviewRules.approveProblem(text)
        } else {
            SelfieReviewProblem.REJECT_REASON.takeIf { text.trim().length < SelfieReviewRules.MIN_NOTES }
        }
    }

    fun chooseAction(action: SelfieReviewAction) {
        current.update { it?.copy(action = action) }
        if (action == SelfieReviewAction.PENALTY) loadOptions()
    }

    private fun loadOptions() {
        val dialog = current.value ?: return
        if (dialog.options.isNotEmpty() || dialog.loadingOptions) return
        current.update { it?.copy(loadingOptions = true) }
        scope.launch {
            try {
                val options = penalties.activePenaltyOptions()
                current.update { it?.copy(options = options) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                current.update { it?.copy(loadingOptions = false) }
            }
        }
    }

    /** Picks an option; its preset amount, when above zero, fills the amount. */
    fun chooseOption(option: PenaltyOption) {
        current.update { it?.copy(option = option) }
        option.amount?.takeIf { it > 0 }?.let { amount.setTextAndPlaceCursorAtEnd(TaskPenaltyRules.formatAmount(it)) }
    }

    fun submit() {
        val dialog = current.value ?: return
        val id = dialog.row.id ?: return
        if (dialog.isWorking) return
        val text = notes.text.toString()
        val problem = if (dialog.approve) {
            SelfieReviewRules.approveProblem(text)
        } else {
            SelfieReviewRules.rejectProblem(text, dialog.action, dialog.option?.id, amount.text.toString())
        }
        when (problem) {
            SelfieReviewProblem.APPROVE_REASON, SelfieReviewProblem.REJECT_REASON -> {
                current.update { it?.copy(showsErrors = true) }
                return
            }
            SelfieReviewProblem.PENALTY_OPTION -> {
                messenger.show(uiText(R.string.selfie_reminder_penalty_option_required), MessageKind.ERROR)
                return
            }
            SelfieReviewProblem.PENALTY_AMOUNT -> {
                messenger.show(uiText(R.string.selfie_reminder_penalty_amount_required), MessageKind.ERROR)
                return
            }
            null -> Unit
        }
        val body = if (dialog.approve) {
            SelfieReviewBody.approve(text)
        } else {
            SelfieReviewBody.reject(text, dialog.action, dialog.option?.id, SelfieReviewRules.parseAmount(amount.text.toString()))
        }
        current.update { it?.copy(isWorking = true) }
        scope.launch {
            try {
                repository.review(id, body)
                if (!dialog.approve) recent.remember(text)
                messenger.showSuccess(uiText(R.string.selfie_reminder_reviewed_successfully))
                current.value = null
                records.markChanged()
                onReviewed()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                current.update { it?.copy(isWorking = false) }
            }
        }
    }
}

/**
 * The sheet that sends a reminder now.
 *
 * @property guards the employees checked in right now, for one employee or a group of them.
 * @property sites the sites, for one or several.
 * @property targetId the one employee or the one site picked.
 */
data class SelfieSendSheet(
    val target: SelfieSendTarget = SelfieSendTarget.GUARD,
    val guards: List<CheckedInGuard> = emptyList(),
    val sites: List<SiteOption> = emptyList(),
    val loading: Boolean = false,
    val targetId: String? = null,
    val guardIds: Set<String> = emptySet(),
    val siteIds: Set<String> = emptySet(),
    val isSending: Boolean = false,
) {
    val picksEmployees: Boolean
        get() = target == SelfieSendTarget.GUARD || target == SelfieSendTarget.GUARD_GROUP
}

class SelfieSendForm(
    private val repository: SelfieReminderRepository,
    private val lookups: LookupRepository,
    private val messenger: AppMessenger,
    private val scope: CoroutineScope,
    private val onSent: () -> Unit,
) {
    private val current = MutableStateFlow<SelfieSendSheet?>(null)

    val sheet: StateFlow<SelfieSendSheet?> = current.asStateFlow()

    private var loadJob: Job? = null

    fun open() {
        current.value = SelfieSendSheet()
        loadOptions()
    }

    fun dismiss() = current.update { if (it?.isSending == true) it else null }

    /** Another kind of target: what was picked is dropped and its choices are loaded. */
    fun chooseTarget(target: SelfieSendTarget) {
        val sheet = current.value ?: return
        if (sheet.target == target) return
        current.value = sheet.copy(target = target, targetId = null, guardIds = emptySet(), siteIds = emptySet())
        loadOptions()
    }

    private fun loadOptions() {
        val employees = current.value?.picksEmployees ?: return
        current.update { it?.copy(loading = true) }
        loadJob?.cancel()
        loadJob = scope.launch {
            try {
                if (employees) {
                    val guards = repository.checkedInGuards()
                    current.update { it?.copy(guards = guards) }
                } else {
                    val sites = lookups.sites()
                    current.update { it?.copy(sites = sites) }
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                current.update { it?.copy(loading = false) }
            }
        }
    }

    fun pick(id: String) = current.update { it?.copy(targetId = id) }

    fun toggle(id: String) = current.update { sheet ->
        sheet ?: return@update null
        when (sheet.target) {
            SelfieSendTarget.GUARD_GROUP -> sheet.copy(guardIds = sheet.guardIds.toggled(id))
            SelfieSendTarget.SITES -> sheet.copy(siteIds = sheet.siteIds.toggled(id))
            else -> sheet
        }
    }

    private fun Set<String>.toggled(id: String): Set<String> = if (id in this) this - id else this + id

    fun send() {
        val sheet = current.value ?: return
        if (sheet.isSending) return
        val body = SelfieSendBody.of(sheet.target, sheet.targetId, sheet.guardIds, sheet.siteIds)
        if (body == null) {
            messenger.show(uiText(R.string.selfie_reminder_select_target), MessageKind.ERROR)
            return
        }
        current.update { it?.copy(isSending = true) }
        scope.launch {
            try {
                repository.send(body)
                messenger.showSuccess(uiText(R.string.selfie_reminder_sent_successfully))
                current.value = null
                onSent()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                current.update { it?.copy(isSending = false) }
            }
        }
    }
}
