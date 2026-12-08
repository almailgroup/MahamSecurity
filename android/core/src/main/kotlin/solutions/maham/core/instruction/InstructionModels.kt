package solutions.maham.core.instruction

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import solutions.maham.core.model.ACTIVE_STATUS
import solutions.maham.core.model.Address
import solutions.maham.core.model.AddressSerializer
import solutions.maham.core.model.LenientIntSerializer
import solutions.maham.core.model.LenientObjectSerializer
import solutions.maham.core.model.LenientStringSerializer
import solutions.maham.core.richtext.RichText
import solutions.maham.core.richtext.RichTextHtml
import solutions.maham.core.shifting.ChangeLog
import solutions.maham.core.task.TaskTextRule

/** The site an instruction is for, as the instruction list joins it. */
@Serializable
data class InstructionSite(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val mobile: String? = null,
    @Serializable(with = AddressSerializer::class)
    val address: Address? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isActive: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isDeleted: Int? = null,
) {
    val isActiveSite: Boolean
        get() = isActive == ACTIVE_STATUS
}

/**
 * A standing instruction for the people who work at a site (`GET instruction/get-instruction`).
 *
 * @property description HTML, as the rich text editors write it.
 */
@Serializable
data class Instruction(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val title: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val description: String? = null,
    @Serializable(with = InstructionSiteSerializer::class)
    val site: InstructionSite? = null,
)

/**
 * Which instructions to list (`GET instruction/get-instruction?isPermission=true`).
 *
 * @property search matched by the server against the title and the site's name.
 * @property siteId read only for the company's own accounts; a site supervisor always gets their sites'.
 */
data class InstructionQuery(val search: String? = null, val siteId: String? = null)

/**
 * What the instruction form sends (`POST instruction/create-instruction`,
 * `PUT instruction/update-instruction`).
 *
 * @property description HTML.
 */
data class InstructionDraft(val siteId: String, val title: String, val description: String) {

    fun body(instructionId: String?): JsonObject = JsonObject(
        buildMap {
            if (instructionId != null) put("_id", JsonPrimitive(instructionId))
            put("site", JsonPrimitive(siteId))
            put("title", JsonPrimitive(title))
            put("description", JsonPrimitive(description))
        },
    )
}

/** What the buttons of an instruction card do. */
enum class InstructionAction { EDIT, DELETE }

/** The limits of the instruction form, as the server checks them. */
object InstructionText {

    /** At least one letter (Flutter) and at most 255 characters, the server's limit where Flutter allowed 500. */
    val TITLE = TaskTextRule(minLength = 2, maxLength = 255, needsLetter = true)

    /** Measured on the plain text of the rich text (Flutter `ExtraInput.dirty(minLength: 10)`). */
    val DESCRIPTION = TaskTextRule(minLength = 10, maxLength = 500, needsLetter = false)

    const val TITLE_INPUT_LIMIT = 255

    /**
     * The HTML to send: the stored text as it was while the user has not touched it, so that
     * formatting the app cannot show is not lost; else what the editor holds.
     */
    fun html(original: String?, edited: RichText, touched: Boolean): String =
        if (!touched && original != null) original else RichTextHtml.write(edited)
}

/** Instructions saved on the instruction form. */
class InstructionChanges : ChangeLog()

internal object InstructionSiteSerializer : LenientObjectSerializer<InstructionSite>({ InstructionSite.serializer() })
