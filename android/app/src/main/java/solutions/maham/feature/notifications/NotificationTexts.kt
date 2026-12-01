package solutions.maham.feature.notifications

import android.content.res.Resources
import androidx.annotation.StringRes
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AppNotification
import solutions.maham.core.model.NotificationContent
import solutions.maham.core.model.NotificationType
import solutions.maham.core.time.at

/**
 * The title and the text of a notification. The server sends the facts (who, which leave,
 * which complaint); the wording is the app's, in the user's language. Only where a type has no
 * wording of its own is the server's `message` shown.
 *
 * @param locale the language the app is shown in.
 * @param zone the company's clock, for the dates inside a text.
 * @param viewer, [viewerId] who is reading: some texts differ by account type, and a leave
 *   applied on somebody's behalf reads differently for that somebody.
 */
internal class NotificationTexts(
    private val resources: Resources,
    private val locale: Locale,
    private val zone: ZoneId,
    private val viewer: AccountType?,
    private val viewerId: String?,
) {
    fun title(notification: AppNotification): String {
        val type = notification.type
        return when (type) {
            NotificationType.SOS_NOTIFICATION -> text(R.string.sos_alert_triggered)
            NotificationType.TASK_STATUS_UPDATE -> text(R.string.task_status_updated)
            NotificationType.APPROVE_LEAVE -> text(R.string.leave_approved)
            NotificationType.REJECT_LEAVE -> text(R.string.leave_rejected)
            NotificationType.CREATE_SUPPORT_TICKET -> text(R.string.support)
            NotificationType.SUPPORT_TICKET_CLOSE -> text(R.string.support_ticket_closed)
            NotificationType.LEAVE_APPLIED_ON_BEHALF ->
                text(if (notification.isOwnLeave) R.string.leave_assigned else R.string.leave_applied_on_behalf)
            NotificationType.COMPLAIN_ESCALATED -> text(R.string.complaint_escalated)
            NotificationType.COMPLAIN_REPLY -> text(R.string.new_reply_on_complaint)
            NotificationType.COMPLAIN_REPLY_AND_STATUS_UPDATE -> text(R.string.complaint_replied_status_updated)
            NotificationType.ATTENDANCE_APPROVAL_REQUEST -> text(R.string.late_check_in_approval)
            NotificationType.ATTENDANCE_APPROVAL_ESCALATED -> text(
                if (notification.attendanceApprovalType == EARLY_CHECK_OUT) {
                    R.string.early_check_out_escalated
                } else {
                    R.string.late_check_in_escalated
                },
            )
            NotificationType.ATTENDANCE_APPROVAL_GRANTED -> text(R.string.late_check_in_approved)
            NotificationType.INCIDENT_REPORT_SITE_RESPONSE -> text(R.string.incident_report_site_response_updated)
            NotificationType.INCIDENT_REPORT_CREATED -> text(R.string.new_incident_report_created)
            NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE -> text(R.string.incident_report_response_updated)
            NotificationType.LEAVE_PENDING_REMINDER -> text(R.string.pending_leave_reminder)
            NotificationType.TASK_APPROVED,
            NotificationType.TASK_RESCHEDULED,
            -> notification.scheduledTask?.task?.title ?: label(type)
            NotificationType.SEND_NOTIFICATION -> notification.written { it.title } ?: label(type)
            else -> label(type)
        }
    }

    /** @param now used where a notification that carries no date is dated "now". */
    fun message(notification: AppNotification, now: Instant): String {
        val type = notification.type
        val sender = notification.sender?.name
        val senderName = sender?.capitalized() ?: text(R.string.someone)
        val serverText = notification.message
        return when (type) {
            NotificationType.SOS_NOTIFICATION -> text(
                R.string.sos_alert_address,
                sender.orEmpty(),
                notification.siteDetails?.name.orEmpty(),
                notification.address?.fullAddress ?: text(R.string.unknown_location),
                (notification.createdAt ?: now).at(zone).format(DateTimeFormatter.ofPattern("d MMM yyyy, hh:mm a", locale)),
            )
            NotificationType.TASK_SCHEDULE -> text(
                R.string.assigned_the_task,
                sender?.capitalized().orEmpty(),
                notification.scheduledTask?.task?.title.orEmpty(),
                notification.scheduledTask?.task?.description.orEmpty(),
                (notification.scheduledTask?.startDate ?: now).day(),
            )
            NotificationType.TASK_STATUS_UPDATE -> text(
                R.string.task_updated_by_user,
                notification.scheduledTask?.task?.title.orEmpty(),
                text(taskStatusLabel(notification.taskStatus ?: notification.scheduledTask?.status ?: TASK_PENDING)),
                sender.orEmpty(),
            )
            NotificationType.LEAVE_APPLIED -> text(
                if (viewer == AccountType.SITE_SUPERVISOR) {
                    R.string.leave_request_submitted
                } else {
                    R.string.total_days_leave_request_submitted
                },
                sender?.capitalized().orEmpty(),
                notification.leaveDays,
            )
            NotificationType.APPROVE_LEAVE -> text(R.string.leave_approved_by, notification.leaves?.approvedBy?.name.orEmpty())
            NotificationType.REJECT_LEAVE -> text(R.string.leave_rejected_by, notification.leaves?.approvedBy?.name.orEmpty())
            NotificationType.CANCEL_LEAVE -> text(R.string.leave_cancelled_desc, senderName)
            NotificationType.SCHEDULING_CREATED -> text(
                R.string.scheduling_assigned,
                notification.schedulings?.fromDate?.day().orEmpty(),
                notification.schedulings?.toDate?.day().orEmpty(),
            )
            NotificationType.COMPLAIN -> text(
                R.string.raised_a_complaint,
                sender?.capitalized().orEmpty(),
                notification.complains?.subject.orEmpty(),
            )
            NotificationType.COMPLAIN_STATUS_UPDATE -> text(
                R.string.complaint_subject_has_been_marked_as_status_text_by_sender_name,
                notification.complaintSubject,
                text(complaintStatusLabel(notification.complainStatus)),
                senderName,
            )
            NotificationType.CREATE_SUPPORT_TICKET ->
                text(R.string.support_ticket_created, sender.orEmpty(), notification.supportTicketDetails?.subject.orEmpty())
            NotificationType.SUPPORT_TICKET_CHAT -> serverText.orEmpty()
            NotificationType.SUPPORT_TICKET_CLOSE -> text(
                R.string.support_ticket_has_been_closed,
                notification.supportTicketDetails?.subject.orEmpty(),
                sender.orEmpty(),
            )
            NotificationType.LEAVE_APPLIED_ON_BEHALF -> if (notification.isOwnLeave) {
                text(R.string.leave_on_your_behalf, sender.orEmpty(), notification.leaveDays)
            } else {
                text(
                    R.string.leave_applied_on_behalf_of_employee,
                    sender.orEmpty(),
                    notification.leaves?.guard?.name?.trim()?.ifEmpty { null } ?: text(R.string.employee),
                    notification.leaveDays,
                )
            }
            NotificationType.COMPLAIN_ESCALATED -> text(
                R.string.your_complaint_subject_has_been_escalated_to_higher_authority_by,
                notification.complaintSubject,
                senderName,
            )
            NotificationType.ATTENDANCE_ALERT -> serverText?.ifEmpty { null } ?: text(R.string.attendance_warning)
            NotificationType.COMPLAIN_REPLY ->
                text(R.string.sender_name_replied_to_your_complaint_subject, senderName, notification.complaintSubject)
            NotificationType.COMPLAIN_REPLY_AND_STATUS_UPDATE -> text(
                R.string.sender_name_replied_to_your_complaint_subject_and_marked_it_as,
                senderName,
                notification.complaintSubject,
                text(complaintStatusLabel(notification.complainStatus)),
            )
            NotificationType.SOS_RESPOND ->
                text(R.string.sos_respond_message, senderName, notification.sosDetails?.message.orEmpty())
            NotificationType.PROFILE_UPDATE_REQUESTED -> profileUpdateRequested(notification)
            NotificationType.PROFILE_UPDATE_APPROVED -> text(R.string.profile_update_approved_desc)
            NotificationType.PROFILE_UPDATE_REJECTED -> text(
                // The list never carries the sender's account type, so this is the company's wording in practice.
                if (notification.sender?.userType == AccountType.SITE_SUPERVISOR.value) {
                    R.string.profile_update_rejected_by_site_desc
                } else {
                    R.string.profile_update_rejected_by_company_desc
                },
                notification.rejectionReason.orEmpty(),
            )
            NotificationType.PROFILE_UPDATE_ESCALATED ->
                text(R.string.profile_update_escalated_desc, notification.guardDetails?.name.orEmpty())
            NotificationType.ATTENDANCE_APPROVAL_REQUEST -> serverText ?: text(R.string.is_late_check_in_desc, senderName)
            NotificationType.ATTENDANCE_APPROVAL_ESCALATED -> text(
                R.string.attendance_approval_escalated_desc,
                notification.personNamed(senderName, FOR_PERSON_ESCALATED),
            )
            NotificationType.ATTENDANCE_APPROVAL_GRANTED ->
                serverText ?: text(R.string.is_late_check_in_approved_desc, senderName)
            NotificationType.INCIDENT_REPORT_SITE_RESPONSE ->
                text(R.string.site_responded_to_incident_report, notification.incidentReportDetails?.subject.orEmpty())
            NotificationType.SUPPORT_TICKET_ASSIGNED ->
                text(R.string.support_ticket_assigned_you, notification.supportTicketDetails?.subject.orEmpty())
            NotificationType.SUPPORT_TICKET_ESCALATED ->
                text(R.string.support_ticket_escalated_you, notification.supportTicketDetails?.subject.orEmpty())
            NotificationType.SUPPORT_TICKET_REMINDER ->
                text(R.string.support_ticket_reminder_notification_desc, notification.supportTicketDetails?.subject.orEmpty())
            NotificationType.MANUAL_ENTRY_REQUEST -> text(R.string.manual_entry_request_desc, senderName)
            NotificationType.MANUAL_ENTRY_APPROVED -> text(R.string.manual_entry_approved_desc, senderName)
            NotificationType.MANUAL_ENTRY_REJECTED -> serverText ?: text(R.string.manual_entry_rejected_desc, senderName)
            NotificationType.INCIDENT_REPORT_CREATED ->
                text(R.string.a_new_incident_report_has_been_created, notification.incidentReportDetails?.subject.orEmpty())
            NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE ->
                text(R.string.company_responded_to_incident_report, notification.incidentReportDetails?.subject.orEmpty())
            NotificationType.LEAVE_PENDING_REMINDER ->
                text(R.string.leave_pending_reminder_desc, senderName, notification.leaveDays)
            NotificationType.LEAVE_ESCALATED ->
                text(R.string.leave_escalated_desc, notification.personNamed(senderName, FOR_PERSON_ESCALATED_OR_REVOKED))
            NotificationType.ACCOUNT_DELETE_REQUEST -> text(R.string.a_guard_has_requested_account_deletion)
            NotificationType.ACCOUNT_DELETE_APPROVED -> text(R.string.your_account_deletion_request_has_been_approved)
            NotificationType.ACCOUNT_DELETE_REJECTED -> text(R.string.your_account_deletion_request_has_been_rejected)
            NotificationType.ACCOUNT_DELETE_ESCALATED -> text(
                R.string.account_delete_escalated_desc,
                notification.personNamed(senderName, FOR_PERSON_ESCALATED_OR_REVOKED),
            )
            NotificationType.COMPLAIN_ASSIGNED ->
                text(R.string.complaint_assigned_desc, notification.complains?.subject.orEmpty())
            NotificationType.COMPLAIN_REMINDER ->
                text(R.string.complaint_reminder_notification_desc, notification.complains?.subject.orEmpty())
            NotificationType.TASK_REMINDER,
            NotificationType.ATTENDANCE_APPROVAL_REJECTED,
            NotificationType.TASK_APPROVED,
            NotificationType.ANNOUNCEMENT_CREATED,
            NotificationType.POLICY_POSTED,
            NotificationType.DOCUMENT_EXPIRY_REMINDER,
            NotificationType.DOCUMENT_EXPIRED_REMINDER,
            -> serverText.orEmpty()
            NotificationType.TASK_RESCHEDULED -> serverText ?: text(R.string.task_rescheduled_desc, senderName)
            NotificationType.PENALTY_APPROVED,
            NotificationType.PENALTY_REJECTED,
            NotificationType.PENALTY_ISSUED,
            -> serverText ?: text(R.string.penalty_issued_desc, senderName)
            NotificationType.PENALTY_REVOKED -> {
                val person = notification.personNamed(senderName, FOR_PERSON_ESCALATED_OR_REVOKED)
                val reason = notification.rejectionReason?.trim()
                if (reason.isNullOrEmpty()) {
                    text(R.string.penalty_revoked_desc, person, senderName)
                } else {
                    text(R.string.penalty_revoked_with_reason_desc, person, senderName, reason)
                }
            }
            NotificationType.INCIDENT_REPORT_ASSIGNED -> serverText ?: text(R.string.incident_report_assigned_desc)
            NotificationType.INCIDENT_REMINDER -> serverText ?: text(R.string.incident_reminder_desc)
            NotificationType.INCIDENT_AUTO_UNASSIGNED -> serverText ?: text(R.string.incident_auto_unassigned_desc)
            NotificationType.SEND_NOTIFICATION -> notification.written { it.description } ?: serverText.orEmpty()
            NotificationType.DELIVERY_SUBMITTED,
            NotificationType.DELIVERY_EXPECTED,
            NotificationType.DELIVERY_ACCEPTED,
            NotificationType.DELIVERY_REMINDER,
            NotificationType.DELIVERY_RECEIVED,
            NotificationType.DELIVERY_APPROVED,
            NotificationType.DELIVERY_COMPLETED,
            NotificationType.DELIVERY_ASSIGNED,
            NotificationType.SELFIE_REMINDER_WARNING,
            NotificationType.SELFIE_REMINDER_NEEDS_REVIEW,
            NotificationType.SELFIE_REMINDER_ESCALATED,
            -> serverText ?: label(type)
            else -> label(type)
        }
    }

    private fun profileUpdateRequested(notification: AppNotification): String {
        val senderType = notification.senderType ?: notification.sender?.userType
        val fromEmployee = senderType == AccountType.GUARD.value ||
            (senderType == null && viewer == AccountType.SITE_SUPERVISOR)
        val employee = notification.guardDetails?.name
        val name = (if (fromEmployee) notification.sender?.name ?: employee else employee)?.trim()?.ifEmpty { null }
            ?: text(R.string.employee)
        return text(
            if (fromEmployee) R.string.profile_update_requested_by_employee_desc else R.string.profile_update_requested_desc,
            name,
        )
    }

    /** The text the company wrote itself, in the app's language or else in English. */
    private fun AppNotification.written(part: (NotificationContent) -> String?): String? =
        contents[locale.language]?.let(part) ?: contents[ENGLISH]?.let(part)

    /** The leave is the reader's own: somebody applied it for them. */
    private val AppNotification.isOwnLeave: Boolean
        get() {
            val subject = leaves?.guard?.id ?: leaves?.userId
            return viewerId != null && subject != null && viewerId == subject
        }

    private val AppNotification.leaveDays: String
        get() {
            val days = leaves?.totalDays ?: 0.0
            return if (days % 1.0 == 0.0) days.toLong().toString() else days.toString()
        }

    private val AppNotification.complaintSubject: String
        get() = complains?.subject ?: text(R.string.your_complaint)

    /**
     * The person an escalation or a revocation is about: the employee the server names, else
     * the name inside the server's own sentence, else [fallback].
     */
    private fun AppNotification.personNamed(fallback: String, sentences: List<Regex>): String {
        listOf(guardDetails?.name, leaves?.guard?.name).forEach { name ->
            name?.trim()?.ifEmpty { null }?.let { return it }
        }
        val sentence = message.orEmpty()
        sentences.forEach { pattern ->
            pattern.find(sentence)?.groupValues?.get(1)?.trim()?.ifEmpty { null }?.let { return it }
        }
        return fallback
    }

    private fun Instant.day(): String = at(zone).format(DAY)

    private fun String.capitalized(): String = if (length <= 1) this else replaceFirstChar { it.uppercase(locale) }

    private fun label(type: NotificationType?): String = type?.labelRes?.let(::text).orEmpty()

    private fun text(@StringRes id: Int, vararg arguments: Any): String =
        if (arguments.isEmpty()) resources.getString(id) else resources.getString(id, *arguments)

    private companion object {
        const val ENGLISH = "en"
        const val EARLY_CHECK_OUT = 2
        const val TASK_PENDING = 1

        // Digits only, so the same in every language.
        val DAY: DateTimeFormatter = DateTimeFormatter.ofPattern("dd-MM-yyyy", Locale.ENGLISH)

        val FOR_PERSON_ESCALATED = listOf(Regex("for (.+?) has been escalated", RegexOption.IGNORE_CASE))
        val FOR_PERSON_ESCALATED_OR_REVOKED = listOf(
            Regex("for employee (.+?) has been escalated", RegexOption.IGNORE_CASE),
            Regex("for (.+?) has been escalated", RegexOption.IGNORE_CASE),
            Regex("for (.+?) has been revoked", RegexOption.IGNORE_CASE),
        )

        @StringRes
        fun taskStatusLabel(status: Int): Int = when (status) {
            1 -> R.string.pending
            2 -> R.string.inprogress
            3 -> R.string.complete
            4 -> R.string.cancel
            5 -> R.string.rescheduled
            else -> R.string.updated
        }

        @StringRes
        fun complaintStatusLabel(status: Int?): Int = when (status) {
            0 -> R.string.pending
            1 -> R.string.inprogress
            2 -> R.string.resolved
            else -> R.string.escalated
        }
    }
}

