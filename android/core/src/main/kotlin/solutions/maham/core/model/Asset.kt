package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.descriptors.PrimitiveKind
import kotlinx.serialization.descriptors.PrimitiveSerialDescriptor
import kotlinx.serialization.descriptors.nullable
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonDecoder
import kotlinx.serialization.json.JsonEncoder
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

/*
 * The records of `assets` and `assets/categories`. Enumerations are kept as the numbers the
 * server sends and read through `solutions.maham.core.asset`.
 */

/** A category of assets (`GET assets/categories`). [isActive] is 1 on, 2 off. */
@Serializable
data class AssetCategory(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val title: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isActive: Int? = null,
)

/** A photo of an asset. The server writes the key, the type and the size under either of two names. */
@Serializable
data class AssetPhoto(
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val fileUrl: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val path: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val fileType: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val type: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val fileSize: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val size: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val thumbnail: String? = null,
) {
    /** The storage key of the photo, or null when the entry names none. */
    val key: String?
        get() = (fileUrl ?: path)?.trim()?.takeIf { it.isNotEmpty() }
}

/**
 * One event of an asset's history. The people and the site of each side come as a name, or as
 * a reference whose name is read.
 *
 * @property action `CREATED`, `UPDATED`, `ACTIVATED`, `DEACTIVATED`, `DELETED`, `ASSIGN`,
 *   `HANDOVER`, `RETURN`, `CANCEL` or `REASSIGN`.
 */
@Serializable
data class AssetHistoryEntry(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = NameTextSerializer::class)
    val action: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
    @Serializable(with = NameTextSerializer::class)
    val actorName: String? = null,
    @Serializable(with = NameTextSerializer::class)
    val actorId: String? = null,
    @Serializable(with = NameTextSerializer::class)
    val fromGuardName: String? = null,
    @Serializable(with = NameTextSerializer::class)
    val fromGuardId: String? = null,
    @Serializable(with = NameTextSerializer::class)
    val fromSupervisorName: String? = null,
    @Serializable(with = NameTextSerializer::class)
    val fromSupervisorId: String? = null,
    @Serializable(with = NameTextSerializer::class)
    val fromSiteName: String? = null,
    @Serializable(with = NameTextSerializer::class)
    val fromSiteId: String? = null,
    @Serializable(with = NameTextSerializer::class)
    val toGuardName: String? = null,
    @Serializable(with = NameTextSerializer::class)
    val toGuardId: String? = null,
    @Serializable(with = NameTextSerializer::class)
    val toSupervisorName: String? = null,
    @Serializable(with = NameTextSerializer::class)
    val toSupervisorId: String? = null,
    @Serializable(with = NameTextSerializer::class)
    val toSiteName: String? = null,
    @Serializable(with = NameTextSerializer::class)
    val toSiteId: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val fromStatus: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val toStatus: Int? = null,
    @Serializable(with = NameTextSerializer::class)
    val notes: String? = null,
) {
    val actor: String?
        get() = actorName ?: actorId

    /** Who or where the asset came from: the employee, else the supervisor, else the site. */
    val fromParty: String
        get() = party(fromGuardName ?: fromGuardId, fromSupervisorName ?: fromSupervisorId, fromSiteName ?: fromSiteId)

    val toParty: String
        get() = party(toGuardName ?: toGuardId, toSupervisorName ?: toSupervisorId, toSiteName ?: toSiteId)

    /** "From → To", or whichever side there is, as the web timeline writes the change of holder. */
    val movement: String
        get() {
            val from = fromParty
            val to = toParty
            return when {
                from.isNotEmpty() && to.isNotEmpty() -> "$from → $to"
                to.isNotEmpty() -> to
                else -> from
            }
        }

    private fun party(guard: String?, supervisor: String?, site: String?): String =
        guard?.trim()?.takeIf { it.isNotEmpty() } ?: supervisor?.trim()?.takeIf { it.isNotEmpty() } ?: site?.trim().orEmpty()
}

/**
 * The assignment an asset is out on now.
 *
 * @property level 1 company to site, 2 site to employee.
 * @property batchStatus 1 waiting for handover, 2 active, 3 partly returned, 4 returned, 5 cancelled.
 */
@Serializable
data class AssetAssignmentRef(
    @Serializable(with = LenientStringSerializer::class)
    val batchId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val lineId: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val level: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val batchStatus: Int? = null,
)

