package solutions.maham.feature.selfie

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
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.SelfieReminderActions
import solutions.maham.core.model.SelfieRequest
import solutions.maham.core.repository.SelfieReminderRepository
import solutions.maham.core.selfie.SelfieReminderRecords
import solutions.maham.core.selfie.SelfieReminderRights
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.message.AppMessenger

/**
 * @property actions the history and the decisions of the same shift and day; empty while
 *   [isLoadingActions] and when they could not be loaded.
 * @property canRevoke the rejection decides the guard's day and the viewer may revoke it.
 */
data class SelfieRequestDetailsUiState(
    val row: SelfieRequest? = null,
    val actions: SelfieReminderActions = SelfieReminderActions(),
    val isLoadingActions: Boolean = true,
    val canRevoke: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
)

sealed interface SelfieRequestDetailsEvent {
    data object Close : SelfieRequestDetailsEvent
}

/**
 * "Selfie reminder details": the request as the list showed it, the decisions already taken on
 * the guard's shift that day, and the request's history. A rejection that decides the day can
 * be revoked here; the screen then closes and the list loads again.
 */
@HiltViewModel(assistedFactory = SelfieRequestDetailsViewModel.Factory::class)
class SelfieRequestDetailsViewModel @AssistedInject constructor(
    @Assisted requestId: String,
    private val repository: SelfieReminderRepository,
    records: SelfieReminderRecords,
    sessionManager: SessionManager,
    private val pendingCounts: PendingCounts,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(requestId: String): SelfieRequestDetailsViewModel
    }

    private val row: SelfieRequest? = records.row(requestId)

    private val local = MutableStateFlow(Local())

    private val eventChannel = Channel<SelfieRequestDetailsEvent>(Channel.BUFFERED)

    val events: Flow<SelfieRequestDetailsEvent> = eventChannel.receiveAsFlow()

    val revoke = SelfieRevokeForm(repository, records, messenger, viewModelScope) {
        viewModelScope.launch { pendingCounts.refresh() }
        eventChannel.trySend(SelfieRequestDetailsEvent.Close)
    }

    val state: StateFlow<SelfieRequestDetailsUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    init {
        val id = row?.id
        if (id == null) {
            // The list hands the row over; after the app was restarted on this screen it is gone.
            eventChannel.trySend(SelfieRequestDetailsEvent.Close)
        } else {
            loadActions(id)
        }
    }

    private fun describe(session: SessionState, local: Local): SelfieRequestDetailsUiState = SelfieRequestDetailsUiState(
        row = row,
        actions = local.actions,
        isLoadingActions = local.isLoading,
        canRevoke = row != null && SelfieReminderRights.of(Access.of(session)).canRevoke(row),
        zone = CompanyTime.zoneOf(session.user),
    )

    private fun loadActions(id: String) {
        viewModelScope.launch {
            try {
                val actions = repository.actions(id)
                local.update { it.copy(actions = actions) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isLoading = false) }
            }
        }
    }

    fun imageUrl(path: String?): String? = mediaUrls.fileUrl(path?.trim()?.ifEmpty { null })

    fun askToRevoke() {
        val row = row ?: return
        if (state.value.canRevoke) revoke.open(row)
    }

    private data class Local(val actions: SelfieReminderActions = SelfieReminderActions(), val isLoading: Boolean = true)
}
