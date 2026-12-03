package solutions.maham.core.chat

import kotlin.time.Instant
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import solutions.maham.core.model.LenientBooleanSerializer
import solutions.maham.core.model.LenientDoubleSerializer
import solutions.maham.core.model.LenientIdListSerializer
import solutions.maham.core.model.LenientInstantSerializer
import solutions.maham.core.model.LenientIntSerializer
import solutions.maham.core.model.LenientObjectListSerializer
import solutions.maham.core.model.LenientObjectSerializer
import solutions.maham.core.model.LenientStringSerializer
import solutions.maham.core.network.ApiJson

/** What a chat message holds: the server's `MessageType`. */
enum class ChatMessageType(val value: Int) {
    TEXT(1),
    IMAGE(2),
    VIDEO(3),
    AUDIO(4),

    /** More than one attachment in one message. */
    MULTIPLE(5),
    LOCATION(6),

    /** A group membership change written by the server. */
    SYSTEM(7),
    PDF(8),
    DOCUMENT(9);

    companion object {
        /** An unknown or missing value is a text, as in the Flutter app. */
        fun of(value: Int?): ChatMessageType = entries.firstOrNull { it.value == value } ?: TEXT
    }
}

/** A stored attachment of a message. [media] and [thumbnail] are storage keys. */
@Serializable
data class ChatMediaItem(
    @Serializable(with = LenientStringSerializer::class) val media: String? = null,
    @Serializable(with = LenientStringSerializer::class) val name: String? = null,
    @Serializable(with = LenientStringSerializer::class) val thumbnail: String? = null,
    @Serializable(with = LenientStringSerializer::class) val caption: String? = null,
) {
    val key: String
        get() = media.orEmpty()

    val displayName: String
        get() = name.orEmpty()

    /** The thumbnail key, unless the server wrote a placeholder for none. */
    val thumbnailKey: String?
        get() = cleanMediaPath(thumbnail)
}

/** A group membership change: who did it, and to whom. */
@Serializable
data class ChatSystemEvent(
    @Serializable(with = LenientStringSerializer::class) val kind: String? = null,
    @Serializable(with = LenientStringSerializer::class) val actorId: String? = null,
    @Serializable(with = LenientStringSerializer::class) val actorName: String? = null,
    @Serializable(with = LenientIdListSerializer::class) val targetIds: List<String> = emptyList(),
    @Serializable(with = LenientIdListSerializer::class) val targetNames: List<String> = emptyList(),
)

internal object ChatMediaListSerializer : LenientObjectListSerializer<ChatMediaItem>({ ChatMediaItem.serializer() })

internal object ChatSystemEventSerializer : LenientObjectSerializer<ChatSystemEvent>({ ChatSystemEvent.serializer() })

/** The content of a message, `messageData` on the server. */
@Serializable
data class ChatMessageData(
    @Serializable(with = LenientStringSerializer::class) val msg: String? = null,
    @Serializable(with = LenientIntSerializer::class) val msgType: Int? = null,
    @Serializable(with = ChatMediaListSerializer::class) val media: List<ChatMediaItem> = emptyList(),
    @Serializable(with = LenientDoubleSerializer::class) val latitude: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class) val longitude: Double? = null,
    @Serializable(with = ChatSystemEventSerializer::class) val systemEvent: ChatSystemEvent? = null,
)

internal object ChatMessageDataSerializer : LenientObjectSerializer<ChatMessageData>({ ChatMessageData.serializer() })

/** The message a reply answers, as the server copied it into the reply. */
@Serializable
data class ChatReplyPreview(
    @SerialName("_id") @Serializable(with = LenientStringSerializer::class) val id: String? = null,
    @Serializable(with = LenientStringSerializer::class) val from: String? = null,
    @Serializable(with = ChatMessageDataSerializer::class) val messageData: ChatMessageData? = null,
) {
    val text: String
        get() = messageData?.msg.orEmpty()

    val type: ChatMessageType
        get() = ChatMessageType.of(messageData?.msgType)

    val media: List<ChatMediaItem>
        get() = messageData?.media.orEmpty().filter { it.key.isNotEmpty() }
}

