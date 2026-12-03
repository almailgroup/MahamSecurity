package solutions.maham.core.chat

import solutions.maham.core.model.AccountType
import solutions.maham.core.task.extensionOf

/** The limits of the chat, as the Flutter app and the server's chat validator set them. */
object ChatLimits {
    /** Characters of one text message, also when it is edited. */
    const val MESSAGE_MAX = 2000

    /** Attachments of one message. */
    const val MAX_FILES = 5

    const val MB = 1024L * 1024L
    const val MAX_IMAGE_BYTES = 5 * MB
    const val MAX_VIDEO_BYTES = 30 * MB
    const val MAX_AUDIO_BYTES = 15 * MB
    const val MAX_PDF_BYTES = 30 * MB
    const val MAX_DOCUMENT_BYTES = 30 * MB

    const val GROUP_NAME_MIN = 3
    const val GROUP_NAME_MAX = 100
    const val GROUP_DESCRIPTION_MAX = 500

    /** Rows of one inbox page, the people of one page of the contact list and of the member candidates. */
    const val INBOX_PAGE_SIZE = 20
    const val CONTACT_PAGE_SIZE = 20
    const val ELIGIBLE_PAGE_SIZE = 50

    /** The newest messages a conversation opens with. */
    const val MESSAGE_PAGE_SIZE = 50

    /** Minutes in which the writer may change a text message, until the server says otherwise. */
    const val DEFAULT_EDIT_WINDOW_MINUTES = 15
}

/** The kind of a picked attachment, which decides its size limit and the message type. */
enum class ChatAttachmentKind(val messageType: ChatMessageType, val maxBytes: Long) {
    IMAGE(ChatMessageType.IMAGE, ChatLimits.MAX_IMAGE_BYTES),
    VIDEO(ChatMessageType.VIDEO, ChatLimits.MAX_VIDEO_BYTES),
    AUDIO(ChatMessageType.AUDIO, ChatLimits.MAX_AUDIO_BYTES),
    PDF(ChatMessageType.PDF, ChatLimits.MAX_PDF_BYTES),
    DOCUMENT(ChatMessageType.DOCUMENT, ChatLimits.MAX_DOCUMENT_BYTES);

    /** The largest file in whole megabytes, as the "too large" message names it. */
    val maxMegabytes: Long
        get() = maxBytes / ChatLimits.MB

    /** The name a file gets when it was picked without one. */
    val fallbackName: String
        get() = when (this) {
            PDF -> "file.pdf"
            DOCUMENT -> "file.docx"
            VIDEO -> "file.mp4"
            AUDIO -> "file.mp3"
            IMAGE -> "file.jpg"
        }

    companion object {
        private val IMAGES = setOf("jpg", "jpeg", "png", "gif", "webp", "bmp")
        private val VIDEOS = setOf("mp4", "webm", "mov", "mkv")
        private val AUDIOS = setOf("mp3", "wav", "ogg", "m4a", "aac")
        private val DOCUMENTS = setOf("doc", "docx")

        /** The extensions the PDF and the document pickers accept. */
        val PDF_EXTENSIONS = setOf("pdf")
        val DOCUMENT_EXTENSIONS = DOCUMENTS

        /** By the media type first, then by the extension of [name]; null for anything else. */
        fun detect(name: String, mimeType: String?): ChatAttachmentKind? {
            val mime = mimeType.orEmpty().lowercase()
            when {
                mime.startsWith("image/") -> return IMAGE
                mime.startsWith("video/") -> return VIDEO
                mime.startsWith("audio/") -> return AUDIO
                mime == "application/pdf" -> return PDF
                mime == "application/msword" || mime == "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ->
                    return DOCUMENT
            }
            return when (extensionOf(name)) {
                in IMAGES -> IMAGE
                in VIDEOS -> VIDEO
                in AUDIOS -> AUDIO
                "pdf" -> PDF
                in DOCUMENTS -> DOCUMENT
                else -> null
            }
        }
    }
}

/** What a stored attachment is shown as, from its name and the message type (the Flutter `chatIs…Path`). */
enum class ChatMediaKind { IMAGE, VIDEO, AUDIO, PDF, DOCUMENT, OTHER;

