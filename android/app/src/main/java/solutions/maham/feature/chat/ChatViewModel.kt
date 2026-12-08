package solutions.maham.feature.chat

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.CoroutineScope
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
import solutions.maham.core.chat.ChatContact
import solutions.maham.core.chat.ChatController
import solutions.maham.core.chat.ChatHub
import solutions.maham.core.chat.ChatInboxFilter
import solutions.maham.core.chat.ChatMessage
import solutions.maham.core.chat.ChatNotice
import solutions.maham.core.chat.ChatPane
import solutions.maham.core.chat.ChatPendingLocation
import solutions.maham.core.chat.ChatPickSource
import solutions.maham.core.chat.ChatState
import solutions.maham.core.chat.ChatTextSlot
import solutions.maham.core.chat.ChatViewer
import solutions.maham.core.chat.ImageShrinker
import solutions.maham.core.location.DeviceLocator
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.task.LocalFile
import solutions.maham.core.time.TimeSource
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.UiText
import solutions.maham.designsystem.text.uiText
import solutions.maham.di.ApplicationScope

/** A question the chat asks before it goes ahead. */
sealed interface ChatDialog {
    data object ClearChat : ChatDialog

    data object DeleteConversation : ChatDialog

    data object DeleteGroup : ChatDialog

    data object LeaveGroup : ChatDialog

    data class RemoveMember(val member: ChatContact) : ChatDialog
}

/** The sheet the location picker shows while it finds out where the phone is. */
sealed interface ChatLocationSheet {
    data object Locating : ChatLocationSheet

    data class Found(val location: ChatPendingLocation) : ChatLocationSheet

    /** No permission, location switched off, or no position: "Location Required". */
    data object Unavailable : ChatLocationSheet
}

/**
 * @property searchingInbox the search field stands in the top bar of the inbox.
 * @property menuFor the message whose actions are open.
 */
data class ChatUiState(
    val chat: ChatState = ChatState(),
    val myId: String = "",
    val viewer: ChatViewer = ChatViewer("", null),
    val canCreateGroup: Boolean = false,
    val searchingInbox: Boolean = false,
    val choosingAttachment: Boolean = false,
    val location: ChatLocationSheet? = null,
    val dialog: ChatDialog? = null,
    val showingProfile: Boolean = false,
    val menuFor: ChatMessage? = null,
)

sealed interface ChatEvent {
    /** The location permission has to be asked for before the phone can be located. */
    data object AskLocationPermission : ChatEvent
}

/**
 * The chat screen (`/home/chat`): every part of the chat on one route, as in the Flutter app,
 * driven by a [ChatController] that talks to the server over the socket.
 */
