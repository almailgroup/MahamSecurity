package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.descriptors.SerialDescriptor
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

/**
 * An employee's request to change their profile, as `GET profile-update-requests` lists it and
 * `GET profile-update-requests/<id>` returns it.
 *
 * The server stores each requested field as a member of its own, `{currentValue, requestedValue}`;
 * those members are read into [changes], in the order of the server's model.
 *
 * @property employee who asked (`guardId`, populated with the name).
 * @property site the site the request belongs to (`siteManagementId`, populated with the name).
 * @property status the whole request; [companyStatus] the company's step; [siteStatus] the site
 *   supervisor's step. See [ProfileUpdateStatus].
 * @property rejectionReason why the request was refused.
 */
@Serializable(with = ProfileUpdateRequestSerializer::class)
data class ProfileUpdateRequest(
    val id: String? = null,
    val employee: PersonRef? = null,
    val site: PersonRef? = null,
    val status: Int? = null,
    val companyStatus: Int? = null,
    val siteStatus: Int? = null,
    val rejectionReason: String? = null,
    val createdAt: Instant? = null,
    val changes: List<ProfileChange> = emptyList(),
)

/**
 * One requested change.
 *
 * @property key the server's name of the field, such as `dateOfBirth`.
 * @property currentValue and [requestedValue] as text: an address is its full address, a date
 *   its ISO form.
 */
data class ProfileChange(val key: String, val currentValue: String?, val requestedValue: String?) {
    val isImage: Boolean
        get() = key == PROFILE_IMAGE

    companion object {
        const val PROFILE_IMAGE = "profileImage"

        /**
         * The fields an employee can ask to change, in the order of the server's model. The ids
         * that come with some of them (`nationalityId`, the address ids) are not shown, nor are
         * the members about the review, such as who acted on it.
         */
        val FIELDS: List<String> = listOf(
            "name", "email", "mobile", PROFILE_IMAGE, "gender", "dateOfBirth", "height", "weight", "nationality",
            "civilId", "civilIdExpiryDate", "passportNumber", "passportExpiryDate", "drivingLicence",
            "drivingLicenceExpiryDate", "presentAddress", "permanentAddress", "qualification", "experience",
        )
    }
}

/** A step of a profile update request: the server's `ProfileUpdateStatus`. */
enum class ProfileUpdateStatus(val value: Int) {
    PENDING(0),
    APPROVED(1),
    REJECTED(2),

    /** Only the site step: nobody at the site answered, or the site has no supervisor. */
    ESCALATED(3);

    companion object {
        /**
         * The company step [value] names; null when there is none. The company step is never
         * escalated, and an unknown value is pending, as the Flutter app reads it.
         */
        fun ofCompany(value: Int?): ProfileUpdateStatus? = when (value) {
            null -> null
            else -> entries.firstOrNull { it.value == value && it != ESCALATED } ?: PENDING
        }

        /** The site step [value] names; null when there is none. An unknown value is approved, as the Flutter app reads it. */
        fun ofSite(value: Int?): ProfileUpdateStatus? = when (value) {
            null -> null
            else -> entries.firstOrNull { it.value == value } ?: APPROVED
        }
    }
}

/** The members of a request that are not requested changes. */
@Serializable
private data class ProfileUpdateRequestFields(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = PersonRefSerializer::class)
    val guardId: PersonRef? = null,
    @Serializable(with = PersonRefSerializer::class)
    val employee: PersonRef? = null,
    @Serializable(with = PersonRefSerializer::class)
    val site: PersonRef? = null,
    @Serializable(with = PersonRefSerializer::class)
    val siteManagementId: PersonRef? = null,
    @Serializable(with = PersonRefSerializer::class)
    val siteId: PersonRef? = null,
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val companyStatus: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val siteStatus: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val rejectionReason: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
)

internal object ProfileUpdateRequestSerializer : KSerializer<ProfileUpdateRequest> {

    override val descriptor: SerialDescriptor = JsonElement.serializer().descriptor

    override fun deserialize(decoder: Decoder): ProfileUpdateRequest {
        val json = decoder as? JsonDecoder ?: throw SerializationException("This serializer reads JSON only")
        val element = json.decodeJsonElement() as? JsonObject ?: throw SerializationException("A request is an object")
        val fields = json.json.decodeFromJsonElement(ProfileUpdateRequestFields.serializer(), element)
        return ProfileUpdateRequest(
            id = fields.id,
            employee = fields.employee ?: fields.guardId,
            site = fields.site ?: fields.siteManagementId ?: fields.siteId,
            status = fields.status,
            companyStatus = fields.companyStatus,
            siteStatus = fields.siteStatus,
            rejectionReason = fields.rejectionReason,
            createdAt = fields.createdAt,
            changes = ProfileChange.FIELDS.mapNotNull { key -> element[key]?.let { changeOf(key, it) } },
        )
    }

    private fun changeOf(key: String, value: JsonElement): ProfileChange? {
        if (value is JsonNull) return null
        if (value is JsonObject && ("requestedValue" in value || "currentValue" in value)) {
            return ProfileChange(key, value["currentValue"].asText(), value["requestedValue"].asText())
        }
        return ProfileChange(key, currentValue = null, requestedValue = value.asText())
    }

    /** A value as the Flutter screen prints it: an address by its full address, a record by its values. */
    private fun JsonElement?.asText(): String? = when (this) {
        null, JsonNull -> null
        is JsonPrimitive -> content
        is JsonObject -> (this["fullAddress"] as? JsonPrimitive)?.takeUnless { it is JsonNull }?.content
            ?: values.mapNotNull { (it as? JsonPrimitive)?.takeUnless { value -> value is JsonNull }?.content }
                .filter { it.isNotEmpty() }
                .joinToString(", ")
        is JsonArray -> joinToString(", ") { it.asText().orEmpty() }
    }

    override fun serialize(encoder: Encoder, value: ProfileUpdateRequest) {
        val json = encoder as? JsonEncoder ?: throw SerializationException("This serializer writes JSON only")
        json.encodeJsonElement(
            buildJsonObject {
                value.id?.let { put("_id", JsonPrimitive(it)) }
                value.employee?.let { put("guardId", json.json.encodeToJsonElement(PersonRef.serializer(), it)) }
                value.site?.let { put("siteManagementId", json.json.encodeToJsonElement(PersonRef.serializer(), it)) }
                value.status?.let { put("status", JsonPrimitive(it)) }
                value.companyStatus?.let { put("companyStatus", JsonPrimitive(it)) }
                value.siteStatus?.let { put("siteStatus", JsonPrimitive(it)) }
                value.rejectionReason?.let { put("rejectionReason", JsonPrimitive(it)) }
                value.createdAt?.let { put("createdAt", JsonPrimitive(it.toString())) }
                value.changes.forEach { change ->
                    put(
                        change.key,
                        buildJsonObject {
                            put("currentValue", change.currentValue?.let(::JsonPrimitive) ?: JsonNull)
                            put("requestedValue", change.requestedValue?.let(::JsonPrimitive) ?: JsonNull)
                        },
                    )
                }
            },
        )
    }
}
