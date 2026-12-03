package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.descriptors.PrimitiveKind
import kotlinx.serialization.descriptors.PrimitiveSerialDescriptor
import kotlinx.serialization.descriptors.SerialDescriptor
import kotlinx.serialization.descriptors.nullable
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.JsonDecoder
import kotlinx.serialization.json.JsonEncoder
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive

/**
 * A file stored with a record, as the server lists it: from its documents collection
 * (`{_id, name, fileUrl, fileType, fileSize}`), or kept inside an incident answer
 * (`{name, fileUrl, type, size}`).
 */
@Serializable
data class AttachedFile(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val fileUrl: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val fileType: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val fileSize: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val type: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val size: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val thumbnail: String? = null,
) {
    /** What the file is, as the upload named it (`document`). */
    val mediaType: String?
        get() = fileType?.takeIf { it.isNotBlank() } ?: type?.takeIf { it.isNotBlank() }

    val bytes: Int?
        get() = fileSize ?: size
}

/**
 * A file as the complaint and incident report requests list it (the Flutter
 * `UploadFileResponse`): the stored path under both names the server reads.
 */
@Serializable
data class FileBody(val path: String, val fileUrl: String, val name: String, val size: Long, val type: String? = null) {
    companion object {
        /** A file uploaded just now. */
        fun uploaded(path: String, name: String, size: Long, type: String?) = FileBody(path, path, name, size, type)

        /** A stored file that is kept, sent again with what the server knows of it; null without a path. */
        fun kept(file: AttachedFile): FileBody? {
            val path = file.fileUrl?.takeIf { it.isNotBlank() } ?: return null
            val name = file.name?.takeIf { it.isNotBlank() } ?: path.substringAfterLast('/')
            return FileBody(path, path, name, (file.bytes ?: 0).toLong(), file.mediaType)
        }
    }
}

internal object AttachedFileListSerializer : LenientObjectListSerializer<AttachedFile>({ AttachedFile.serializer() })

/** Where a complaint stands: the server's `ComplainStatus`. */
enum class ComplaintStatus(val value: Int) {
    PENDING(0),
    IN_PROGRESS(1),
    RESOLVED(2),
    CLOSED(3);

    companion object {
        fun of(value: Int?): ComplaintStatus? = entries.firstOrNull { it.value == value }

        /** A number, a numeric text, or the name the Flutter model also reads (`in_progress`). */
        fun parse(raw: String): ComplaintStatus? {
            val text = raw.trim().lowercase()
            text.toIntOrNull()?.let { return of(it) }
            return when (text) {
                "pending" -> PENDING
                "in_progress", "inprogress", "in progress" -> IN_PROGRESS
                "resolved" -> RESOLVED
                "closed" -> CLOSED
                else -> null
            }
        }
    }
}

/** Where the company's review of a complaint stands: the server's `ComplainReviewStatus`. */
enum class ComplaintReviewStatus(val value: Int) {
    PENDING_REVIEW(0),
    APPROVED(1),
    ESCALATED(2);

    companion object {
        fun of(value: Int?): ComplaintReviewStatus? = entries.firstOrNull { it.value == value }

        fun parse(raw: String): ComplaintReviewStatus? {
            val text = raw.trim().lowercase()
            text.toIntOrNull()?.let { return of(it) }
            return when (text) {
                "pendingreview", "pending_review", "pending review", "pending" -> PENDING_REVIEW
                "approved" -> APPROVED
                "escalated" -> ESCALATED
                else -> null
            }
        }
    }
}

internal object ComplaintStatusSerializer : KSerializer<ComplaintStatus?> {
    override val descriptor: SerialDescriptor =
        PrimitiveSerialDescriptor("solutions.maham.core.model.ComplaintStatus", PrimitiveKind.STRING).nullable

    override fun deserialize(decoder: Decoder): ComplaintStatus? =
        decoder.primitiveText()?.let(ComplaintStatus::parse)

    override fun serialize(encoder: Encoder, value: ComplaintStatus?) = encoder.writeNumber(value?.value)
}

internal object ComplaintReviewStatusSerializer : KSerializer<ComplaintReviewStatus?> {
    override val descriptor: SerialDescriptor =
        PrimitiveSerialDescriptor("solutions.maham.core.model.ComplaintReviewStatus", PrimitiveKind.STRING).nullable

    override fun deserialize(decoder: Decoder): ComplaintReviewStatus? =
        decoder.primitiveText()?.let(ComplaintReviewStatus::parse)

    override fun serialize(encoder: Encoder, value: ComplaintReviewStatus?) = encoder.writeNumber(value?.value)
}

private fun Decoder.primitiveText(): String? {
    val json = this as? JsonDecoder ?: throw SerializationException("This serializer reads JSON only")
    val element = json.decodeJsonElement() as? JsonPrimitive ?: return null
    return if (element is JsonNull) null else element.content
}

private fun Encoder.writeNumber(value: Int?) {
    val json = this as? JsonEncoder ?: throw SerializationException("This serializer writes JSON only")
    json.encodeJsonElement(value?.let(::JsonPrimitive) ?: JsonNull)
}

/** The person who made a complaint: `{_id, name, email, mobile, profileImage, userType}`. */
@Serializable
data class ComplaintPerson(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val mobile: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val profileImage: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val userType: Int? = null,
)

internal object ComplaintPersonSerializer : LenientObjectSerializer<ComplaintPerson>({ ComplaintPerson.serializer() })

/**
 * Whom a complaint is assigned to, as the server joins it in: a role (`roleName`), or a site
 * management, site supervisor or staff member (`name`).
 */
@Serializable
data class ComplaintParty(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val roleName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
)

