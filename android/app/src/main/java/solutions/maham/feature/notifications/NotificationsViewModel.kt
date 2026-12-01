package solutions.maham.feature.notifications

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
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AppNotification
import solutions.maham.core.notification.NotificationDestination
import solutions.maham.core.notification.NotificationFeed
import solutions.maham.core.paging.PagedList
import solutions.maham.core.repository.NotificationRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.UiText
import solutions.maham.designsystem.text.uiText

/** The question the list is asking, if any. */
sealed interface NotificationsDialog {
    data class DeleteOne(val notificationId: String) : NotificationsDialog

    data object DeleteAll : NotificationsDialog
}

/**
 * @property zone the company's clock, on which the list is dated.
 * @property viewer, [viewerId] who is reading; some texts and destinations depend on it.
 * @property isWorking "read all" or a delete is running; the screen is blocked meanwhile.
 */
data class NotificationsUiState(
    val list: PagedList<AppNotification> = PagedList(),
    val zone: ZoneId = ZoneId.systemDefault(),
    val viewer: AccountType? = null,
    val viewerId: String? = null,
    val dialog: NotificationsDialog? = null,
    val isWorking: Boolean = false,
) {
    /** "Read All" and "Delete All" are offered only while there is something to act on. */
    val showsMenu: Boolean
        get() = list.items.isNotEmpty()
}

sealed interface NotificationsEvent {
    data class Open(val destination: NotificationDestination) : NotificationsEvent
}

/**
 * The notification list: page by page, with read and unread, "read all", and deleting one or
 * all. Tapping a notification opens what it is about and marks it as read.
 */
@HiltViewModel
class NotificationsViewModel @Inject constructor(
    private val repository: NotificationRepository,
    sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    private val feed = NotificationFeed(repository)

    private val progress = MutableStateFlow(Progress())

    private val eventChannel = Channel<NotificationsEvent>(Channel.BUFFERED)

    val events: Flow<NotificationsEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<NotificationsUiState> = combine(feed.state, sessionManager.state, progress, ::describe)
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.Eagerly,
            initialValue = describe(feed.state.value, sessionManager.state.value, progress.value),
        )

    init {
        refresh()
    }

    private fun describe(list: PagedList<AppNotification>, session: SessionState, progress: Progress) =
        NotificationsUiState(
            list = list,
            zone = CompanyTime.zoneOf(session.user),
            viewer = session.user?.accountType,
            viewerId = session.user?.id,
            dialog = progress.dialog,
            isWorking = progress.working,
        )

    /** The address of the sender's picture, or null when there is none. */
    fun senderImageUrl(notification: AppNotification): String? = mediaUrls.url(notification.sender?.profileImage)

    fun refresh() {
        viewModelScope.launch { feed.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { feed.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { feed.retry() }
    }

    /** A tap on a notification: opens its destination, if it has one, and marks it as read. */
    fun open(notification: AppNotification) {
        val destination = NotificationDestination.of(notification, state.value.viewer)
        if (destination != NotificationDestination.None) eventChannel.trySend(NotificationsEvent.Open(destination))
        markRead(notification)
    }

    /** Also what unfolding a long text does: the user has read it. */
    fun markRead(notification: AppNotification) {
        val id = notification.id
        if (!notification.isUnread || id.isNullOrEmpty()) return
        viewModelScope.launch {
            attempt {
                repository.markRead(id)
                feed.markRead(id)
            }
        }
    }

    fun markAllRead() = work(done = uiText(R.string.all_notification_read_successfully)) {
        repository.markAllRead()
        feed.markAllRead()
    }

    fun askToDelete(notification: AppNotification) {
        val id = notification.id?.takeIf { it.isNotEmpty() } ?: return
        ask(NotificationsDialog.DeleteOne(id))
    }

    fun askToDeleteAll() = ask(NotificationsDialog.DeleteAll)

    fun dismissDialog() {
        progress.update { if (it.working) it else it.copy(dialog = null) }
    }

    /** The user confirmed the open question. */
    fun confirmDelete() {
        when (val dialog = progress.value.dialog) {
            is NotificationsDialog.DeleteOne -> work(done = uiText(R.string.notification_delete_successfully)) {
                repository.delete(dialog.notificationId)
                feed.remove(dialog.notificationId)
                // The last one on screen is gone while the server may hold more.
                val list = feed.state.value
                if (list.items.isEmpty() && !list.endReached) feed.refresh()
            }
            NotificationsDialog.DeleteAll -> work(done = uiText(R.string.all_notification_delete_successfully)) {
                repository.deleteAll()
                feed.clear()
            }
            null -> Unit
        }
    }

    private fun ask(dialog: NotificationsDialog) {
        progress.update { if (it.working) it else it.copy(dialog = dialog) }
    }

    /** Runs [action] behind the blocking progress, then says [done]; a failure is said instead. */
    private fun work(done: UiText, action: suspend () -> Unit) {
        var started = false
        progress.update { current ->
            started = !current.working
            if (started) Progress(working = true) else current
        }
        if (!started) return
        viewModelScope.launch {
            try {
                if (attempt(action)) messenger.showSuccess(done)
            } finally {
                progress.value = Progress()
            }
        }
    }

    private suspend fun attempt(action: suspend () -> Unit): Boolean = try {
        action()
        true
    } catch (cancellation: CancellationException) {
        throw cancellation
    } catch (failure: Exception) {
        messenger.showError(failure)
        false
    }

    private data class Progress(val dialog: NotificationsDialog? = null, val working: Boolean = false)
}