/** The category of an asset as a reference: its id, and its title when it is populated. */
@Serializable
data class AssetCategoryRef(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val title: String? = null,
)

/**
 * One asset (`GET assets`, `GET gaurd/assets`, `GET assets/<id>`).
 *
 * @property status 1 available (the company pool), 3 with a site supervisor, 4 with an employee.
 * @property condition 1 good, 2 fair, 3 damaged, 4 lost.
 * @property isActive 1 on, 2 off.
 * @property history the latest events; only the details carry them.
 * @property serverCanReturn whether the signed-in guard may return it, as the guard's list says.
 */
@Serializable
data class Asset(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val serialNumber: String? = null,
    @SerialName("category")
    @Serializable(with = AssetCategoryRefSerializer::class)
    val categoryRef: AssetCategoryRef? = null,
    @Serializable(with = LenientStringSerializer::class)
    val categoryName: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val condition: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val description: String? = null,
    @Serializable(with = AssetPhotoListSerializer::class)
    val photos: List<AssetPhoto> = emptyList(),
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val currentGuardId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val currentGuardName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val currentSupervisorId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val currentSupervisorName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val currentSiteId: String? = null,
    @Serializable(with = LenientIdListSerializer::class)
    val currentSiteIds: List<String> = emptyList(),
    @Serializable(with = LenientStringSerializer::class)
    val currentSiteName: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isActive: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val addedByName: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
    @Serializable(with = AssetAssignmentRefSerializer::class)
    val activeAssignment: AssetAssignmentRef? = null,
    @Serializable(with = AssetHistoryListSerializer::class)
    val history: List<AssetHistoryEntry> = emptyList(),
    @SerialName("canReturn")
    @Serializable(with = LenientBooleanSerializer::class)
    val serverCanReturn: Boolean? = null,
) {
    val categoryId: String?
        get() = categoryRef?.id?.trim()?.takeIf { it.isNotEmpty() }

    /** The category's title: the one the server names, else the populated one. */
    val categoryTitle: String?
        get() = categoryName?.trim()?.takeIf { it.isNotEmpty() } ?: categoryRef?.title?.trim()?.takeIf { it.isNotEmpty() }

    /** The site it is at: the one on the record, else the first of its sites. */
    val siteId: String?
        get() = currentSiteId.realId() ?: currentSiteIds.firstNotNullOfOrNull { it.realId() }

    val guardId: String?
        get() = currentGuardId.realId()

    val supervisorId: String?
        get() = currentSupervisorId.realId()
}

private fun String?.realId(): String? = this?.trim()?.takeIf { it.isNotEmpty() && it != "null" }

/**
 * A text that the server sends as a string, or as a reference whose `name` (else `title`) is
 * the text. Blank text is null.
 */
internal object NameTextSerializer : KSerializer<String?> {
    override val descriptor = PrimitiveSerialDescriptor("solutions.maham.core.model.NameText", PrimitiveKind.STRING).nullable

    override fun deserialize(decoder: Decoder): String? {
        val element = (decoder as? JsonDecoder)?.decodeJsonElement() ?: throw SerializationException("This serializer reads JSON only")
        return text(element)
    }

    private fun text(element: kotlinx.serialization.json.JsonElement?): String? = when (element) {
        null, is JsonNull, is JsonArray -> null
        is JsonPrimitive -> if (element.isString) element.content.trim().takeIf { it.isNotEmpty() } else null
        is JsonObject -> text(element["name"] ?: element["title"])
    }

    override fun serialize(encoder: Encoder, value: String?) {
        (encoder as? JsonEncoder)?.encodeJsonElement(value?.let(::JsonPrimitive) ?: JsonNull)
            ?: throw SerializationException("This serializer writes JSON only")
    }
}

internal object AssetCategoryRefSerializer :
    LenientReferenceSerializer<AssetCategoryRef>({ AssetCategoryRef.serializer() }, { AssetCategoryRef(id = it) })

internal object AssetAssignmentRefSerializer : LenientObjectSerializer<AssetAssignmentRef>({ AssetAssignmentRef.serializer() })

internal object AssetPhotoListSerializer : LenientObjectListSerializer<AssetPhoto>({ AssetPhoto.serializer() })

internal object AssetHistoryListSerializer : LenientObjectListSerializer<AssetHistoryEntry>({ AssetHistoryEntry.serializer() })
