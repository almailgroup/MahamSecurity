package solutions.maham.feature.peer

import androidx.compose.foundation.text.input.TextFieldState
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.model.PeerPerson
import solutions.maham.core.network.ApiException
import solutions.maham.core.peer.PeerAssignBody
import solutions.maham.core.peer.PeerAssignProblem
import solutions.maham.core.peer.PeerAssignRules
import solutions.maham.core.peer.PeerReassignBody
import solutions.maham.core.peer.PeerVerificationRecords
import solutions.maham.core.repository.PeerVerificationRepository
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.UiText
import solutions.maham.designsystem.text.toMessage
import solutions.maham.designsystem.text.uiText
import solutions.maham.navigation.AssignPeerVerificationRoute

/**
 * @property isReassign assigning a failed check again.
 * @property fixedEmployee the employee's name when the form was opened for one employee or to
 *   assign again; the site and employee pickers are then not shown.
 * @property colleagueMessage why no colleague can be offered, as the server words it; null for
 *   the usual "no other guards".
 */
data class AssignPeerVerificationUiState(
    val isReassign: Boolean = false,
    val fixedEmployee: String? = null,
    val sites: List<PeerPerson> = emptyList(),
    val loadingSites: Boolean = false,
    val siteId: String? = null,
    val guards: List<PeerPerson> = emptyList(),
    val loadingGuards: Boolean = false,
    val guardId: String? = null,
    val colleagues: List<PeerPerson> = emptyList(),
    val loadingColleagues: Boolean = false,
    val colleagueMessage: UiText? = null,
    val selected: Set<String> = emptySet(),
    val isSaving: Boolean = false,
) {
    val hasFixedEmployee: Boolean
        get() = fixedEmployee != null

    val siteName: String?
        get() = sites.firstOrNull { it.id == siteId }?.name

    val guardName: String?
        get() = guards.firstOrNull { it.id == guardId }?.name

    /** The site was picked and nobody is checked in there. */
    val noGuardsCheckedIn: Boolean
        get() = siteId != null && !loadingGuards && guards.isEmpty() && !hasFixedEmployee

    /** An employee is known and no colleague can be asked. */
    val noColleagues: Boolean
        get() = (hasFixedEmployee || guardId != null) && !loadingColleagues && colleagues.isEmpty()
}

sealed interface AssignPeerVerificationEvent {
    /** The check was assigned; [reassigned] when it was a failed one assigned again. */
    data class Saved(val reassigned: Boolean) : AssignPeerVerificationEvent
}

/**
 * The form that starts a peer verification: a site, a guard checked in there, the colleagues
 * to ask and the minutes they have. Opened for one employee, or to assign a failed check again,
 * the employee is fixed and only the colleagues and the deadline are asked for.
 */
