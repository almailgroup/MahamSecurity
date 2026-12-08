package solutions.maham.core.chat

import kotlin.time.Instant
import solutions.maham.core.model.AccountType
import solutions.maham.core.task.LocalFile

/** Which part of the chat is in front. */
enum class ChatPane { INBOX, CONTACTS, THREAD, CREATE_GROUP, GROUP_MEMBERS, ADD_MEMBERS, EDIT_GROUP }

/** Where a list of the chat stands. */
enum class ChatLoad { LOADING, READY, ERROR }

/**
 * An attachment of the message being written: picked, then stored.
 *
 * @property uploadedKey the storage key once stored; [thumbnail] the key of its thumbnail.
 */
data class PendingChatMedia(
    val localPath: String,
    val name: String,
    val kind: ChatAttachmentKind,
    val uploadedKey: String? = null,
    val thumbnail: String? = null,
) {
    /** The name sent with the file: its own, else the stored one's, else one for its kind. */
    val sentName: String
        get() {
            val own = name.trim()
            if (own.isNotEmpty()) return own.substringAfterLast('/')
            val stored = uploadedKey.orEmpty().trim().substringAfterLast('/')
            return stored.ifEmpty { kind.fallbackName }
        }
}

/** A short message the chat shows at the foot of the screen. */
sealed interface ChatNotice {
    data object MaxFiles : ChatNotice

    data object InvalidMedia : ChatNotice

    data object InvalidPdf : ChatNotice

    data object InvalidDocument : ChatNotice

    data object TooLong : ChatNotice

    data object UploadFailed : ChatNotice

    data object OriginalUnavailable : ChatNotice

    data class TooLarge(val megabytes: Long) : ChatNotice

    data object GroupCreated : ChatNotice

    data object GroupUpdated : ChatNotice

    data object GroupLeft : ChatNotice

    /** The server's own translated text of a refusal. */
    data class Server(val text: String) : ChatNotice
}

/**
 * Everything the chat screen shows (the Flutter `ChatState`).
 *
 * @property activeCommonId the open conversation; null for a new one-to-one conversation that
 *   has no message yet, which the server creates with the first one.
 * @property scrollTick raised each time the conversation is asked to scroll to [scrollToMessageId].
 */
