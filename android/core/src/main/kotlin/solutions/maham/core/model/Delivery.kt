package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.decodeFromJsonElement

/** A person on a delivery: the guard, the site management account, or who did a step. */
data class DeliveryPerson(val id: String, val name: String = "")

/**
 * A photo or a file of a delivery. Requests send it in the same shape.
 *
 * @property fileUrl the storage key, such as `document/1700000000-id.jpg`.
 * @property size in bytes.
 */
@Serializable
data class DeliveryDocument(
    val name: String = "",
    val description: String = "",
    val type: String = "",
    val fileUrl: String,
    val size: Long = 0,
)

/**
 * A kind of parcel the company defines ("Food", "Documents").
 *
 * @property isActive 1 active, 2 inactive.
 */
data class DeliveryType(val id: String, val title: LocalizedText = LocalizedText(), val isActive: Int = ACTIVE) {

    val isActiveType: Boolean
        get() = isActive == ACTIVE

    /** The title in [language], else English, else the first one that is filled in. */
    fun titleFor(language: String): String = title.resolve(language)

    companion object {
        const val ACTIVE = 1
        const val INACTIVE = 2
    }
}

/** One step in the history of a delivery. [action] is a `DeliveryActivityAction` value. */
data class DeliveryActivity(
    val action: Int,
    val comment: String = "",
    val documents: List<DeliveryDocument> = emptyList(),
    val createdAt: Instant? = null,
    val actor: DeliveryPerson? = null,
)

/**
 * A delivery request.
 *
 * @property origin 1 already received at the gate (walk-in), 2 expected by the site.
 * @property status 1 waiting for a guard, 2 expected, 3 received, 4 approved, 5 completed.
 * @property guard the guard who accepted it or reported it.
 * @property site the site management account the parcel is for.
 */
data class Delivery(
    val id: String,
    val origin: Int = 0,
    val status: Int = 0,
    val deliveryType: DeliveryType? = null,
    val comment: String = "",
    val expectedAt: Instant? = null,
    val createdAt: Instant? = null,
    val documents: List<DeliveryDocument> = emptyList(),
    val activities: List<DeliveryActivity> = emptyList(),
    val guard: DeliveryPerson? = null,
    val site: DeliveryPerson? = null,
    val createdBy: DeliveryPerson? = null,
    val reminderCount: Int = 0,
)

/**
 * Reads deliveries member by member, as the Flutter `DeliveryRecord` does: a reference may be
 * a filled-in record or a bare id, and numbers may arrive as text.
 */
object DeliveryJson {

    fun delivery(element: JsonElement?): Delivery? {
        val json = element as? JsonObject ?: return null
        val id = json.text("_id") ?: return null
        return Delivery(
            id = id,
            origin = json["origin"]?.lenientInt() ?: 0,
            status = json["status"]?.lenientInt() ?: 0,
            deliveryType = (json["deliveryType"] as? JsonObject)?.let(::type),
            comment = json.text("comment").orEmpty(),
            expectedAt = json.instant("expectedAt"),
            createdAt = json.instant("createdAt"),
            documents = documents(json["documents"]),
            activities = (json["activities"] as? JsonArray).orEmpty().mapNotNull(::activity),
            guard = person(json["guardId"]),
            site = person(json["siteManagementId"]),
            createdBy = person(json["createdById"]),
            reminderCount = json["reminderCount"]?.lenientInt() ?: 0,
        )
    }

    fun deliveries(elements: List<JsonElement>): List<Delivery> = elements.mapNotNull(::delivery)

    fun type(element: JsonElement?): DeliveryType? {
        val json = element as? JsonObject ?: return null
        return DeliveryType(
            id = json.text("_id").orEmpty(),
            title = json["title"]?.let { title ->
                try {
                    Json.decodeFromJsonElement<LocalizedText>(title)
                } catch (_: IllegalArgumentException) {
                    LocalizedText()
                }
            } ?: LocalizedText(),
            isActive = json["isActive"]?.lenientInt() ?: 0,
        )
    }

    fun types(elements: List<JsonElement>): List<DeliveryType> = elements.mapNotNull(::type)

    fun person(element: JsonElement?): DeliveryPerson? = when (element) {
        is JsonObject -> DeliveryPerson(id = element.text("_id") ?: element.text("id").orEmpty(), name = element.text("name").orEmpty())
        is JsonPrimitive -> element.textOrNull()?.takeUnless { it == "null" }?.let { DeliveryPerson(id = it) }
        else -> null
    }

    fun people(elements: List<JsonElement>): List<DeliveryPerson> = elements.mapNotNull(::person)

    private fun activity(element: JsonElement): DeliveryActivity? {
        val json = element as? JsonObject ?: return null
        return DeliveryActivity(
            action = json["action"]?.lenientInt() ?: 0,
            comment = json.text("comment").orEmpty(),
            documents = documents(json["documents"]),
            createdAt = json.instant("createdAt"),
            actor = person(json["actorId"]),
        )
    }

    /** Files without an address are left out. */
    private fun documents(element: JsonElement?): List<DeliveryDocument> =
        (element as? JsonArray).orEmpty().mapNotNull { entry ->
            val json = entry as? JsonObject ?: return@mapNotNull null
            val url = json.text("fileUrl") ?: json.text("url") ?: json.text("path") ?: return@mapNotNull null
            DeliveryDocument(
                name = json.text("name").orEmpty(),
                description = json.text("description").orEmpty(),
                type = json.text("type").orEmpty(),
                fileUrl = url,
                size = json["size"]?.lenientInt()?.toLong() ?: 0,
            )
        }

    private fun JsonPrimitive.textOrNull(): String? = if (this is JsonNull) null else content.takeIf { it.isNotBlank() }

    private fun JsonObject.text(name: String): String? = (this[name] as? JsonPrimitive)?.textOrNull()

    private fun JsonObject.instant(name: String): Instant? = text(name)?.let { value ->
        try {
            Instant.parse(value.trim())
        } catch (_: IllegalArgumentException) {
            null
        }
    }
}