    companion object {
        private val VIDEO_NAME = Regex("""\.(mp4|webm|mov|mkv)(\?|$)""", RegexOption.IGNORE_CASE)
        private val AUDIO_NAME = Regex("""\.(mp3|wav|ogg|m4a|aac)(\?|$)""", RegexOption.IGNORE_CASE)
        private val PDF_NAME = Regex("""\.pdf(\?|$)""", RegexOption.IGNORE_CASE)
        private val DOCUMENT_NAME = Regex("""\.docx?(\?|$)""", RegexOption.IGNORE_CASE)
        private val IMAGE_NAME = Regex("""\.(jpe?g|png|gif|webp|bmp)(\?|$)""", RegexOption.IGNORE_CASE)

        fun isVideo(name: String, type: ChatMessageType?) = type == ChatMessageType.VIDEO || VIDEO_NAME.containsMatchIn(name)

        fun isAudio(name: String, type: ChatMessageType?) = type == ChatMessageType.AUDIO || AUDIO_NAME.containsMatchIn(name)

        fun isPdf(name: String, type: ChatMessageType?) = type == ChatMessageType.PDF || PDF_NAME.containsMatchIn(name)

        fun isDocument(name: String, type: ChatMessageType?) = type == ChatMessageType.DOCUMENT || DOCUMENT_NAME.containsMatchIn(name)

        fun isImage(name: String, type: ChatMessageType?): Boolean {
            if (type == ChatMessageType.PDF || type == ChatMessageType.DOCUMENT || type == ChatMessageType.LOCATION) return false
            if (type == ChatMessageType.IMAGE) return true
            if (isVideo(name, type) || isAudio(name, type) || isPdf(name, null) || isDocument(name, null)) return false
            return IMAGE_NAME.containsMatchIn(name)
        }

        /** How a bubble shows [item] of a message of [type]: a PDF row, a document card, a photo, a video or a file card. */
        fun of(item: ChatMediaItem, type: ChatMessageType): ChatMediaKind {
            val name = item.displayName.ifEmpty { item.key }
            return when {
                isPdf(name, type) || isPdf(item.key, null) -> PDF
                isDocument(name, type) || isDocument(item.key, null) -> DOCUMENT
                isImage(name, type) -> IMAGE
                isVideo(name, type) -> VIDEO
                isAudio(name, type) -> AUDIO
                else -> OTHER
            }
        }
    }
}

/** The last part of a stored path, without a query; empty for the text `null`. */
fun chatFileName(value: String): String {
    val name = value.substringBefore('?').trim().substringAfterLast('/')
    return if (name == "null") "" else name
}

/**
 * The key of the thumbnail the server makes of a stored photo or video: the file's folder,
 * then `thumbnail/`, then its name as a `.webp`. Null for other files and for a thumbnail.
 */
fun chatThumbnailKey(key: String): String? {
    val path = key.substringBefore('?')
    if (path.contains("/thumbnail/")) return null
    if (!THUMBNAIL_SOURCE.containsMatchIn(path)) return null
    val leadingSlash = path.startsWith("/")
    val parts = path.split('/').filter { it.isNotEmpty() }.toMutableList()
    if (parts.isEmpty()) return null
    val file = parts.removeAt(parts.lastIndex)
    val dot = file.lastIndexOf('.')
    val base = if (dot > 0) file.substring(0, dot) else file
    parts += "thumbnail"
    parts += "$base.webp"
    val joined = parts.joinToString("/")
    return if (leadingSlash) "/$joined" else joined
}

private val THUMBNAIL_SOURCE = Regex("""\.(jpe?g|png|gif|webp|bmp|heic|mp4|webm|mov|mkv|avi)$""", RegexOption.IGNORE_CASE)

/** A place written into a message text as a maps link with an address after it. */
data class ChatLocationText(val latitude: Double, val longitude: Double, val address: String)

private val MAPS_LINK = Regex("""https://maps\.google\.com/\?q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)""")

/** The place of a text with a maps link, as messages of older versions carry it; null without one. */
fun parseChatLocation(text: String): ChatLocationText? {
    val match = MAPS_LINK.find(text) ?: return null
    val latitude = match.groupValues[1].toDoubleOrNull() ?: return null
    val longitude = match.groupValues[2].toDoubleOrNull() ?: return null
    return ChatLocationText(latitude, longitude, text.replaceFirst(match.value, "").trim())
}

/**
 * The place a message shows, from its coordinates or from a maps link in its text; null for a
 * message that is not about a place.
 */
fun ChatMessage.location(): ChatLocationText? {
    val link = parseChatLocation(text)
    val lat = latitude
    val lng = longitude
    if (type == ChatMessageType.LOCATION && lat != null && lng != null) {
        return ChatLocationText(lat, lng, link?.address?.takeIf { it.isNotEmpty() } ?: text.trim())
    }
    return if (type == ChatMessageType.LOCATION || type == ChatMessageType.TEXT) link else null
}

/** A place picked to be sent: where the phone is, and how it is named. */
data class ChatPendingLocation(val latitude: Double, val longitude: Double, val address: String, val accuracyMeters: Double? = null)

/** Why a one-to-one chat stopped, as the notice under it says. */
enum class ChatStopNotice { GUARD_SELF, GUARD, SUPERVISOR_SELF, SUPERVISOR, DEACTIVATED, DELETED;

