package solutions.maham.core.chat

import java.io.File
import kotlin.coroutines.cancellation.CancellationException
import kotlin.time.Duration
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.seconds
import kotlin.time.Instant
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.serialization.KSerializer
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.addJsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.json.putJsonObject
import solutions.maham.core.model.lenientInt
import solutions.maham.core.realtime.ChatEvents
import solutions.maham.core.realtime.SocketMessage
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.task.LocalFile
import solutions.maham.core.task.extensionOf

/** A text field the chat reads and fills: the message being written, a group's name or description. */
interface ChatTextSlot {
    var text: String
}

/** Makes a picture smaller than [maxBytes], as a JPEG. Null when the file cannot be read as a picture. */
fun interface ImageShrinker {
    suspend fun shrink(file: LocalFile, maxBytes: Long): LocalFile?
}

/** Where picked files came from, which decides how they are checked. */
enum class ChatPickSource {
    /** The photo library or the camera: a file of no known kind is taken as a photo. */
    PHOTOS,

    /** The video picker: a file of no known kind is taken as a video. */
    VIDEOS,

    /** The PDF picker: anything but a `.pdf` is refused. */
    PDF,

    /** The document picker: anything but a `.doc` or `.docx` is refused. */
    DOCUMENT,
}

/**
 * The chat: the inbox, new conversations, one conversation with its messages and attachments,
 * and the groups (the Flutter `ChatCubit`). Everything goes over the socket through [hub]; the
 * answers arrive as events and are matched to what was asked.
 *
 * @param scope lives as long as the chat screen.
 * @param cleanup outlives the screen, for removing uploads that were never sent when it closes.
 * @param folder the storage folder of attachments; a group picture goes to the profile folder.
 */
