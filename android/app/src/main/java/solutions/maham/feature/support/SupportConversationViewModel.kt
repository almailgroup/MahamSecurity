package solutions.maham.feature.support

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.io.File
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import solutions.maham.R
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.SupportMessage
import solutions.maham.core.model.SupportPerson
import solutions.maham.core.model.SupportTicketStatus
import solutions.maham.core.network.ApiJson
import solutions.maham.core.realtime.SocketClient
import solutions.maham.core.realtime.SocketMessage
import solutions.maham.core.realtime.SupportChatEvents
import solutions.maham.core.repository.SupportTicketRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.support.SUPPORT_MESSAGE_FILE_RULES
import solutions.maham.core.support.SupportMessageBody
import solutions.maham.core.support.SupportMessageType
import solutions.maham.core.support.SupportTicketUpdates
import solutions.maham.core.support.SupportViewer
import solutions.maham.core.task.LocalFile
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.reportPick
import solutions.maham.designsystem.text.uiText
import solutions.maham.navigation.SupportTicketConversationRoute

/** What the foot of a conversation shows. */
enum class SupportComposerMode {
    /** Nothing: still loading, or a closed ticket the viewer cannot open again. */
    HIDDEN,

    /** "Open again", for a guard on a closed ticket. */
    OPEN_AGAIN,

    /** The viewer may only read: "This ticket has been approved…". */
    VIEW_ONLY,
    COMPOSER,
}

/**
 * @property mayWrite the viewer may write, as the list or the ticket's details said.
 * @property accessReady what the viewer may do is known.
 * @property messages the newest first.
 */
data class SupportConversationUiState(
    val viewer: SupportViewer,
    val subject: String = "",
    val status: SupportTicketStatus? = null,
    val writerType: Int? = null,
    val mayWrite: Boolean = false,
    val canClose: Boolean = false,
    val accessReady: Boolean = false,
    val messages: List<SupportMessage> = emptyList(),
    val loading: Boolean = true,
    val endReached: Boolean = false,
    val files: List<LocalFile> = emptyList(),
    val choosingFileSource: Boolean = false,
    val confirmingClose: Boolean = false,
    val closing: Boolean = false,
    val sending: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
) {
    val canView: Boolean
        get() = viewer.canViewChats

    private val isClosed: Boolean
        get() = status == SupportTicketStatus.CLOSED

    /**
     * A guard can answer an open ticket even before its assignment is known. Nobody writes in a
     * closed one, also when it was closed after the screen opened.
     */
    val canSend: Boolean
        get() = !isClosed && (mayWrite || viewer.accountType == AccountType.GUARD)

    val composer: SupportComposerMode
        get() = when {
            loading && messages.isEmpty() -> SupportComposerMode.HIDDEN
            !accessReady && !canSend -> SupportComposerMode.HIDDEN
            isClosed && viewer.accountType == AccountType.GUARD -> SupportComposerMode.OPEN_AGAIN
            !canSend -> if (isClosed) SupportComposerMode.HIDDEN else SupportComposerMode.VIEW_ONLY
            else -> SupportComposerMode.COMPOSER
        }

    val showsClose: Boolean
        get() = !isClosed && canClose

    val showsStatus: Boolean
        get() = messages.isNotEmpty() && status != null

    val canAddFiles: Boolean
        get() = SUPPORT_MESSAGE_FILE_RULES.hasRoom(files.size)

    /** Whether [message] sits on the viewer's side. */
    fun isOnViewerSide(message: SupportMessage): Boolean = viewer.isOnViewerSide(message.userData?.userType, writerType)
}

/**
 * The conversation of a ticket (`TicketConversationView`): its messages, page by page and live
 * from the ticket's room on the socket, writing with files, closing the ticket and, for a
 * guard, opening a closed one again.
 */