    companion object {
        /** A conversation stopped without a reason stopped because the guard moved site. */
        fun of(stopReason: String?, viewer: AccountType?): ChatStopNotice = when (stopReason ?: GUARD_SITE_CHANGED) {
            "SITE_SUPERVISOR_UNASSIGNED" -> if (viewer == AccountType.SITE_SUPERVISOR) SUPERVISOR_SELF else SUPERVISOR
            "USER_DEACTIVATED" -> DEACTIVATED
            "USER_DELETED" -> DELETED
            else -> if (viewer == AccountType.GUARD) GUARD_SELF else GUARD
        }

        const val GUARD_SITE_CHANGED = "GUARD_SITE_CHANGED"
    }
}

/** A name in a group notice: the viewer ("You") or somebody else. */
sealed interface ChatName {
    data object You : ChatName

    data class Person(val name: String) : ChatName
}

/** The line a group membership change shows. */
sealed interface ChatSystemLine {
    /** A notice without an event the app knows: the server's own text. */
    data class Plain(val text: String) : ChatSystemLine

    data class Added(val actor: ChatName, val targets: List<ChatName>) : ChatSystemLine

    data class Removed(val actor: ChatName, val target: ChatName?) : ChatSystemLine

    data class Left(val actor: ChatName) : ChatSystemLine

    companion object {
        /** The Flutter `chatSystemEventText`: the viewer and a missing name both read as "You". */
        fun of(event: ChatSystemEvent?, fallback: String, myId: String): ChatSystemLine {
            val kind = event?.kind.orEmpty()
            if (event == null || kind.isEmpty()) return Plain(fallback)
            val actorName = event.actorName.orEmpty().trim()
            val actor = if (event.actorId == myId || actorName.isEmpty()) ChatName.You else ChatName.Person(actorName)
            val targets = event.targetNames.mapIndexed { index, raw ->
                val id = event.targetIds.getOrNull(index)
                val name = raw.trim()
                if ((id != null && id == myId) || name.isEmpty()) ChatName.You else ChatName.Person(name)
            }
            return when (kind) {
                "member_added" -> Added(actor, targets)
                "member_removed" -> Removed(actor, targets.firstOrNull())
                else -> Left(actor)
            }
        }
    }
}

/** A label that stands for an attachment where no text is shown. */
enum class ChatContentLabel { PHOTO, VIDEO, AUDIO, PDF, DOCUMENT, MEDIA, LOCATION }

/** The second line of an inbox row. */
sealed interface ChatPreview {
    data class Stopped(val notice: ChatStopNotice) : ChatPreview

    data class System(val line: ChatSystemLine) : ChatPreview

    data class Text(val text: String) : ChatPreview

    data class Label(val label: ChatContentLabel) : ChatPreview

    data object None : ChatPreview

    companion object {
        /** The Flutter `chatThreadPreview`. */
        fun of(thread: ChatThread, viewer: AccountType?, myId: String): ChatPreview {
            if (thread.stopped && !thread.isGroup) return Stopped(ChatStopNotice.of(thread.stopReason, viewer))
            val last = thread.lastMessage
            val text = last?.text?.trim().orEmpty()
            if (last != null && last.isSystem) return System(ChatSystemLine.of(last.systemEvent, text, myId))
            val link = parseChatLocation(text)
            if (last?.type == ChatMessageType.LOCATION || link != null) {
                return when {
                    link != null && link.address.isNotEmpty() -> Text(link.address)
                    text.isNotEmpty() && link == null -> Text(text)
                    else -> Label(ChatContentLabel.LOCATION)
                }
            }
            if (text.isNotEmpty()) return Text(text)
            when (last?.type) {
                ChatMessageType.PDF -> return Label(ChatContentLabel.PDF)
                ChatMessageType.DOCUMENT -> return Label(ChatContentLabel.DOCUMENT)
                ChatMessageType.VIDEO -> return Label(ChatContentLabel.VIDEO)
                ChatMessageType.AUDIO -> return Label(ChatContentLabel.AUDIO)
                ChatMessageType.IMAGE -> return Label(ChatContentLabel.PHOTO)
                ChatMessageType.MULTIPLE -> return Label(ChatContentLabel.MEDIA)
                // A message without content reads as a text; it falls through to what follows.
                else -> Unit
            }
            if (last != null && last.media.isNotEmpty()) return Label(ChatContentLabel.MEDIA)
            val fallback = if (thread.isGroup) thread.group?.description?.trim().orEmpty() else thread.peer?.email.orEmpty()
            return if (fallback.isEmpty()) None else Text(fallback)
        }
    }
}

/** What the quote of a reply shows. */
sealed interface ChatReplyLabel {
    data class Text(val text: String) : ChatReplyLabel

    data class Label(val label: ChatContentLabel) : ChatReplyLabel

    data object None : ChatReplyLabel