@HiltViewModel(assistedFactory = AssignPeerVerificationViewModel.Factory::class)
class AssignPeerVerificationViewModel @AssistedInject constructor(
    @Assisted route: AssignPeerVerificationRoute,
    private val repository: PeerVerificationRepository,
    private val records: PeerVerificationRecords,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: AssignPeerVerificationRoute): AssignPeerVerificationViewModel
    }

    private val reassignId: String? = route.reassignId?.ifEmpty { null }

    /** The guard named by the route: the failed check's, or the employee list's. */
    private val fixedGuardId: String? = route.guardId?.ifEmpty { null }

    val deadline = TextFieldState(PeerAssignRules.DEFAULT_DEADLINE_MINUTES.toString())

    private val local = MutableStateFlow(
        AssignPeerVerificationUiState(
            isReassign = reassignId != null,
            fixedEmployee = if (reassignId != null || fixedGuardId != null) route.guardName?.trim().orEmpty() else null,
        ),
    )

    val state: StateFlow<AssignPeerVerificationUiState> = local.asStateFlow()

    private val eventChannel = Channel<AssignPeerVerificationEvent>(Channel.BUFFERED)

    val events: Flow<AssignPeerVerificationEvent> = eventChannel.receiveAsFlow()

    private var guardsJob: Job? = null
    private var colleaguesJob: Job? = null

    init {
        val guard = fixedGuardId
        when {
            guard != null -> loadColleagues(guard)
            reassignId == null -> loadSites()
        }
    }

    private fun loadSites() {
        local.update { it.copy(loadingSites = true) }
        viewModelScope.launch {
            val sites = attempt { repository.sites() }.orEmpty()
            local.update { it.copy(loadingSites = false, sites = sites) }
            // One site is picked at once.
            sites.singleOrNull()?.id?.let(::selectSite)
        }
    }

    fun selectSite(siteId: String) {
        if (siteId.isEmpty() || siteId == local.value.siteId || local.value.hasFixedEmployee) return
        colleaguesJob?.cancel()
        local.update {
            it.copy(siteId = siteId, guardId = null, guards = emptyList(), colleagues = emptyList(), selected = emptySet(), loadingGuards = true, loadingColleagues = false)
        }
        guardsJob?.cancel()
        guardsJob = viewModelScope.launch {
            val guards = attempt { repository.checkedInGuards(siteId) }.orEmpty()
            local.update { it.copy(loadingGuards = false, guards = guards) }
        }
    }

    fun selectGuard(guardId: String) {
        if (guardId.isEmpty() || guardId == local.value.guardId || local.value.siteId == null) return
        local.update { it.copy(guardId = guardId, colleagues = emptyList(), selected = emptySet()) }
        loadColleagues(guardId)
    }

    private fun loadColleagues(guardId: String) {
        val fixed = local.value.hasFixedEmployee
        val siteId = local.value.siteId.takeUnless { fixed }
        local.update { it.copy(loadingColleagues = true, colleagueMessage = null) }
        colleaguesJob?.cancel()
        colleaguesJob = viewModelScope.launch {
            try {
                val found = repository.colleagues(guardId, peerVerificationId = reassignId, siteId = siteId)
                local.update { now ->
                    now.copy(
                        loadingColleagues = false,
                        colleagues = found.colleagues,
                        siteId = found.siteId?.ifEmpty { null } ?: now.siteId,
                    )
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                // The server's reason replaces "no other guards", as in the Flutter form.
                val reason = (failure as? ApiException.Http)?.let { failure.toMessage() }
                local.update { it.copy(loadingColleagues = false, colleagues = emptyList(), colleagueMessage = reason) }
            }
        }
    }

    /** Ticks or unticks a colleague; at most twenty can be asked. */
    fun toggleColleague(colleagueId: String) {
        if (colleagueId.isEmpty()) return
        local.update { state ->
            val selected = when {
                colleagueId in state.selected -> state.selected - colleagueId
                state.selected.size < PeerAssignRules.MAX_COLLEAGUES -> state.selected + colleagueId
                else -> state.selected
            }
            state.copy(selected = selected)
        }
    }

    fun submit() {
        val state = local.value
        if (state.isSaving) return
        val problem = PeerAssignRules.problem(
            isReassign = state.isReassign,
            siteId = state.siteId,
            guardId = fixedGuardId ?: state.guardId,
            deadline = deadline.text.toString(),
            colleagues = state.selected.size,
        )
        if (problem != null) {
            messenger.show(uiText(problem.messageRes), MessageKind.ERROR)
            return
        }
        val minutes = PeerAssignRules.deadlineMinutes(deadline.text.toString()) ?: return
        val colleagues = state.colleagues.mapNotNull { it.id }.filter { it in state.selected }
        local.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                if (reassignId != null) {
                    repository.reassign(reassignId, PeerReassignBody(colleagues, minutes))
                } else {
                    repository.assign(PeerAssignBody(state.siteId.orEmpty(), (fixedGuardId ?: state.guardId).orEmpty(), colleagues, minutes))
                }
                messenger.showSuccess(
                    uiText(if (reassignId != null) R.string.peer_verification_reassigned_successfully else R.string.peer_verification_assigned_successfully),
                )
                records.markChanged()
                eventChannel.trySend(AssignPeerVerificationEvent.Saved(reassigned = reassignId != null))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isSaving = false) }
            }
        }
    }

    private suspend fun <T> attempt(block: suspend () -> T): T? = try {
        block()
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (failure: Exception) {
        messenger.showError(failure)
        null
    }

    private val PeerAssignProblem.messageRes: Int
        get() = when (this) {
            PeerAssignProblem.DEADLINE_RANGE -> R.string.peer_verification_deadline_range
            PeerAssignProblem.NO_EMPLOYEE -> R.string.peer_verification_select_employee
            PeerAssignProblem.NO_COLLEAGUES -> R.string.peer_verification_colleagues_required
        }
}