internal object ChatReplyPreviewSerializer : LenientObjectSerializer<ChatReplyPreview>({ ChatReplyPreview.serializer() })

/**
 * One chat message (`chatMessage`, an entry of `chatMessages`).
 *
 * @property canEdit the server's own answer, sent with a list of messages; null when it did
 *   not say.
 */
@Serializable
data class ChatMessage(
    @SerialName("_id") @Serializable(with = LenientStringSerializer::class) val id: String? = null,
    @Serializable(with = LenientStringSerializer::class) val from: String? = null,
    @Serializable(with = LenientStringSerializer::class) val to: String? = null,
    @Serializable(with = LenientStringSerializer::class) val commonId: String? = null,
    @Serializable(with = LenientStringSerializer::class) val fromName: String? = null,
    @SerialName("fromProfileImage") @Serializable(with = LenientStringSerializer::class) val fromProfileImageField: String? = null,
    @Serializable(with = ChatMessageDataSerializer::class) val messageData: ChatMessageData? = null,
    @Serializable(with = LenientBooleanSerializer::class) val isDeleted: Boolean? = null,
    @Serializable(with = LenientInstantSerializer::class) val createdAt: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class) val editAt: Instant? = null,
    @Serializable(with = LenientBooleanSerializer::class) val canEdit: Boolean? = null,
    @Serializable(with = LenientStringSerializer::class) val replyMsgId: String? = null,
    @SerialName("replyMsg") @Serializable(with = ChatReplyPreviewSerializer::class) val reply: ChatReplyPreview? = null,
) {
    val key: String
        get() = id.orEmpty()

    val sender: String
        get() = from.orEmpty()

    val conversation: String
        get() = commonId.orEmpty()

    val text: String
        get() = messageData?.msg.orEmpty()

    val type: ChatMessageType
        get() = ChatMessageType.of(messageData?.msgType)

    /** The attachments that name a stored file. */
    val media: List<ChatMediaItem>
        get() = messageData?.media.orEmpty().filter { it.key.isNotEmpty() }

    val latitude: Double?
        get() = messageData?.latitude

    val longitude: Double?
        get() = messageData?.longitude

    val systemEvent: ChatSystemEvent?
        get() = messageData?.systemEvent

    val deleted: Boolean
        get() = isDeleted == true

    val fromProfileImage: String?
        get() = cleanMediaPath(fromProfileImageField)

    val isSystem: Boolean
        get() = type == ChatMessageType.SYSTEM || systemEvent != null

    /** A message shown on this phone before the server has confirmed it. */
    val isLocal: Boolean
        get() = key.startsWith(LOCAL_ID_PREFIX)

    companion object {
        /** The id prefix of a message shown before the server confirmed it. */
        const val LOCAL_ID_PREFIX = "local-"
    }
}

/** A person to chat with, a group member or a member candidate. */
@Serializable
data class ChatContact(
    @SerialName("_id") @Serializable(with = LenientStringSerializer::class) val id: String? = null,
    @Serializable(with = LenientStringSerializer::class) val name: String? = null,
    @Serializable(with = LenientStringSerializer::class) val email: String? = null,
    @Serializable(with = LenientStringSerializer::class) val mobile: String? = null,
    @SerialName("profileImage") @Serializable(with = LenientStringSerializer::class) val profileImageField: String? = null,
    @Serializable(with = LenientIntSerializer::class) val userType: Int? = null,
    @Serializable(with = LenientStringSerializer::class) val siteManagementName: String? = null,
    @Serializable(with = LenientBooleanSerializer::class) val isAdmin: Boolean? = null,
) {
    val key: String
        get() = id.orEmpty()

    val displayName: String
        get() = name.orEmpty()

    val profileImage: String?
        get() = cleanMediaPath(profileImageField)
}