class ChatController(
    private val scope: CoroutineScope,
    private val cleanup: CoroutineScope,
    private val hub: ChatHub,
    private val uploads: UploadRepository,
    private val shrinker: ImageShrinker,
    private val now: () -> Instant,
    val viewer: ChatViewer,
    val composer: ChatTextSlot,
    val groupName: ChatTextSlot,
    val groupDescription: ChatTextSlot,
) {
    private val current = MutableStateFlow(ChatState())

    val state: StateFlow<ChatState> = current.asStateFlow()

    private val noticeChannel = Channel<ChatNotice>(Channel.BUFFERED)

    val notices: Flow<ChatNotice> = noticeChannel.receiveAsFlow()

    val myId: String
        get() = viewer.id

    val canCreateGroup: Boolean
        get() = canCreateChatGroup(viewer.accountType)

    private var inboxTimeout: Job? = null
    private var contactsTimeout: Job? = null
    private var messagesTimeout: Job? = null
    private var eligibleTimeout: Job? = null
    private var membersTimeout: Job? = null
    private var searchDebounce: Job? = null
    private var highlightJob: Job? = null

    private data class ContactRequest(val generation: Int, val page: Int)

    private data class EligibleRequest(val generation: Int, val page: Int, val query: String)

    private val contactRequests = ArrayDeque<ContactRequest>()
    private val eligibleRequests = ArrayDeque<EligibleRequest>()
    private var contactGeneration = 0
    private var eligibleGeneration = 0

    /** The group whose info a one-to-one conversation was opened from, to go back to. */
    private data class GroupReturn(val commonId: String, val group: ChatGroup?, val isGroupAdmin: Boolean)

    private var groupReturn: GroupReturn? = null
    private var replacedGroupImageKey: String? = null
    private var localCounter = 0

    private inline fun change(transform: ChatState.() -> ChatState) = current.update(transform)

    private val s: ChatState
        get() = current.value

    /**
     * Starts listening and loads the inbox. A [commonId] opens that conversation at once, as a
     * chat push does; [senderId] names the other person of a one-to-one conversation.
     */
    fun start(commonId: String? = null, senderId: String? = null) {
        scope.launch(start = CoroutineStart.UNDISPATCHED) { hub.events.collect(::handle) }
        scope.launch(start = CoroutineStart.UNDISPATCHED) { hub.connections.collect { restore() } }
        loadInbox()
        val id = commonId?.trim().orEmpty()
        if (id.isEmpty()) return
        val group = isGroupCommonId(id)
        val sender = senderId?.trim().orEmpty()
        openThread(
            ChatThread(
                commonId = id,
                conversationTypeField = if (group) ChatThread.GROUP else ChatThread.DIRECT,
                peer = if (!group && sender.isNotEmpty()) ChatContact(id = sender, name = "") else null,
            ),
        )
    }

    /** The screen is gone: the open conversation is left and unsent uploads are removed. */
    fun close() {
        deleteUnsentUploads(s.pendingMedia)
        leaveActive()
    }

    // A connect or reconnect: the open conversation's room is joined again; one that was opened
    // before the socket was up asks for its messages now.
    private fun restore() {
        val commonId = s.activeCommonId?.takeIf { it.isNotEmpty() } ?: return
        if (s.messagesStatus == ChatLoad.LOADING && s.messages.isEmpty()) {
            requestMessages(commonId)
        } else {
            send(ChatEvents.JOIN, commonPayload(commonId))
        }
    }

    // Inbox

    fun loadInbox() {
        change {
            copy(
                inboxStatus = if (threads.isEmpty()) ChatLoad.LOADING else inboxStatus,
                inboxPage = 1,
                inboxHasMore = true,
                inboxLoadingMore = false,
            )
        }
        requestInbox(1)
    }

    fun loadMoreInbox() {
        if (s.inboxLoadingMore || !s.inboxHasMore || s.inboxStatus != ChatLoad.READY) return
        change { copy(inboxLoadingMore = true) }
        requestInbox(s.inboxPage + 1)
    }

    private fun requestInbox(page: Int) {
        inboxTimeout = arm(inboxTimeout) {
            change { if (threads.isEmpty()) copy(inboxStatus = ChatLoad.ERROR, inboxLoadingMore = false) else copy(inboxLoadingMore = false) }
        }
        send(
            ChatEvents.GET_INBOX,
            buildJsonObject {
                put("page", page)
                put("limit", ChatLimits.INBOX_PAGE_SIZE)
            },
        )
    }

    fun setInboxQuery(value: String) = change { copy(inboxQuery = value) }

    fun setFilter(filter: ChatInboxFilter) = change { copy(filter = filter) }

    // Contacts

    fun openNewChat() {
        change { copy(pane = ChatPane.CONTACTS, contactQuery = "") }
        loadContacts("")
    }

    fun loadContacts(search: String? = null) {
        val query = search ?: s.contactQuery
        val generation = ++contactGeneration
        contactRequests.addLast(ContactRequest(generation, 1))
        change {
            copy(
                contactQuery = query,
                contactsStatus = ChatLoad.LOADING,
                contacts = emptyList(),
                contactsPage = 1,
                contactsHasMore = true,
                contactsLoadingMore = false,
            )
        }
        requestContacts(1, query)
    }

    fun loadMoreContacts() {
        if (s.contactsLoadingMore || !s.contactsHasMore || s.contactsStatus != ChatLoad.READY) return
        if (contactRequests.isNotEmpty()) return
        val page = s.contactsPage + 1
        contactRequests.addLast(ContactRequest(contactGeneration, page))
        change { copy(contactsLoadingMore = true) }
        requestContacts(page, s.contactQuery)
    }

    private fun requestContacts(page: Int, query: String) {
        contactsTimeout = arm(contactsTimeout) {
            val request = contactRequests.removeFirstOrNull()
            if (request != null && request.generation != contactGeneration) return@arm
            change { if (contacts.isEmpty()) copy(contactsStatus = ChatLoad.ERROR, contactsLoadingMore = false) else copy(contactsLoadingMore = false) }
        }
        send(ChatEvents.GET_CONTACTS, pagePayload(query, page, ChatLimits.CONTACT_PAGE_SIZE))
    }

    /** Searches again a moment after the typing stops. */
    fun onContactSearchChanged(value: String) {
        searchDebounce?.cancel()
        searchDebounce = scope.launch {
            delay(SEARCH_DEBOUNCE)
            loadContacts(value)
        }
    }

    // Navigation

    /** One step back inside the chat; false when the inbox is in front and the screen should close. */
    fun back(): Boolean {
        when (s.pane) {
            ChatPane.THREAD -> if (groupReturn != null) restoreGroupInfo() else closeThread()
            ChatPane.ADD_MEMBERS -> {
                searchDebounce?.cancel()
                change { copy(pane = ChatPane.GROUP_MEMBERS, selectedMemberIds = emptyList(), groupMembersError = null) }
            }
            ChatPane.GROUP_MEMBERS, ChatPane.EDIT_GROUP ->
                change { copy(pane = ChatPane.THREAD, groupNameError = null, groupMembersError = null) }
            ChatPane.CREATE_GROUP -> {
                searchDebounce?.cancel()
                groupName.text = ""
                groupDescription.text = ""
                change {
                    copy(pane = ChatPane.INBOX, selectedMemberIds = emptyList(), submittingGroup = false, groupNameError = null, groupMembersError = null)
                }
            }
            ChatPane.CONTACTS -> {
                searchDebounce?.cancel()
                change { copy(pane = ChatPane.INBOX, contactQuery = "") }
            }
            ChatPane.INBOX -> return false
        }
        return true
    }

    fun openThread(thread: ChatThread) {
        groupReturn = null
        val active = s.activeCommonId
        if (active != null && active != thread.key) send(ChatEvents.LEAVE, commonPayload(active))
        composer.text = ""
        deleteUnsentUploads(s.pendingMedia)
        val group = thread.isGroup
        change {
            copy(
                pane = ChatPane.THREAD,
                activeCommonId = thread.key,
                activePeer = if (group) null else thread.peer,
                activeGroup = if (group) thread.group else null,
                isGroupAdmin = thread.isGroupAdmin == true || (thread.group?.createdBy != null && thread.group.createdBy == myId),
                isStopped = !group && thread.stopped,
                stopReason = if (group) null else thread.stopReason,
                messages = emptyList(),
                messagesStatus = ChatLoad.LOADING,
                editingId = null,
                replyTo = null,
                pendingMedia = emptyList(),
                pendingLocation = null,
                threads = threads.map { if (it.key == thread.key) it.copy(unreadCount = 0) else it },
            )
        }
        requestMessages(thread.key)
    }

    /**
     * Opens the conversation with [contact]: the existing one, or a new one that the server
     * creates with the first message. From a group's info, back returns to that group.
     */
    fun startWithContact(contact: ChatContact) {
        if (contact.key.isEmpty() || contact.key == myId) return
        val fromGroupInfo = s.pane == ChatPane.GROUP_MEMBERS
        val savedReturn = if (fromGroupInfo) {
            GroupReturn(s.activeCommonId ?: s.activeGroup?.commonId.orEmpty(), s.activeGroup, s.isGroupAdmin)
        } else {
            null
        }
        val existing = s.threads.firstOrNull { !it.isGroup && it.peer?.key == contact.key && it.key.isNotEmpty() }
        if (existing != null) {
            openThread(existing)
            if (savedReturn != null && savedReturn.commonId.isNotEmpty()) groupReturn = savedReturn
            return
        }
        if (savedReturn != null && savedReturn.commonId.isNotEmpty()) {
            groupReturn = savedReturn
        } else if (!fromGroupInfo && s.pane != ChatPane.THREAD) {
            groupReturn = null
        }
        s.activeCommonId?.takeIf { it.isNotEmpty() }?.let { send(ChatEvents.LEAVE, commonPayload(it)) }
        composer.text = ""
        deleteUnsentUploads(s.pendingMedia)
        messagesTimeout?.cancel()
        change {
            copy(
                pane = ChatPane.THREAD,
                activePeer = contact,
                activeCommonId = null,
                activeGroup = null,
                isGroupAdmin = false,
                isStopped = false,
                stopReason = null,
                messages = emptyList(),
                messagesStatus = ChatLoad.READY,
                editingId = null,
                replyTo = null,
                pendingMedia = emptyList(),
                pendingLocation = null,
                contacts = contacts.filterNot { it.key == contact.key },
            )
        }
    }

    fun retryMessages() {
        val commonId = s.activeCommonId
        if (commonId == null) {
            s.activePeer?.let(::startWithContact)
            return
        }
        change { copy(messagesStatus = ChatLoad.LOADING, messages = emptyList()) }
        requestMessages(commonId)
    }

    private fun requestMessages(commonId: String) {
        messagesTimeout = arm(messagesTimeout) {
            change { if (messagesStatus == ChatLoad.LOADING && messages.isEmpty()) copy(messagesStatus = ChatLoad.ERROR) else this }
        }
        send(ChatEvents.JOIN, commonPayload(commonId))
        send(
            ChatEvents.GET_MESSAGES,
            buildJsonObject {
                put("commonId", commonId)
                put("page", 1)
                put("limit", ChatLimits.MESSAGE_PAGE_SIZE)
            },
        )
        send(ChatEvents.READ, commonPayload(commonId))
    }

    private fun closeThread() {
        groupReturn = null
        leaveActive()
        composer.text = ""
        deleteUnsentUploads(s.pendingMedia)
        change {
            copy(
                pane = ChatPane.INBOX,
                activeCommonId = null,
                activePeer = null,
                activeGroup = null,
                isGroupAdmin = false,
                isStopped = false,
                stopReason = null,
                messages = emptyList(),
                editingId = null,
                replyTo = null,
                pendingMedia = emptyList(),
                pendingLocation = null,
                messagesStatus = ChatLoad.LOADING,
            )
        }
    }

    private fun restoreGroupInfo() {
        val saved = groupReturn ?: return
        groupReturn = null
        val active = s.activeCommonId
        if (!active.isNullOrEmpty() && active != saved.commonId) send(ChatEvents.LEAVE, commonPayload(active))
        composer.text = ""
        deleteUnsentUploads(s.pendingMedia)
        change {
            copy(
                pane = ChatPane.GROUP_MEMBERS,
                activeCommonId = saved.commonId,
                activeGroup = saved.group,
                activePeer = null,
                isGroupAdmin = saved.isGroupAdmin,
                isStopped = false,
                stopReason = null,
                messages = emptyList(),
                messagesStatus = ChatLoad.LOADING,
                editingId = null,
                replyTo = null,
                pendingMedia = emptyList(),
                pendingLocation = null,
            )
        }
        requestMessages(saved.commonId)
    }

    private fun leaveActive() {
        val commonId = s.activeCommonId?.takeIf { it.isNotEmpty() } ?: return
        send(ChatEvents.LEAVE, commonPayload(commonId))
    }

    // Attachments

    /**
     * Checks and stores files picked from [source] for the message being written. At most
     * [ChatLimits.MAX_FILES] go with one message; a picture over its limit is shrunk first.
     */
    fun addPicked(files: List<LocalFile>, source: ChatPickSource) {
        if (!s.canAttach || files.isEmpty()) return
        val allowed = when (source) {
            ChatPickSource.PDF -> ChatAttachmentKind.PDF_EXTENSIONS to ChatNotice.InvalidPdf
            ChatPickSource.DOCUMENT -> ChatAttachmentKind.DOCUMENT_EXTENSIONS to ChatNotice.InvalidDocument
            else -> null
        }
        if (allowed != null && files.any { extensionOf(it.name) !in allowed.first }) {
            notify(allowed.second)
            return
        }
        val remaining = s.remainingFiles
        if (remaining <= 0 || files.size > remaining) {
            notify(ChatNotice.MaxFiles)
            return
        }
        val fallback = when (source) {
            ChatPickSource.PHOTOS -> ChatAttachmentKind.IMAGE
            ChatPickSource.VIDEOS -> ChatAttachmentKind.VIDEO
            else -> null
        }
        change { copy(uploading = true) }
        scope.launch {
            try {
                val staged = mutableListOf<Pair<LocalFile, ChatAttachmentKind>>()
                for (file in files) {
                    val kind = ChatAttachmentKind.detect(file.name, file.mimeType) ?: fallback
                    if (kind == null) {
                        notify(ChatNotice.InvalidMedia)
                        return@launch
                    }
                    var ready = file
                    if (kind == ChatAttachmentKind.IMAGE && file.size > kind.maxBytes) {
                        ready = shrinker.shrink(file, kind.maxBytes) ?: file
                    }
                    if (ready.size > kind.maxBytes) {
                        notify(ChatNotice.TooLarge(kind.maxMegabytes))
                        return@launch
                    }
                    staged += ready to kind
                }
                val stored = staged.map { (file, _) -> uploads.uploadWithThumbnail(File(file.path), file.mimeType, UPLOAD_FOLDER) }
                val address = s.pendingLocation?.address?.trim()
                if (address != null && composer.text.trim() == address) composer.text = ""
                change {
                    copy(
                        pendingLocation = null,
                        pendingMedia = pendingMedia + staged.mapIndexed { index, (file, kind) ->
                            PendingChatMedia(file.path, file.name, kind, stored[index].key, stored[index].thumbnail)
                        },
                    )
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                notify(ChatNotice.UploadFailed)
            } finally {
                change { copy(uploading = false) }
            }
        }
    }

    fun removePending(index: Int) {
        val removed = s.pendingMedia.getOrNull(index) ?: return
        change { copy(pendingMedia = pendingMedia.filterIndexed { i, _ -> i != index }) }
        deleteUnsentUploads(listOf(removed))
    }

    /** Puts [location] on the message being written; its address becomes the text. */
    fun attachLocation(location: ChatPendingLocation) {
        composer.text = location.address
        deleteUnsentUploads(s.pendingMedia)
        change { copy(pendingLocation = location, editingId = null, pendingMedia = emptyList()) }
    }

    /** Sends [location] at once, as the location picker of the Flutter app does. */
    fun shareLocation(location: ChatPendingLocation) {
        attachLocation(location)
        send()
    }

    fun clearPendingLocation() {
        val address = s.pendingLocation?.address?.trim()
        if (address != null && composer.text.trim() == address) composer.text = ""
        change { copy(pendingLocation = null) }
    }

    // Writing

    fun beginReply(message: ChatMessage) {
        if (s.isStopped || message.isSystem) return
        composer.text = ""
        change { copy(replyTo = message, editingId = null) }
    }

    fun beginEdit(message: ChatMessage) {
        if (!canEdit(message)) return
        composer.text = message.text
        deleteUnsentUploads(s.pendingMedia)
        change { copy(editingId = message.key, replyTo = null, pendingMedia = emptyList(), pendingLocation = null) }
    }

    fun cancelComposeExtra() {
        if (s.editingId != null) composer.text = ""
        change { copy(editingId = null, replyTo = null) }
    }

    fun canEdit(message: ChatMessage): Boolean =
        ChatState.canEdit(message, myId, s.isStopped, s.editWindowMinutes, now())

    /** Sends the message being written, or the change of the one being edited. */
    fun send() {
        val peer = s.activePeer
        val group = s.activeGroup
        val groupChat = s.isGroupChat
        val text = composer.text.trim()
        if ((!groupChat && peer == null) || s.isStopped || s.uploading) return

        val editing = s.editingId
        if (editing != null) {
            if (text.isEmpty()) return
            if (text.length > ChatLimits.MESSAGE_MAX) {
                notify(ChatNotice.TooLong)
                return
            }
            send(
                ChatEvents.EDIT,
                buildJsonObject {
                    put("messageId", editing)
                    put("msg", text)
                },
            )
            composer.text = ""
            change { copy(editingId = null, replyTo = null) }
            return
        }

        val location = s.pendingLocation
        val outgoing = location?.address?.trim() ?: text
        if (outgoing.isEmpty() && location == null && s.pendingMedia.isEmpty()) return
        if (text.length > ChatLimits.MESSAGE_MAX) {
            notify(ChatNotice.TooLong)
            return
        }
        if (location == null && s.pendingMedia.any { it.uploadedKey.isNullOrEmpty() }) {
            notify(ChatNotice.UploadFailed)
            return
        }
        val media = if (location == null) {
            s.pendingMedia.map { item ->
                ChatMediaItem(media = item.uploadedKey, name = item.sentName, thumbnail = item.thumbnail?.trim()?.takeIf { it.isNotEmpty() }, caption = "")
            }
        } else {
            emptyList()
        }
        val type = when {
            location != null -> ChatMessageType.LOCATION
            media.size > 1 -> ChatMessageType.MULTIPLE
            media.size == 1 -> s.pendingMedia.first().kind.messageType
            else -> ChatMessageType.TEXT
        }
        val reply = s.replyTo
        val commonId = s.activeCommonId
        val to = if (groupChat) group?.key?.takeIf { it.isNotEmpty() } else peer?.key
        val payload = buildJsonObject {
            to?.let { put("to", it) }
            commonId?.let { put("commonId", it) }
            putJsonObject("messageData") {
                put("msg", outgoing)
                put("msgType", type.value)
                putJsonArray("media") {
                    media.forEach { item ->
                        addJsonObject {
                            put("media", item.key)
                            put("name", item.displayName)
                            item.thumbnail?.let { put("thumbnail", it) }
                            put("caption", "")
                        }
                    }
                }
                location?.let {
                    put("latitude", it.latitude)
                    put("longitude", it.longitude)
                }
            }
            reply?.let { put("replyMsgId", it.key) }
        }
        val optimistic = ChatMessage(
            id = "${ChatMessage.LOCAL_ID_PREFIX}${now().toEpochMilliseconds()}-${++localCounter}",
            from = myId,
            to = if (groupChat) group?.key.orEmpty() else peer?.key.orEmpty(),
            commonId = commonId.orEmpty(),
            messageData = ChatMessageData(msg = outgoing, msgType = type.value, media = media, latitude = location?.latitude, longitude = location?.longitude),
            createdAt = now(),
        )
        send(if (reply == null) ChatEvents.SEND else ChatEvents.REPLY, payload)
        composer.text = ""
        change {
            copy(
                replyTo = null,
                pendingMedia = emptyList(),
                pendingLocation = null,
                messages = messages + optimistic,
                messagesStatus = ChatLoad.READY,
            )
        }
    }

    fun deleteMessage(messageId: String) {
        send(ChatEvents.DELETE_MESSAGE, buildJsonObject { put("messageId", messageId) })
    }

    fun clearChat() {
        val commonId = s.activeCommonId ?: return
        send(ChatEvents.CLEAR, commonPayload(commonId))
        change { copy(messages = emptyList(), messagesStatus = ChatLoad.READY) }
    }

    fun deleteConversation() {
        val commonId = s.activeCommonId ?: return
        send(ChatEvents.DELETE_CONVERSATION, commonPayload(commonId))
        send(ChatEvents.LEAVE, commonPayload(commonId))
        deleteUnsentUploads(s.pendingMedia)
        change {
            copy(
                pane = ChatPane.INBOX,
                activeCommonId = null,
                activePeer = null,
                activeGroup = null,
                isGroupAdmin = false,
                isStopped = false,
                stopReason = null,
                messages = emptyList(),
                editingId = null,
                replyTo = null,
                pendingMedia = emptyList(),
                threads = threads.filterNot { it.key == commonId },
            )
        }
        composer.text = ""
        hub.refreshInbox()
    }

    /** Scrolls to the message a reply quotes and marks it for a moment. */
    fun focusMessage(messageId: String?) {
        if (messageId.isNullOrEmpty()) return
        if (s.messages.none { it.key == messageId && !it.deleted }) {
            notify(ChatNotice.OriginalUnavailable)
            return
        }
        highlightJob?.cancel()
        change { copy(highlightedMessageId = messageId, scrollToMessageId = messageId, scrollTick = scrollTick + 1) }
        highlightJob = scope.launch {
            delay(HIGHLIGHT)
            change { copy(highlightedMessageId = null, scrollToMessageId = null) }
        }
    }

    // Groups

    fun openCreateGroup() {
        if (!canCreateGroup) return
        groupName.text = ""
        groupDescription.text = ""
        change {
            copy(
                pane = ChatPane.CREATE_GROUP,
                eligibleQuery = "",
                eligibleContacts = emptyList(),
                eligibleStatus = ChatLoad.LOADING,
                eligiblePage = 1,
                eligibleHasMore = true,
                selectedMemberIds = emptyList(),
                submittingGroup = false,
                groupNameError = null,
                groupMembersError = null,
            )
        }
        loadEligibleContacts("")
    }

    fun onEligibleSearchChanged(value: String) {
        searchDebounce?.cancel()
        searchDebounce = scope.launch {
            delay(SEARCH_DEBOUNCE)
            loadEligibleContacts(value)
        }
    }

    fun loadEligibleContacts(search: String? = null) {
        val query = search ?: s.eligibleQuery
        val generation = ++eligibleGeneration
        eligibleRequests.addLast(EligibleRequest(generation, 1, query.trim()))
        change {
            copy(
                eligibleQuery = query,
                eligibleStatus = ChatLoad.LOADING,
                eligibleContacts = emptyList(),
                eligiblePage = 1,
                eligibleHasMore = true,
                eligibleLoadingMore = false,
            )
        }
        requestEligible(1, query)
    }

    fun loadMoreEligibleContacts() {
        if (s.eligibleLoadingMore || !s.eligibleHasMore || s.eligibleStatus != ChatLoad.READY) return
        if (eligibleRequests.isNotEmpty()) return
        val page = s.eligiblePage + 1
        eligibleRequests.addLast(EligibleRequest(eligibleGeneration, page, s.eligibleQuery.trim()))
        change { copy(eligibleLoadingMore = true) }
        requestEligible(page, s.eligibleQuery)
    }

    private fun requestEligible(page: Int, query: String) {
        eligibleTimeout = arm(eligibleTimeout) {
            val request = eligibleRequests.removeFirstOrNull()
            if (request != null && request.generation != eligibleGeneration) return@arm
            change { copy(eligibleStatus = if (eligibleContacts.isEmpty()) ChatLoad.ERROR else eligibleStatus, eligibleLoadingMore = false) }
        }
        send(ChatEvents.GET_GROUP_ELIGIBLE_CONTACTS, pagePayload(query, page, ChatLimits.ELIGIBLE_PAGE_SIZE))
    }

    fun toggleMember(id: String) {
        if (id.isEmpty()) return
        change {
            copy(selectedMemberIds = if (id in selectedMemberIds) selectedMemberIds - id else selectedMemberIds + id, groupMembersError = null)
        }
    }

    fun submitCreateGroup() {
        val name = groupName.text.trim()
        val description = groupDescription.text.trim()
        var nameError = chatGroupNameError(name)
        val membersError = if (s.selectedMemberIds.isEmpty()) ChatGroupError.MIN_MEMBERS else null
        if (description.length > ChatLimits.GROUP_DESCRIPTION_MAX && nameError == null) nameError = ChatGroupError.DESCRIPTION_MAX
        if (nameError != null || membersError != null) {
            change { copy(groupNameError = nameError, groupMembersError = membersError) }
            return
        }
        change { copy(submittingGroup = true, groupNameError = null, groupMembersError = null) }
        send(
            ChatEvents.CREATE_GROUP,
            buildJsonObject {
                put("name", name)
                if (description.isNotEmpty()) put("description", description)
                putJsonArray("memberIds") { s.selectedMemberIds.forEach { add(JsonPrimitive(it)) } }
            },
        )
    }

    fun openGroupMembers() {
        val commonId = s.activeCommonId ?: return
        if (!s.isGroupChat) return
        change { copy(pane = ChatPane.GROUP_MEMBERS, groupMembersStatus = ChatLoad.LOADING) }
        requestGroupMembers(commonId)
    }

    fun openAddMembers() {
        if (!s.isGroupAdmin) return
        change {
            copy(
                pane = ChatPane.ADD_MEMBERS,
                eligibleQuery = "",
                eligibleContacts = emptyList(),
                eligibleStatus = ChatLoad.LOADING,
                selectedMemberIds = emptyList(),
                submittingGroup = false,
                groupMembersError = null,
            )
        }
        loadEligibleContacts("")
    }

    fun submitAddMembers() {
        val commonId = s.activeCommonId
        if (commonId == null || s.selectedMemberIds.isEmpty()) {
            change { copy(groupMembersError = ChatGroupError.MIN_MEMBERS) }
            return
        }
        change { copy(submittingGroup = true, groupMembersError = null) }
        send(
            ChatEvents.ADD_GROUP_MEMBERS,
            buildJsonObject {
                put("commonId", commonId)
                putJsonArray("memberIds") { s.selectedMemberIds.forEach { add(JsonPrimitive(it)) } }
            },
        )
    }

    fun removeGroupMember(memberId: String) {
        val commonId = s.activeCommonId ?: return
        if (memberId.isEmpty() || !s.isGroupAdmin) return
        send(
            ChatEvents.REMOVE_GROUP_MEMBER,
            buildJsonObject {
                put("commonId", commonId)
                put("memberId", memberId)
            },
        )
    }

    fun leaveGroup() {
        val commonId = s.activeCommonId ?: return
        if (s.isGroupAdmin) return
        send(ChatEvents.LEAVE_GROUP, commonPayload(commonId))
    }

    fun deleteGroup() {
        val commonId = s.activeCommonId ?: return
        if (!s.isGroupAdmin) return
        send(ChatEvents.DELETE_GROUP, commonPayload(commonId))
    }

    fun openEditGroup() {
        val group = s.activeGroup ?: return
        if (!s.isGroupAdmin) return
        groupName.text = group.displayName
        groupDescription.text = group.description.orEmpty()
        change {
            copy(pane = ChatPane.EDIT_GROUP, groupImagePath = group.image, groupImageLocal = null, submittingGroup = false, groupNameError = null)
        }
    }

    /** A new picture for the group, shown at once and stored when the form is saved. */
    fun chooseGroupImage(file: LocalFile) {
        if (file.size > ChatLimits.MAX_IMAGE_BYTES) {
            notify(ChatNotice.TooLarge(ChatAttachmentKind.IMAGE.maxMegabytes))
            return
        }
        change { copy(groupImageLocal = file) }
    }

    fun clearGroupImage() = change { copy(groupImagePath = null, groupImageLocal = null) }

    fun submitEditGroup() {
        val commonId = s.activeCommonId ?: return
        val name = groupName.text.trim()
        val description = groupDescription.text.trim()
        val nameError = chatGroupNameError(name)
            ?: if (description.length > ChatLimits.GROUP_DESCRIPTION_MAX) ChatGroupError.DESCRIPTION_MAX else null
        if (nameError != null) {
            change { copy(groupNameError = nameError) }
            return
        }
        change { copy(submittingGroup = true, groupNameError = null) }
        scope.launch {
            var image = s.groupImagePath
            val local = s.groupImageLocal
            if (local != null) {
                image = try {
                    uploads.uploadImage(File(local.path), local.mimeType, GROUP_IMAGE_FOLDER)
                } catch (cancelled: CancellationException) {
                    throw cancelled
                } catch (_: Exception) {
                    notify(ChatNotice.UploadFailed)
                    change { copy(submittingGroup = false) }
                    return@launch
                }
            }
            val previous = s.activeGroup?.image.orEmpty().trim()
            if (previous.isNotEmpty() && previous != image.orEmpty().trim()) replacedGroupImageKey = previous
            send(
                ChatEvents.UPDATE_GROUP,
                buildJsonObject {
                    put("commonId", commonId)
                    put("name", name)
                    put("description", description)
                    put("image", image.orEmpty())
                },
            )
        }
    }

    private fun requestGroupMembers(commonId: String) {
        membersTimeout = arm(membersTimeout) {
            change { if (groupMembersStatus == ChatLoad.LOADING) copy(groupMembersStatus = ChatLoad.ERROR) else this }
        }
        send(ChatEvents.GET_GROUP_MEMBERS, commonPayload(commonId))
    }

    // Events

    private fun handle(message: SocketMessage) {
        val payload = message.payload as? JsonObject ?: JsonObject(emptyMap())
        when (message.event) {
            ChatEvents.INBOX -> onInbox(payload)
            ChatEvents.CONTACTS -> onContacts(payload)
            ChatEvents.MESSAGES -> onMessages(payload)
            ChatEvents.MESSAGE -> onMessage(payload)
            ChatEvents.MESSAGE_EDITED -> onMessageEdited(payload)
            ChatEvents.MESSAGE_DELETED -> onMessageDeleted(payload)
            ChatEvents.INBOX_UPDATED -> onInboxUpdated(payload)
            ChatEvents.CONVERSATION_STOPPED -> onStopped(payload)
            ChatEvents.CONVERSATION_RESUMED -> onResumed(payload)
            ChatEvents.CLEARED -> onCleared(payload)
            ChatEvents.CONVERSATION_DELETED -> onConversationDeleted(payload)
            ChatEvents.ERROR -> onError(payload)
            ChatEvents.GROUP_ELIGIBLE_CONTACTS -> onGroupEligible(payload)
            ChatEvents.GROUP_MEMBERS -> onGroupMembers(payload)
            ChatEvents.GROUP_CREATED -> onGroupCreated(payload)
            ChatEvents.GROUP_UPDATED -> onGroupUpdated(payload)
            ChatEvents.GROUP_DELETED -> closeRemovedGroup(payload.text("commonId"))
            ChatEvents.GROUP_REMOVED -> {
                closeRemovedGroup(payload.text("commonId"))
                if (payload.flag("left")) notify(ChatNotice.GroupLeft)
            }
            ChatEvents.GROUP_MEMBERS_UPDATED -> onGroupMembersUpdated(payload)
        }
    }

    private fun onInbox(payload: JsonObject) {
        inboxTimeout?.cancel()
        val rows = payload.rows(ChatThread.serializer()).filter { it.key.isNotEmpty() }
        val meta = payload.obj("meta")
        val page = meta?.number("page") ?: 1
        val limit = meta?.number("limit") ?: ChatLimits.INBOX_PAGE_SIZE
        val total = meta?.number("total") ?: rows.size
        val activeId = s.activeCommonId
        val normalized = rows.map { if (activeId != null && it.key == activeId) it.copy(unreadCount = 0) else it }
        val active = activeId?.let { id -> rows.firstOrNull { it.key == id } }
        change {
            val merged = if (page <= 1) normalized else threads + normalized.filter { row -> threads.none { it.key == row.key } }
            var next = copy(
                threads = merged,
                inboxStatus = ChatLoad.READY,
                inboxPage = page,
                inboxHasMore = rows.isNotEmpty() && page * limit < total,
                inboxLoadingMore = false,
            )
            if (active != null) {
                val group = active.isGroup
                next = next.copy(
                    activePeer = if (group) null else active.peer ?: activePeer,
                    activeGroup = if (group) active.group ?: activeGroup else null,
                    isGroupAdmin = group && (active.isGroupAdmin == true || (active.group?.createdBy != null && active.group.createdBy == myId)),
                    isStopped = !group && active.stopped,
                    stopReason = if (group) null else active.stopReason,
                )
            }
            next
        }
        if (active != null && active.unread > 0) send(ChatEvents.READ, commonPayload(active.key))
    }

    private fun onContacts(payload: JsonObject) {
        contactsTimeout?.cancel()
        val request = contactRequests.removeFirstOrNull()
        if (request != null && request.generation != contactGeneration) return
        val page = request?.page ?: 1
        val incoming = payload.rows(ChatContact.serializer()).filter { it.key.isNotEmpty() }
        val meta = payload.obj("meta")
        val total = meta?.number("total") ?: incoming.size
        val limit = meta?.number("limit") ?: ChatLimits.CONTACT_PAGE_SIZE
        change {
            val merged = if (page <= 1) incoming else contacts + incoming.filter { row -> contacts.none { it.key == row.key } }
            copy(
                contacts = merged,
                contactsStatus = ChatLoad.READY,
                contactsPage = page,
                contactsHasMore = incoming.isNotEmpty() && page * limit < total,
                contactsLoadingMore = false,
            )
        }
    }

    private fun onMessages(payload: JsonObject) {
        val conversation = payload.obj("conversation") ?: JsonObject(emptyMap())
        val commonId = conversation.text("commonId")
        val activeId = s.activeCommonId
        if (activeId.isNullOrEmpty() || commonId != activeId) return
        messagesTimeout?.cancel()
        val messages = payload.rows(ChatMessage.serializer()).filter { it.key.isNotEmpty() && !it.deleted }
        val window = payload.obj("meta")?.number("editWindowMinutes")
        val groupId = isGroupCommonId(commonId)
        val stopped = !groupId && conversation.flag("isStopped")
        val reason = if (groupId) null else conversation.text("stopReason")
        val group = decodeOrNull(ChatGroup.serializer(), conversation["group"])
        val groupChat = groupId || conversation.text("conversationType") == ChatThread.GROUP || group != null
        val known = conversation.isNotEmpty()
        val conversationAdmin = conversation.flag("isGroupAdmin") || (group?.createdBy != null && group.createdBy == myId)
        change {
            copy(
                messages = messages,
                messagesStatus = ChatLoad.READY,
                editWindowMinutes = window ?: editWindowMinutes,
                isStopped = if (known) stopped else isStopped,
                stopReason = if (known && (groupChat || reason == null)) null else reason ?: stopReason,
                activeGroup = group ?: if (known && !groupChat) null else activeGroup,
                isGroupAdmin = groupChat && conversationAdmin,
                threads = threads.map { row ->
                    if (row.key == commonId) {
                        row.copy(isStopped = stopped, stopReason = reason, group = group ?: row.group, isGroupAdmin = conversationAdmin)
                    } else {
                        row
                    }
                },
            )
        }
    }

    private fun onMessage(payload: JsonObject) {
        val message = decodeOrNull(ChatMessage.serializer(), payload) ?: return
        if (message.conversation.isEmpty() || message.deleted) return
        val peerId = s.activePeer?.key
        val activeId = s.activeCommonId
        val openedNew = activeId.isNullOrEmpty() &&
            !peerId.isNullOrEmpty() &&
            !isGroupCommonId(message.conversation) &&
            (message.sender == myId || message.to == myId) &&
            (message.sender == peerId || message.to == peerId)
        if (!openedNew && activeId != message.conversation) return
        change {
            val withoutLocal = mutableListOf<ChatMessage>()
            var droppedLocal = false
            messages.forEach { item ->
                if (!droppedLocal && item.key != message.key && sameOutgoing(item, message)) {
                    droppedLocal = true
                } else {
                    withoutLocal += item
                }
            }
            val next = if (withoutLocal.any { it.key == message.key }) {
                withoutLocal.map { if (it.key == message.key) message else it }
            } else {
                withoutLocal + message
            }
            val known = threads.any { it.key == message.conversation }
            val rows = if (known) {
                threads.map { row ->
                    if (row.key == message.conversation) row.copy(unreadCount = 0, lastMessage = message, updatedAt = message.createdAt ?: row.updatedAt) else row
                }
            } else {
                listOf(
                    ChatThread(
                        commonId = message.conversation,
                        conversationTypeField = if (isGroupCommonId(message.conversation)) ChatThread.GROUP else ChatThread.DIRECT,
                        peer = activePeer,
                        group = activeGroup,
                        isGroupAdmin = isGroupAdmin,
                        lastMessage = message,
                        updatedAt = message.createdAt,
                    ),
                ) + threads
            }
            copy(
                activeCommonId = if (openedNew) message.conversation else activeCommonId,
                messages = next,
                messagesStatus = ChatLoad.READY,
                threads = rows,
            )
        }
        if (openedNew) {
            requestMessages(message.conversation)
        } else if (message.sender != myId) {
            send(ChatEvents.READ, commonPayload(message.conversation))
        }
    }

    private fun onMessageEdited(payload: JsonObject) {
        val message = decodeOrNull(ChatMessage.serializer(), payload) ?: return
        change {
            if (message.deleted) {
                copy(messages = messages.filterNot { it.key == message.key })
            } else {
                copy(messages = messages.map { if (it.key == message.key) message else it })
            }
        }
    }

    private fun onMessageDeleted(payload: JsonObject) {
        val id = payload.text("_id") ?: return
        change {
            copy(
                messages = messages.filterNot { it.key == id },
                editingId = if (editingId == id) null else editingId,
                replyTo = if (replyTo?.key == id) null else replyTo,
            )
        }
    }

    private fun onInboxUpdated(payload: JsonObject) {
        val commonId = payload.text("commonId")
        if (commonId != null && commonId == s.activeCommonId) {
            change { copy(threads = threads.map { if (it.key == commonId) it.copy(unreadCount = 0) else it }) }
            send(ChatEvents.READ, commonPayload(commonId))
        }
        if (s.pane == ChatPane.CONTACTS) loadContacts(s.contactQuery)
    }

    private fun onStopped(payload: JsonObject) {
        val commonId = payload.text("commonId")
        if (isGroupCommonId(commonId)) return
        val reason = payload.text("stopReason") ?: ChatStopNotice.GUARD_SITE_CHANGED
        if (commonId != null && commonId == s.activeCommonId) change { copy(isStopped = true, stopReason = reason) }
    }

    private fun onResumed(payload: JsonObject) {
        val commonId = payload.text("commonId")
        val active = commonId != null && commonId == s.activeCommonId
        change {
            copy(
                isStopped = if (active) false else isStopped,
                stopReason = if (active) null else stopReason,
                threads = threads.map { if (it.key == commonId) it.copy(isStopped = false, stopReason = null) else it },
            )
        }
    }

    private fun onCleared(payload: JsonObject) {
        val commonId = payload.text("commonId")
        if (commonId != null && commonId == s.activeCommonId) change { copy(messages = emptyList(), messagesStatus = ChatLoad.READY) }
    }

    private fun onConversationDeleted(payload: JsonObject) {
        val commonId = payload.text("commonId") ?: return
        if (commonId == s.activeCommonId) {
            composer.text = ""
            deleteUnsentUploads(s.pendingMedia)
            change {
                copy(
                    pane = ChatPane.INBOX,
                    activeCommonId = null,
                    activePeer = null,
                    activeGroup = null,
                    isGroupAdmin = false,
                    messages = emptyList(),
                    editingId = null,
                    replyTo = null,
                    pendingMedia = emptyList(),
                    threads = threads.filterNot { it.key == commonId },
                )
            }
            return
        }
        change { copy(threads = threads.filterNot { it.key == commonId }) }
    }

    private fun onError(payload: JsonObject) {
        val event = payload.text("event").orEmpty()
        val text = payload.text("message")
        when (event) {
            ChatEvents.GET_INBOX -> if (s.threads.isEmpty()) {
                inboxTimeout?.cancel()
                change { copy(inboxStatus = ChatLoad.ERROR) }
            }
            ChatEvents.GET_CONTACTS -> {
                contactsTimeout?.cancel()
                val request = contactRequests.removeFirstOrNull()
                if (request != null && request.generation != contactGeneration) return
                change { if (contacts.isEmpty()) copy(contactsStatus = ChatLoad.ERROR, contactsLoadingMore = false) else copy(contactsLoadingMore = false) }
            }
            ChatEvents.GET_MESSAGES -> if (s.messages.isEmpty()) {
                messagesTimeout?.cancel()
                change { copy(messagesStatus = ChatLoad.ERROR) }
            }
            ChatEvents.GET_GROUP_ELIGIBLE_CONTACTS -> {
                eligibleTimeout?.cancel()
                val request = eligibleRequests.removeFirstOrNull()
                if (request != null && request.generation != eligibleGeneration) return
                change { copy(eligibleStatus = if (eligibleContacts.isEmpty()) ChatLoad.ERROR else eligibleStatus, eligibleLoadingMore = false) }
            }
            ChatEvents.GET_GROUP_MEMBERS -> {
                membersTimeout?.cancel()
                change { copy(groupMembersStatus = ChatLoad.ERROR) }
            }
            ChatEvents.CREATE_GROUP, ChatEvents.UPDATE_GROUP, ChatEvents.ADD_GROUP_MEMBERS -> {
                replacedGroupImageKey = null
                change { copy(submittingGroup = false) }
            }
        }
        if (event == ChatEvents.SEND || event == ChatEvents.REPLY) change { copy(messages = messages.filterNot { it.isLocal }) }
        if (!text.isNullOrEmpty()) notify(ChatNotice.Server(text))
    }

    private fun onGroupEligible(payload: JsonObject) {
        eligibleTimeout?.cancel()
        val request = eligibleRequests.removeFirstOrNull()
        val search = payload.text("search")?.trim().orEmpty()
        if (request != null && (request.generation != eligibleGeneration || request.query != search)) return
        val page = request?.page ?: 1
        val incoming = payload.rows(ChatContact.serializer()).filter { it.key.isNotEmpty() }
        val meta = payload.obj("meta")
        val total = meta?.number("total") ?: incoming.size
        val limit = meta?.number("limit") ?: ChatLimits.ELIGIBLE_PAGE_SIZE
        change {
            val merged = if (page <= 1) incoming else eligibleContacts + incoming.filter { row -> eligibleContacts.none { it.key == row.key } }
            copy(
                eligibleContacts = merged,
                eligibleStatus = ChatLoad.READY,
                eligiblePage = page,
                eligibleHasMore = incoming.isNotEmpty() && page * limit < total,
                eligibleLoadingMore = false,
            )
        }
    }

    private fun onGroupMembers(payload: JsonObject) {
        membersTimeout?.cancel()
        val group = decodeOrNull(ChatGroup.serializer(), payload["group"]) ?: s.activeGroup
        val members = (payload["members"] as? JsonArray).orEmpty().mapNotNull { decodeOrNull(ChatContact.serializer(), it) }.filter { it.key.isNotEmpty() }
        val admin = payload.flag("isGroupAdmin") || (group?.createdBy != null && group.createdBy == myId)
        change {
            copy(
                activeGroup = group,
                isGroupAdmin = admin,
                groupMembers = members,
                groupMembersStatus = ChatLoad.READY,
                threads = patchGroup(threads, payload.text("commonId") ?: group?.commonId, group),
            )
        }
    }

    // Every member hears of a new group; only its creator leaves the form for the inbox. The
    // inbox itself is asked for again by the hub.
    private fun onGroupCreated(payload: JsonObject) {
        val group = decodeOrNull(ChatGroup.serializer(), payload["group"])
        if (group?.createdBy != myId && !s.submittingGroup) return
        groupName.text = ""
        groupDescription.text = ""
        change { copy(pane = ChatPane.INBOX, submittingGroup = false, selectedMemberIds = emptyList(), groupNameError = null, groupMembersError = null) }
        notify(ChatNotice.GroupCreated)
        loadInbox()
    }

    private fun onGroupUpdated(payload: JsonObject) {
        val group = decodeOrNull(ChatGroup.serializer(), payload["group"]) ?: return
        val commonId = payload.text("commonId") ?: group.commonId
        val active = s.activeCommonId == commonId
        if (payload.flag("saved")) {
            change {
                copy(
                    pane = if (active && pane == ChatPane.EDIT_GROUP) ChatPane.THREAD else pane,
                    submittingGroup = false,
                    activeGroup = if (active) group else activeGroup,
                    groupNameError = null,
                    threads = patchGroup(threads, commonId, group),
                )
            }
            notify(ChatNotice.GroupUpdated)
            deleteReplacedGroupImage(group.image)
            return
        }
        change { copy(activeGroup = if (active) group else activeGroup, threads = patchGroup(threads, commonId, group)) }
    }

    private fun onGroupMembersUpdated(payload: JsonObject) {
        val commonId = payload.text("commonId")
        val group = decodeOrNull(ChatGroup.serializer(), payload["group"])
        change {
            if (group != null) {
                copy(
                    activeGroup = if (commonId != null && commonId == activeCommonId) group else activeGroup,
                    threads = patchGroup(threads, commonId, group),
                    submittingGroup = false,
                )
            } else {
                copy(submittingGroup = false)
            }
        }
        if (commonId == null || commonId != s.activeCommonId) return
        when (s.pane) {
            ChatPane.ADD_MEMBERS -> {
                change { copy(pane = ChatPane.GROUP_MEMBERS, selectedMemberIds = emptyList()) }
                requestGroupMembers(commonId)
            }
            ChatPane.GROUP_MEMBERS -> requestGroupMembers(commonId)
            else -> Unit
        }
    }

    private fun patchGroup(threads: List<ChatThread>, commonId: String?, group: ChatGroup?): List<ChatThread> {
        if (commonId.isNullOrEmpty() || group == null) return threads
        return threads.map { row -> if (row.key == commonId) row.copy(group = group, isGroupAdmin = group.createdBy == myId) else row }
    }

    private fun closeRemovedGroup(commonId: String?) {
        if (commonId.isNullOrEmpty()) return
        if (s.activeCommonId == commonId) {
            composer.text = ""
            deleteUnsentUploads(s.pendingMedia)
            change {
                copy(
                    pane = ChatPane.INBOX,
                    activeCommonId = null,
                    activePeer = null,
                    activeGroup = null,
                    isGroupAdmin = false,
                    messages = emptyList(),
                    groupMembers = emptyList(),
                    editingId = null,
                    replyTo = null,
                    pendingMedia = emptyList(),
                    submittingGroup = false,
                    threads = threads.filterNot { it.key == commonId },
                )
            }
            return
        }
        change { copy(threads = threads.filterNot { it.key == commonId }) }
    }

    // A message shown before the server confirmed it is the same as the confirmed one when the
    // writer, the type and the content agree.
    private fun sameOutgoing(local: ChatMessage, incoming: ChatMessage): Boolean {
        if (!local.isLocal || local.sender != incoming.sender || local.type != incoming.type) return false
        if (local.media.isNotEmpty() || incoming.media.isNotEmpty()) {
            val localKeys = local.media.map { it.key.trim().removePrefix("/") }.sorted()
            val incomingKeys = incoming.media.map { it.key.trim().removePrefix("/") }.sorted()
            return localKeys.isNotEmpty() && localKeys == incomingKeys
        }
        if (local.type == ChatMessageType.LOCATION) return local.latitude == incoming.latitude && local.longitude == incoming.longitude
        return local.text.trim() == incoming.text.trim()
    }

    // Uploads

    private fun deleteUnsentUploads(items: List<PendingChatMedia>) {
        val keys = items.flatMap { listOfNotNull(it.uploadedKey?.trim(), it.thumbnail?.trim()) }.filter { it.isNotEmpty() }.distinct()
        if (keys.isEmpty()) return
        cleanup.launch { uploads.delete(keys) }
    }

    private fun deleteReplacedGroupImage(newImage: String?) {
        val previous = replacedGroupImageKey?.trim().orEmpty()
        replacedGroupImageKey = null
        if (previous.isEmpty() || previous == newImage.orEmpty().trim()) return
        val thumbnail = chatThumbnailKey(previous)
        cleanup.launch { uploads.delete(listOfNotNull(previous, thumbnail?.takeIf { it != previous })) }
    }

    // Helpers

    private fun send(event: String, payload: JsonObject) = hub.send(event, payload)

    private fun notify(notice: ChatNotice) {
        noticeChannel.trySend(notice)
    }

    // The answers come as events; without one in time, the list shows its error.
    private fun arm(previous: Job?, onTimeout: () -> Unit): Job {
        previous?.cancel()
        return scope.launch {
            delay(REQUEST_TIMEOUT)
            onTimeout()
        }
    }

    private fun commonPayload(commonId: String) = buildJsonObject { put("commonId", commonId) }

    private fun pagePayload(query: String, page: Int, limit: Int) = buildJsonObject {
        query.trim().takeIf { it.isNotEmpty() }?.let { put("search", it) }
        put("page", page)
        put("limit", limit)
    }

    private fun <T> JsonObject.rows(serializer: KSerializer<T>): List<T> =
        (this["data"] as? JsonArray).orEmpty().mapNotNull { decodeOrNull(serializer, it) }

    companion object {
        /** How long the chat waits for the answer to a request. */
        val REQUEST_TIMEOUT: Duration = 12.seconds

        val SEARCH_DEBOUNCE: Duration = 350.milliseconds

        /** How long a quoted message stays marked after a tap on its quote. */
        val HIGHLIGHT: Duration = 1600.milliseconds

        /** The storage folder of chat attachments and of a group's picture. */
        const val UPLOAD_FOLDER = "chat"
        const val GROUP_IMAGE_FOLDER = "profile"
    }
}

private fun JsonObject.obj(name: String): JsonObject? = this[name] as? JsonObject

internal fun JsonObject.text(name: String): String? =
    (this[name] as? JsonPrimitive)?.takeUnless { it is JsonNull }?.content

private fun JsonObject.flag(name: String): Boolean = (this[name] as? JsonPrimitive)?.content == "true"

private fun JsonObject.number(name: String): Int? = (this[name] as JsonElement?)?.lenientInt()
