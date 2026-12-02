package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/*
 * The records of `sos/history` and `sos/details/<id>`. The history and the details send the
 * same shape: the alert, its sender, and the replies with their authors.
 */

/**
 * One SOS alert.
 *
 * @property location the point the alert was sent from. Unlike every other point of the
 *   server, an SOS point holds the latitude first, then the longitude, as the app sends it.
 */
@Serializable
data class SosHistoryEntry(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val alertTime: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
    @Serializable(with = LenientStringSerializer::class)
    val message: String? = null,
    @Serializable(with = AddressSerializer::class)
    val address: Address? = null,
    @Serializable(with = GeoPointSerializer::class)
    val location: GeoPoint? = null,
    @Serializable(with = PersonSummarySerializer::class)
    val sender: PersonSummary? = null,
    val responses: List<SosReply> = emptyList(),
) {
    /** When the alert was raised: the time of the alert, else when it was stored. */
    val raisedAt: Instant?
        get() = alertTime ?: createdAt

    val latitude: Double?
        get() = location?.coordinates?.takeIf { it.size >= 2 }?.first()

    val longitude: Double?
        get() = location?.coordinates?.takeIf { it.size >= 2 }?.last()

    /** The note the sender wrote, or null when there is none to show. */
    val note: String?
        get() = message?.trim()?.ifEmpty { null }
}

/** A reply to an alert, with its author in [user]. */
@Serializable
data class SosReply(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val userId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val message: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
    @Serializable(with = PersonSummarySerializer::class)
    val user: PersonSummary? = null,
)
