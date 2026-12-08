package solutions.maham.feature.leave

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.leave.LeaveDecision
import solutions.maham.core.leave.LeaveDetailsRights
import solutions.maham.core.leave.LeaveRecords
import solutions.maham.core.leave.LeaveViewer
import solutions.maham.core.leave.LeaveWorkforce
import solutions.maham.core.leave.afterCancel
import solutions.maham.core.leave.afterDecision
import solutions.maham.core.leave.isSiteSupervisorLeave
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Leave
import solutions.maham.core.repository.LeaveRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.navigation.LeaveDetailsRoute

/**
 * @property leave null until it has been read; [error] when it could not be.
 * @property rights what the signed-in user may do with it.
 */
data class LeaveDetailsUiState(
    val leave: Leave? = null,
    val isLoading: Boolean = true,
    val error: Throwable? = null,
    val rights: LeaveDetailsRights = LeaveDetailsRights(canEdit = false, canCancelOwn = false, canCancelForCompany = false, canDecide = false),
    val confirmation: LeaveConfirmation? = null,
    val reasonMissing: Boolean = false,
    val isWorking: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
)

sealed interface LeaveDetailsEvent {
    /** Opens the edit form; [personal] for a site supervisor's own leave. */
    data class Edit(val leaveId: String, val workforce: LeaveWorkforce, val personal: Boolean) : LeaveDetailsEvent
}

/**
 * "Leave Request": one leave with its person, steps, days, reason, files and history, and what
 * the signed-in user may do with it: change it, cancel it, approve or reject it.
 */
