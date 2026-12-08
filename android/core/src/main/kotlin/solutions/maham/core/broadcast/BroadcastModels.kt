package solutions.maham.core.broadcast

import kotlin.time.Instant
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.builtins.MapSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.descriptors.SerialDescriptor
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.JsonDecoder
import kotlinx.serialization.json.JsonEncoder
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonObjectBuilder
import kotlinx.serialization.json.add
import kotlinx.serialization.json.addJsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.json.putJsonObject
import solutions.maham.core.model.LenientInstantSerializer
import solutions.maham.core.model.LenientIntSerializer
import solutions.maham.core.model.LenientObjectListSerializer
import solutions.maham.core.model.LenientStringSerializer
import solutions.maham.core.richtext.RichTextHtml
import solutions.maham.core.settings.AppLanguage

/** Who a notification or an email from Settings goes to, by its server value. */
enum class BroadcastTarget(val value: String) {
    /** The company's staff, chosen by role. */
    COMPANY("company"),

    /** Site accounts, chosen one by one. */
    SITE_MANAGEMENT("site_management"),

    /** Site supervisors, chosen one by one; their ids travel under `siteIds` as well. */
    SITE_SUPERVISOR("site_supervisor"),

    /** Employees, chosen one by one. */
    EMPLOYEE("guard"),
    ;

    /** Whether the chosen people go under `siteIds`. */
    val sendsSiteIds: Boolean
        get() = this == SITE_MANAGEMENT || this == SITE_SUPERVISOR

    companion object {
        /**
         * Reads a stored `targetType`. The server still keeps older records as `site`, which it
         * treats as site supervisors (`normalizeSendTargetType`); null for anything unknown.
         */
        fun of(value: String?): BroadcastTarget? = when (value) {
            "site" -> SITE_SUPERVISOR
            else -> entries.firstOrNull { it.value == value }
        }
    }
}

/** A site account, a supervisor or an employee a notification or an email can go to. */
@Serializable
data class BroadcastOption(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
)

/** One group or person a sent notification or email named (`selectedTargets`). */
@Serializable
data class BroadcastTargetName(
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
)

/** One person a sent notification or email reached. */
@Serializable
data class BroadcastRecipient(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
)

/** A notification's title and text, or an email's subject and HTML text, in one language. */
@Serializable
data class BroadcastContent(
    @Serializable(with = LenientStringSerializer::class)
    val title: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val subject: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val description: String? = null,
)

/** A file that went with an email. Older records name the members differently. */
@Serializable
data class SentEmailAttachment(
    @Serializable(with = LenientStringSerializer::class)
    val path: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val fileUrl: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val url: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val fileName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val mimeType: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val size: Int? = null,
) {
    /** The stored file's key or address. */
    val storedPath: String?
        get() = listOf(path, fileUrl, url).firstOrNull { !it.isNullOrBlank() }?.trim()

    val displayName: String?
        get() = listOf(fileName, name).firstOrNull { !it.isNullOrBlank() }?.trim()
}

/** A notification sent from Settings (`GET send-notification/list`). */
@Serializable
data class SentNotification(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val targetType: String? = null,
    /** The English title, kept beside the languages for older records. */
    @Serializable(with = LenientStringSerializer::class)
    val title: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val description: String? = null,
    @Serializable(with = TargetNameListSerializer::class)
    val selectedTargets: List<BroadcastTargetName> = emptyList(),
    @Serializable(with = RecipientListSerializer::class)
    val recipients: List<BroadcastRecipient> = emptyList(),
    @Serializable(with = LenientIntSerializer::class)
    val recipientCount: Int? = null,
    @Serializable(with = BroadcastContentsSerializer::class)
    val contents: Map<String, BroadcastContent> = emptyMap(),
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
) {
    val target: BroadcastTarget?
        get() = BroadcastTarget.of(targetType)

    /** The title in a language, else the English one the record keeps (Flutter `resolvedTitle`). */
    fun title(language: String): String = contents[language]?.title ?: title.orEmpty()

    fun description(language: String): String = contents[language]?.description ?: description.orEmpty()
}

/** An email sent from Settings (`GET send-email/list`). */
@Serializable
data class SentEmail(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val targetType: String? = null,
    /** The English subject, kept beside the languages for older records. */
    @Serializable(with = LenientStringSerializer::class)
    val subject: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val description: String? = null,
    @Serializable(with = TargetNameListSerializer::class)
    val selectedTargets: List<BroadcastTargetName> = emptyList(),
    @Serializable(with = RecipientListSerializer::class)
    val recipients: List<BroadcastRecipient> = emptyList(),
    @Serializable(with = LenientIntSerializer::class)
    val recipientCount: Int? = null,
    @Serializable(with = BroadcastContentsSerializer::class)
    val contents: Map<String, BroadcastContent> = emptyMap(),
    @Serializable(with = AttachmentListSerializer::class)
    val attachments: List<SentEmailAttachment> = emptyList(),
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
) {
    /** The Flutter list also reads `employee` as employees. */
    val target: BroadcastTarget?
        get() = if (targetType == "employee") BroadcastTarget.EMPLOYEE else BroadcastTarget.of(targetType)

    /** The subject in a language, else the English one the record keeps (Flutter `resolvedSubject`). */
    fun subject(language: String): String = contents[language]?.subject ?: subject.orEmpty()

    /** The HTML text in a language, else the English one. */
    fun description(language: String): String = contents[language]?.description ?: description.orEmpty()

    /** The words of the text in a language without its formats, on one line, for a card. */
    fun preview(language: String): String =
        RichTextHtml.parse(description(language)).text.lines().map(String::trim).filter(String::isNotEmpty).joinToString(" ")

    /** The files with a stored path. */
    val storedAttachments: List<SentEmailAttachment>
        get() = attachments.filter { it.storedPath != null }
}

