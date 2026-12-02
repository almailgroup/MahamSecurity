package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/**
 * A note, as `GET note/get-notes` lists it.
 *
 * @property createdBy who wrote it, populated with the name and the account type.
 * @property createdByType the account type of who wrote it, when [createdBy] does not carry it.
 * @property employee the employee the note belongs to (`guardId`, populated with the name).
 * @property date the day the note is about, stored as the start of that day in the company's zone.
 * @property siteName the site the note belongs to; [guardName] the employee; [companyName] the
 *   writer's name as the server resolves it.
 */
@Serializable
data class Note(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val title: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val description: String? = null,
    @Serializable(with = PersonRefSerializer::class)
    val userId: PersonRef? = null,
    @Serializable(with = PersonRefSerializer::class)
    val createdBy: PersonRef? = null,
    @Serializable(with = LenientIntSerializer::class)
    val createdByType: Int? = null,
    @SerialName("guardId")
    @Serializable(with = PersonRefSerializer::class)
    val employee: PersonRef? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val date: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
    @Serializable(with = LenientIntSerializer::class)
    val userType: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val guardName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val siteName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val companyName: String? = null,
    @SerialName("document")
    @Serializable(with = AttachedFileListSerializer::class)
    val documents: List<AttachedFile> = emptyList(),
) {
    /** The user who wrote the note. */
    val creatorId: String?
        get() = createdBy?.id ?: userId?.id

    val creatorName: String?
        get() = createdBy?.name ?: userId?.name ?: companyName

    /** The account type of the writer, as [AccountType.value]. */
    val creatorType: Int?
        get() = createdBy?.userType ?: createdByType ?: userType

    val employeeName: String?
        get() = employee?.name ?: guardName

    /** The day shown on the card: the note's day, else when it was written. */
    val shownDate: Instant?
        get() = date ?: createdAt
}
