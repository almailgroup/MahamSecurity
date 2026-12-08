package solutions.maham.feature.leavepolicies

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.LocalDate
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.leavepolicy.CompanyLeavePolicyDraft
import solutions.maham.core.leavepolicy.CompanyLeaveType
import solutions.maham.core.leavepolicy.LeavePolicyAudience
import solutions.maham.core.leavepolicy.LeavePolicyChanges
import solutions.maham.core.leavepolicy.LeavePolicyRules
import solutions.maham.core.leavepolicy.LeaveYearType
import solutions.maham.core.repository.CompanyLeavePolicyRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

/** A part of the policy form that has to be filled in before it can be added. */
enum class LeavePolicyFormField { NAME, AUDIENCE, YEAR_TYPE, START_DAY, LEAVE_TYPES }

sealed interface LeavePolicyFormEvent {
    data object Saved : LeavePolicyFormEvent
}

/**
 * @property startDay the financial year's first day; [endDay] its last, worked out from it.
 * @property suggestedStartDay the day the date picker shows first: today on the company's clock.
 * @property editor the leave type form while it is open.
 * @property removing the type the user asked to take off, waiting for the answer.
 * @property missingFields what is still empty, once a tap on the unfinished form asked for it.
 */
data class LeavePolicyFormUiState(
    val canOpen: Boolean = false,
    val audience: LeavePolicyAudience? = null,
    val yearType: LeaveYearType? = null,
    val startDay: LocalDate? = null,
    val endDay: LocalDate? = null,
    val suggestedStartDay: LocalDate = LeavePolicyRules.FIRST_START_DAY,
    val isPickingStart: Boolean = false,
    val leaveTypes: List<CompanyLeaveType> = emptyList(),
    val editor: LeaveTypeEditor? = null,
    val removing: CompanyLeaveType? = null,
    val missingFields: Set<LeavePolicyFormField> = emptySet(),
    val isSaving: Boolean = false,
    val canSave: Boolean = false,
) {
    val asksStartDay: Boolean
        get() = yearType == LeaveYearType.FINANCIAL
}

/**
 * "Add Leave Policy" (Flutter `AddLeavePolicyView`): a policy's name, who it is for, its leave
 * year and, for a financial year, the year's first day, and its leave types. A policy cannot be
 * changed once created, so the screen says so above the form.
 */
