package solutions.maham.feature.penalties

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.location.PlaceNamer
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.Penalty
import solutions.maham.core.penalty.PenaltyRecords
import solutions.maham.core.penalty.PenaltyRights
import solutions.maham.core.repository.PenaltyRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.message.AppMessenger

/**
 * @property penalty the penalty as the list showed it, then as the server has it now.
 * @property error why the penalty could not be read while there is nothing to show.
 * @property address where the penalty was raised, as the phone names the stored position; null
 *   while [addressLoading] and when it cannot be named.
 */
data class PenaltyDetailsUiState(
    val penalty: Penalty? = null,
    val loading: Boolean = false,
    val error: Throwable? = null,
    val rights: PenaltyRights = PenaltyRights(),
    val address: String? = null,
    val addressLoading: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
)

/**
 * "Penalty Details": the person, the penalty, its amounts and, once decided, the decision. A
 * reviewer approves or rejects a pending penalty and revokes an approved one at the foot.
 */
@HiltViewModel(assistedFactory = PenaltyDetailsViewModel.Factory::class)
class PenaltyDetailsViewModel @AssistedInject constructor(
    @Assisted private val penaltyId: String,
    private val repository: PenaltyRepository,
    private val records: PenaltyRecords,
    private val sessionManager: SessionManager,
    private val pendingCounts: PendingCounts,
    private val placeNamer: PlaceNamer,
    private val mediaUrls: MediaUrls,
    messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(penaltyId: String): PenaltyDetailsViewModel
    }

    private val local = MutableStateFlow(Local(penalty = records.penalty(penaltyId)))

    val review = PenaltyReviewForm(repository, messenger, viewModelScope) { updated ->
        show(updated)
        records.remember(updated)
        records.markChanged(updated)
        pendingCounts.refresh()
    }

    val state: StateFlow<PenaltyDetailsUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    private var placeJob: Job? = null

    init {
        local.value.penalty?.let(::nameThePlace)
        if (state.value.rights.canOpen) load()
    }

    private fun describe(session: SessionState, local: Local) = PenaltyDetailsUiState(
        penalty = local.penalty,
        loading = local.loading,
        error = local.error,
        rights = PenaltyRights.of(Access.of(session)),
        address = local.address,
        addressLoading = local.addressLoading,
        zone = CompanyTime.zoneOf(session.user),
    )

    /** Reads the penalty again; while the list's copy is shown a failure says nothing. */
    fun load() {
        val shown = local.value.penalty != null
        if (!shown) local.update { it.copy(loading = true, error = null) }
        viewModelScope.launch {
            try {
                show(repository.penalty(penaltyId))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                if (local.value.penalty == null) local.update { it.copy(error = failure) }
            } finally {
                local.update { it.copy(loading = false) }
            }
        }
    }

    private fun show(penalty: Penalty) {
        val moved = penalty.place != local.value.penalty?.place
        local.update { it.copy(penalty = penalty, error = null) }
        if (moved) nameThePlace(penalty)
    }

    private fun nameThePlace(penalty: Penalty) {
        val place = penalty.place ?: return
        placeJob?.cancel()
        local.update { it.copy(addressLoading = true) }
        placeJob = viewModelScope.launch {
            try {
                val address = placeNamer.addressOf(DevicePosition(place.first, place.second))
                local.update { it.copy(address = address?.fullAddress?.trim()?.ifEmpty { null }) }
            } finally {
                local.update { it.copy(addressLoading = false) }
            }
        }
    }

    fun fileUrl(path: String): String? = mediaUrls.fileUrl(path)

    fun approve() = decide(PenaltyDecision.APPROVE)

    fun reject() = decide(PenaltyDecision.REJECT)

    fun revoke() = decide(PenaltyDecision.REVOKE)

    private fun decide(decision: PenaltyDecision) {
        val penalty = local.value.penalty ?: return
        val rights = state.value.rights
        val allowed = if (decision == PenaltyDecision.REVOKE) rights.canRevoke(penalty) else rights.canDecide(penalty)
        if (allowed) review.open(penalty, decision)
    }

    private data class Local(
        val penalty: Penalty? = null,
        val loading: Boolean = false,
        val error: Throwable? = null,
        val address: String? = null,
        val addressLoading: Boolean = false,
    )
}