@HiltViewModel(assistedFactory = ChatViewModel.Factory::class)
class ChatViewModel @AssistedInject constructor(
    @Assisted("commonId") commonId: String?,
    @Assisted("senderId") senderId: String?,
    sessionManager: SessionManager,
    hub: ChatHub,
    uploads: UploadRepository,
    shrinker: ImageShrinker,
    time: TimeSource,
    private val locator: DeviceLocator,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
    @ApplicationScope cleanup: CoroutineScope,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(@Assisted("commonId") commonId: String?, @Assisted("senderId") senderId: String?): ChatViewModel
    }

    /** The message being written. */
    val composer = TextFieldState()

    val groupName = TextFieldState()

    val groupDescription = TextFieldState()

    val inboxSearch = TextFieldState()

    val contactSearch = TextFieldState()

    val memberSearch = TextFieldState()

    private val user = sessionManager.state.value.user

    val controller = ChatController(
        scope = viewModelScope,
        cleanup = cleanup,
        hub = hub,
        uploads = uploads,
        shrinker = shrinker,
        now = time::now,
        viewer = ChatViewer(user?.id.orEmpty(), user?.accountType),
        composer = composer.slot(),
        groupName = groupName.slot(),
        groupDescription = groupDescription.slot(),
    )

    private val local = MutableStateFlow(Local())

    private val eventChannel = Channel<ChatEvent>(Channel.BUFFERED)

    val events: Flow<ChatEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<ChatUiState> = combine(controller.state, local) { chat, local -> describe(chat, local) }
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(controller.state.value, local.value))

    init {
        viewModelScope.launch { controller.notices.collect { messenger.show(it.text(), it.kind) } }
        viewModelScope.launch { snapshotFlow { inboxSearch.text.toString() }.collect(controller::setInboxQuery) }
        viewModelScope.launch { snapshotFlow { contactSearch.text.toString() }.drop(1).collect(controller::onContactSearchChanged) }
        viewModelScope.launch { snapshotFlow { memberSearch.text.toString() }.drop(1).collect(controller::onEligibleSearchChanged) }
        // A search of a part that closed is not kept for its next opening, as in the Flutter screen.
        viewModelScope.launch {
            controller.state.map { it.pane }.distinctUntilChanged().collect { pane ->
                if (pane != ChatPane.INBOX && local.value.searchingInbox) closeInboxSearch()
                if (pane != ChatPane.CONTACTS) contactSearch.clearText()
                if (pane != ChatPane.CREATE_GROUP && pane != ChatPane.ADD_MEMBERS) memberSearch.clearText()
                local.update { it.copy(menuFor = null, showingProfile = false, choosingAttachment = false) }
            }
        }
        controller.start(commonId, senderId)
    }

    private fun describe(chat: ChatState, local: Local) = ChatUiState(
        chat = chat,
        myId = controller.myId,
        viewer = controller.viewer,
        canCreateGroup = controller.canCreateGroup,
        searchingInbox = local.searchingInbox,
        choosingAttachment = local.choosingAttachment,
        location = local.location,
        dialog = local.dialog,
        showingProfile = local.showingProfile,
        menuFor = local.menuFor,
    )

    /** The web address of a stored file or picture. */
    fun mediaUrl(path: String?): String? = path?.trim()?.removePrefix("/")?.takeIf { it.isNotEmpty() }?.let(mediaUrls::fileUrl)

    /** One step back inside the chat; false when the screen itself should close. */
    fun back(): Boolean = controller.back()

    // Inbox

    fun toggleInboxSearch() {
        if (local.value.searchingInbox) closeInboxSearch() else local.update { it.copy(searchingInbox = true) }
    }

    private fun closeInboxSearch() {
        inboxSearch.clearText()
        local.update { it.copy(searchingInbox = false) }
    }

    /** "Clear" on an inbox that nothing matches: every conversation again, and the search closes. */
    fun clearInboxFilterAndSearch() {
        controller.setFilter(ChatInboxFilter.ALL)
        if (local.value.searchingInbox || inboxSearch.text.isNotEmpty()) closeInboxSearch()
    }

    // Writing

    fun openAttachments() {
        if (state.value.chat.canAttach) local.update { it.copy(choosingAttachment = true) }
    }

    fun closeAttachments() = local.update { it.copy(choosingAttachment = false) }

    /** The video picker has room for no more files: say so instead of opening it. */
    fun hasRoomForFiles(): Boolean {
        if (state.value.chat.remainingFiles > 0) return true
        messenger.show(ChatNotice.MaxFiles.text(), ChatNotice.MaxFiles.kind)
        return false
    }

    fun onPicked(files: List<LocalFile>, source: ChatPickSource) = controller.addPicked(files, source)

    fun onPickUnavailable() = messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR)

    fun showMessageMenu(message: ChatMessage) {
        val chat = state.value.chat
        if (message.isSystem) return
        val mine = message.sender == controller.myId
        if (chat.isStopped && !mine) return
        local.update { it.copy(menuFor = message) }
    }

    fun dismissMessageMenu() = local.update { it.copy(menuFor = null) }

    fun reply(message: ChatMessage) {
        dismissMessageMenu()
        controller.beginReply(message)
    }

    fun edit(message: ChatMessage) {
        dismissMessageMenu()
        controller.beginEdit(message)
    }

    fun delete(message: ChatMessage) {
        dismissMessageMenu()
        controller.deleteMessage(message.key)
    }

    // Location

    /** Opens the location picker; the permission is asked for first when the app does not hold it. */
    fun chooseLocation() {
        closeAttachments()
        if (!locator.hasPermission()) {
            eventChannel.trySend(ChatEvent.AskLocationPermission)
            return
        }
        locate()
    }

    fun onLocationPermission(granted: Boolean) {
        if (granted) locate() else local.update { it.copy(location = ChatLocationSheet.Unavailable) }
    }

    private fun locate() {
        local.update { it.copy(location = ChatLocationSheet.Locating) }
        viewModelScope.launch {
            val place = if (locator.isLocationServiceOn()) locator.currentPlace() else null
            val sheet = place?.let {
                ChatLocationSheet.Found(ChatPendingLocation(it.latitude, it.longitude, it.address?.fullAddress.orEmpty(), it.accuracyMeters))
            } ?: ChatLocationSheet.Unavailable
            local.update { if (it.location == null) it else it.copy(location = sheet) }
        }
    }

    fun dismissLocation() = local.update { it.copy(location = null) }

    fun shareLocation(location: ChatPendingLocation) {
        dismissLocation()
        controller.shareLocation(location)
    }

    // Menus and questions

    fun showProfile() = local.update { it.copy(showingProfile = true) }

    fun dismissProfile() = local.update { it.copy(showingProfile = false) }

    fun ask(dialog: ChatDialog) = local.update { it.copy(dialog = dialog) }

    fun dismissDialog() = local.update { it.copy(dialog = null) }

    fun confirmDialog() {
        val dialog = local.value.dialog ?: return
        dismissDialog()
        when (dialog) {
            ChatDialog.ClearChat -> controller.clearChat()
            ChatDialog.DeleteConversation -> controller.deleteConversation()
            ChatDialog.DeleteGroup -> controller.deleteGroup()
            ChatDialog.LeaveGroup -> controller.leaveGroup()
            is ChatDialog.RemoveMember -> controller.removeGroupMember(dialog.member.key)
        }
    }

    override fun onCleared() {
        controller.close()
    }

    private data class Local(
        val searchingInbox: Boolean = false,
        val choosingAttachment: Boolean = false,
        val location: ChatLocationSheet? = null,
        val dialog: ChatDialog? = null,
        val showingProfile: Boolean = false,
        val menuFor: ChatMessage? = null,
    )
}

