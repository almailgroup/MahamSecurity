package solutions.maham.feature.profileupdates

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
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.ProfileUpdateRequest
import solutions.maham.core.profileupdate.ProfileUpdateReasons
import solutions.maham.core.profileupdate.ProfileUpdateRights
import solutions.maham.core.profileupdate.RejectionReasonError
import solutions.maham.core.repository.ProfileUpdateRequestRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/** The decision that is on screen. */
enum class ProfileUpdateDecision { APPROVE, REJECT }

/**
 * @property request null until it has loaded, and when it could not be loaded.
 * @property missing the screen was opened without a request to show, as by a notification that names none.
 * @property reasonError why the typed rejection reason is refused, once a rejection was tried.
 */
data class ProfileUpdateRequestDetailsUiState(
    val rights: ProfileUpdateRights,
    val request: ProfileUpdateRequest? = null,
    val isLoading: Boolean = false,
    val error: Throwable? = null,
    val missing: Boolean = false,
    val decision: ProfileUpdateDecision? = null,
    val reasonError: RejectionReasonError? = null,
    val isWorking: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
) {
    val canAct: Boolean
        get() = request != null && rights.canAct(request)
}

sealed interface ProfileUpdateRequestDetailsEvent {
    /** The request was approved or rejected; the list behind loads again. */
    data object Decided : ProfileUpdateRequestDetailsEvent
}

/** One employee's profile update request: who asked, the two steps, every requested change, and the decision. */
@HiltViewModel(assistedFactory = ProfileUpdateRequestDetailsViewModel.Factory::class)
class ProfileUpdateRequestDetailsViewModel @AssistedInject constructor(
    @Assisted private val requestId: String,
    private val repository: ProfileUpdateRequestRepository,
    private val sessionManager: SessionManager,
    private val pendingCounts: PendingCounts,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(requestId: String): ProfileUpdateRequestDetailsViewModel
    }

    /** The reason of a rejection. */
    val reason = TextFieldState()

    private val local = MutableStateFlow(Local(missing = requestId.isBlank()))

    private val eventChannel = Channel<ProfileUpdateRequestDetailsEvent>(Channel.BUFFERED)

    val events: Flow<ProfileUpdateRequestDetailsEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<ProfileUpdateRequestDetailsUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    init {
        load()
    }

    private fun describe(session: SessionState, local: Local) = ProfileUpdateRequestDetailsUiState(
        rights = ProfileUpdateRights.of(Access.of(session)),
        request = local.request,
        isLoading = local.isLoading,
        error = local.error,
        missing = local.missing,
        decision = local.decision,
        reasonError = local.reasonError,
        isWorking = local.isWorking,
        zone = CompanyTime.zoneOf(session.user),
    )

    fun load() {
        if (requestId.isBlank() || !state.value.rights.canView) return
        local.update { it.copy(isLoading = true, error = null) }
        viewModelScope.launch {
            try {
                val request = repository.request(requestId)
                local.update { it.copy(request = request) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(error = failure) }
            } finally {
                local.update { it.copy(isLoading = false) }
            }
        }
    }

    /** The address of a stored picture; a whole address is kept. */
    fun imageUrl(path: String?): String? = mediaUrls.fileUrl(path)

    fun askToApprove() {
        if (state.value.canAct) local.update { it.copy(decision = ProfileUpdateDecision.APPROVE) }
    }

    fun askToReject() {
        if (!state.value.canAct) return
        reason.clearText()
        local.update { it.copy(decision = ProfileUpdateDecision.REJECT, reasonError = null) }
    }

    fun dismissDecision() {
        if (!local.value.isWorking) local.update { it.copy(decision = null, reasonError = null) }
    }

    /** Sends the decision on screen. A rejection needs a reason of at least ten characters. */
    fun confirmDecision() {
        val now = local.value
        val decision = now.decision ?: return
        if (now.isWorking || !state.value.canAct) return
        val reasonText = reason.text.toString().trim()
        if (decision == ProfileUpdateDecision.REJECT) {
            val error = ProfileUpdateReasons.check(reasonText)
            if (error != null) {
                local.update { it.copy(reasonError = error) }
                return
            }
        }
        local.update { it.copy(isWorking = true) }
        viewModelScope.launch {
            try {
                when (decision) {
                    ProfileUpdateDecision.APPROVE -> repository.approve(requestId)
                    ProfileUpdateDecision.REJECT -> repository.reject(requestId, reasonText)
                }
                local.update { it.copy(decision = null) }
                messenger.showSuccess(
                    uiText(if (decision == ProfileUpdateDecision.APPROVE) R.string.request_approved_success else R.string.request_rejected_success),
                )
                pendingCounts.refresh()
                eventChannel.send(ProfileUpdateRequestDetailsEvent.Decided)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(decision = null) }
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isWorking = false) }
            }
        }
    }

    private data class Local(
        val request: ProfileUpdateRequest? = null,
        val isLoading: Boolean = false,
        val error: Throwable? = null,
        val missing: Boolean = false,
        val decision: ProfileUpdateDecision? = null,
        val reasonError: RejectionReasonError? = null,
        val isWorking: Boolean = false,
    )
}
