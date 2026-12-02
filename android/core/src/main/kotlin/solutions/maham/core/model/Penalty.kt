package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/*
 * The records of `penalties` and `penalty-options`. A penalty option itself is [PenaltyOption],
 * which the task screens read too. Enumerations are kept as the numbers the server sends and
 * read through `solutions.maham.core.penalty`.
 */

/**
 * A person or a site a penalty refers to. The server sends it populated (an object) or, on
 * some endpoints, as its bare id.
 */
@Serializable
data class PenaltyRef(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val mobile: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val profileImage: String? = null,
)

/**
 * An image attached to a penalty. The server writes the storage key as `path` or `fileUrl`, and
 * the size and type under either of two names; both are read.
 */
@Serializable
data class PenaltyAttachment(
    @Serializable(with = LenientStringSerializer::class)
    val path: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val fileUrl: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val size: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val fileSize: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val type: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val fileType: String? = null,
) {
    /** The storage key of the file, or null when the entry names none. */
    val key: String?
        get() = (fileUrl ?: path)?.trim()?.takeIf { it.isNotEmpty() }
}

/** A GeoJSON point: `coordinates` is `[longitude, latitude]`. */
@Serializable
data class GeoPoint(
    @Serializable(with = LenientDoubleListSerializer::class)
    val coordinates: List<Double> = emptyList(),
)

/**
 * One penalty (`GET penalties`, `GET penalties/<id>`).
 *
 * @property guard the person penalized: an employee or a site supervisor.
 * @property site the site the penalty was raised at (`siteManagementId`).
 * @property sitePenaltyAmount the amount entered when the penalty was raised.
 * @property companyPenaltyAmount the amount the company approved.
 * @property status 1 pending, 2 approved, 3 rejected, 4 revoked; missing means pending.
 * @property optionRef the option as `penaltyOptionId` populates it; [option] is the shaped one
 *   some answers carry instead.
 * @property isDayFinalAttendanceAction this approved penalty decides the attendance of its day;
 *   revoking it needs a choice of what the day becomes.
 * @property hasPreviousDayFinalAction the day had another decision before this one, which a
 *   revoke can keep.
 * @property date the day the penalty is for.
 */
@Serializable
data class Penalty(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @SerialName("guardId")
    @Serializable(with = PenaltyRefSerializer::class)
    val guard: PenaltyRef? = null,
    @Serializable(with = LenientStringSerializer::class)
    val guardName: String? = null,
    @SerialName("siteManagementId")
    @Serializable(with = PenaltyRefSerializer::class)
    val site: PenaltyRef? = null,
    @Serializable(with = LenientStringSerializer::class)
    val siteName: String? = null,
    @Serializable(with = PenaltyRefSerializer::class)
    val createdBy: PenaltyRef? = null,
    @Serializable(with = LenientStringSerializer::class)
    val createdByName: String? = null,
    @Serializable(with = PenaltyRefSerializer::class)
    val actionBy: PenaltyRef? = null,
    @Serializable(with = LenientStringSerializer::class)
    val actionByName: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val actionAt: Instant? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val sitePenaltyAmount: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val companyPenaltyAmount: Double? = null,
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val comments: String? = null,
    @SerialName("penaltyOption")
    @Serializable(with = PenaltyOptionObjectSerializer::class)
    val option: PenaltyOption? = null,
    @SerialName("penaltyOptionId")
    @Serializable(with = PenaltyOptionObjectSerializer::class)
    val optionRef: PenaltyOption? = null,
    @Serializable(with = LenientStringSerializer::class)
    val rejectReason: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val revokeReason: String? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val isDayFinalAttendanceAction: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val hasPreviousDayFinalAction: Boolean? = null,
    @Serializable(with = LenientStringSerializer::class)
    val previousDayFinalActionLabel: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val previousDayFinalRejectionActionType: Int? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val previousDayFinalPenaltyAmount: Double? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val date: Instant? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val latitude: Double? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val longitude: Double? = null,
    @Serializable(with = GeoPointSerializer::class)
    val location: GeoPoint? = null,
    @Serializable(with = PenaltyAttachmentListSerializer::class)
    val attachments: List<PenaltyAttachment> = emptyList(),
) {
    /** The amount entered when the penalty was raised. */
    val penaltyAmount: Double?
        get() = sitePenaltyAmount

    /** The option shaped as such, else the populated reference. */
    val penaltyOption: PenaltyOption?
        get() = option ?: optionRef

    val personName: String?
        get() = guardName.nonBlank() ?: guard?.name.nonBlank()

    val siteDisplayName: String?
        get() = siteName.nonBlank() ?: site?.name.nonBlank()

    val creatorName: String?
        get() = createdByName.nonBlank() ?: createdBy?.name.nonBlank()

    /** Where it was raised: the top-level coordinates when sent, else the stored point. */
    val place: Pair<Double, Double>?
        get() {
            val lat = latitude ?: location?.coordinates?.getOrNull(1)
            val lng = longitude ?: location?.coordinates?.getOrNull(0)
            return if (lat != null && lng != null) lat to lng else null
        }
}

private fun String?.nonBlank(): String? = this?.trim()?.takeIf { it.isNotEmpty() }

internal object PenaltyRefSerializer : LenientReferenceSerializer<PenaltyRef>({ PenaltyRef.serializer() }, { PenaltyRef(id = it) })

internal object PenaltyOptionObjectSerializer : LenientObjectSerializer<PenaltyOption>({ PenaltyOption.serializer() })

internal object GeoPointSerializer : LenientObjectSerializer<GeoPoint>({ GeoPoint.serializer() })

internal object PenaltyAttachmentListSerializer : LenientObjectListSerializer<PenaltyAttachment>({ PenaltyAttachment.serializer() })