@HiltViewModel
class LeavePolicyFormViewModel @Inject constructor(
    private val repository: CompanyLeavePolicyRepository,
    private val changes: LeavePolicyChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
    private val time: TimeSource,
) : ViewModel() {

    val name = TextFieldState()

    private val local = MutableStateFlow(Local())

    private val eventChannel = Channel<LeavePolicyFormEvent>(Channel.BUFFERED)

    val events: Flow<LeavePolicyFormEvent> = eventChannel.receiveAsFlow()

    // The name is checked as it will be sent: " Staff" and "Staff" would otherwise be two policies.
    private val trimmedName = snapshotFlow { name.text.toString().trim() }

    val state: StateFlow<LeavePolicyFormUiState> = combine(sessionManager.state, local, trimmedName, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value, ""))

    private fun describe(session: SessionState, local: Local, trimmedName: String): LeavePolicyFormUiState {
        val canOpen = Access.of(session).allows(LeavePolicyRules.MANAGE)
        val today = time.now().dayAt(CompanyTime.zoneOf(session.user))
        val missing = buildSet {
            if (trimmedName.isEmpty()) add(LeavePolicyFormField.NAME)
            if (local.audience == null) add(LeavePolicyFormField.AUDIENCE)
            if (local.yearType == null) add(LeavePolicyFormField.YEAR_TYPE)
            if (local.yearType == LeaveYearType.FINANCIAL && local.startDay == null) add(LeavePolicyFormField.START_DAY)
            if (local.leaveTypes.isEmpty()) add(LeavePolicyFormField.LEAVE_TYPES)
        }
        val complete = missing.isEmpty()
        return LeavePolicyFormUiState(
            canOpen = canOpen,
            audience = local.audience,
            yearType = local.yearType,
            startDay = local.startDay,
            endDay = local.startDay?.let(LeavePolicyRules::endDay),
            suggestedStartDay = today.coerceIn(LeavePolicyRules.FIRST_START_DAY, LeavePolicyRules.LAST_START_DAY),
            isPickingStart = local.isPickingStart,
            leaveTypes = local.leaveTypes,
            editor = local.editor,
            removing = local.removing,
            missingFields = if (local.showsAllErrors) missing else emptySet(),
            isSaving = local.isSaving,
            canSave = canOpen && !local.isSaving && complete,
        )
    }

    fun chooseAudience(audience: LeavePolicyAudience) = local.update { it.copy(audience = audience) }

    /** A year other than a financial one has no first day. */
    fun chooseYearType(yearType: LeaveYearType) = local.update {
        it.copy(yearType = yearType, startDay = if (yearType == LeaveYearType.FINANCIAL) it.startDay else null)
    }

    fun openStartPicker() = local.update { it.copy(isPickingStart = it.yearType == LeaveYearType.FINANCIAL) }

    fun dismissStartPicker() = local.update { it.copy(isPickingStart = false) }

    fun chooseStartDay(day: LocalDate?) = local.update { it.copy(startDay = day, isPickingStart = false) }

    // Leave types

    fun openAddType() {
        if (state.value.canOpen) local.update { it.copy(editor = LeaveTypeEditor()) }
    }

    fun dismissEditor() = local.update { it.copy(editor = null) }

    /** Keeps the finished type on the form; the editor stays open with its messages while something is missing. */
    fun submitType() {
        val editor = local.value.editor ?: return
        val type = editor.submit() ?: return
        local.update { it.copy(editor = null, leaveTypes = it.leaveTypes + type) }
    }

    fun askRemoveType(type: CompanyLeaveType) = local.update { it.copy(removing = type) }

    fun dismissRemoveType() = local.update { it.copy(removing = null) }

    fun confirmRemoveType() = local.update { now ->
        val removing = now.removing ?: return@update now
        now.copy(removing = null, leaveTypes = now.leaveTypes.filter { it.id != removing.id })
    }

    // Saving

    /** A tap on the button of an unfinished form: everything still empty says so, and nothing is sent. */
    fun showAllErrors() = local.update { it.copy(showsAllErrors = true) }

    /** Checks that the company has no policy of this year for the audience yet, then adds the policy. */
    fun save() {
        val now = state.value
        if (!now.canSave) return
        val yearType = now.yearType ?: return
        val audience = now.audience ?: return
        val draft = CompanyLeavePolicyDraft(
            policyName = name.text.toString().trim(),
            yearType = yearType,
            audience = audience,
            financialYearStart = now.startDay.takeIf { yearType == LeaveYearType.FINANCIAL },
            leaveTypes = now.leaveTypes.map { it.draft() },
        )
        local.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                if (!repository.canAddPolicy(yearType, audience)) {
                    messenger.show(uiText(yearType.alreadyExistsMessage()), MessageKind.ERROR)
                    return@launch
                }
                repository.addPolicy(draft)
                messenger.showSuccess(uiText(R.string.leave_policy_saved_success))
                changes.markChanged()
                eventChannel.trySend(LeavePolicyFormEvent.Saved)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isSaving = false) }
            }
        }
    }

    private data class Local(
        val audience: LeavePolicyAudience? = null,
        val yearType: LeaveYearType? = null,
        val startDay: LocalDate? = null,
        val isPickingStart: Boolean = false,
        val leaveTypes: List<CompanyLeaveType> = emptyList(),
        val editor: LeaveTypeEditor? = null,
        val removing: CompanyLeaveType? = null,
        val showsAllErrors: Boolean = false,
        val isSaving: Boolean = false,
    )
}

/** The message when the company already has a policy of this year for the audience. */
internal fun LeaveYearType.alreadyExistsMessage(): Int = when (this) {
    LeaveYearType.CALENDAR -> R.string.calendar_policy_already_exists
    LeaveYearType.FINANCIAL -> R.string.financial_policy_already_exists
    LeaveYearType.ANNIVERSARY -> R.string.anniversary_policy_already_exists
}

internal val LeaveYearType.title: Int
    get() = when (this) {
        LeaveYearType.CALENDAR -> R.string.calendar_year
        LeaveYearType.FINANCIAL -> R.string.financial_year
        LeaveYearType.ANNIVERSARY -> R.string.anniversary_year
    }

internal val LeavePolicyAudience.title: Int
    get() = when (this) {
        LeavePolicyAudience.EMPLOYEE -> R.string.employee
        LeavePolicyAudience.SITE -> R.string.site
        LeavePolicyAudience.BOTH -> R.string.both
    }
