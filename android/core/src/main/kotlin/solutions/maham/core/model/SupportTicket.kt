package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/** Where a ticket stands: the server's `SupportTicketStatus`. */
enum class SupportTicketStatus(val value: Int) {
    CLOSED(0),

    /** Waiting for an answer; the server calls it open. */
    PENDING(1),
    RESPONDED(2);

    companion object {
        fun of(value: Int?): SupportTicketStatus? = entries.firstOrNull { it.value == value }
    }
}

/** The company's review of a ticket opened by an employee or a site account: `SupportTicketReviewStatus`. */
enum class SupportTicketReviewStatus(val value: Int) {
    PENDING_REVIEW(0),
    APPROVED(1),
    ESCALATED(2);

    companion object {
        fun of(value: Int?): SupportTicketReviewStatus? = entries.firstOrNull { it.value == value }
    }
}

/** Somebody a ticket names: its writer or the writer of a message (`userData`). */
@Serializable
data class SupportPerson(
    @Serializable(with = LenientStringSerializer::class) val name: String? = null,
    @Serializable(with = LenientStringSerializer::class) val profileImage: String? = null,
    @Serializable(with = LenientIntSerializer::class) val userType: Int? = null,
)

/** A role, a site management or a site supervisor a ticket is assigned to, as the server joins it in. */
@Serializable
data class SupportAssignee(
    @SerialName("_id") @Serializable(with = LenientStringSerializer::class) val id: String? = null,
    @Serializable(with = LenientStringSerializer::class) val roleName: String? = null,
    @Serializable(with = LenientStringSerializer::class) val name: String? = null,
    @Serializable(with = LenientStringSerializer::class) val type: String? = null,
    @Serializable(with = LenientStringSerializer::class) val profileImage: String? = null,
    @Serializable(with = LenientStringSerializer::class) val specificUserName: String? = null,
)

internal object SupportPersonSerializer : LenientObjectSerializer<SupportPerson>({ SupportPerson.serializer() })

internal object SupportAssigneeSerializer : LenientObjectSerializer<SupportAssignee>({ SupportAssignee.serializer() })

/**
 * A support ticket (`GET support/list-ticket`, `support/ticket-details`).
 *
 * @property userType the account type of who opened it.
 * @property canApprove the server's answer to whether the viewer may approve or assign it.
 * @property assignedTo the name the server gives the current assignee.
 */
@Serializable
data class SupportTicket(
    @Serializable(with = LenientStringSerializer::class) val ticketId: String? = null,
    @Serializable(with = LenientStringSerializer::class) val userId: String? = null,
    @Serializable(with = LenientIntSerializer::class) val userType: Int? = null,
    @Serializable(with = LenientStringSerializer::class) val subject: String? = null,
    @Serializable(with = LenientStringSerializer::class) val message: String? = null,
    @Serializable(with = LenientIdListSerializer::class) val mediaMessage: List<String> = emptyList(),
    @Serializable(with = LenientIntSerializer::class) val status: Int? = null,
    @Serializable(with = LenientStringSerializer::class) val ticketNo: String? = null,
    @Serializable(with = LenientIntSerializer::class) val msgType: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val reviewStatus: Int? = null,
    @Serializable(with = LenientIntSerializer::class) val assignType: Int? = null,
    @Serializable(with = LenientStringSerializer::class) val assignToRoleId: String? = null,
    @Serializable(with = LenientIdListSerializer::class) val assignToUserIds: List<String> = emptyList(),
    @Serializable(with = LenientStringSerializer::class) val assignToSiteManagementId: String? = null,
    @Serializable(with = LenientStringSerializer::class) val assignToSiteSupervisorId: String? = null,
    @Serializable(with = LenientStringSerializer::class) val assignmentNotes: String? = null,
    @Serializable(with = LenientInstantSerializer::class) val createdAt: Instant? = null,
    @Serializable(with = SupportAssigneeSerializer::class) val assignToRoleData: SupportAssignee? = null,
    @Serializable(with = SupportAssigneeSerializer::class) val assignToSiteManagementData: SupportAssignee? = null,
    @Serializable(with = SupportAssigneeSerializer::class) val assignToSiteSupervisorData: SupportAssignee? = null,
    @Serializable(with = LenientStringSerializer::class) val assignedTo: String? = null,
    @Serializable(with = SupportPersonSerializer::class) val userData: SupportPerson? = null,
    @Serializable(with = LenientBooleanSerializer::class) val canApprove: Boolean? = null,
) {
    val statusValue: SupportTicketStatus?
        get() = SupportTicketStatus.of(status)

    val review: SupportTicketReviewStatus?
        get() = SupportTicketReviewStatus.of(reviewStatus)
}

/**
 * A message of a ticket's conversation (`GET support/chat-list`), or one the socket brings
 * (`supportSendMessage`, `ticketObj`). The first message is the ticket's own.
 */
@Serializable
data class SupportMessage(
    @SerialName("_id") @Serializable(with = LenientStringSerializer::class) val id: String? = null,
    @Serializable(with = LenientStringSerializer::class) val ticketId: String? = null,
    @Serializable(with = LenientStringSerializer::class) val message: String? = null,
    @Serializable(with = LenientIdListSerializer::class) val mediaMessage: List<String> = emptyList(),
    @Serializable(with = LenientIntSerializer::class) val msgType: Int? = null,
    @Serializable(with = LenientInstantSerializer::class) val createdAt: Instant? = null,
    @Serializable(with = LenientStringSerializer::class) val senderId: String? = null,
    @Serializable(with = SupportPersonSerializer::class) val userData: SupportPerson? = null,
)

/** A step of a ticket's history (`GET support/escalation-history`). */
@Serializable
data class SupportHistoryEntry(
    @Serializable(with = LenientStringSerializer::class) val action: String? = null,
    @Serializable(with = LenientStringSerializer::class) val description: String? = null,
    @Serializable(with = LenientStringSerializer::class) val notes: String? = null,
    @Serializable(with = SupportPersonSerializer::class) val actionBy: SupportPerson? = null,
    @Serializable(with = SupportAssigneeSerializer::class) val actionAssign: SupportAssignee? = null,
    @Serializable(with = LenientInstantSerializer::class) val createdAt: Instant? = null,
)
