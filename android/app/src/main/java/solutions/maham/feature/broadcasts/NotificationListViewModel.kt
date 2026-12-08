package solutions.maham.feature.broadcasts

import androidx.compose.foundation.text.input.TextFieldState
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
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.broadcast.BroadcastRules
import solutions.maham.core.broadcast.NotificationChanges
import solutions.maham.core.broadcast.SentNotification
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.BroadcastRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

sealed interface NotificationListEvent {
    data object OpenForm : NotificationListEvent
}

/**
 * @property zone the company's zone, in which each notification's time is shown.
 * @property shown the notification whose details are open.
 * @property resendQuestion the notification the user asked to send again, waiting for the answer.
 * @property busyId the notification being sent again.
 */
data class NotificationListUiState(
    val canView: Boolean = false,
    val canSend: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
    val list: PagedList<SentNotification> = PagedList(),
    val shown: SentNotification? = null,
    val resendQuestion: SentNotification? = null,
    val busyId: String? = null,
)

/**
 * "Send Notification" under Settings (Flutter `SendNotificationListView`): the notifications the
 * company sent, newest first and searched by text. Each card opens its details and, for those
 * who may send, sends it again after a question.
 */
@HiltViewModel
class NotificationListViewModel @Inject constructor(
    private val repository: BroadcastRepository,
    private val changes: NotificationChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    val search = TextFieldState()

    private val local = MutableStateFlow(Local())

    private val eventChannel = Channel<NotificationListEvent>(Channel.BUFFERED)

    val events: Flow<NotificationListEvent> = eventChannel.receiveAsFlow()

    private val pager = Pager { page, pageSize -> repository.notifications(page, pageSize, search.text.toString()) }

    val state: StateFlow<NotificationListUiState> =
        combine(pager.state, sessionManager.state, local, ::describe)
            .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(BroadcastRules.NOTIFICATION_LIST) }.distinctUntilChanged().collect { allowed ->
                if (allowed) pager.refresh()
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.canView) pager.refresh() } }
        // A notification sent on the form shows when the list comes back.
        viewModelScope.launch { changes.version.drop(1).collect { refresh() } }
    }

    private fun describe(list: PagedList<SentNotification>, session: SessionState, local: Local): NotificationListUiState {
        val access = Access.of(session)
        return NotificationListUiState(
            canView = access.allows(BroadcastRules.NOTIFICATION_LIST),
            canSend = access.allows(BroadcastRules.NOTIFICATION_SEND),
            zone = CompanyTime.zoneOf(session.user),
            list = list,
            shown = local.shown,
            resendQuestion = local.resendQuestion,
            busyId = local.busyId,
        )
    }

    fun refresh() {
        if (!state.value.canView) return
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    fun add() {
        if (state.value.canSend) eventChannel.trySend(NotificationListEvent.OpenForm)
    }

    fun showDetails(notification: SentNotification) = local.update { it.copy(shown = notification) }

    fun dismissDetails() = local.update { it.copy(shown = null) }

    fun askResend(notification: SentNotification) {
        if (state.value.canSend && !notification.id.isNullOrEmpty() && local.value.busyId == null) {
            local.update { it.copy(resendQuestion = notification) }
        }
    }

    fun dismissResend() {
        if (local.value.busyId == null) local.update { it.copy(resendQuestion = null) }
    }

    /** Sends it again; the list loads again, as the server stores the resend as a new notification. */
    fun confirmResend() {
        val id = local.value.resendQuestion?.id ?: return
        if (local.value.busyId != null) return
        local.update { it.copy(busyId = id) }
        viewModelScope.launch {
            try {
                repository.resendNotification(id)
                messenger.showSuccess(uiText(R.string.notification_resent_successfully))
                pager.refresh()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(busyId = null, resendQuestion = null) }
            }
        }
    }

    private data class Local(
        val shown: SentNotification? = null,
        val resendQuestion: SentNotification? = null,
        val busyId: String? = null,
    )
}
