package solutions.maham.feature.peer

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
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.PeerVerification
import solutions.maham.core.peer.PeerVerificationRecords
import solutions.maham.core.peer.PeerVerificationRights
import solutions.maham.core.repository.PeerVerificationRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.navigation.AssignPeerVerificationRoute

/**
 * @property photoUrl the colleague's photo, when there is one and the viewer may see it.
 * @property canClose "Close" on this check; [canReassign] "Assign again".
 * @property isClosing the close sheet is open; [isWorking] while the check is being closed.
 */
data class PeerVerificationDetailsUiState(
    val row: PeerVerification? = null,
    val photoUrl: String? = null,
    val canClose: Boolean = false,
    val canReassign: Boolean = false,
    val isClosing: Boolean = false,
    val isWorking: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
)

sealed interface PeerVerificationDetailsEvent {
    data class Reassign(val route: AssignPeerVerificationRoute) : PeerVerificationDetailsEvent

    data object Close : PeerVerificationDetailsEvent
}

/** One check as the list showed it, with "Close" and "Assign again" for those who may. */
@HiltViewModel(assistedFactory = PeerVerificationDetailsViewModel.Factory::class)
class PeerVerificationDetailsViewModel @AssistedInject constructor(
    @Assisted peerVerificationId: String,
    private val repository: PeerVerificationRepository,
    private val records: PeerVerificationRecords,
    sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(peerVerificationId: String): PeerVerificationDetailsViewModel
    }

    private val row: PeerVerification? = records.row(peerVerificationId)

    /** The optional note of the close sheet. */
    val reviewNote = TextFieldState()

    private val local = MutableStateFlow(Local())

    private val eventChannel = Channel<PeerVerificationDetailsEvent>(Channel.BUFFERED)

    val events: Flow<PeerVerificationDetailsEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<PeerVerificationDetailsUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    init {
        // The list hands the row over; after the app was restarted on this screen it is gone.
        if (row == null) eventChannel.trySend(PeerVerificationDetailsEvent.Close)
    }

    private fun describe(session: SessionState, local: Local): PeerVerificationDetailsUiState {
        val rights = PeerVerificationRights.of(Access.of(session))
        return PeerVerificationDetailsUiState(
            row = row,
            photoUrl = row?.photoUrl?.trim()?.takeIf { rights.canViewPhoto }?.let(mediaUrls::fileUrl),
            canClose = row != null && rights.canClose(row),
            canReassign = row != null && rights.canReassign(row),
            isClosing = local.isClosing,
            isWorking = local.isWorking,
            zone = CompanyTime.zoneOf(session.user),
        )
    }

    fun reassign() {
        val row = row ?: return
        if (!state.value.canReassign) return
        eventChannel.trySend(
            PeerVerificationDetailsEvent.Reassign(AssignPeerVerificationRoute(guardId = row.guard?.id, guardName = row.guard?.name, reassignId = row.id)),
        )
    }

    fun askToClose() {
        if (!state.value.canClose) return
        reviewNote.clearText()
        local.update { it.copy(isClosing = true) }
    }

    fun dismissClose() {
        if (!local.value.isWorking) local.update { it.copy(isClosing = false) }
    }

    fun close() {
        val id = row?.id ?: return
        if (!state.value.canClose || local.value.isWorking) return
        local.update { it.copy(isWorking = true) }
        viewModelScope.launch {
            try {
                repository.close(id, reviewNote.text.toString())
                messenger.showSuccess(uiText(R.string.closed))
                records.markChanged()
                local.update { it.copy(isClosing = false) }
                eventChannel.trySend(PeerVerificationDetailsEvent.Close)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isWorking = false) }
            }
        }
    }

    private data class Local(val isClosing: Boolean = false, val isWorking: Boolean = false)
}