internal object ComplaintPartySerializer : LenientObjectSerializer<ComplaintParty>({ ComplaintParty.serializer() })

internal object ComplaintPartyListSerializer : LenientObjectListSerializer<ComplaintParty>({ ComplaintParty.serializer() })

/** Who did a step of a complaint's history, or whom it went to: `{user, userType, name}`. */
@Serializable
data class ComplaintActor(
    @Serializable(with = LenientStringSerializer::class)
    val user: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val userType: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
)

internal object ComplaintActorSerializer : LenientObjectSerializer<ComplaintActor>({ ComplaintActor.serializer() })

/**
 * One step of a complaint's history.
 *
 * @property action the server's `ComplainHistoryAction`, such as `COMPLAINT_CREATED`.
 * @property fromStatus the [ComplaintStatus] value before the step; [toStatus] after it.
 */
@Serializable
data class ComplaintHistoryEntry(
    @Serializable(with = ComplaintActorSerializer::class)
    val actionBy: ComplaintActor? = null,
    @Serializable(with = ComplaintActorSerializer::class)
    val actionAssign: ComplaintActor? = null,
    @Serializable(with = LenientIntSerializer::class)
    val fromStatus: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val toStatus: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val action: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
)

internal object ComplaintHistoryListSerializer : LenientObjectListSerializer<ComplaintHistoryEntry>({ ComplaintHistoryEntry.serializer() })

/**
 * A complaint (`GET complain/get-complain`, `complain/get-complain-one-details`).
 *
 * @property complainType 1 an employee's, 2 a site management's, 3 a site supervisor's.
 * @property assignType 4 a company role, 6 a site management, 8 a site supervisor.
 * @property assignedTo the server's own words for the assignee, once the complaint is approved.
 * @property priority 1 low, 2 medium, 3 high, 4 urgent.
 * @property canApprove whether the caller may approve or assign it, as the server decides.
 * @property history the steps, which only the details send.
 */
@Serializable
data class Complaint(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val userId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val companyId: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val assignType: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val assignToRoleId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val assignToSiteId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val assignToSiteManagementId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val assignToSiteSupervisorId: String? = null,
    @Serializable(with = LenientIdListSerializer::class)
    val assignToUserIds: List<String> = emptyList(),
    @Serializable(with = LenientStringSerializer::class)
    val complainNumber: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val complainType: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val subject: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val description: String? = null,
    @Serializable(with = ComplaintStatusSerializer::class)
    val status: ComplaintStatus? = null,
    @Serializable(with = ComplaintReviewStatusSerializer::class)
    val reviewStatus: ComplaintReviewStatus? = null,
    @Serializable(with = LenientStringSerializer::class)
    val reply: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val assignmentNotes: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val updatedAt: Instant? = null,
    @Serializable(with = ComplaintPartyListSerializer::class)
    val assignToUsersData: List<ComplaintParty> = emptyList(),
    @Serializable(with = LenientStringSerializer::class)
    val assignedTo: String? = null,
    @Serializable(with = ComplaintPersonSerializer::class)
    val user: ComplaintPerson? = null,
    @Serializable(with = AttachedFileListSerializer::class)
    val documents: List<AttachedFile> = emptyList(),
    @Serializable(with = AttachedFileListSerializer::class)
    val replyDocuments: List<AttachedFile> = emptyList(),
    @Serializable(with = ComplaintPartySerializer::class)
    val assignToRoleData: ComplaintParty? = null,
    @Serializable(with = ComplaintPartySerializer::class)
    val assignToSiteData: ComplaintParty? = null,
    @Serializable(with = ComplaintPartySerializer::class)
    val assignToSiteManagementData: ComplaintParty? = null,
    @Serializable(with = ComplaintPartySerializer::class)
    val assignToSiteSupervisorData: ComplaintParty? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val canReply: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val canReassign: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val companyViewOnly: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val canApprove: Boolean? = null,
    @Serializable(with = ComplaintHistoryListSerializer::class)
    val history: List<ComplaintHistoryEntry> = emptyList(),
    @Serializable(with = LenientIntSerializer::class)
    val priority: Int? = null,
)

/**
 * A role a complaint or an incident report can be handed to (`GET common/roles-list`).
 *
 * @property hasComplainPermission whether members of the role can list and answer complaints;
 *   [hasIncidentPermission] the same for incident reports. Both are true when not sent.
 */
@Serializable
data class AssignableRole(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val roleName: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val roleCode: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val code: String? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val hasComplainPermission: Boolean? = null,
    @SerialName("hasIncidentReportPermission")
    @Serializable(with = LenientBooleanSerializer::class)
    val hasIncidentReportPermission: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val hasIncidentPermission: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val hasSupportPermission: Boolean? = null,
) {
    val canHandleComplaints: Boolean
        get() = hasComplainPermission ?: true

    /** The support roles list only roles that may handle tickets; a missing flag means it may. */
    val canHandleSupportTickets: Boolean
        get() = hasSupportPermission ?: true

    val canHandleIncidents: Boolean
        get() = hasIncidentReportPermission ?: hasIncidentPermission ?: true
}

/** A staff member of a role (`GET common/role-users`). */
@Serializable
data class RoleMember(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
)

/** A site management or a site supervisor a complaint can be handed to. */
data class ComplaintAssigneeOption(val id: String, val name: String)

/**
 * The sites and site supervisors a complaint can go to (`GET common/guard-default-site`): an
 * employee's site with its supervisors, or a site supervisor's sites.
 */
data class ComplaintDefaultSites(
    val sites: List<ComplaintAssigneeOption> = emptyList(),
    val supervisors: List<ComplaintAssigneeOption> = emptyList(),
)
