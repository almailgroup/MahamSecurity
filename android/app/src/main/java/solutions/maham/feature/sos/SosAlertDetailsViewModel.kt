package solutions.maham.feature.sos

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
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.PersonSummary
import solutions.maham.core.model.SosHistoryEntry
import solutions.maham.core.model.SosReply
import solutions.maham.core.repository.SosRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.sos.SosRules
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.navigation.SosAlertDetailsRoute

/**
 * @property alert null while loading, and after the alert could not be loaded ([failed]).
 * @property canReply the company is offered "Reply".
 * @property isReplying the reply dialog is open; [isSending] while it is being sent.
 */
data class SosAlertDetailsUiState(
    val canView: Boolean = true,
    val isLoading: Boolean = true,
    val failed: Boolean = false,
    val alert: SosHistoryEntry? = null,
    val canReply: Boolean = false,
    val isReplying: Boolean = false,
    val isSending: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
)

/**
 * One SOS alert in full: the note, when and where, who raised it, and the replies. The company
 * can reply; the reply is added to the list once the server has taken it.
 */
@HiltViewModel(assistedFactory = SosAlertDetailsViewModel.Factory::class)
class SosAlertDetailsViewModel @AssistedInject constructor(
    @Assisted route: SosAlertDetailsRoute,
    private val repository: SosRepository,
    private val sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
    private val time: TimeSource,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: SosAlertDetailsRoute): SosAlertDetailsViewModel
    }

    private val sosId = route.sosId.trim()

    /** The text of the reply dialog. */
    val reply = TextFieldState()

    private val local = MutableStateFlow(Local())

    val state: StateFlow<SosAlertDetailsUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    init {
        load()
    }

    private fun describe(session: SessionState, local: Local): SosAlertDetailsUiState {
        val user = session.user
        return SosAlertDetailsUiState(
            canView = SosRules.canView(Access.of(session)),
            isLoading = local.isLoading,
            failed = local.failed,
            alert = local.alert,
            canReply = local.alert?.let { SosRules.canReply(user?.accountType, it) } ?: false,
            isReplying = local.isReplying,
            isSending = local.isSending,
            zone = CompanyTime.zoneOf(user),
        )
    }

    private fun load() {
        if (!state.value.canView) return
        if (sosId.isEmpty()) {
            local.update { it.copy(isLoading = false, failed = true) }
            return
        }
        viewModelScope.launch {
            try {
                val alert = repository.alert(sosId)
                local.update { it.copy(isLoading = false, failed = false, alert = alert) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                local.update { it.copy(isLoading = false, failed = true) }
            }
        }
    }

    fun imageUrl(path: String?): String? = mediaUrls.url(path?.trim())

    fun startReply() {
        if (!state.value.canReply) return
        reply.clearText()
        local.update { it.copy(isReplying = true) }
    }

    fun dismissReply() {
        if (!local.value.isSending) local.update { it.copy(isReplying = false) }
    }

    /** Sends the reply. An empty one is not sent and the dialog stays, as in the Flutter dialog. */
    fun sendReply() {
        val alert = local.value.alert ?: return
        val id = alert.id?.trim()?.ifEmpty { null } ?: return
        val text = reply.text.toString().trim()
        if (text.isEmpty() || local.value.isSending || !state.value.canReply) return
        local.update { it.copy(isSending = true) }
        viewModelScope.launch {
            try {
                repository.reply(id, text)
                val added = SosReply(userId = sessionManager.state.value.user?.id, message = text, createdAt = time.now(), user = author())
                local.update { now -> now.copy(alert = now.alert?.let { it.copy(responses = it.responses + added) }, isReplying = false) }
                messenger.showSuccess(uiText(R.string.sos_alert_details_reply_submitted))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isSending = false) }
            }
        }
    }

    private fun author(): PersonSummary? {
        val user = sessionManager.state.value.user ?: return null
        return PersonSummary(id = user.id, name = user.name.ifBlank { null }, profileImage = user.profileImage, userType = user.accountType.value)
    }

    private data class Local(
        val isLoading: Boolean = true,
        val failed: Boolean = false,
        val alert: SosHistoryEntry? = null,
        val isReplying: Boolean = false,
        val isSending: Boolean = false,
    )
}
