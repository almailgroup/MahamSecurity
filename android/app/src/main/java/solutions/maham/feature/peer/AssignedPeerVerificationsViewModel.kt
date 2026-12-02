package solutions.maham.feature.peer

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import javax.inject.Inject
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
import solutions.maham.core.model.PeerVerification
import solutions.maham.core.peer.PeerVerificationRecords
import solutions.maham.core.repository.PeerVerificationRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime

/**
 * @property error the failure of the last load; with no [items] it replaces the list.
 * @property isRefreshing a pull to refresh is running over the items on screen.
 */
data class AssignedPeerVerificationsUiState(
    val isLoading: Boolean = true,
    val isRefreshing: Boolean = false,
    val items: List<PeerVerification> = emptyList(),
    val error: Throwable? = null,
    val zone: ZoneId = ZoneId.systemDefault(),
)

sealed interface AssignedPeerVerificationsEvent {
    data class OpenCapture(val peerVerificationId: String) : AssignedPeerVerificationsEvent
}

/**
 * "Peer Verification" of a guard: the pending checks they were asked to answer, soonest
 * deadline first. A check opens the screen that takes the photo or the note.
 */
@HiltViewModel
class AssignedPeerVerificationsViewModel @Inject constructor(
    private val repository: PeerVerificationRepository,
    private val records: PeerVerificationRecords,
    sessionManager: SessionManager,
) : ViewModel() {

    private val local = MutableStateFlow(AssignedPeerVerificationsUiState())

    private val eventChannel = Channel<AssignedPeerVerificationsEvent>(Channel.BUFFERED)

    val events: Flow<AssignedPeerVerificationsEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<AssignedPeerVerificationsUiState> = combine(local, sessionManager.state) { local, session ->
        local.copy(zone = CompanyTime.zoneOf(session.user))
    }.stateIn(viewModelScope, SharingStarted.Eagerly, local.value)

    init {
        load(byUser = false)
        viewModelScope.launch { records.version.drop(1).collect { load(byUser = false) } }
    }

    fun refresh() = load(byUser = true)

    fun retry() = load(byUser = false)

    private fun load(byUser: Boolean) {
        local.update { it.copy(isLoading = it.items.isEmpty(), isRefreshing = byUser && it.items.isNotEmpty(), error = null) }
        viewModelScope.launch {
            try {
                val items = repository.assigned()
                local.update { it.copy(isLoading = false, isRefreshing = false, items = items, error = null) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                // The Flutter screen empties the list when it cannot be loaded.
                local.update { it.copy(isLoading = false, isRefreshing = false, items = emptyList(), error = failure) }
            }
        }
    }

    fun open(row: PeerVerification) {
        val id = row.id ?: return
        records.remember(row)
        eventChannel.trySend(AssignedPeerVerificationsEvent.OpenCapture(id))
    }
}
