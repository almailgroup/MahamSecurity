package solutions.maham.core.shifting

import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import solutions.maham.core.model.ACTIVE_STATUS
import solutions.maham.core.model.LenientInstantSerializer
import solutions.maham.core.model.LenientIntSerializer
import solutions.maham.core.model.LenientObjectSerializer
import solutions.maham.core.model.LenientStringSerializer

/** The site a shift belongs to, as the shift list joins it. */
@Serializable
data class ShiftingSite(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isActive: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isDeleted: Int? = null,
) {
    val isActiveSite: Boolean
        get() = isActive == ACTIVE_STATUS

    val isDeletedSite: Boolean
        get() = isDeleted == DELETED
}

/**
 * A shift the company defined for a site (`GET shifting/shift-list`): its name and its hours,
 * `HH:mm` on the company's clock.
 *
 * @property siteManagementId the site's id; [site] carries it as well when the list joins it.
 */
@Serializable
data class Shifting(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val shiftName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val startTime: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val endTime: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isActive: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val siteManagementId: String? = null,
    @Serializable(with = ShiftingSiteSerializer::class)
    val site: ShiftingSite? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
) {
    val isActiveShift: Boolean
        get() = isActive == ACTIVE_STATUS

    val siteId: String?
        get() = siteManagementId.filled() ?: site?.id.filled()

    /** Morning, Afternoon or Evening; any other name is a shift with hours of its own. */
    val hasStandardName: Boolean
        get() = ShiftName.of(shiftName) != null
}

/**
 * Which shifts to list (`GET shifting/shift-list?isPermission=true`).
 *
 * @property search matched by the server against the shift's and the site's names.
 * @property isActive 1 active only, 2 inactive only, null both.
 * @property siteId the server ignores it for a site supervisor, whose list is always their sites'.
 */
data class ShiftingQuery(val search: String? = null, val isActive: Int? = null, val siteId: String? = null)

/**
 * What the shift form sends (`POST shifting/add-shifting`, `PUT shifting/update-shifting`).
 *
 * @property shiftName stored in English whatever the language.
 * @property startTime `HH:mm`; [endTime] likewise.
 */
data class ShiftingDraft(val siteId: String, val shiftName: String, val startTime: String, val endTime: String) {

    fun body(shiftingId: String?): JsonObject = JsonObject(
        buildMap {
            put("siteManagementId", JsonPrimitive(siteId))
            put("shiftName", JsonPrimitive(shiftName))
            put("startTime", JsonPrimitive(startTime))
            put("endTime", JsonPrimitive(endTime))
            if (shiftingId != null) put("shiftingId", JsonPrimitive(shiftingId))
        },
    )
}

/**
 * The names a shift is given on the forms (Flutter `DutyType`). [stored] is what the server
 * keeps, in English whatever the language.
 */
enum class ShiftName(val stored: String) {
    MORNING("Morning"),
    AFTERNOON("Afternoon"),
    EVENING("Evening"),
    ;

    companion object {
        fun of(storedName: String?): ShiftName? {
            val name = storedName?.trim().orEmpty()
            return entries.firstOrNull { it.stored.equals(name, ignoreCase = true) }
        }

        /**
         * A name the server gave a shift with hours of its own (`Custom 08:00-17:00`), which the
         * Flutter pickers list after the others.
         */
        fun isCustom(name: String?): Boolean {
            val trimmed = name?.trim()?.lowercase().orEmpty()
            if (!trimmed.startsWith(CUSTOM)) return false
            val next = trimmed.getOrNull(CUSTOM.length) ?: return true
            return !(next.isLetterOrDigit() || next == '_')
        }

        private const val CUSTOM = "custom"
    }
}

internal object ShiftingSiteSerializer : LenientObjectSerializer<ShiftingSite>({ ShiftingSite.serializer() })

internal const val DELETED = 1

internal fun String?.filled(): String? = this?.trim()?.takeIf { it.isNotEmpty() }