@HiltViewModel(assistedFactory = SupportConversationViewModel.Factory::class)
class SupportConversationViewModel @AssistedInject constructor(
    @Assisted private val route: SupportTicketConversationRoute,
    private val sessionManager: SessionManager,
    private val repository: SupportTicketRepository,
    private val uploads: UploadRepository,
    private val updates: SupportTicketUpdates,
    private val pendingCounts: PendingCounts,
    private val socket: SocketClient,
    private val mediaUrls: MediaUrls,
    private val time: TimeSource,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: SupportTicketConversationRoute): SupportConversationViewModel
    }

    private val ticketId = route.ticketId.orEmpty()

    /** The message being written. */
    val composer = TextFieldState()

    private val local = MutableStateFlow(
        Local(
            subject = route.subject.orEmpty(),
            status = SupportTicketStatus.of(route.status),
            writerType = route.userType,
            mayWrite = route.canSend == true,
            canClose = route.canClose == true,
            accessReady = route.canSend == true || ticketId.isEmpty(),
        ),
    )

    val state: StateFlow<SupportConversationUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    init {
        viewModelScope.launch(start = CoroutineStart.UNDISPATCHED) { socket.messages.collect(::onSocket) }
        // The room is joined again after every reconnect, or new messages would not arrive.
        viewModelScope.launch(start = CoroutineStart.UNDISPATCHED) { socket.connections.collect { join() } }
        join()
        loadMore()
    }

    private fun describe(session: SessionState, local: Local) = SupportConversationUiState(
        viewer = SupportViewer.of(session),
        subject = local.subject,
        status = local.status,
        writerType = local.writerType,
        mayWrite = local.mayWrite,
        canClose = local.canClose,
        accessReady = local.accessReady,
        messages = local.messages,
        loading = local.loading,
        endReached = local.endReached,
        files = local.files,
        choosingFileSource = local.choosingFileSource,
        confirmingClose = local.confirmingClose,
        closing = local.closing,
        sending = local.sending,
        zone = CompanyTime.zoneOf(session.user),
    )

    fun fileUrl(path: String): String? = mediaUrls.fileUrl(path)

    private fun ticketPayload(): JsonObject = buildJsonObject { put("ticketId", ticketId) }

    private fun join() {
        if (ticketId.isNotEmpty()) socket.send(SupportChatEvents.JOIN, ticketPayload())
    }

    // Messages

    /** The next page of older messages; the first call also learns what the viewer may do. */
    fun loadMore() {
        val current = local.value
        if (ticketId.isEmpty() || (current.loading && current.loadStarted) || current.endReached) return
        local.update { it.copy(loading = true, loadStarted = true) }
        viewModelScope.launch {
            try {
                val page = local.value.messages.size / PAGE_SIZE + 1
                val result = repository.messages(ticketId, page, PAGE_SIZE)
                if (!local.value.accessReady) resolveAccess()
                local.update { now ->
                    val incoming = result.items.filterNot { now.alreadyShowing(it) }
                    now.copy(messages = now.messages + incoming, endReached = result.items.size < PAGE_SIZE)
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(loading = false, accessReady = true) }
            }
        }
    }

    /**
     * A conversation opened from a notification does not know who handles the ticket: the
     * ticket is read, and an assignee may then write (`_resolveTicketAccess`).
     */
    private suspend fun resolveAccess() {
        val ticket = try {
            repository.ticket(ticketId)
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (failure: Exception) {
            messenger.showError(failure)
            return
        }
        val viewer = SupportViewer.of(sessionManager.state.value)
        local.update {
            it.copy(
                status = SupportTicketStatus.of(ticket.status) ?: it.status,
                subject = ticket.subject ?: it.subject,
                writerType = ticket.userType ?: it.writerType,
                mayWrite = viewer.canSend(ticket),
                canClose = viewer.canClose(ticket),
            )
        }
    }

    private fun onSocket(message: SocketMessage) {
        val payload = message.payload as? JsonObject ?: return
        when (message.event) {
            SupportChatEvents.MESSAGE -> onNewMessage(payload["ticketObj"] as? JsonObject ?: return)
            SupportChatEvents.CLOSED -> {
                val id = (payload["ticketId"] as? JsonPrimitive)?.content
                if (id == null || id == ticketId) changeStatus(SupportTicketStatus.CLOSED)
            }
        }
    }

    private fun onNewMessage(json: JsonObject) {
        val message = try {
            ApiJson.decodeFromJsonElement(SupportMessage.serializer(), json)
        } catch (_: SerializationException) {
            return
        }
        if (!message.ticketId.isNullOrEmpty() && message.ticketId != ticketId) return
        if (local.value.alreadyShowing(message)) return
        local.update { it.copy(messages = listOf(message) + it.messages) }
        // A reply of the other side answers the ticket; one of the writer's side waits again.
        val sender = message.userData?.userType
        val writer = local.value.writerType
        val fromCompany = sender == AccountType.COMPANY.value
        val answers = (fromCompany && (writer == AccountType.GUARD.value || writer == AccountType.SITE_SUPERVISOR.value)) ||
            (sender == AccountType.SITE_SUPERVISOR.value && writer == AccountType.COMPANY.value) ||
            sender == AccountType.ADMIN.value
        val status = local.value.status
        if (answers) {
            if (status != SupportTicketStatus.RESPONDED) changeStatus(SupportTicketStatus.RESPONDED)
        } else if (status != SupportTicketStatus.CLOSED) {
            changeStatus(SupportTicketStatus.PENDING)
        }
    }

    private fun changeStatus(status: SupportTicketStatus) {
        local.update { it.copy(status = status) }
        updates.reportStatus(ticketId, status.value)
    }

    // Writing

    fun addFiles() {
        if (!state.value.canAddFiles) {
            messenger.show(uiText(R.string.file_count_limit, SUPPORT_MESSAGE_FILE_RULES.maxCount), MessageKind.ERROR)
            return
        }
        local.update { it.copy(choosingFileSource = true) }
    }

    fun closeFileSource() = local.update { it.copy(choosingFileSource = false) }

    fun onFilesPicked(picked: List<LocalFile>) {
        val result = SUPPORT_MESSAGE_FILE_RULES.check(picked, local.value.files.size)
        reportPick(messenger, result, SUPPORT_MESSAGE_FILE_RULES)
        if (result.accepted.isNotEmpty()) local.update { it.copy(files = it.files + result.accepted) }
    }

    fun removeFile(file: LocalFile) = local.update { it.copy(files = it.files - file) }

    /**
     * Sends the text with the files, if any. Without the live room the message waits: the room
     * is joined and the user asked to try again, as in the Flutter app.
     */
    fun send() {
        if (local.value.sending || !state.value.canSend) return
        if (!socket.isConnected) {
            join()
            messenger.show(uiText(R.string.please_retry_after_some_time), MessageKind.ERROR)
            return
        }
        val text = composer.text.toString().trim()
        val files = local.value.files
        if (text.isEmpty() && files.isEmpty()) return
        composer.clearText()
        local.update { it.copy(files = emptyList(), sending = true) }
        viewModelScope.launch {
            try {
                val keys = files.map { uploads.uploadFile(File(it.path), it.mimeType, SupportTicketFormViewModel.UPLOAD_FOLDER) }
                val type = SupportMessageType.of(files)
                repository.send(SupportMessageBody(ticketId = ticketId, msgType = type.value, message = text.takeIf { it.isNotEmpty() }, mediaMessage = keys))
                appendOutgoing(text, type, keys)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                // What was written stays, to be sent again.
                if (composer.text.isEmpty()) composer.setTextAndPlaceCursorAtEnd(text)
                local.update { it.copy(files = files + it.files) }
                messenger.showError(failure)
            } finally {
                local.update { it.copy(sending = false) }
            }
        }
    }

    private fun appendOutgoing(text: String, type: SupportMessageType, keys: List<String>) {
        val user = sessionManager.state.value.user
        val outgoing = SupportMessage(
            ticketId = ticketId,
            message = text.takeIf { it.isNotEmpty() },
            mediaMessage = keys,
            msgType = type.value,
            createdAt = time.now(),
            userData = SupportPerson(name = user?.name, profileImage = user?.profileImage, userType = user?.accountType?.value),
        )
        local.update { if (it.alreadyShowing(outgoing)) it else it.copy(messages = listOf(outgoing) + it.messages) }
    }

    /** "Open again": a guard writes on a closed ticket, which the server opens again. */
    fun openAgain() = local.update { it.copy(status = SupportTicketStatus.PENDING) }

    // Closing

    fun askToClose() {
        if (state.value.showsClose) local.update { it.copy(confirmingClose = true) }
    }

    fun dismissClose() {
        if (!local.value.closing) local.update { it.copy(confirmingClose = false) }
    }

    fun confirmClose() {
        if (local.value.closing) return
        local.update { it.copy(closing = true) }
        viewModelScope.launch {
            try {
                repository.close(ticketId)
                changeStatus(SupportTicketStatus.CLOSED)
                pendingCounts.refresh()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(closing = false, confirmingClose = false) }
            }
        }
    }

    override fun onCleared() {
        if (ticketId.isNotEmpty()) socket.send(SupportChatEvents.LEAVE, ticketPayload())
    }

    private data class Local(
        val subject: String,
        val status: SupportTicketStatus?,
        val writerType: Int?,
        val mayWrite: Boolean,
        val canClose: Boolean,
        val accessReady: Boolean,
        val messages: List<SupportMessage> = emptyList(),
        val loading: Boolean = true,
        val loadStarted: Boolean = false,
        val endReached: Boolean = false,
        val files: List<LocalFile> = emptyList(),
        val choosingFileSource: Boolean = false,
        val confirmingClose: Boolean = false,
        val closing: Boolean = false,
        val sending: Boolean = false,
    ) {
        /**
         * The same message arrives twice, as the answer to sending it and from the room: one
         * of the newest three with the same text, writer and files within five seconds is it.
         */
        fun alreadyShowing(message: SupportMessage): Boolean {
            val text = message.message.orEmpty()
            val media = message.mediaMessage.joinToString("")
            val sender = message.userData?.userType
            val created = message.createdAt
            return messages.take(DUPLICATE_WINDOW).any { existing ->
                if (existing.message.orEmpty() != text || existing.userData?.userType != sender) return@any false
                if (existing.mediaMessage.joinToString("") != media) return@any false
                val existingAt = existing.createdAt
                if (created == null || existingAt == null) return@any existing == messages.first()
                (created - existingAt).absoluteValue < DUPLICATE_GAP
            }
        }
    }

    private companion object {
        const val PAGE_SIZE = 50
        const val DUPLICATE_WINDOW = 3
        val DUPLICATE_GAP = 5.seconds
    }
}