@HiltViewModel(assistedFactory = LeaveDetailsViewModel.Factory::class)
class LeaveDetailsViewModel @AssistedInject constructor(
    @Assisted route: LeaveDetailsRoute,
    private val repository: LeaveRepository,
    private val records: LeaveRecords,
    private val sessionManager: SessionManager,
    private val pendingCounts: PendingCounts,
    private val time: TimeSource,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: LeaveDetailsRoute): LeaveDetailsViewModel
    }

    private val leaveId = route.leaveId

    /** The reason of a rejection, asked in its dialog. */
    val rejectReason = TextFieldState()

    private val local = MutableStateFlow(Local())

    private val eventChannel = Channel<LeaveDetailsEvent>(Channel.BUFFERED)

    val events: Flow<LeaveDetailsEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<LeaveDetailsUiState> = combine(local, sessionManager.state, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(local.value, sessionManager.state.value))

    init {
        load()
        // The edit form or a list changed the leave: show it as it is now.
        viewModelScope.launch { records.version.drop(1).collect { load() } }
    }

    private fun viewerOf(session: SessionState): LeaveViewer {
        val user = session.user
        return LeaveViewer(user?.accountType, user?.id, Access.of(session))
    }

    private fun describe(local: Local, session: SessionState): LeaveDetailsUiState {
        val zone = CompanyTime.zoneOf(session.user)
        val today = time.now().dayAt(zone)
        val leave = local.leave
        return LeaveDetailsUiState(
            leave = leave,
            isLoading = local.isLoading,
            error = local.error,
            rights = leave?.let { LeaveDetailsRights.of(it, viewerOf(session), today, zone) } ?: LeaveDetailsUiState().rights,
            confirmation = local.confirmation,
            reasonMissing = local.reasonMissing,
            isWorking = local.isWorking,
            zone = zone,
        )
    }

    /** Reads the leave; one already shown stays while it is read again. */
    fun load() {
        if (leaveId.isEmpty()) {
            local.update { it.copy(isLoading = false) }
            return
        }
        local.update { it.copy(isLoading = it.leave == null, error = null) }
        viewModelScope.launch {
            try {
                val leave = repository.leave(leaveId)
                records.remember(leave)
                local.update { it.copy(leave = leave, isLoading = false) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                // A leave already shown stays; only a first read that fails fills the screen.
                if (local.value.leave == null) {
                    local.update { it.copy(error = failure, isLoading = false) }
                } else {
                    local.update { it.copy(isLoading = false) }
                    messenger.showError(failure)
                }
            }
        }
    }

    fun fileUrl(path: String?): String? = mediaUrls.fileUrl(path)

    fun edit() {
        val leave = local.value.leave ?: return
        val id = leave.id?.takeIf { it.isNotEmpty() } ?: return
        if (!state.value.rights.canEdit) return
        records.remember(leave)
        val viewer = viewerOf(sessionManager.state.value)
        eventChannel.trySend(
            LeaveDetailsEvent.Edit(
                leaveId = id,
                workforce = if (leave.isSiteSupervisorLeave()) LeaveWorkforce.SITE_SUPERVISORS else LeaveWorkforce.EMPLOYEES,
                personal = viewer.isOwnSupervisorLeave(leave),
            ),
        )
    }

    fun askToApprove() {
        if (state.value.rights.canDecide) local.update { it.copy(confirmation = LeaveConfirmation.Approve(leaveId), reasonMissing = false) }
    }

    fun askToReject() {
        if (!state.value.rights.canDecide) return
        rejectReason.clearText()
        local.update { it.copy(confirmation = LeaveConfirmation.Reject(leaveId), reasonMissing = false) }
        viewModelScope.launch {
            val reasons = sessionManager.recentReasons.all()
            local.update { it.copy(confirmation = (it.confirmation as? LeaveConfirmation.Reject)?.copy(recentReasons = reasons) ?: it.confirmation) }
        }
    }

    fun askToCancel() {
        val rights = state.value.rights
        if (rights.canCancelOwn || rights.canCancelForCompany) {
            local.update { it.copy(confirmation = LeaveConfirmation.Cancel(leaveId), reasonMissing = false) }
        }
    }

    fun dismissConfirmation() {
        if (!local.value.isWorking) local.update { it.copy(confirmation = null, reasonMissing = false) }
    }

    fun confirm() {
        val confirmation = local.value.confirmation ?: return
        if (local.value.isWorking) return
        val reason = rejectReason.text.toString().trim()
        if (confirmation is LeaveConfirmation.Reject && reason.isEmpty()) {
            local.update { it.copy(reasonMissing = true) }
            return
        }
        val bySite = sessionManager.state.value.user?.accountType == AccountType.SITE_SUPERVISOR
        local.update { it.copy(isWorking = true, reasonMissing = false) }
        viewModelScope.launch {
            try {
                when (confirmation) {
                    is LeaveConfirmation.Approve -> {
                        repository.decide(leaveId, LeaveDecision.APPROVE, null)
                        local.update { it.copy(leave = it.leave?.afterDecision(LeaveDecision.APPROVE, bySite)) }
                        messenger.showSuccess(uiText(R.string.leave_approved_successfully))
                    }
                    is LeaveConfirmation.Reject -> {
                        repository.decide(leaveId, LeaveDecision.REJECT, reason)
                        sessionManager.recentReasons.remember(reason)
                        local.update { it.copy(leave = it.leave?.afterDecision(LeaveDecision.REJECT, bySite, reason)) }
                        messenger.showSuccess(uiText(R.string.leave_rejected_successfully))
                    }
                    is LeaveConfirmation.Cancel -> {
                        repository.cancel(leaveId)
                        local.update { it.copy(leave = it.leave?.afterCancel()) }
                        messenger.showSuccess(uiText(R.string.leave_cancelled_successfully))
                    }
                }
                records.markChanged()
                pendingCounts.refresh()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isWorking = false, confirmation = null) }
            }
        }
    }

    private data class Local(
        val leave: Leave? = null,
        val isLoading: Boolean = true,
        val error: Throwable? = null,
        val confirmation: LeaveConfirmation? = null,
        val reasonMissing: Boolean = false,
        val isWorking: Boolean = false,
    )
}
