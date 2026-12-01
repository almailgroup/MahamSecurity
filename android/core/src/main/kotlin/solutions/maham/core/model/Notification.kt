package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.builtins.MapSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.descriptors.SerialDescriptor
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.JsonDecoder
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

/**
 * One entry of `GET notification/list`. Which of the nested records is present depends on
 * [notificationType]; the server joins them in from the ids stored on the notification.
 *
 * @property senderType the account type of who caused the notification. [sender] itself
 *   carries only id, name and picture.
 * @property contents the text of a notification the company wrote itself, by language code.
 */
@Serializable
data class AppNotification(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val message: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val notificationType: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val senderType: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val taskStatus: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val complainStatus: Int? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val isRead: Boolean? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
    @Serializable(with = AddressSerializer::class)
    val address: Address? = null,
    @Serializable(with = PersonSummarySerializer::class)
    val sender: PersonSummary? = null,
    @Serializable(with = NotificationLeaveSerializer::class)
    val leaves: NotificationLeave? = null,
    @Serializable(with = NotificationScheduledTaskSerializer::class)
    val scheduledTask: NotificationScheduledTask? = null,
    @Serializable(with = NotificationSchedulingSerializer::class)
    val schedulings: NotificationScheduling? = null,
    @Serializable(with = NotificationSubjectSerializer::class)
    val complains: NotificationSubject? = null,
    @Serializable(with = NotificationTicketSerializer::class)
    val supportTicketDetails: NotificationTicket? = null,
    @Serializable(with = NotificationSubjectSerializer::class)
    val incidentReportDetails: NotificationSubject? = null,
    @Serializable(with = NotificationContentsSerializer::class)
    val contents: Map<String, NotificationContent> = emptyMap(),
    @Serializable(with = LenientStringSerializer::class)
    val sosId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val guardId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val deliveryId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val attendanceId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val selfieReminderId: String? = null,
    @Serializable(with = NotificationMessageSerializer::class)
    val sosDetails: NotificationMessage? = null,
    @Serializable(with = PersonSummarySerializer::class)
    val siteDetails: PersonSummary? = null,
    @Serializable(with = PersonSummarySerializer::class)
    val guardDetails: PersonSummary? = null,
    @Serializable(with = LenientStringSerializer::class)
    val rejectionReason: String? = null,
    @SerialName("profileRequestId")
    @Serializable(with = LenientStringSerializer::class)
    private val profileRequestIdField: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    private val profileUpdateRequest: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    private val requestId: String? = null,
    @Serializable(with = NotificationApprovalSerializer::class)
    private val attendanceApproval: NotificationApproval? = null,
    @Serializable(with = LenientIntSerializer::class)
    private val approvalType: Int? = null,
    @SerialName("attendanceApprovalType")
    @Serializable(with = LenientIntSerializer::class)
    private val attendanceApprovalTypeField: Int? = null,
) {
    val type: NotificationType?
        get() = NotificationType.fromValue(notificationType)

    val isUnread: Boolean
        get() = isRead != true

    /** The profile update request the notification is about; the server has used three names for it. */
    val profileRequestId: String?
        get() = profileRequestIdField ?: profileUpdateRequest ?: requestId

    /** 1 for a late check-in, 2 for an early check-out. */
    val attendanceApprovalType: Int?
        get() = attendanceApproval?.type ?: approvalType ?: attendanceApprovalTypeField

    fun markedRead(): AppNotification = copy(isRead = true)
}

/** @property guard the employee the leave is for; [userId] is the same person's id. */
@Serializable
data class NotificationLeave(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val userId: String? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val totalDays: Double? = null,
    @Serializable(with = PersonSummarySerializer::class)
    val approvedBy: PersonSummary? = null,
    @Serializable(with = PersonSummarySerializer::class)
    val guard: PersonSummary? = null,
)

@Serializable
data class NotificationScheduledTask(
    @Serializable(with = LenientInstantSerializer::class)
    val startDate: Instant? = null,
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
    @Serializable(with = NotificationTaskSerializer::class)
    val task: NotificationTask? = null,
)

@Serializable
data class NotificationTask(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val title: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val description: String? = null,
)

@Serializable
data class NotificationScheduling(
    @Serializable(with = LenientInstantSerializer::class)
    val fromDate: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val toDate: Instant? = null,
)

