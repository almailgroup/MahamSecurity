package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.descriptors.SerialDescriptor
import kotlinx.serialization.descriptors.nullable
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonDecoder
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonEncoder
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/**
 * A text the server keeps in the four languages of the app (`{"en": …, "hi": …, "ar": …, "ur": …}`).
 * Older records hold a single text, which [single] carries.
 *
 * @property values by lower-case language code, as the server sent them.
 */
@Serializable(with = LocalizedTextSerializer::class)
data class LocalizedText(val values: Map<String, String> = emptyMap(), val single: String? = null) {

    /**
     * The text for [language] (`en`, `ar`, `hi` or `ur`); when that one is blank the English
     * one, then the first that is filled in, then [single]. Trimmed.
     */
    fun resolve(language: String): String {
        values[language.lowercase()]?.trim()?.takeIf { it.isNotEmpty() }?.let { return it }
        values[ENGLISH]?.trim()?.takeIf { it.isNotEmpty() }?.let { return it }
        values.values.map(String::trim).firstOrNull { it.isNotEmpty() }?.let { return it }
        return single?.trim().orEmpty()
    }

    /**
     * Exactly what was written for [language], without falling back to another language. A
     * record that holds a single text gives it for English.
     */
    fun exact(language: String): String =
        values[language.lowercase()] ?: if (language.lowercase() == ENGLISH) single.orEmpty() else ""

    private companion object {
        const val ENGLISH = "en"
    }
}

internal object LocalizedTextSerializer : KSerializer<LocalizedText> {
    override val descriptor: SerialDescriptor = JsonElement.serializer().descriptor

    override fun deserialize(decoder: Decoder): LocalizedText {
        val element = (decoder as? JsonDecoder ?: throw SerializationException("This serializer reads JSON only"))
            .decodeJsonElement()
        return when (element) {
            is JsonObject -> LocalizedText(
                values = element.mapNotNull { (key, value) ->
                    (value as? JsonPrimitive)?.takeUnless { it is JsonNull }?.content?.let { key.lowercase() to it }
                }.toMap(),
            )
            is JsonPrimitive -> if (element is JsonNull) LocalizedText() else LocalizedText(single = element.content)
            else -> LocalizedText()
        }
    }

    override fun serialize(encoder: Encoder, value: LocalizedText) {
        val json = encoder as? JsonEncoder ?: throw SerializationException("This serializer writes JSON only")
        val single = value.single
        json.encodeJsonElement(
            if (single != null && value.values.isEmpty()) {
                JsonPrimitive(single)
            } else {
                buildJsonObject { value.values.forEach { (key, text) -> put(key, text) } }
            },
        )
    }
}

/**
 * A policy of `GET policies/get-policies`.
 *
 * @property targetType who the policy is for, an account type: 3 the company and its roles, 5
 *   employees, 6 site management, 8 site supervisors. See [PolicyAudience].
 * @property roleCodes for a company policy, the roles it is for. The list answers the role's
 *   display name in place of its code where it knows the role, and `all` for every role.
 * @property status 1 active, 2 inactive.
 */
@Serializable
data class Policy(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    val title: LocalizedText = LocalizedText(),
    val description: LocalizedText = LocalizedText(),
    @Serializable(with = LenientIntSerializer::class)
    val targetType: Int? = null,
    @Serializable(with = LenientStringListSerializer::class)
    val roleCodes: List<String> = emptyList(),
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
    @Serializable(with = PolicyTemplateRefSerializer::class)
    val policyTemplate: PolicyTemplateRef? = null,
    @SerialName("document")
    val documents: List<PolicyDocument> = emptyList(),
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
) {
    val isActive: Boolean
        get() = status == STATUS_ACTIVE

    companion object {
        const val STATUS_ACTIVE = 1
        const val STATUS_INACTIVE = 2
    }
}

/**
 * The template a policy was made from. The list populates its title; a record whose template
 * is gone has none.
 */
@Serializable
data class PolicyTemplateRef(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    val title: LocalizedText = LocalizedText(),
)

/** A file attached to a policy on the web panel. [fileUrl] is the stored path. */
@Serializable
data class PolicyDocument(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val fileUrl: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val fileType: String? = null,
)

/** A template a company can base a policy on (`GET policy-templates/get-policies`). */
@Serializable
data class PolicyTemplate(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    val title: LocalizedText = LocalizedText(),
    @Serializable(with = LenientStringSerializer::class)
    val policyCode: String? = null,
)

/**
 * A role a company policy can be addressed to (`GET role/role-templates`).
 *
 * @property name the server sends it as `roleName` or as `defaultName`.
 */
@Serializable
data class RoleTemplate(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val roleName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val defaultName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val roleCode: String? = null,
) {
    val name: String?
        get() = roleName ?: defaultName
}

/** Either the populated template or its bare id; anything else reads as no template. */
internal object PolicyTemplateRefSerializer : KSerializer<PolicyTemplateRef?> {
    private val inner = PolicyTemplateRef.serializer()

    override val descriptor: SerialDescriptor = JsonElement.serializer().descriptor.nullable

    override fun deserialize(decoder: Decoder): PolicyTemplateRef? {
        val json = decoder as? JsonDecoder ?: throw SerializationException("This serializer reads JSON only")
        return when (val element = json.decodeJsonElement()) {
            is JsonObject -> try {
                json.json.decodeFromJsonElement(inner, element)
            } catch (_: SerializationException) {
                null
            }
            is JsonPrimitive -> element.takeIf { it.isString }?.content?.takeIf { it.isNotEmpty() }?.let { PolicyTemplateRef(id = it) }
            else -> null
        }
    }

    override fun serialize(encoder: Encoder, value: PolicyTemplateRef?) {
        val json = encoder as? JsonEncoder ?: throw SerializationException("This serializer writes JSON only")
        json.encodeJsonElement(if (value == null) JsonNull else json.json.encodeToJsonElement(inner, value))
    }
}

/** A list of texts where a number or a flag is taken as its text and anything else is skipped. */
internal object LenientStringListSerializer : KSerializer<List<String>> {
    override val descriptor: SerialDescriptor = JsonElement.serializer().descriptor

    override fun deserialize(decoder: Decoder): List<String> {
        val json = decoder as? JsonDecoder ?: throw SerializationException("This serializer reads JSON only")
        val array = json.decodeJsonElement() as? JsonArray ?: return emptyList()
        return array.mapNotNull { (it as? JsonPrimitive)?.takeUnless { item -> item is JsonNull }?.content }
    }

    override fun serialize(encoder: Encoder, value: List<String>) {
        val json = encoder as? JsonEncoder ?: throw SerializationException("This serializer writes JSON only")
        json.encodeJsonElement(JsonArray(value.map(::JsonPrimitive)))
    }
}