/** What the sent email list is narrowed to. Days are `yyyy-MM-dd`. */
data class SentEmailQuery(
    val search: String? = null,
    val target: BroadcastTarget? = null,
    val fromDate: String? = null,
    val toDate: String? = null,
)

/**
 * What "Send" posts to `send-notification/send` or `send-email/send`. Only the list that
 * belongs to [target] is sent, as the Flutter requests leave the others out.
 *
 * @property roleCodes the chosen roles' codes, for the company's staff.
 * @property siteIds the chosen sites or supervisors.
 * @property employeeIds the chosen employees.
 */
data class BroadcastRecipients(
    val target: BroadcastTarget,
    val roleCodes: List<String> = emptyList(),
    val siteIds: List<String> = emptyList(),
    val employeeIds: List<String> = emptyList(),
) {
    internal fun putInto(body: JsonObjectBuilder) {
        body.put("targetType", target.value)
        when (target) {
            BroadcastTarget.COMPANY -> body.putJsonArray("roleIds") { roleCodes.forEach(::add) }
            BroadcastTarget.SITE_MANAGEMENT, BroadcastTarget.SITE_SUPERVISOR -> body.putJsonArray("siteIds") { siteIds.forEach(::add) }
            BroadcastTarget.EMPLOYEE -> body.putJsonArray("guardIds") { employeeIds.forEach(::add) }
        }
    }
}

/** A notification to send: a title and a text in every language, already trimmed. */
data class NotificationDraft(
    val recipients: BroadcastRecipients,
    val titles: Map<AppLanguage, String>,
    val descriptions: Map<AppLanguage, String>,
) {
    internal fun body(): JsonObject = buildJsonObject {
        recipients.putInto(this)
        putJsonObject("contents") {
            AppLanguage.entries.forEach { language ->
                putJsonObject(language.code) {
                    put("title", titles[language].orEmpty())
                    put("description", descriptions[language].orEmpty())
                }
            }
        }
    }
}

/** A stored file to send with an email. */
data class EmailAttachmentDraft(val path: String, val fileName: String, val mimeType: String? = null, val size: Long? = null)

/** An email to send: a subject and an HTML text in every language, and its files. */
data class EmailDraft(
    val recipients: BroadcastRecipients,
    val subjects: Map<AppLanguage, String>,
    val descriptions: Map<AppLanguage, String>,
    val attachments: List<EmailAttachmentDraft> = emptyList(),
) {
    internal fun body(): JsonObject = buildJsonObject {
        recipients.putInto(this)
        putJsonObject("contents") {
            AppLanguage.entries.forEach { language ->
                putJsonObject(language.code) {
                    put("subject", subjects[language].orEmpty())
                    put("description", descriptions[language].orEmpty())
                }
            }
        }
        putJsonArray("attachments") {
            attachments.forEach { file ->
                addJsonObject {
                    put("path", file.path)
                    put("fileName", file.fileName)
                    file.mimeType?.let { put("mimeType", it) }
                    file.size?.let { put("size", it) }
                }
            }
        }
    }
}

internal object TargetNameListSerializer : LenientObjectListSerializer<BroadcastTargetName>({ BroadcastTargetName.serializer() })

internal object RecipientListSerializer : LenientObjectListSerializer<BroadcastRecipient>({ BroadcastRecipient.serializer() })

internal object AttachmentListSerializer : LenientObjectListSerializer<SentEmailAttachment>({ SentEmailAttachment.serializer() })

/** The languages of a record by code; a member that is not an object is left out. */
internal object BroadcastContentsSerializer : KSerializer<Map<String, BroadcastContent>> {
    private val delegate = MapSerializer(String.serializer(), BroadcastContent.serializer())

    override val descriptor: SerialDescriptor = delegate.descriptor

    override fun deserialize(decoder: Decoder): Map<String, BroadcastContent> {
        val json = decoder as? JsonDecoder ?: throw SerializationException("This serializer reads JSON only")
        val element = json.decodeJsonElement() as? JsonObject ?: return emptyMap()
        return element.mapNotNull { (code, value) ->
            if (value !is JsonObject) return@mapNotNull null
            try {
                code to json.json.decodeFromJsonElement(BroadcastContent.serializer(), value)
            } catch (_: SerializationException) {
                null
            }
        }.toMap()
    }

    override fun serialize(encoder: Encoder, value: Map<String, BroadcastContent>) {
        val json = encoder as? JsonEncoder ?: throw SerializationException("This serializer writes JSON only")
        json.encodeJsonElement(json.json.encodeToJsonElement(delegate, value))
    }
}
