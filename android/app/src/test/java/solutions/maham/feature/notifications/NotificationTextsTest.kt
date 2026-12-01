package solutions.maham.feature.notifications

import android.app.Application
import androidx.test.core.app.ApplicationProvider
import java.time.ZoneId
import java.util.Locale
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Address
import solutions.maham.core.model.AppNotification
import solutions.maham.core.model.NotificationContent
import solutions.maham.core.model.NotificationLeave
import solutions.maham.core.model.NotificationMessage
import solutions.maham.core.model.NotificationScheduledTask
import solutions.maham.core.model.NotificationScheduling
import solutions.maham.core.model.NotificationSubject
import solutions.maham.core.model.NotificationTask
import solutions.maham.core.model.NotificationTicket
import solutions.maham.core.model.NotificationType
import solutions.maham.core.model.PersonSummary
import solutions.maham.core.network.ApiJson

/** The wording of the notification list, checked against the app's real English strings. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36], application = Application::class)
class NotificationTextsTest {

    private val resources = ApplicationProvider.getApplicationContext<Application>().resources
    private val kuwait = ZoneId.of("Asia/Kuwait")
    private val now = Instant.parse("2026-03-10T12:00:00Z")

    private fun texts(viewer: AccountType = AccountType.COMPANY, viewerId: String? = "me", locale: Locale = Locale.ENGLISH) =
        NotificationTexts(resources, locale, kuwait, viewer, viewerId)

    private fun string(id: Int, vararg arguments: Any): String =
        if (arguments.isEmpty()) resources.getString(id) else resources.getString(id, *arguments)

    private fun notification(type: NotificationType, sender: String? = "omar", message: String? = null) = AppNotification(
        id = "n-1",
        notificationType = type.value,
        message = message,
        sender = sender?.let { PersonSummary(id = "u-9", name = it) },
    )

    private fun title(notification: AppNotification, viewer: AccountType = AccountType.COMPANY) = texts(viewer).title(notification)

    private fun message(notification: AppNotification, viewer: AccountType = AccountType.COMPANY) =
        texts(viewer).message(notification, now)

    @Test
    fun `every type has a title`() {
        NotificationType.entries.forEach { type ->
            assertTrue("no title for $type", title(notification(type)).isNotBlank())
            string(type.labelRes)
        }
    }

    @Test
    fun `titles that differ from the plain name of the type`() {
        assertEquals(string(R.string.sos_alert_triggered), title(notification(NotificationType.SOS_NOTIFICATION)))
        assertEquals(string(R.string.leave_approved), title(notification(NotificationType.APPROVE_LEAVE)))
        assertEquals(string(R.string.leave_rejected), title(notification(NotificationType.REJECT_LEAVE)))
        assertEquals(string(R.string.support), title(notification(NotificationType.CREATE_SUPPORT_TICKET)))
        assertEquals(string(R.string.support_ticket_closed), title(notification(NotificationType.SUPPORT_TICKET_CLOSE)))
        assertEquals(string(R.string.late_check_in_approval), title(notification(NotificationType.ATTENDANCE_APPROVAL_REQUEST)))
        assertEquals(string(R.string.late_check_in_approved), title(notification(NotificationType.ATTENDANCE_APPROVAL_GRANTED)))
        assertEquals(string(R.string.new_reply_on_complaint), title(notification(NotificationType.COMPLAIN_REPLY)))
        assertEquals(string(R.string.pending_leave_reminder), title(notification(NotificationType.LEAVE_PENDING_REMINDER)))
        assertEquals(string(R.string.penalties), title(notification(NotificationType.PENALTY_APPROVED)))
        assertEquals(string(R.string.attendance_alert), title(notification(NotificationType.ATTENDANCE_ALERT)))
    }

    @Test
    fun `an escalated attendance approval is titled by what was asked for`() {
        fun escalated(json: String) = ApiJson.decodeFromString(AppNotification.serializer(), """{"notificationType":71$json}""")

        assertEquals(string(R.string.late_check_in_escalated), title(escalated("")))
        assertEquals(string(R.string.late_check_in_escalated), title(escalated(""","attendanceApproval":{"type":1}""")))
        assertEquals(string(R.string.early_check_out_escalated), title(escalated(""","attendanceApproval":{"type":2}""")))
        assertEquals(string(R.string.early_check_out_escalated), title(escalated(""","approvalType":2""")))
    }

    @Test
    fun `a task approval is titled with the task, or plainly without one`() {
        val named = notification(NotificationType.TASK_APPROVED)
            .copy(scheduledTask = NotificationScheduledTask(task = NotificationTask(title = "Patrol the car park")))

        assertEquals("Patrol the car park", title(named))
        assertEquals(string(R.string.task_details), title(notification(NotificationType.TASK_RESCHEDULED)))
    }

    @Test
    fun `a notification the company wrote shows its own words, in the app's language or else in English`() {
        val written = notification(NotificationType.SEND_NOTIFICATION, message = "fallback").copy(
            contents = mapOf(
                "en" to NotificationContent("Holiday", "The office is closed on Thursday."),
                "ar" to NotificationContent("عطلة", null),
            ),
        )

        assertEquals("Holiday", texts().title(written))
        assertEquals("The office is closed on Thursday.", texts().message(written, now))
        assertEquals("عطلة", texts(locale = Locale.forLanguageTag("ar")).title(written))
        // The Arabic entry has no text: the English one stands in.
        assertEquals("The office is closed on Thursday.", texts(locale = Locale.forLanguageTag("ar")).message(written, now))
        assertEquals("Holiday", texts(locale = Locale.forLanguageTag("ur")).title(written))

        val bare = notification(NotificationType.SEND_NOTIFICATION, message = "fallback")
        assertEquals(string(R.string.send_notification), texts().title(bare))
        assertEquals("fallback", texts().message(bare, now))
    }

    @Test
    fun `an SOS says who, at which site, where and when`() {
        val sos = notification(NotificationType.SOS_NOTIFICATION).copy(
            createdAt = Instant.parse("2026-03-10T08:05:00Z"),
            siteDetails = PersonSummary(name = "Marina Mall"),
            address = Address(fullAddress = "Gate 2, Salmiya"),
        )

        assertEquals(
            string(R.string.sos_alert_address, "omar", "Marina Mall", "Gate 2, Salmiya", "10 Mar 2026, 11:05 AM"),
            message(sos),
        )
        assertEquals(
            string(R.string.sos_alert_address, "", "", string(R.string.unknown_location), "10 Mar 2026, 03:00 PM"),
            message(notification(NotificationType.SOS_NOTIFICATION, sender = null)),
        )
    }

    @Test
    fun `a scheduled task names the task and its day`() {
        val task = notification(NotificationType.TASK_SCHEDULE).copy(
            scheduledTask = NotificationScheduledTask(
                startDate = Instant.parse("2026-03-11T21:30:00Z"),
                task = NotificationTask(title = "Patrol", description = "Car park, level 2"),
            ),
        )

        // 21:30 UTC on the 11th is the 12th in Kuwait.
        assertEquals(string(R.string.assigned_the_task, "Omar", "Patrol", "Car park, level 2", "12-03-2026"), message(task))
    }

    @Test
    fun `a task update names the new status, read from the notification and else from the task`() {
        val task = NotificationScheduledTask(status = 3, task = NotificationTask(title = "Patrol"))
        val update = notification(NotificationType.TASK_STATUS_UPDATE).copy(scheduledTask = task)

        assertEquals(string(R.string.task_updated_by_user, "Patrol", string(R.string.complete), "omar"), message(update))
        assertEquals(
            string(R.string.task_updated_by_user, "Patrol", string(R.string.inprogress), "omar"),
            message(update.copy(taskStatus = 2)),
        )
        assertEquals(
            string(R.string.task_updated_by_user, "", string(R.string.pending), "omar"),
            message(notification(NotificationType.TASK_STATUS_UPDATE)),
        )
        assertEquals(
            string(R.string.task_updated_by_user, "Patrol", string(R.string.updated), "omar"),
            message(update.copy(taskStatus = 42)),
        )
    }

    @Test
    fun `a leave request is worded for the site supervisor and for the company, with whole and half days`() {
        val request = notification(NotificationType.LEAVE_APPLIED).copy(leaves = NotificationLeave(totalDays = 2.0))
        val halfDay = request.copy(leaves = NotificationLeave(totalDays = 0.5))

        assertEquals(string(R.string.total_days_leave_request_submitted, "Omar", "2"), message(request, AccountType.COMPANY))
        assertEquals(string(R.string.leave_request_submitted, "Omar", "2"), message(request, AccountType.SITE_SUPERVISOR))
        assertEquals(string(R.string.total_days_leave_request_submitted, "Omar", "0.5"), message(halfDay))
        assertEquals(
            string(R.string.total_days_leave_request_submitted, "", "0"),
            message(notification(NotificationType.LEAVE_APPLIED, sender = null)),
        )
    }

    @Test
    fun `leave decisions name who decided`() {
        val decided = NotificationLeave(approvedBy = PersonSummary(name = "Huda"))

        assertEquals(
            string(R.string.leave_approved_by, "Huda"),
            message(notification(NotificationType.APPROVE_LEAVE).copy(leaves = decided)),
        )
        assertEquals(
            string(R.string.leave_rejected_by, "Huda"),
            message(notification(NotificationType.REJECT_LEAVE).copy(leaves = decided)),
        )
        assertEquals(string(R.string.leave_cancelled_desc, "Omar"), message(notification(NotificationType.CANCEL_LEAVE)))
        assertEquals(
            string(R.string.leave_cancelled_desc, string(R.string.someone)),
            message(notification(NotificationType.CANCEL_LEAVE, sender = null)),
        )
    }

    @Test
    fun `a leave applied on somebody's behalf reads differently for that somebody`() {
        val leave = notification(NotificationType.LEAVE_APPLIED_ON_BEHALF)
            .copy(leaves = NotificationLeave(userId = "me", totalDays = 3.0, guard = PersonSummary(id = "me", name = "Aisha")))
        val forMe = texts(AccountType.GUARD, viewerId = "me")
        val forTheCompany = texts(AccountType.COMPANY, viewerId = "boss")

        assertEquals(string(R.string.leave_assigned), forMe.title(leave))
        assertEquals(string(R.string.leave_on_your_behalf, "omar", "3"), forMe.message(leave, now))
        assertEquals(string(R.string.leave_applied_on_behalf), forTheCompany.title(leave))
        assertEquals(
            string(R.string.leave_applied_on_behalf_of_employee, "omar", "Aisha", "3"),
            forTheCompany.message(leave, now),
        )
        assertEquals(
            string(R.string.leave_applied_on_behalf_of_employee, "omar", string(R.string.employee), "0"),
            forTheCompany.message(notification(NotificationType.LEAVE_APPLIED_ON_BEHALF), now),
        )
    }

    @Test
    fun `a new scheduling gives its days on the company's clock`() {
        val scheduling = notification(NotificationType.SCHEDULING_CREATED).copy(
            schedulings = NotificationScheduling(
                fromDate = Instant.parse("2026-03-01T21:00:00Z"),
                toDate = Instant.parse("2026-03-31T20:59:59Z"),
            ),
        )

        assertEquals(string(R.string.scheduling_assigned, "02-03-2026", "31-03-2026"), message(scheduling))
        assertEquals(string(R.string.scheduling_assigned, "", ""), message(notification(NotificationType.SCHEDULING_CREATED)))
    }

    @Test
    fun `complaint texts name the subject and the status`() {
        val complaint = NotificationSubject(id = "c-1", subject = "Noise")
        fun about(type: NotificationType, status: Int? = null) =
            notification(type).copy(complains = complaint, complainStatus = status)

        assertEquals(string(R.string.raised_a_complaint, "Omar", "Noise"), message(about(NotificationType.COMPLAIN)))
        assertEquals(
            string(R.string.complaint_subject_has_been_marked_as_status_text_by_sender_name, "Noise", string(R.string.resolved), "Omar"),
            message(about(NotificationType.COMPLAIN_STATUS_UPDATE, status = 2)),
        )
        assertEquals(
            string(R.string.complaint_subject_has_been_marked_as_status_text_by_sender_name, "Noise", string(R.string.pending), "Omar"),
            message(about(NotificationType.COMPLAIN_STATUS_UPDATE, status = 0)),
        )
        assertEquals(
            string(R.string.sender_name_replied_to_your_complaint_subject_and_marked_it_as, "Omar", "Noise", string(R.string.inprogress)),
            message(about(NotificationType.COMPLAIN_REPLY_AND_STATUS_UPDATE, status = 1)),
        )
        // Any other status, and none, reads as escalated; without a subject it is "your complaint".
        assertEquals(
            string(
                R.string.complaint_subject_has_been_marked_as_status_text_by_sender_name,
                string(R.string.your_complaint),
                string(R.string.escalated),
                "Omar",
            ),
            message(notification(NotificationType.COMPLAIN_STATUS_UPDATE)),
        )
        assertEquals(
            string(R.string.your_complaint_subject_has_been_escalated_to_higher_authority_by, "Noise", "Omar"),
            message(about(NotificationType.COMPLAIN_ESCALATED)),
        )
        assertEquals(string(R.string.complaint_assigned_desc, "Noise"), message(about(NotificationType.COMPLAIN_ASSIGNED)))
        assertEquals(
            string(R.string.complaint_reminder_notification_desc, "Noise"),
            message(about(NotificationType.COMPLAIN_REMINDER)),
        )
    }

    @Test
    fun `support ticket texts name the ticket`() {
        val ticket = NotificationTicket(subject = "Uniform")
        fun about(type: NotificationType) = notification(type, message = "from the server").copy(supportTicketDetails = ticket)

        assertEquals(string(R.string.support_ticket_created, "omar", "Uniform"), message(about(NotificationType.CREATE_SUPPORT_TICKET)))
        assertEquals(string(R.string.support_ticket_has_been_closed, "Uniform", "omar"), message(about(NotificationType.SUPPORT_TICKET_CLOSE)))
        assertEquals(string(R.string.support_ticket_assigned_you, "Uniform"), message(about(NotificationType.SUPPORT_TICKET_ASSIGNED)))
        assertEquals(string(R.string.support_ticket_escalated_you, "Uniform"), message(about(NotificationType.SUPPORT_TICKET_ESCALATED)))
        assertEquals(
            string(R.string.support_ticket_reminder_notification_desc, "Uniform"),
            message(about(NotificationType.SUPPORT_TICKET_REMINDER)),
        )
        assertEquals("from the server", message(about(NotificationType.SUPPORT_TICKET_CHAT)))
    }

    @Test
    fun `a profile update request is worded by who sent it`() {
        val fromEmployee = notification(NotificationType.PROFILE_UPDATE_REQUESTED).copy(senderType = AccountType.GUARD.value)
        val forwarded = notification(NotificationType.PROFILE_UPDATE_REQUESTED)
            .copy(senderType = AccountType.SITE_SUPERVISOR.value, guardDetails = PersonSummary(name = "Sara"))
        val unknownSender = notification(NotificationType.PROFILE_UPDATE_REQUESTED)

        assertEquals(string(R.string.profile_update_requested_by_employee_desc, "omar"), message(fromEmployee))
        assertEquals(string(R.string.profile_update_requested_desc, "Sara"), message(forwarded))
        // Without a sender type, a site supervisor reads it as an employee's request.
        assertEquals(
            string(R.string.profile_update_requested_by_employee_desc, "omar"),
            message(unknownSender, AccountType.SITE_SUPERVISOR),
        )
        assertEquals(string(R.string.profile_update_requested_desc, string(R.string.employee)), message(unknownSender))
    }

    @Test
    fun `the other profile update texts`() {
        assertEquals(
            string(R.string.profile_update_approved_desc),
            message(notification(NotificationType.PROFILE_UPDATE_APPROVED)),
        )
        assertEquals(
            string(R.string.profile_update_rejected_by_company_desc, "Photo unclear"),
            message(notification(NotificationType.PROFILE_UPDATE_REJECTED).copy(rejectionReason = "Photo unclear")),
        )
        val bySupervisor = notification(NotificationType.PROFILE_UPDATE_REJECTED).copy(
            rejectionReason = "Photo unclear",
            sender = PersonSummary(name = "Huda", userType = AccountType.SITE_SUPERVISOR.value),
        )
        assertEquals(string(R.string.profile_update_rejected_by_site_desc, "Photo unclear"), message(bySupervisor))
        assertEquals(
            string(R.string.profile_update_escalated_desc, "Sara"),
            message(notification(NotificationType.PROFILE_UPDATE_ESCALATED).copy(guardDetails = PersonSummary(name = "Sara"))),
        )
    }

    @Test
    fun `texts that are the server's own when it sends one, and the app's otherwise`() {
        val fallbacks = mapOf(
            NotificationType.ATTENDANCE_APPROVAL_REQUEST to string(R.string.is_late_check_in_desc, "Omar"),
            NotificationType.ATTENDANCE_APPROVAL_GRANTED to string(R.string.is_late_check_in_approved_desc, "Omar"),
            NotificationType.MANUAL_ENTRY_REJECTED to string(R.string.manual_entry_rejected_desc, "Omar"),
            NotificationType.TASK_RESCHEDULED to string(R.string.task_rescheduled_desc, "Omar"),
            NotificationType.PENALTY_ISSUED to string(R.string.penalty_issued_desc, "Omar"),
            NotificationType.PENALTY_APPROVED to string(R.string.penalty_issued_desc, "Omar"),
            NotificationType.INCIDENT_REPORT_ASSIGNED to string(R.string.incident_report_assigned_desc),
            NotificationType.INCIDENT_REMINDER to string(R.string.incident_reminder_desc),
            NotificationType.INCIDENT_AUTO_UNASSIGNED to string(R.string.incident_auto_unassigned_desc),
            NotificationType.DELIVERY_ASSIGNED to string(R.string.delivery_notification_assigned),
            NotificationType.SELFIE_REMINDER_WARNING to string(R.string.selfie_reminder_warning_notification),
            NotificationType.ATTENDANCE_ALERT to string(R.string.attendance_warning),
        )

        fallbacks.forEach { (type, fallback) ->
            assertEquals("$type without a server text", fallback, message(notification(type)))
            assertEquals("$type with a server text", "from the server", message(notification(type, message = "from the server")))
        }
    }

    @Test
    fun `types the app has no words for show the server's text, or nothing`() {
        listOf(
            NotificationType.TASK_REMINDER,
            NotificationType.ATTENDANCE_APPROVAL_REJECTED,
            NotificationType.TASK_APPROVED,
            NotificationType.ANNOUNCEMENT_CREATED,
            NotificationType.POLICY_POSTED,
            NotificationType.DOCUMENT_EXPIRY_REMINDER,
            NotificationType.DOCUMENT_EXPIRED_REMINDER,
        ).forEach { type ->
            assertEquals("from the server", message(notification(type, message = "from the server")))
            assertEquals("", message(notification(type)))
        }
    }

    @Test
    fun `texts built from the sender alone`() {
        assertEquals(string(R.string.manual_entry_request_desc, "Omar"), message(notification(NotificationType.MANUAL_ENTRY_REQUEST)))
        assertEquals(string(R.string.manual_entry_approved_desc, "Omar"), message(notification(NotificationType.MANUAL_ENTRY_APPROVED)))
        assertEquals(
            string(R.string.sos_respond_message, "Omar", "On my way"),
            message(notification(NotificationType.SOS_RESPOND).copy(sosDetails = NotificationMessage("On my way"))),
        )
        assertEquals(
            string(R.string.leave_pending_reminder_desc, "Omar", "2"),
            message(notification(NotificationType.LEAVE_PENDING_REMINDER).copy(leaves = NotificationLeave(totalDays = 2.0))),
        )
        assertEquals(
            string(R.string.a_guard_has_requested_account_deletion),
            message(notification(NotificationType.ACCOUNT_DELETE_REQUEST)),
        )
    }

    @Test
    fun `incident texts name the report`() {
        val report = NotificationSubject(subject = "Broken gate")
        fun about(type: NotificationType) = notification(type).copy(incidentReportDetails = report)

        assertEquals(
            string(R.string.a_new_incident_report_has_been_created, "Broken gate"),
            message(about(NotificationType.INCIDENT_REPORT_CREATED)),
        )
        assertEquals(
            string(R.string.site_responded_to_incident_report, "Broken gate"),
            message(about(NotificationType.INCIDENT_REPORT_SITE_RESPONSE)),
        )
        assertEquals(
            string(R.string.company_responded_to_incident_report, "Broken gate"),
            message(about(NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE)),
        )
    }

    @Test
    fun `an escalation names the employee, taken from the record or from the server's sentence`() {
        val named = notification(NotificationType.LEAVE_ESCALATED).copy(guardDetails = PersonSummary(name = " Sara "))
        val inSentence = notification(
            NotificationType.ACCOUNT_DELETE_ESCALATED,
            message = "Account deletion request for employee Sara Ali has been escalated to the company.",
        )
        val attendance = notification(
            NotificationType.ATTENDANCE_APPROVAL_ESCALATED,
            message = "Attendance approval request for Sara Ali has been escalated.",
        )

        assertEquals(string(R.string.leave_escalated_desc, "Sara"), message(named))
        assertEquals(string(R.string.account_delete_escalated_desc, "Sara Ali"), message(inSentence))
        assertEquals(string(R.string.attendance_approval_escalated_desc, "Sara Ali"), message(attendance))
        // With neither, the sender stands in.
        assertEquals(string(R.string.leave_escalated_desc, "Omar"), message(notification(NotificationType.LEAVE_ESCALATED)))
    }

    @Test
    fun `a revoked penalty names whose it was, who revoked it and why`() {
        val revoked = notification(NotificationType.PENALTY_REVOKED, message = "The penalty for Sara Ali has been revoked.")

        assertEquals(string(R.string.penalty_revoked_desc, "Sara Ali", "Omar"), message(revoked))
        assertEquals(
            string(R.string.penalty_revoked_with_reason_desc, "Sara Ali", "Omar", "Entered by mistake"),
            message(revoked.copy(rejectionReason = " Entered by mistake ")),
        )
    }

    @Test
    fun `types without a text of their own show their plain name`() {
        assertEquals(string(R.string.peer_verification_assigned), message(notification(NotificationType.PEER_VERIFICATION_ASSIGNED)))
        assertEquals(string(R.string.chat), message(notification(NotificationType.CHAT_MESSAGE)))
        assertEquals("", message(AppNotification(notificationType = 999)))
        assertEquals("", title(AppNotification(notificationType = 999)))
    }
}
