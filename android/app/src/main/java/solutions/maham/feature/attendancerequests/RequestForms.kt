package solutions.maham.feature.attendancerequests

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import java.time.LocalTime
import java.time.format.DateTimeParseException
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.attendance.ApprovalRejectBody
import solutions.maham.core.attendance.ApprovalRequestBody
import solutions.maham.core.attendance.AttendanceRejectionAction
import solutions.maham.core.attendance.AttendanceRequestChanges
import solutions.maham.core.attendance.AttendanceRequestRules
import solutions.maham.core.attendance.ManualApproveBody
import solutions.maham.core.attendance.ManualAttendanceRules
import solutions.maham.core.attendance.ManualEntryAction
import solutions.maham.core.attendance.ManualRejectBody
import solutions.maham.core.attendance.RequestAmountProblem
import solutions.maham.core.attendance.RequestReasonProblem
import solutions.maham.core.model.ApprovalShiftContext
import solutions.maham.core.model.AttendanceApproval
import solutions.maham.core.model.ManualEntryRequest
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.repository.AttendanceApprovalRepository
import solutions.maham.core.selfie.RevokeAttendanceAction
import solutions.maham.core.selfie.RevokeChoices
import solutions.maham.core.session.RecentReasons
import solutions.maham.core.task.RevokeReasonError
import solutions.maham.core.task.TaskPenaltyRules
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/*
 * The answers to approval and manual entry requests. Each form holds its fields and its state;
 * the screen's ViewModel owns it and lends it its scope. Every answer that goes through is
 * recorded with [AttendanceRequestChanges], which reloads the lists and the attendance days
 * and asks for the pending counts again.
 */

/**
 * Approving or rejecting a late check-in or an early check-out. The request is loaded again
 * with the other actions of its shift, which are shown above the answer.
 *
 * @property approval the request as last loaded; the row it was opened from until then.
 * @property canAnswer it is the viewer's turn on the request as loaded.
 * @property options the active penalty options, loaded when "Penalty" is first chosen.
 * @property showsErrors "Approve" or "Reject" was pressed; problems show under the fields.
 * @property recentReasons the last reasons this person typed, offered as choices for a rejection.
 */
data class ApprovalDecision(
    val requestId: String,
    val approves: Boolean,
    val approval: AttendanceApproval? = null,
    val shiftContext: ApprovalShiftContext? = null,
    val isLoading: Boolean = true,
    val loadError: Throwable? = null,
    val canAnswer: Boolean = false,
    val action: AttendanceRejectionAction = AttendanceRejectionAction.FULL_DAY_ABSENT,
    val options: List<PenaltyOption> = emptyList(),
    val loadingOptions: Boolean = false,
    val option: PenaltyOption? = null,
    val showsErrors: Boolean = false,
    val isWorking: Boolean = false,
    val recentReasons: List<String> = emptyList(),
) {
    /** The answer also reaches the shift's other requests. */
    val showsScopeNote: Boolean
        get() = shiftContext?.existingActions?.isNotEmpty() == true

    /** A penalty's amount is typed once its option was chosen. */
    val isAmountEnabled: Boolean
        get() = option != null

    val showsPenalty: Boolean
        get() = !approves && action == AttendanceRejectionAction.PENALTY

    val optionMissing: Boolean
        get() = showsErrors && showsPenalty && option == null
}