/** A field of the screen as the controller reads and fills it. */
private fun TextFieldState.slot(): ChatTextSlot = object : ChatTextSlot {
    override var text: String
        get() = this@slot.text.toString()
        set(value) = this@slot.setTextAndPlaceCursorAtEnd(value)
}

/** A group change that went through is good news; everything else is a refusal. */
internal val ChatNotice.kind: MessageKind
    get() = when (this) {
        ChatNotice.GroupCreated, ChatNotice.GroupUpdated, ChatNotice.GroupLeft -> MessageKind.SUCCESS
        else -> MessageKind.ERROR
    }

/** The words of a notice, from the Flutter `_toastText`. */
internal fun ChatNotice.text(): UiText = when (this) {
    ChatNotice.MaxFiles -> uiText(R.string.chat_max_files)
    ChatNotice.InvalidMedia -> uiText(R.string.chat_invalid_media)
    ChatNotice.InvalidPdf -> uiText(R.string.chat_invalid_pdf)
    ChatNotice.InvalidDocument -> uiText(R.string.chat_invalid_document)
    ChatNotice.TooLong -> uiText(R.string.chat_message_too_long)
    ChatNotice.UploadFailed -> uiText(R.string.chat_upload_failed)
    ChatNotice.OriginalUnavailable -> uiText(R.string.chat_original_unavailable)
    is ChatNotice.TooLarge -> uiText(R.string.chat_file_too_large, megabytes.toString())
    ChatNotice.GroupCreated -> uiText(R.string.chat_group_created)
    ChatNotice.GroupUpdated -> uiText(R.string.chat_group_updated)
    ChatNotice.GroupLeft -> uiText(R.string.chat_group_left)
    is ChatNotice.Server -> uiText(text)
}