data class ChatState(
    val pane: ChatPane = ChatPane.INBOX,
    val inboxStatus: ChatLoad = ChatLoad.LOADING,
    val contactsStatus: ChatLoad = ChatLoad.LOADING,
    val messagesStatus: ChatLoad = ChatLoad.LOADING,
    val threads: List<ChatThread> = emptyList(),
    val inboxPage: Int = 1,
    val inboxHasMore: Boolean = true,
    val inboxLoadingMore: Boolean = false,
    val contacts: List<ChatContact> = emptyList(),
    val contactsPage: Int = 1,
    val contactsHasMore: Boolean = true,
    val contactsLoadingMore: Boolean = false,
    val messages: List<ChatMessage> = emptyList(),
    val filter: ChatInboxFilter = ChatInboxFilter.ALL,
    val inboxQuery: String = "",
    val contactQuery: String = "",
    val activeCommonId: String? = null,
    val activePeer: ChatContact? = null,
    val activeGroup: ChatGroup? = null,
    val isGroupAdmin: Boolean = false,
    val isStopped: Boolean = false,
    val stopReason: String? = null,
    val editWindowMinutes: Int = ChatLimits.DEFAULT_EDIT_WINDOW_MINUTES,
    val editingId: String? = null,
    val replyTo: ChatMessage? = null,
    val pendingMedia: List<PendingChatMedia> = emptyList(),
    val pendingLocation: ChatPendingLocation? = null,
    val uploading: Boolean = false,
    val highlightedMessageId: String? = null,
    val scrollToMessageId: String? = null,
    val scrollTick: Int = 0,
    val eligibleContacts: List<ChatContact> = emptyList(),
    val eligibleStatus: ChatLoad = ChatLoad.LOADING,
    val eligibleQuery: String = "",
    val eligiblePage: Int = 1,
    val eligibleHasMore: Boolean = true,
    val eligibleLoadingMore: Boolean = false,
    val selectedMemberIds: List<String> = emptyList(),
    val groupMembers: List<ChatContact> = emptyList(),
    val groupMembersStatus: ChatLoad = ChatLoad.LOADING,
    val submittingGroup: Boolean = false,
    val groupNameError: ChatGroupError? = null,
    val groupMembersError: ChatGroupError? = null,
    val groupImagePath: String? = null,
    val groupImageLocal: LocalFile? = null,
) {
    val isGroupChat: Boolean
        get() = activeGroup != null || isGroupCommonId(activeCommonId)

    /** The unread messages of the loaded rows, the count of the "Unread" chip. */
    val unreadTotal: Int
        get() = threads.sumOf { it.unread }

    /** Files and places can be added while nothing is being edited or uploaded in a running conversation. */
    val canAttach: Boolean
        get() = !isStopped && editingId == null && !uploading

    /** How many more files the message being written can take. */
    val remainingFiles: Int
        get() = (ChatLimits.MAX_FILES - pendingMedia.size).coerceAtLeast(0)

    /** The send button works once there is somebody, or a group, to send to. */
    val canSend: Boolean
        get() = !uploading && (activePeer != null || isGroupChat)

    /**
     * Whether a tap on "Send" with [text] in the composer sends anything: a change of the message
     * being edited needs words; a new message needs words, files or a place.
     */
    fun hasMessageToSend(text: String): Boolean {
        val hasWords = text.isNotBlank()
        return if (editingId != null) hasWords else hasWords || pendingLocation != null || pendingMedia.isNotEmpty()
    }

    /**
     * The rows of the inbox under the chip and the search: groups always, one-to-one
     * conversations once they have a message; the latest first.
     */
    fun visibleThreads(): List<ChatThread> {
        val query = inboxQuery.trim().lowercase()
        return threads.filter { thread ->
            if (!thread.isGroup && !thread.hasMessage) return@filter false
            if (!filter.matches(thread)) return@filter false
            if (query.isEmpty()) return@filter true
            val name = (if (thread.isGroup) thread.group?.name else thread.peer?.name).orEmpty()
            val preview = thread.lastMessage?.text.orEmpty()
            val extra = if (thread.isGroup) thread.group?.description.orEmpty() else "${thread.peer?.email.orEmpty()} ${thread.peer?.mobile.orEmpty()}"
            name.lowercase().contains(query) || preview.lowercase().contains(query) || extra.lowercase().contains(query)
        }.sortedByDescending { it.lastMessage?.createdAt ?: Instant.fromEpochMilliseconds(0) }
    }

    /**
     * True when an empty inbox is empty because of its chip or its search, so it offers "Clear".
     * The Groups chip alone is not: a viewer without groups is offered to create one instead.
     */
    val inboxOffersClear: Boolean
        get() = inboxQuery.isNotBlank() || (filter != ChatInboxFilter.ALL && filter != ChatInboxFilter.GROUPS)

    /**
     * The people a new conversation can start with: the server's contacts without those already
     * in a conversation with messages, and the peers of empty conversations that match the search.
     */
    fun visibleContacts(): List<ChatContact> {
        val query = contactQuery.trim().lowercase()
        val inConversation = threads.filter { it.hasMessage }.mapNotNull { it.peer?.key?.takeIf(String::isNotEmpty) }.toSet()
        val byId = LinkedHashMap<String, ChatContact>()
        contacts.forEach { contact ->
            if (contact.key.isEmpty() || contact.key in inConversation) return@forEach
            byId[contact.key] = contact
        }
        threads.forEach { thread ->
            val peer = thread.peer ?: return@forEach
            if (peer.key.isEmpty() || thread.hasMessage || peer.key in byId) return@forEach
            if (query.isNotEmpty() && !peer.matches(query)) return@forEach
            byId[peer.key] = peer
        }
        return byId.values.toList()
    }

    /** The member candidates, without the viewer, and in "add members" without the current members. */
    fun visibleEligibleContacts(myId: String): List<ChatContact> {
        val currentIds = groupMembers.map { it.key }.toSet()
        val hideCurrent = pane == ChatPane.ADD_MEMBERS
        return eligibleContacts.filter { contact ->
            contact.key.isNotEmpty() && contact.key != myId && (!hideCurrent || contact.key !in currentIds)
        }
    }

    private fun ChatContact.matches(query: String): Boolean =
        displayName.lowercase().contains(query) || email.orEmpty().lowercase().contains(query) || mobile.orEmpty().lowercase().contains(query)

    companion object {
        /** True when the writer of [message] may still change it: a text of [myId], in time, in a running conversation. */
        fun canEdit(message: ChatMessage, myId: String, isStopped: Boolean, editWindowMinutes: Int, now: Instant): Boolean {
            if (message.isSystem || isStopped || message.deleted || message.sender != myId) return false
            if (message.canEdit == false) return false
            if (message.type != ChatMessageType.TEXT) return false
            val createdAt = message.createdAt ?: return false
            return (now - createdAt).inWholeMilliseconds <= editWindowMinutes * MILLIS_PER_MINUTE
        }

        private const val MILLIS_PER_MINUTE = 60_000L
    }
}

/** Who is chatting: the signed-in user's id and account type. */
data class ChatViewer(val id: String, val accountType: AccountType?)