/** The plain name of a notification type, used where a type has no title or text of its own. */
@get:StringRes
internal val NotificationType.labelRes: Int
    get() = when (this) {
        NotificationType.SOS_NOTIFICATION -> R.string.sos_notification
        NotificationType.TASK_SCHEDULE -> R.string.task_scheduled
        NotificationType.TASK_STATUS_UPDATE -> R.string.task_status_update
        NotificationType.LEAVE_APPLIED -> R.string.leave_applied
        NotificationType.APPROVE_LEAVE -> R.string.approve_leave
        NotificationType.REJECT_LEAVE -> R.string.reject_leave
        NotificationType.SCHEDULING_CREATED -> R.string.scheduling_created
        NotificationType.COMPLAIN -> R.string.complaint_added
        NotificationType.COMPLAIN_STATUS_UPDATE -> R.string.complain_status_update
        NotificationType.CREATE_SUPPORT_TICKET -> R.string.support_ticket
        NotificationType.SUPPORT_TICKET_CHAT -> R.string.support_ticket_chat
        NotificationType.SUPPORT_TICKET_CLOSE -> R.string.support_ticket_close
        NotificationType.LEAVE_APPLIED_ON_BEHALF -> R.string.leave_applied_on_behalf
        NotificationType.COMPLAIN_ESCALATED -> R.string.complain_escalated
        NotificationType.ATTENDANCE_ALERT -> R.string.attendance_alert
        NotificationType.COMPLAIN_REPLY -> R.string.complain_reply
        NotificationType.COMPLAIN_REPLY_AND_STATUS_UPDATE -> R.string.complaint_reply_and_status_update
        NotificationType.SOS_RESPOND -> R.string.sos_respond_title
        NotificationType.PROFILE_UPDATE_REQUESTED -> R.string.profile_update_requested
        NotificationType.PROFILE_UPDATE_APPROVED -> R.string.profile_update_approved
        NotificationType.PROFILE_UPDATE_REJECTED -> R.string.profile_update_rejected
        NotificationType.PROFILE_UPDATE_ESCALATED -> R.string.profile_update_escalated
        NotificationType.ATTENDANCE_APPROVAL_REQUEST -> R.string.attendance_approval_request
        NotificationType.ATTENDANCE_APPROVAL_GRANTED -> R.string.attendance_approval_granted
        NotificationType.INCIDENT_REPORT_SITE_RESPONSE -> R.string.incident_report_site_response
        NotificationType.TASK_REMINDER -> R.string.task_reminder
        NotificationType.SUPPORT_TICKET_ASSIGNED -> R.string.support_ticket_assigned
        NotificationType.SUPPORT_TICKET_ESCALATED -> R.string.support_ticket_escalated
        NotificationType.SUPPORT_TICKET_REMINDER -> R.string.support_ticket_reminder_label
        NotificationType.MANUAL_ENTRY_REQUEST -> R.string.manual_entry_request
        NotificationType.MANUAL_ENTRY_APPROVED -> R.string.manual_entry_approved
        NotificationType.MANUAL_ENTRY_REJECTED -> R.string.manual_entry_rejected
        NotificationType.INCIDENT_REPORT_CREATED -> R.string.incident_report_created
        NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE -> R.string.incident_report_company_response
        NotificationType.LEAVE_PENDING_REMINDER -> R.string.leave_pending_reminder
        NotificationType.PENALTY_ISSUED -> R.string.penalty_issued
        NotificationType.ACCOUNT_DELETE_REQUEST -> R.string.account_delete_request
        NotificationType.ACCOUNT_DELETE_APPROVED -> R.string.account_delete_approved
        NotificationType.ACCOUNT_DELETE_REJECTED -> R.string.account_delete_rejected
        NotificationType.COMPLAIN_ASSIGNED -> R.string.complain_assigned
        NotificationType.COMPLAIN_REMINDER -> R.string.complain_reminder
        NotificationType.ATTENDANCE_APPROVAL_REJECTED -> R.string.attendance_approval_rejected
        NotificationType.PENALTY_APPROVED, NotificationType.PENALTY_REJECTED -> R.string.penalties
        NotificationType.TASK_APPROVED, NotificationType.TASK_RESCHEDULED -> R.string.task_details
        NotificationType.ANNOUNCEMENT_CREATED -> R.string.new_announcement
        NotificationType.SEND_NOTIFICATION -> R.string.send_notification
        NotificationType.POLICY_POSTED -> R.string.policy
        NotificationType.DOCUMENT_EXPIRY_REMINDER -> R.string.document_expiry_reminder
        NotificationType.DOCUMENT_EXPIRED_REMINDER -> R.string.document_expired_reminder
        NotificationType.INCIDENT_REPORT_ASSIGNED -> R.string.incident_report_assigned
        NotificationType.INCIDENT_REMINDER -> R.string.incident_reminder
        NotificationType.INCIDENT_AUTO_UNASSIGNED -> R.string.incident_auto_unassigned
        NotificationType.PEER_VERIFICATION_ASSIGNED -> R.string.peer_verification_assigned
        NotificationType.PEER_VERIFICATION_VERIFIED -> R.string.peer_verification_verified
        NotificationType.PEER_VERIFICATION_FAILED -> R.string.peer_verification_failed
        NotificationType.SELFIE_REMINDER_WARNING -> R.string.selfie_reminder_warning_notification
        NotificationType.CHAT_MESSAGE -> R.string.chat
        NotificationType.PENALTY_REVOKED -> R.string.penalty_request_revoked
        NotificationType.DELIVERY_SUBMITTED -> R.string.delivery_notification_submitted
        NotificationType.DELIVERY_EXPECTED -> R.string.delivery_notification_expected
        NotificationType.DELIVERY_ACCEPTED -> R.string.delivery_notification_accepted
        NotificationType.DELIVERY_REMINDER -> R.string.delivery_notification_reminder
        NotificationType.DELIVERY_RECEIVED -> R.string.delivery_notification_received
        NotificationType.DELIVERY_APPROVED -> R.string.delivery_notification_approved
        NotificationType.DELIVERY_COMPLETED -> R.string.delivery_notification_closed
        NotificationType.DELIVERY_ASSIGNED -> R.string.delivery_notification_assigned
        NotificationType.ACCOUNT_DELETE_ESCALATED -> R.string.account_delete_request_escalated
        NotificationType.LEAVE_ESCALATED -> R.string.leave_request_escalated
        NotificationType.ATTENDANCE_APPROVAL_ESCALATED -> R.string.attendance_approval_escalated
        NotificationType.SELFIE_REMINDER_NEEDS_REVIEW -> R.string.selfie_reminder_needs_review_notification
        NotificationType.SELFIE_REMINDER_ESCALATED -> R.string.selfie_reminder_escalated_notification
        NotificationType.CANCEL_LEAVE -> R.string.leave_cancelled
        NotificationType.LOCAL_DOWNLOAD -> R.string.local_download
    }
