package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/**
 * A news item or an announcement, as `GET news/get-news` and `GET announcements/get-announcements`
 * list them; both have the same shape.
 *
 * @property targetType who it is for, an account type: 3 the company and its roles, 5 employees,
 *   6 site management, 8 site supervisors. Older records use 1, 2 and 7; see
 *   [solutions.maham.core.policy.PolicyAudience.of].
 * @property roleCodes for a company item, the roles it is for. The list answers a role's display
 *   name in place of its code where it knows the role, and `all` for every role.
 * @property status 1 active, 2 inactive. A record without one is active, as the Flutter model
 *   reads it.
 * @property createdBy who wrote it, shown as "Sent By".
 */
@Serializable
data class Bulletin(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    val title: LocalizedText = LocalizedText(),
    val description: LocalizedText = LocalizedText(),
    @Serializable(with = LenientIntSerializer::class)
    val targetType: Int? = null,
    @Serializable(with = LenientStringListSerializer::class)
    val roleCodes: List<String> = emptyList(),
    @SerialName("document")
    @Serializable(with = AttachedFileListSerializer::class)
    val documents: List<AttachedFile> = emptyList(),
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
    @Serializable(with = PersonRefSerializer::class)
    val createdBy: PersonRef? = null,
) {
    val isActive: Boolean
        get() = (status ?: STATUS_ACTIVE) == STATUS_ACTIVE

    /** The same item after the server switched it on or off. */
    fun toggled(): Bulletin = copy(status = if (isActive) STATUS_INACTIVE else STATUS_ACTIVE)

    companion object {
        const val STATUS_ACTIVE = 1
        const val STATUS_INACTIVE = 2
    }
}
