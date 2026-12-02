package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.longOrNull

/**
 * A stored file of a visitor: a page of the civil ID or the passport, or a vehicle photo. The
 * add and update requests send it back in the same shape.
 *
 * @property fileUrl the storage key, such as `document/1700000000-id.jpg`.
 */
@Serializable
data class VisitorFile(
    val fileUrl: String,
    val fileType: String = IMAGE_TYPE,
    val fileSize: Long = 0,
    val name: String? = null,
    val thumbnail: String? = null,
) {
    companion object {
        /** What the Flutter app calls a file whose type the server did not send. */
        const val IMAGE_TYPE = "image/jpeg"
    }
}

/** The employee who registered a visitor, or the site the visit was to. */
data class VisitorPerson(
    val id: String? = null,
    val name: String? = null,
    val email: String? = null,
    val mobile: String? = null,
    val profileImage: String? = null,
)

/**
 * One vehicle of a visitor.
 *
 * @property imagePath the storage key of its photo, when the server sent the photo itself; the
 *   list sends only the id of the photo record, which [imageId] keeps.
 */
data class VisitorVehicle(
    val vehicleNo: String? = null,
    val imagePath: String? = null,
    val imageId: String? = null,
)

/**
 * A visitor record (`visitor` on the server).
 *
 * @property guard the employee who registered the visitor; null when the server sent only its id.
 * @property site the site management account the visit was to; likewise.
 * @property purpose the `Purpose` value: 1 visitor, 2 meeting, 3 delivery, 4 interview,
 *   5 maintenance, 6 other.
 * @property visitorPassId the pass code printed in the QR code, such as `VS-261202-1A2B3C`.
 * @property legacyDocuments the paths of the single document image older records kept,
 *   unchecked; [VisitorFiles.isStoredPath] tells real files from record ids.
 */
data class Visitor(
    val id: String,
    val guard: VisitorPerson? = null,
    val site: VisitorPerson? = null,
    val name: String? = null,
    val mobile: String? = null,
    val email: String? = null,
    val checkIn: Instant? = null,
    val checkOut: Instant? = null,
    val vehicleNo: String? = null,
    val purpose: Int? = null,
    val reason: String? = null,
    val notes: String? = null,
    val civilId: String? = null,
    val passportNumber: String? = null,
    val visitorPassId: String? = null,
    val vehicles: List<VisitorVehicle> = emptyList(),
    val civilIdImages: List<VisitorFile> = emptyList(),
    val passportImages: List<VisitorFile> = emptyList(),
    val legacyDocuments: List<String> = emptyList(),
) {
    /** Still on the premises: no check-out time yet. */
    val isCheckedIn: Boolean
        get() = checkOut == null
}

/** One scan of a visitor's pass, newest first in a [VisitorHistory]. */
data class VisitorScan(
    val id: String? = null,
    val location: String? = null,
    val scannedAt: Instant? = null,
    val scannedByName: String? = null,
)

/**
 * What `GET visitor/scan-history/:id` and `POST visitor/scan` answer: the visitor with its
 * files and vehicles filled in, and every scan of the pass.
 */
data class VisitorHistory(val visitor: Visitor?, val scans: List<VisitorScan>)

/**
 * Reads visitor records member by member, as the Flutter models do: one odd member never loses
 * the record. The list, the scan and the history endpoints send the files in different shapes.
 */
object VisitorJson {

    /** A visitor; null without an id. */
    fun visitor(element: JsonElement?): Visitor? {
        val json = element as? JsonObject ?: return null
        val id = json.text("_id") ?: json.text("id") ?: return null
        return Visitor(
            id = id,
            guard = person(json["guard"]),
            site = person(json["site"]),
            name = json.text("name"),
            mobile = json.text("mobile"),
            email = json.text("email"),
            checkIn = json.instant("checkIn"),
            checkOut = json.instant("checkOut"),
            vehicleNo = json.text("vehicleNo"),
            purpose = json["purpose"]?.lenientInt(),
            reason = json.text("reason"),
            notes = json.text("notes"),
            civilId = json.text("civilId"),
            passportNumber = json.text("passportNumber"),
            visitorPassId = json.text("visitorPassId"),
            vehicles = (json["vehicles"] as? JsonArray).orEmpty().mapNotNull(::vehicle),
            // The list joins the file records in as `…Data`; the other endpoints fill `fileId` in.
            civilIdImages = files(json["civilIdImagesData"].orNullIfEmpty() ?: json["civilIdImages"]),
            passportImages = files(json["passportImagesData"].orNullIfEmpty() ?: json["passportImages"]),
            legacyDocuments = legacyDocuments(json["documentImage"]),
        )
    }

    fun visitors(elements: List<JsonElement>): List<Visitor> = elements.mapNotNull(::visitor)