/** A complaint or an incident report, as far as a notification names it. */
@Serializable
data class NotificationSubject(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val subject: String? = null,
)

/**
 * The support ticket of a notification.
 *
 * @property ticketId read under the name the Flutter model uses. The list endpoint joins the
 *   stored ticket in whole, and a stored ticket has no member of that name.
 * @property userType the account type of who opened the ticket.
 */
@Serializable
data class NotificationTicket(
    @Serializable(with = LenientStringSerializer::class)
    val ticketId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val subject: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val userType: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
)

@Serializable
data class NotificationMessage(
    @Serializable(with = LenientStringSerializer::class)
    val message: String? = null,
)

@Serializable
data class NotificationApproval(
    @Serializable(with = LenientIntSerializer::class)
    val type: Int? = null,
)

data class NotificationContent(val title: String? = null, val description: String? = null)

/**
 * The `notificationType` values. 15 is also what the server sends for the plain selfie
 * reminder; the app has always treated both as [ATTENDANCE_ALERT].
 */
enum class NotificationType(val value: Int) {
    SOS_NOTIFICATION(1),
    TASK_SCHEDULE(2),
    TASK_STATUS_UPDATE(3),
    LEAVE_APPLIED(4),
    APPROVE_LEAVE(5),
    REJECT_LEAVE(6),
    SCHEDULING_CREATED(7),
    COMPLAIN(8),
    COMPLAIN_STATUS_UPDATE(9),
    CREATE_SUPPORT_TICKET(10),
    SUPPORT_TICKET_CHAT(11),
    SUPPORT_TICKET_CLOSE(12),
    LEAVE_APPLIED_ON_BEHALF(13),
    COMPLAIN_ESCALATED(14),
    ATTENDANCE_ALERT(15),
    COMPLAIN_REPLY(16),
    COMPLAIN_REPLY_AND_STATUS_UPDATE(17),
    SOS_RESPOND(18),
    PROFILE_UPDATE_REQUESTED(19),
    PROFILE_UPDATE_APPROVED(20),
    PROFILE_UPDATE_REJECTED(21),
    PROFILE_UPDATE_ESCALATED(22),
    ATTENDANCE_APPROVAL_REQUEST(23),
    ATTENDANCE_APPROVAL_GRANTED(24),
    INCIDENT_REPORT_SITE_RESPONSE(25),
    TASK_REMINDER(26),
    SUPPORT_TICKET_ASSIGNED(27),
    SUPPORT_TICKET_ESCALATED(28),
    SUPPORT_TICKET_REMINDER(29),
    MANUAL_ENTRY_REQUEST(30),
    MANUAL_ENTRY_APPROVED(31),
    MANUAL_ENTRY_REJECTED(32),
    INCIDENT_REPORT_CREATED(33),
    INCIDENT_REPORT_COMPANY_RESPONSE(34),
    LEAVE_PENDING_REMINDER(35),
    PENALTY_ISSUED(36),
    ACCOUNT_DELETE_REQUEST(37),
    ACCOUNT_DELETE_APPROVED(38),
    ACCOUNT_DELETE_REJECTED(39),
    COMPLAIN_ASSIGNED(40),
    COMPLAIN_REMINDER(41),
    ATTENDANCE_APPROVAL_REJECTED(42),
    PENALTY_APPROVED(43),
    PENALTY_REJECTED(44),
    TASK_APPROVED(45),
    TASK_RESCHEDULED(46),
    ANNOUNCEMENT_CREATED(47),
    SEND_NOTIFICATION(48),
    POLICY_POSTED(49),
    DOCUMENT_EXPIRY_REMINDER(50),
    DOCUMENT_EXPIRED_REMINDER(51),
    INCIDENT_REPORT_ASSIGNED(52),
    INCIDENT_REMINDER(53),
    INCIDENT_AUTO_UNASSIGNED(54),
    PEER_VERIFICATION_ASSIGNED(55),
    PEER_VERIFICATION_VERIFIED(56),
    PEER_VERIFICATION_FAILED(57),
    SELFIE_REMINDER_WARNING(58),
    CHAT_MESSAGE(59),
    PENALTY_REVOKED(60),
    DELIVERY_SUBMITTED(61),
    DELIVERY_EXPECTED(62),
    DELIVERY_ACCEPTED(63),
    DELIVERY_REMINDER(64),
    DELIVERY_RECEIVED(65),
    DELIVERY_APPROVED(66),
    DELIVERY_COMPLETED(67),
    DELIVERY_ASSIGNED(68),
    ACCOUNT_DELETE_ESCALATED(69),
    LEAVE_ESCALATED(70),
    ATTENDANCE_APPROVAL_ESCALATED(71),
    SELFIE_REMINDER_NEEDS_REVIEW(72),
    SELFIE_REMINDER_ESCALATED(73),
    CANCEL_LEAVE(74),
    LOCAL_DOWNLOAD(100);

