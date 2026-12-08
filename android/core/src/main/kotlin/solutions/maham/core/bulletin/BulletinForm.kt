package solutions.maham.core.bulletin

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.Bulletin
import solutions.maham.core.model.RoleTemplate
import solutions.maham.core.policy.PolicyAudience
import solutions.maham.core.policy.PolicyRoles
import solutions.maham.core.policy.PolicyTextError
import solutions.maham.core.policy.PolicyTextRule
import solutions.maham.core.richtext.RichText
import solutions.maham.core.richtext.RichTextHtml
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.task.AttachmentRules
import solutions.maham.core.task.LocalFile

/** The files the news and announcement forms take: documents and photos, six of at most 30 MB. */
val BULLETIN_FILE_RULES = AttachmentRules(setOf("pdf", "jpeg", "jpg", "png", "webp"), maxSizeMb = 30, maxCount = 6)

/** The limits of the news and announcement forms (the Flutter `ExtraInput`s of the form). */
object BulletinTextRules {
    /** A title the user has typed in. */
    val TITLE = PolicyTextRule(minLength = 5, maxLength = 150, needsLetter = true)

    /** A description the user has typed in, counted without its formats. */
    val DESCRIPTION = PolicyTextRule(minLength = 10, maxLength = 5000, needsLetter = true)

    /** A stored value the user has not touched is checked with the defaults of `ExtraInput.pure`. */
    val UNTOUCHED = PolicyTextRule.UNTOUCHED
}

/**
 * One language of the form.
 *
 * @property titleTouched whether the title was changed: from then on it is checked with
 *   [BulletinTextRules.TITLE] and its error is shown; [descriptionTouched] likewise.
 * @property storedHtml the description as the item being edited stores it. It is sent back
 *   unchanged while the description is not touched, so that formats the editor does not know
 *   survive an edit of another field.
 */
data class BulletinContent(
    val title: String = "",
    val description: RichText = RichText.EMPTY,
    val titleTouched: Boolean = false,
    val descriptionTouched: Boolean = false,
    val storedHtml: String? = null,
) {
    /** The description to send: the stored HTML while untouched, else the edited text written as HTML. */
    val descriptionHtml: String
        get() = storedHtml?.takeIf { !descriptionTouched } ?: RichTextHtml.write(description)

    /** The description as the Flutter form measures it: its text without formats, trimmed. */
    val descriptionText: String
        get() = description.text.trim()

    val titleRule: PolicyTextRule
        get() = if (titleTouched) BulletinTextRules.TITLE else BulletinTextRules.UNTOUCHED

    val descriptionRule: PolicyTextRule
        get() = if (descriptionTouched) BulletinTextRules.DESCRIPTION else BulletinTextRules.UNTOUCHED

    val titleError: PolicyTextError?
        get() = titleRule.check(title)

    val descriptionError: PolicyTextError?
        get() = descriptionRule.check(descriptionText)

    val isValid: Boolean
        get() = titleError == null && descriptionError == null
}

/**
 * Everything the add and edit form of a news item or an announcement holds.
 *
 * @property id empty for a new item.
 * @property roleCodes the roles as the item being edited stores them, until [roleIds] are known.
 * @property roleIds the chosen roles of the role list, or [PolicyRoles.ALL].
 * @property storedFiles the files of the item being edited that are kept.
 * @property newFiles the files picked on the phone, uploaded when the form is saved.
 */