    companion object {
        /** The Flutter `chatReplyLabel`. */
        fun of(reply: ChatReplyPreview?): ChatReplyLabel {
            reply ?: return None
            if (reply.type == ChatMessageType.LOCATION) {
                val link = parseChatLocation(reply.text)
                val place = reply.text.trim()
                return when {
                    link != null && link.address.isNotEmpty() -> Text(link.address)
                    place.isNotEmpty() && link == null -> Text(place)
                    else -> Label(ChatContentLabel.LOCATION)
                }
            }
            val text = reply.text.trim()
            if (text.isNotEmpty()) return Text(text)
            val media = reply.media.firstOrNull() ?: return None
            val name = media.displayName.ifEmpty { media.key }
            val type = reply.type
            return when {
                ChatMediaKind.isImage(name, type) -> Label(ChatContentLabel.PHOTO)
                ChatMediaKind.isVideo(name, type) -> Label(ChatContentLabel.VIDEO)
                ChatMediaKind.isAudio(name, type) -> Label(ChatContentLabel.AUDIO)
                ChatMediaKind.isPdf(name, type) -> media.displayName.takeIf { it.isNotEmpty() }?.let(::Text) ?: Label(ChatContentLabel.PDF)
                ChatMediaKind.isDocument(name, type) ->
                    media.displayName.takeIf { it.isNotEmpty() }?.let(::Text) ?: Label(ChatContentLabel.DOCUMENT)
                else -> Label(ChatContentLabel.MEDIA)
            }
        }
    }
}

/** The chips over the inbox. */
enum class ChatInboxFilter { ALL, UNREAD, GROUPS, EMPLOYEE, SUPERVISOR, MANAGEMENT, ADMIN, SUB_ADMIN;

    fun matches(thread: ChatThread): Boolean {
        val peerType = thread.peer?.userType
        return when (this) {
            ALL -> true
            UNREAD -> thread.unread > 0
            GROUPS -> thread.isGroup
            EMPLOYEE -> !thread.isGroup && peerType == AccountType.GUARD.value
            SUPERVISOR -> !thread.isGroup && peerType == AccountType.SITE_SUPERVISOR.value
            MANAGEMENT -> !thread.isGroup && peerType == AccountType.SITE_MANAGEMENT.value
            ADMIN -> !thread.isGroup && peerType == AccountType.ADMIN.value
            SUB_ADMIN -> !thread.isGroup && peerType == AccountType.SUB_ADMIN.value
        }
    }

    companion object {
        /** A guard and a site supervisor cannot chat with the platform accounts, so they get no chips for them. */
        fun shownTo(viewer: AccountType?): List<ChatInboxFilter> =
            if (viewer == AccountType.GUARD || viewer == AccountType.SITE_SUPERVISOR) entries - setOf(ADMIN, SUB_ADMIN) else entries
    }
}

/** The order of the sections of a contact list, by account type. */
val CHAT_CONTACT_SECTION_ORDER: List<AccountType> = listOf(
    AccountType.GUARD,
    AccountType.SITE_SUPERVISOR,
    AccountType.SITE_MANAGEMENT,
    AccountType.COMPANY,
    AccountType.COMPANY_ROLE,
    AccountType.ADMIN,
    AccountType.SUB_ADMIN,
)

/** [contacts] in sections by account type, in [CHAT_CONTACT_SECTION_ORDER]; unknown types are left out. */
fun chatContactSections(contacts: List<ChatContact>): List<Pair<AccountType, List<ChatContact>>> {
    val byType = contacts.groupBy { contact -> AccountType.entries.firstOrNull { it.value == contact.userType } }
    return CHAT_CONTACT_SECTION_ORDER.mapNotNull { type -> byType[type]?.takeIf { it.isNotEmpty() }?.let { type to it } }
}

/** The accounts the server lets create a group. */
fun canCreateChatGroup(viewer: AccountType?): Boolean = viewer in setOf(
    AccountType.ADMIN,
    AccountType.SUB_ADMIN,
    AccountType.COMPANY,
    AccountType.COMPANY_ROLE,
    AccountType.SITE_MANAGEMENT,
    AccountType.SITE_SUPERVISOR,
)

/** Why a group form cannot be sent. */
enum class ChatGroupError { NAME_REQUIRED, NAME_MIN, NAME_MAX, DESCRIPTION_MAX, MIN_MEMBERS }

/** The name rule of a group, after trimming. */
fun chatGroupNameError(name: String): ChatGroupError? = when {
    name.isEmpty() -> ChatGroupError.NAME_REQUIRED
    name.length < ChatLimits.GROUP_NAME_MIN -> ChatGroupError.NAME_MIN
    name.length > ChatLimits.GROUP_NAME_MAX -> ChatGroupError.NAME_MAX
    else -> null
}