    /**
     * True when a new notification of this type means that one of the waiting counts of the
     * menus has changed, so that they are fetched again.
     */
    val refreshesPendingCounts: Boolean
        get() = this !in WITHOUT_PENDING_COUNT

    companion object {
        private val byValue = entries.associateBy(NotificationType::value)

        private val WITHOUT_PENDING_COUNT = setOf(
            SOS_NOTIFICATION, SCHEDULING_CREATED, SOS_RESPOND, TASK_REMINDER, ANNOUNCEMENT_CREATED,
            SEND_NOTIFICATION, POLICY_POSTED, DOCUMENT_EXPIRY_REMINDER, DOCUMENT_EXPIRED_REMINDER,
            INCIDENT_REPORT_ASSIGNED, INCIDENT_REMINDER, INCIDENT_AUTO_UNASSIGNED, CHAT_MESSAGE,
            DELIVERY_SUBMITTED, DELIVERY_EXPECTED, DELIVERY_ACCEPTED, DELIVERY_REMINDER, DELIVERY_RECEIVED,
            DELIVERY_APPROVED, DELIVERY_COMPLETED, DELIVERY_ASSIGNED, LOCAL_DOWNLOAD,
        )

        fun fromValue(value: Int?): NotificationType? = byValue[value]
    }
}

internal object NotificationLeaveSerializer :
    LenientObjectSerializer<NotificationLeave>({ NotificationLeave.serializer() })

internal object NotificationScheduledTaskSerializer :
    LenientObjectSerializer<NotificationScheduledTask>({ NotificationScheduledTask.serializer() })

internal object NotificationTaskSerializer :
    LenientObjectSerializer<NotificationTask>({ NotificationTask.serializer() })

internal object NotificationSchedulingSerializer :
    LenientObjectSerializer<NotificationScheduling>({ NotificationScheduling.serializer() })

internal object NotificationSubjectSerializer :
    LenientObjectSerializer<NotificationSubject>({ NotificationSubject.serializer() })

internal object NotificationTicketSerializer :
    LenientObjectSerializer<NotificationTicket>({ NotificationTicket.serializer() })

internal object NotificationMessageSerializer :
    LenientObjectSerializer<NotificationMessage>({ NotificationMessage.serializer() })

internal object NotificationApprovalSerializer :
    LenientObjectSerializer<NotificationApproval>({ NotificationApproval.serializer() })

/**
 * `{ "en": { "title": "...", "description": "..." }, ... }`. A language whose entry is not an
 * object is left out; a member that is not a text or a number is null.
 */
internal object NotificationContentsSerializer : KSerializer<Map<String, NotificationContent>> {
    private val shape = MapSerializer(String.serializer(), MapSerializer(String.serializer(), String.serializer()))

    override val descriptor: SerialDescriptor = shape.descriptor

    override fun deserialize(decoder: Decoder): Map<String, NotificationContent> {
        val source = (decoder as? JsonDecoder)?.decodeJsonElement()
            ?: throw SerializationException("This serializer reads JSON only")
        val languages = source as? JsonObject ?: return emptyMap()
        return languages.mapNotNull { (language, entry) ->
            val texts = entry as? JsonObject ?: return@mapNotNull null
            language to NotificationContent(title = texts.text("title"), description = texts.text("description"))
        }.toMap()
    }

    private fun JsonObject.text(name: String): String? =
        (this[name] as? JsonPrimitive)?.takeUnless { it is JsonNull }?.content

    override fun serialize(encoder: Encoder, value: Map<String, NotificationContent>) {
        val plain = value.mapValues { (_, content) ->
            buildMap {
                content.title?.let { put("title", it) }
                content.description?.let { put("description", it) }
            }
        }
        shape.serialize(encoder, plain)
    }
}
