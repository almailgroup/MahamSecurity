package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/*
 * The records of `peer-verifications/…`. The status and the failure reason are kept as the
 * numbers the server sends and read through `solutions.maham.core.peer`.
 */

/**
 * A person or a site as a peer verification names it: the guard, a colleague, who assigned
 * it, the site.
 *
 * @property userType set on [PeerVerification.assignedBy] only.
 */
@Serializable
data class PeerPerson(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val userType: Int? = null,
) {
    /** False for the `{}` the server sends for nobody, which the Flutter app leaves out. */
    val isSomebody: Boolean
        get() = !id.isNullOrBlank() || !name.isNullOrBlank()
}

/**
 * One peer verification: a guard whose presence checked-in colleagues are asked to confirm.
 *
 * @property status 0 pending, 1 verified, 2 failed, 3 closed.
 * @property failureReason 1 the deadline passed, 2 the photo was taken outside the site, 3
 *   the guard had checked out.
 * @property photoUrl the storage key of the colleague's photo.
 * @property colleague the colleague who submitted the proof.
 * @property assignedColleagues the colleagues who were asked.
 */
@Serializable
data class PeerVerification(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val failureReason: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val photoUrl: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val submitNote: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val capturedAt: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val deadlineAt: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
    @Serializable(with = LenientStringSerializer::class)
    val reviewNote: String? = null,
    @Serializable(with = PeerPersonSerializer::class)
    val guard: PeerPerson? = null,
    @Serializable(with = PeerPersonSerializer::class)
    val colleague: PeerPerson? = null,
    val assignedColleagues: List<PeerPerson> = emptyList(),
    @Serializable(with = PeerPersonSerializer::class)
    val site: PeerPerson? = null,
    @Serializable(with = PeerPersonSerializer::class)
    val assignedBy: PeerPerson? = null,
) {
    /** The colleague who answered, else everybody who was asked, as the Flutter card lists them. */
    val colleagueNames: String
        get() {
            colleague?.name?.trim()?.takeIf { it.isNotEmpty() }?.let { return it }
            return assignedColleagues.filter { it.isSomebody }.mapNotNull { it.name?.trim()?.ifEmpty { null } }.joinToString(", ")
        }
}

/**
 * The answer of `GET peer-verifications/colleagues`: the colleagues who may be asked, and the
 * site of the guard, which the server fills in when the caller did not name one.
 */
@Serializable
data class PeerColleagues(
    @Serializable(with = LenientStringSerializer::class)
    val siteId: String? = null,
    val colleagues: List<PeerPerson> = emptyList(),
)

internal object PeerPersonSerializer : LenientObjectSerializer<PeerPerson>({ PeerPerson.serializer() })