    /** The data of the history and the scan answers: `{visitor, movementHistory}`. */
    fun history(element: JsonElement?): VisitorHistory {
        val json = element as? JsonObject
        return VisitorHistory(
            visitor = visitor(json?.get("visitor")),
            scans = (json?.get("movementHistory") as? JsonArray).orEmpty().mapNotNull(::scan),
        )
    }

    // A populated record is an object; the scan answer sends a bare id, which the Flutter app drops.
    private fun person(element: JsonElement?): VisitorPerson? {
        val json = element as? JsonObject ?: return null
        return VisitorPerson(
            id = json.text("_id") ?: json.text("id"),
            name = json.text("name"),
            email = json.text("email"),
            mobile = json.text("mobile"),
            profileImage = json.text("profileImage"),
        )
    }

    private fun vehicle(element: JsonElement): VisitorVehicle? {
        val json = element as? JsonObject ?: return null
        val image = json["vehicleImage"]
        val path = when (image) {
            is JsonObject -> image.text("fileUrl")
            is JsonPrimitive -> image.textOrNull()
            else -> null
        }
        val imageId = when (image) {
            is JsonObject -> image.text("_id")
            is JsonPrimitive -> image.textOrNull()
            else -> null
        }
        return VisitorVehicle(
            vehicleNo = json.text("vehicleNo"),
            imagePath = path?.takeIf(VisitorFiles::isStoredPath),
            imageId = json.text("_id") ?: imageId,
        )
    }

    /** `[{fileUrl, …}]` or `[{fileId: {fileUrl, …}}]`; entries that name no file are skipped. */
    internal fun files(element: JsonElement?): List<VisitorFile> =
        (element as? JsonArray).orEmpty().mapNotNull { entry ->
            val json = entry as? JsonObject ?: return@mapNotNull null
            val record = if (json.text("fileUrl") != null) json else json["fileId"] as? JsonObject ?: return@mapNotNull null
            val url = record.text("fileUrl") ?: return@mapNotNull null
            VisitorFile(
                fileUrl = url,
                fileType = record.text("fileType") ?: VisitorFile.IMAGE_TYPE,
                fileSize = (record["fileSize"] as? JsonPrimitive)?.let { it.longOrNull ?: it.content.toDoubleOrNull()?.toLong() } ?: 0,
                name = record.text("name") ?: json.text("name"),
                thumbnail = record.text("thumbnail") ?: json.text("thumbnail"),
            )
        }

    private fun legacyDocuments(element: JsonElement?): List<String> = when (element) {
        is JsonPrimitive -> listOfNotNull(element.textOrNull())
        is JsonObject -> listOfNotNull(element.text("fileUrl"))
        is JsonArray -> element.mapNotNull { item ->
            when (item) {
                is JsonPrimitive -> item.textOrNull()
                is JsonObject -> item.text("fileUrl")
                else -> null
            }
        }
        else -> emptyList()
    }

    private fun scan(element: JsonElement): VisitorScan? {
        val json = element as? JsonObject ?: return null
        return VisitorScan(
            id = json.text("_id"),
            location = json.text("location"),
            scannedAt = json.instant("createdAt"),
            scannedByName = (json["scannedBy"] as? JsonObject)?.text("name"),
        )
    }

    private fun JsonElement?.orNullIfEmpty(): JsonElement? = (this as? JsonArray)?.takeIf { it.isNotEmpty() }

    private fun JsonPrimitive.textOrNull(): String? =
        if (this is JsonNull || booleanOrNull != null && !isString) null else content.trim().takeIf { it.isNotEmpty() }

    private fun JsonObject.text(name: String): String? = (this[name] as? JsonPrimitive)?.textOrNull()

    private fun JsonObject.instant(name: String): Instant? = text(name)?.let { value ->
        try {
            Instant.parse(value)
        } catch (_: IllegalArgumentException) {
            null
        }
    }
}

/** How visitor files are told apart and found. */
object VisitorFiles {

    private val RECORD_ID = Regex("^[0-9a-f]{24}$")

    /** The id of a file record, which the list sends where the file is not filled in. */
    fun isRecordId(path: String?): Boolean = path != null && RECORD_ID.matches(path)

    /**
     * A real storage key, not the id of a file record that the list sends in its place: keys
     * name a folder (`document/…`) or are full addresses.
     */
    fun isStoredPath(path: String?): Boolean = !path.isNullOrBlank() && '/' in path

    /**
     * The key under which a visitor file is stored. The Flutter screens add the `document/`
     * folder to a key that does not start with it; full addresses are kept.
     */
    fun storageKey(path: String): String {
        val clean = path.trim().removePrefix("/")
        return when {
            clean.startsWith("http") -> clean
            clean.startsWith("document") -> clean
            else -> "document/$clean"
        }
    }
}