/** A group conversation's own record. */
@Serializable
data class ChatGroup(
    @SerialName("_id") @Serializable(with = LenientStringSerializer::class) val id: String? = null,
    @Serializable(with = LenientStringSerializer::class) val name: String? = null,
    @SerialName("image") @Serializable(with = LenientStringSerializer::class) val imageField: String? = null,
    @Serializable(with = LenientStringSerializer::class) val description: String? = null,
    @Serializable(with = LenientStringSerializer::class) val createdBy: String? = null,
    @Serializable(with = LenientStringSerializer::class) val companyId: String? = null,
    @Serializable(with = LenientStringSerializer::class) val commonId: String? = null,
    @SerialName("memberCount") @Serializable(with = LenientIntSerializer::class) val memberCountField: Int? = null,
    @Serializable(with = LenientIdListSerializer::class) val memberIds: List<String> = emptyList(),
) {
    val key: String
        get() = id.orEmpty()

    val displayName: String
        get() = name.orEmpty()

    val image: String?
        get() = cleanMediaPath(imageField)

    /** The count the server sent, else the members it listed. */
    val memberCount: Int
        get() = memberCountField ?: memberIds.size
}

internal object ChatContactSerializer : LenientObjectSerializer<ChatContact>({ ChatContact.serializer() })

internal object ChatGroupSerializer : LenientObjectSerializer<ChatGroup>({ ChatGroup.serializer() })

internal object ChatMessageSerializer : LenientObjectSerializer<ChatMessage>({ ChatMessage.serializer() })

/**
 * A row of the inbox: a one-to-one conversation with [peer], or a group conversation of [group].
 *
 * @property isStopped a one-to-one conversation the server has stopped, for [stopReason].
 */
@Serializable
data class ChatThread(
    @Serializable(with = LenientStringSerializer::class) val commonId: String? = null,
    @SerialName("conversationType") @Serializable(with = LenientStringSerializer::class) val conversationTypeField: String? = null,
    @Serializable(with = LenientIntSerializer::class) val unreadCount: Int? = null,
    @Serializable(with = LenientBooleanSerializer::class) val isStopped: Boolean? = null,
    @Serializable(with = LenientStringSerializer::class) val stopReason: String? = null,
    @Serializable(with = ChatContactSerializer::class) val peer: ChatContact? = null,
    @Serializable(with = ChatGroupSerializer::class) val group: ChatGroup? = null,
    @Serializable(with = LenientBooleanSerializer::class) val isGroupAdmin: Boolean? = null,
    @Serializable(with = ChatMessageSerializer::class) val lastMessage: ChatMessage? = null,
    @Serializable(with = LenientInstantSerializer::class) val updatedAt: Instant? = null,
) {
    val key: String
        get() = commonId.orEmpty()

    val unread: Int
        get() = unreadCount ?: 0

    val stopped: Boolean
        get() = isStopped == true

    val isGroup: Boolean
        get() = conversationTypeField == GROUP || group != null || isGroupCommonId(commonId)

    /** A conversation that has something to show; one without stays out of the inbox. */
    val hasMessage: Boolean
        get() {
            val last = lastMessage ?: return false
            if (last.deleted) return false
            return last.text.isNotBlank() || last.media.isNotEmpty() || last.isSystem
        }

    /** When the conversation last changed, for the order of the inbox. */
    val lastActivity: Instant?
        get() = lastMessage?.createdAt ?: updatedAt

    companion object {
        const val GROUP = "group"
        const val DIRECT = "direct"
    }
}

/** True for the conversation id of a group, which the server builds as `group_<id>`. */
fun isGroupCommonId(commonId: String?): Boolean = commonId?.startsWith("group_") == true

/** A stored path, or null for the empty texts and placeholders the server writes for none. */
internal fun cleanMediaPath(raw: String?): String? {
    val value = raw?.trim().orEmpty()
    return value.takeUnless { it.isEmpty() || it == "null" || it == "undefined" }
}

/** Reads [element] as a [T], or null when it is not an object of that shape. */
internal fun <T> decodeOrNull(serializer: KSerializer<T>, element: JsonElement?): T? {
    if (element !is JsonObject) return null
    return try {
        ApiJson.decodeFromJsonElement(serializer, element)
    } catch (_: SerializationException) {
        null
    }
}