class ApprovalDecisionForm(
    private val repository: AttendanceApprovalRepository,
    private val changes: AttendanceRequestChanges,
    private val messenger: AppMessenger,
    private val recent: RecentReasons,
    private val scope: CoroutineScope,
    /** Whether the viewer may answer the request as it was loaded. */
    private val canAnswer: (AttendanceApproval) -> Boolean,
    private val onDone: () -> Unit,
) {
    val reason = TextFieldState()

    val amount = TextFieldState()

    private val current = MutableStateFlow<ApprovalDecision?>(null)

    val decision: StateFlow<ApprovalDecision?> = current.asStateFlow()

    private var loadJob: Job? = null

    /** Opens the answer to [row], or to the request with [requestId] when there is no row. */
    fun open(requestId: String, approves: Boolean, row: AttendanceApproval? = null) {
        reason.clearText()
        amount.clearText()
        current.value = ApprovalDecision(requestId = requestId, approves = approves, approval = row)
        load()
        if (!approves) scope.launch { recent.all().let { reasons -> current.update { it?.copy(recentReasons = reasons) } } }
    }

    fun retry() {
        val decision = current.value ?: return
        if (decision.isLoading) return
        current.update { it?.copy(isLoading = true, loadError = null) }
        load()
    }

    private fun load() {
        val requestId = current.value?.requestId ?: return
        loadJob?.cancel()
        loadJob = scope.launch {
            try {
                val detail = repository.approvalDetail(requestId)
                current.update { decision ->
                    decision ?: return@update null
                    // The detail leaves out the person the list showed.
                    val fresh = detail.approval.copy(person = detail.approval.person ?: decision.approval?.person)
                    decision.copy(approval = fresh, shiftContext = detail.shiftContext, isLoading = false, canAnswer = canAnswer(fresh))
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                current.update { it?.copy(isLoading = false, loadError = failure) }
            }
        }
    }

    fun dismiss() {
        if (current.value?.isWorking == true) return
        loadJob?.cancel()
        current.value = null
    }

    fun reasonProblem(decision: ApprovalDecision): RequestReasonProblem? =
        if (decision.showsErrors && !decision.approves) AttendanceRequestRules.reasonProblem(reason.text.toString()) else null

    fun amountProblem(decision: ApprovalDecision): RequestAmountProblem? =
        if (decision.showsErrors && decision.showsPenalty) AttendanceRequestRules.amountProblem(amount.text.toString()) else null

    fun chooseAction(action: AttendanceRejectionAction) {
        current.update { it?.copy(action = action) }
        if (action == AttendanceRejectionAction.PENALTY) loadOptions()
    }

    private fun loadOptions() {
        val decision = current.value ?: return
        if (decision.options.isNotEmpty() || decision.loadingOptions) return
        current.update { it?.copy(loadingOptions = true) }
        scope.launch {
            try {
                val options = repository.activePenaltyOptions()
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
        val decision = current.value ?: return
        if (decision.isWorking || decision.isLoading || !decision.canAnswer) return
        val text = reason.text.toString()
        val body = if (decision.approves) {
            null
        } else {
            val complete = AttendanceRequestRules.reasonProblem(text) == null &&
                (!decision.showsPenalty || (decision.option != null && AttendanceRequestRules.amountProblem(amount.text.toString()) == null))
            if (!complete) {
                current.update { it?.copy(showsErrors = true) }
                return
            }
            ApprovalRejectBody.of(
                requestId = decision.requestId,
                action = decision.action,
                reason = text,
                penaltyOptionId = decision.option?.id,
                penaltyAmount = AttendanceRequestRules.parseAmount(amount.text.toString()),
            )
        }
        current.update { it?.copy(showsErrors = false, isWorking = true) }
        scope.launch {
            try {
                if (body == null) repository.approve(ApprovalRequestBody(decision.requestId)) else repository.reject(body)
                if (body != null) recent.remember(text)
                messenger.showSuccess(uiText(if (decision.approves) R.string.attendance_approval_approved_success else R.string.attendance_approval_rejected_success))
                current.value = null
                changes.record()
                onDone()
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
 * The revoke dialog of a request whose rejection or action decides the day.
 *
 * @property chosen what the attendance of the day becomes; required.
 * @property showsErrors "Revoke" was pressed with something missing.
 */
data class RequestRevokeDialog(
    val requestId: String,
    val choices: RevokeChoices,
    val chosen: RevokeAttendanceAction?,
    val showsErrors: Boolean = false,
    val reasonError: RevokeReasonError? = null,
    val isWorking: Boolean = false,
) {
    val attendanceMissing: Boolean
        get() = showsErrors && chosen == null
}

class RequestRevokeForm(
    private val changes: AttendanceRequestChanges,
    private val messenger: AppMessenger,
    private val scope: CoroutineScope,
    private val send: suspend (requestId: String, reason: String, action: RevokeAttendanceAction) -> Unit,
    private val onDone: () -> Unit,
) {
    val reason = TextFieldState()

    private val current = MutableStateFlow<RequestRevokeDialog?>(null)

    val dialog: StateFlow<RequestRevokeDialog?> = current.asStateFlow()

    fun open(requestId: String, choices: RevokeChoices) {
        reason.clearText()
        current.value = RequestRevokeDialog(requestId, choices, choices.preselected)
    }

    fun choose(action: RevokeAttendanceAction) = current.update { it?.copy(chosen = action) }

    fun dismiss() = current.update { if (it?.isWorking == true) it else null }

    fun confirm() {
        val dialog = current.value ?: return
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
                send(dialog.requestId, text.trim(), chosen)
                messenger.showSuccess(uiText(R.string.action_revoked_successfully))
                current.value = null
                changes.record()
                onDone()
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
 * "Approve Request" of a manual entry. A request to delete or edit a visit is only confirmed;
 * any other keeps or changes what the site asked for, with the times unless the day is an
 * absence, and the amount of a penalty.
 */
data class ManualApproveSheet(
    val request: ManualEntryRequest,
    val action: ManualEntryAction?,
    val checkIn: LocalTime?,
    val checkOut: LocalTime?,
    val showsErrors: Boolean = false,
    val isWorking: Boolean = false,
) {
    val isConfirmationOnly: Boolean
        get() = request.actionType == ManualEntryAction.DELETE_ATTENDANCE.value || request.actionType == ManualEntryAction.EDIT_ATTENDANCE.value

    val isDeleteRequest: Boolean
        get() = request.actionType == ManualEntryAction.DELETE_ATTENDANCE.value

    /** A request for times alone may stay one, or become one of the day's actions. */
    val actionChoices: List<ManualEntryAction?>
        get() = if (request.actionType == null) ManualAttendanceRules.ACTION_CHOICES else ManualEntryAction.DAY_ACTIONS

    val showsTimes: Boolean
        get() = !isConfirmationOnly && action != ManualEntryAction.ABSENT

    val showsPenalty: Boolean
        get() = !isConfirmationOnly && action == ManualEntryAction.PENALTY

    val timesMissing: Boolean
        get() = showsErrors && showsTimes && (checkIn == null || checkOut == null)
}

class ManualApproveForm(
    private val repository: AttendanceApprovalRepository,
    private val changes: AttendanceRequestChanges,
    private val messenger: AppMessenger,
    private val scope: CoroutineScope,
    private val onDone: () -> Unit,
) {
    val amount = TextFieldState()

    private val current = MutableStateFlow<ManualApproveSheet?>(null)

    val sheet: StateFlow<ManualApproveSheet?> = current.asStateFlow()

    /** Starts from what the site asked for. */
    fun open(request: ManualEntryRequest) {
        val requested = ManualEntryAction.of(request.actionType)?.takeIf { it in ManualEntryAction.DAY_ACTIONS }
        amount.setTextAndPlaceCursorAtEnd(request.penaltyAmount?.let(AttendanceRequestRules::formatAmount).orEmpty())
        current.value = ManualApproveSheet(request, requested, clockTime(request.checkInTime), clockTime(request.checkOutTime))
    }

    fun dismiss() = current.update { if (it?.isWorking == true) it else null }

    fun choose(action: ManualEntryAction?) = current.update { sheet ->
        if (sheet == null || action !in sheet.actionChoices) sheet else sheet.copy(action = action)
    }

    fun setCheckIn(time: LocalTime) = current.update { it?.copy(checkIn = time) }

    fun setCheckOut(time: LocalTime) = current.update { it?.copy(checkOut = time) }

    fun amountProblem(sheet: ManualApproveSheet): RequestAmountProblem? =
        if (sheet.showsErrors && sheet.showsPenalty) AttendanceRequestRules.amountProblem(amount.text.toString()) else null

    fun submit() {
        val sheet = current.value ?: return
        val id = sheet.request.id ?: return
        if (sheet.isWorking) return
        val body = if (sheet.isConfirmationOnly) {
            ManualApproveBody(requestId = id)
        } else {
            val amountText = amount.text.toString()
            val timesMissing = sheet.showsTimes && (sheet.checkIn == null || sheet.checkOut == null)
            if (timesMissing || (sheet.showsPenalty && AttendanceRequestRules.amountProblem(amountText) != null)) {
                current.update { it?.copy(showsErrors = true) }
                return
            }
            ManualApproveBody.of(
                requestId = id,
                action = sheet.action,
                checkIn = sheet.checkIn?.let(ManualAttendanceRules::timeText),
                checkOut = sheet.checkOut?.let(ManualAttendanceRules::timeText),
                penaltyAmount = AttendanceRequestRules.parseAmount(amountText),
            )
        }
        current.update { it?.copy(showsErrors = false, isWorking = true) }
        scope.launch {
            try {
                repository.approveManualEntry(body)
                messenger.showSuccess(uiText(R.string.attendance_approval_approved_success))
                current.value = null
                changes.record()
                onDone()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                current.update { it?.copy(isWorking = false) }
            }
        }
    }

    private fun clockTime(text: String?): LocalTime? = text?.trim()?.ifEmpty { null }?.let {
        try {
            LocalTime.parse(it)
        } catch (_: DateTimeParseException) {
            null
        }
    }
}

/**
 * "Rejection Reason" of a manual entry.
 *
 * @property recentReasons the last reasons this person typed, offered as choices.
 */
data class ManualRejectSheet(
    val request: ManualEntryRequest,
    val showsErrors: Boolean = false,
    val isWorking: Boolean = false,
    val recentReasons: List<String> = emptyList(),
)

class ManualRejectForm(
    private val repository: AttendanceApprovalRepository,
    private val changes: AttendanceRequestChanges,
    private val messenger: AppMessenger,
    private val recent: RecentReasons,
    private val scope: CoroutineScope,
    private val onDone: () -> Unit,
) {
    val reason = TextFieldState()

    private val current = MutableStateFlow<ManualRejectSheet?>(null)

    val sheet: StateFlow<ManualRejectSheet?> = current.asStateFlow()

    fun open(request: ManualEntryRequest) {
        reason.clearText()
        current.value = ManualRejectSheet(request)
        scope.launch { recent.all().let { reasons -> current.update { it?.copy(recentReasons = reasons) } } }
    }

    fun dismiss() = current.update { if (it?.isWorking == true) it else null }

    fun reasonProblem(sheet: ManualRejectSheet): RequestReasonProblem? =
        if (sheet.showsErrors) AttendanceRequestRules.reasonProblem(reason.text.toString()) else null

    fun submit() {
        val sheet = current.value ?: return
        val id = sheet.request.id ?: return
        if (sheet.isWorking) return
        val text = reason.text.toString()
        if (AttendanceRequestRules.reasonProblem(text) != null) {
            current.update { it?.copy(showsErrors = true) }
            return
        }
        current.update { it?.copy(showsErrors = false, isWorking = true) }
        scope.launch {
            try {
                repository.rejectManualEntry(ManualRejectBody(id, text.trim()))
                recent.remember(text)
                messenger.showSuccess(uiText(R.string.attendance_approval_rejected_success))
                current.value = null
                changes.record()
                onDone()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                current.update { it?.copy(isWorking = false) }
            }
        }
    }
}

/** The question before a site supervisor withdraws a request still pending. */
data class ManualCancelQuestion(val request: ManualEntryRequest, val isWorking: Boolean = false)

class ManualCancelForm(
    private val repository: AttendanceApprovalRepository,
    private val changes: AttendanceRequestChanges,
    private val messenger: AppMessenger,
    private val scope: CoroutineScope,
    private val onDone: () -> Unit,
) {
    private val current = MutableStateFlow<ManualCancelQuestion?>(null)

    val question: StateFlow<ManualCancelQuestion?> = current.asStateFlow()

    fun ask(request: ManualEntryRequest) {
        current.value = ManualCancelQuestion(request)
    }

    fun dismiss() = current.update { if (it?.isWorking == true) it else null }

    fun confirm() {
        val question = current.value ?: return
        val id = question.request.id ?: return
        if (question.isWorking) return
        current.update { it?.copy(isWorking = true) }
        scope.launch {
            try {
                repository.cancelManualEntry(id)
                messenger.showSuccess(uiText(R.string.manual_entry_cancelled_success))
                current.value = null
                changes.record()
                onDone()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                current.update { it?.copy(isWorking = false) }
            }
        }
    }
}