data class BulletinDraft(
    val id: String = "",
    val contents: Map<AppLanguage, BulletinContent> = AppLanguage.entries.associateWith { BulletinContent() },
    val audience: PolicyAudience = PolicyAudience.COMPANY,
    val roleCodes: List<String> = emptyList(),
    val roleIds: List<String> = emptyList(),
    val storedFiles: List<AttachedFile> = emptyList(),
    val newFiles: List<LocalFile> = emptyList(),
) {
    val isEditing: Boolean
        get() = id.isNotEmpty()

    fun content(language: AppLanguage): BulletinContent = contents[language] ?: BulletinContent()

    /** Roles are asked for only for an item addressed to the company. */
    val needsRoles: Boolean
        get() = audience == PolicyAudience.COMPANY

    val hasRoles: Boolean
        get() = !needsRoles || roleIds.isNotEmpty() || roleCodes.isNotEmpty()

    val fileCount: Int
        get() = storedFiles.size + newFiles.size

    /** The first language, in tab order, whose title or description is refused. */
    val firstInvalidLanguage: AppLanguage?
        get() = AppLanguage.entries.firstOrNull { !content(it).isValid }

    /** Every language filled in and fine, and the roles chosen for a company item. */
    val isValid: Boolean
        get() = firstInvalidLanguage == null && hasRoles

    /** The role codes to send: `all`, or the code of each chosen role (its id when it has none). */
    fun roleCodesToSend(roles: List<RoleTemplate>): List<String>? = when {
        !needsRoles -> null
        PolicyRoles.ALL in roleIds -> listOf(PolicyRoles.ALL)
        roleIds.isEmpty() -> roleCodes
        else -> roles.filter { it.id in roleIds }.mapNotNull { role -> role.roleCode?.takeIf { it.isNotBlank() } ?: role.id }
    }

    /**
     * The body of the save request.
     *
     * @param uploaded the stored paths of [newFiles], in the same order.
     */
    fun request(roles: List<RoleTemplate>, uploaded: List<BulletinFileBody>): BulletinRequest = BulletinRequest(
        id = id.ifEmpty { null },
        title = AppLanguage.entries.associate { it.code to content(it).title.trim() },
        description = AppLanguage.entries.associate { it.code to content(it).descriptionHtml },
        targetType = audience.targetType,
        roleCodes = roleCodesToSend(roles),
        documents = storedFiles.mapNotNull(BulletinFileBody::kept) + uploaded,
    )

    companion object {
        /** The form filled in with [bulletin], for editing it. */
        fun of(bulletin: Bulletin): BulletinDraft {
            val codes = bulletin.roleCodes
            return BulletinDraft(
                id = bulletin.id.orEmpty(),
                contents = AppLanguage.entries.associateWith { language ->
                    val html = bulletin.description.exact(language.code)
                    BulletinContent(
                        title = bulletin.title.exact(language.code),
                        description = RichTextHtml.parse(html),
                        storedHtml = html.takeIf { it.isNotEmpty() },
                    )
                },
                audience = PolicyAudience.of(bulletin.targetType) ?: PolicyAudience.COMPANY,
                roleCodes = codes,
                roleIds = if (codes.any { it.equals(PolicyRoles.ALL, ignoreCase = true) }) listOf(PolicyRoles.ALL) else emptyList(),
                storedFiles = bulletin.documents.filter { !it.fileUrl.isNullOrBlank() },
            )
        }
    }
}

/**
 * A file of the save request. Null members are left out. The news and announcement validators
 * read only `type` and `size` and drop any other key, so the Flutter `fileType` and `fileSize`
 * would never be stored.
 *
 * @property fileUrl the stored path.
 * @property type the file's MIME type.
 * @property size the file's size in bytes.
 */
@Serializable
data class BulletinFileBody(
    val fileUrl: String,
    val name: String? = null,
    val type: String? = null,
    val size: Long? = null,
    val thumbnail: String? = null,
) {
    companion object {
        /** A file uploaded just now to [path]. */
        fun uploaded(path: String, file: LocalFile) =
            BulletinFileBody(fileUrl = path, name = file.name, type = file.mimeType, size = file.size)

        /** A stored file that is kept, sent again with what the server knows of it; null without a path. */
        fun kept(file: AttachedFile): BulletinFileBody? {
            val path = file.fileUrl?.takeIf { it.isNotBlank() } ?: return null
            return BulletinFileBody(
                fileUrl = path,
                name = file.name,
                type = file.mediaType,
                size = file.bytes?.toLong(),
                thumbnail = file.thumbnail,
            )
        }
    }
}

/**
 * The body of `POST news/add-update-news` and `POST announcements/add-update-announcement`.
 *
 * @property id null for a new item.
 * @property title the title in each language (`en`, `ar`, `hi`, `ur`); [description] likewise, as HTML.
 * @property roleCodes for a company item the codes of its roles, or `all`; left out otherwise.
 */
@Serializable
data class BulletinRequest(
    @SerialName("_id") val id: String? = null,
    val title: Map<String, String>,
    val description: Map<String, String>,
    val targetType: Int,
    val roleCodes: List<String>? = null,
    @SerialName("document") val documents: List<BulletinFileBody> = emptyList(),
)
