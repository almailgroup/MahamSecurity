package solutions.maham.core.notification

import org.junit.Assert.assertEquals
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AppNotification
import solutions.maham.core.model.NotificationLeave
import solutions.maham.core.model.NotificationScheduledTask
import solutions.maham.core.model.NotificationSubject
import solutions.maham.core.model.NotificationTask
import solutions.maham.core.model.NotificationTicket
import solutions.maham.core.model.NotificationType
import solutions.maham.core.network.ApiJson
import solutions.maham.core.notification.NotificationDestination.Companion.of as destinationOf

class NotificationDestinationTest {

    private val company = AccountType.COMPANY
    private val role = AccountType.COMPANY_ROLE
    private val supervisor = AccountType.SITE_SUPERVISOR
    private val guard = AccountType.GUARD
    private val everyone = listOf(company, role, supervisor, guard)

    private fun notification(type: NotificationType) = AppNotification(id = "n-1", notificationType = type.value)

    private fun assertFor(expected: NotificationDestination, notification: AppNotification, vararg viewers: AccountType) {
        viewers.forEach { viewer -> assertEquals("for $viewer", expected, destinationOf(notification, viewer)) }
    }

    @Test
    fun `an SOS opens its alert, and nothing without the alert's id`() {
        listOf(NotificationType.SOS_NOTIFICATION, NotificationType.SOS_RESPOND).forEach { type ->
            assertFor(NotificationDestination.SosAlertDetails("sos-1"), notification(type).copy(sosId = "sos-1"), company, guard)
            assertFor(NotificationDestination.None, notification(type), company, guard)
            assertFor(NotificationDestination.None, notification(type).copy(sosId = ""), company)
        }
    }

    @Test
    fun `a task opens the assigned tasks for a guard and the task itself for the company`() {
        val withTask = notification(NotificationType.TASK_SCHEDULE)
            .copy(scheduledTask = NotificationScheduledTask(task = NotificationTask(id = "task-1")))
        val withoutTask = notification(NotificationType.TASK_REMINDER)

        assertFor(NotificationDestination.AssignedTasks, withTask, guard)
        assertFor(NotificationDestination.TaskDetails("task-1"), withTask, company, role)
        assertFor(NotificationDestination.TaskList, withoutTask, company, role)
    }

    @Test
    fun `a site supervisor sees an employee's task only when a guard updated it`() {
        val task = NotificationScheduledTask(task = NotificationTask(id = "task-1"))
        val updatedByGuard = notification(NotificationType.TASK_STATUS_UPDATE).copy(senderType = 5, scheduledTask = task)
        val updatedByCompany = notification(NotificationType.TASK_STATUS_UPDATE).copy(senderType = 3, scheduledTask = task)
        val scheduled = notification(NotificationType.TASK_SCHEDULE).copy(senderType = 5, scheduledTask = task)

        assertFor(NotificationDestination.TaskDetails("task-1"), updatedByGuard, supervisor)
        assertFor(NotificationDestination.TaskList, updatedByGuard.copy(scheduledTask = null), supervisor)
        assertFor(NotificationDestination.AssignedTasks, updatedByCompany, supervisor)
        assertFor(NotificationDestination.AssignedTasks, scheduled, supervisor)
    }

    @Test
    fun `every leave notification opens the leave, or the leave list without it`() {
        listOf(
            NotificationType.LEAVE_APPLIED,
            NotificationType.APPROVE_LEAVE,
            NotificationType.REJECT_LEAVE,
            NotificationType.CANCEL_LEAVE,
            NotificationType.LEAVE_APPLIED_ON_BEHALF,
            NotificationType.LEAVE_PENDING_REMINDER,
            NotificationType.LEAVE_ESCALATED,
        ).forEach { type ->
            val withLeave = notification(type).copy(leaves = NotificationLeave(id = "leave-1"))
            assertFor(NotificationDestination.LeaveDetails("leave-1"), withLeave, *everyone.toTypedArray())
            assertFor(NotificationDestination.LeaveList, notification(type), *everyone.toTypedArray())
        }
    }

    @Test
    fun `a new scheduling opens the own shifts, or the schedule list for the company`() {
        val created = notification(NotificationType.SCHEDULING_CREATED)

        assertFor(NotificationDestination.MyShifts, created, guard, supervisor)
        assertFor(NotificationDestination.ScheduleList, created, company, role)
    }

    @Test
    fun `a support ticket opens its conversation when the ticket is named`() {
        val ticket = NotificationTicket(ticketId = "t-1", subject = "Uniform", status = 1, userType = 5)
        listOf(
            NotificationType.CREATE_SUPPORT_TICKET,
            NotificationType.SUPPORT_TICKET_CLOSE,
            NotificationType.SUPPORT_TICKET_ASSIGNED,
            NotificationType.SUPPORT_TICKET_ESCALATED,
            NotificationType.SUPPORT_TICKET_REMINDER,
        ).forEach { type ->
            assertFor(
                NotificationDestination.SupportTicketConversation("t-1", "Uniform", 1, 5),
                notification(type).copy(supportTicketDetails = ticket),
                *everyone.toTypedArray(),
            )
        }
    }

    @Test
    fun `a support ticket without its id opens the ticket lists`() {
        // The list endpoint joins the stored ticket in, which has no `ticketId` member.
        val unnamed = notification(NotificationType.SUPPORT_TICKET_ASSIGNED)
            .copy(supportTicketDetails = NotificationTicket(subject = "Uniform", userType = 5))

        assertFor(NotificationDestination.MySupportTickets, unnamed, guard, supervisor)
        assertFor(NotificationDestination.SupportTicketsOf(5), unnamed, company, role)
        assertFor(NotificationDestination.SupportTicketsOf(null), notification(NotificationType.CREATE_SUPPORT_TICKET), company)
    }

    @Test
    fun `a support chat message always opens the conversation, as the viewer's own without a ticket`() {
        val chat = notification(NotificationType.SUPPORT_TICKET_CHAT)

        assertFor(NotificationDestination.SupportTicketConversation(null, null, null, 5), chat, guard)
        assertFor(NotificationDestination.SupportTicketConversation(null, null, null, 3), chat, company)
    }

    @Test
    fun `every complaint notification opens the complaint, or the complaints without it`() {
        listOf(
            NotificationType.COMPLAIN,
            NotificationType.COMPLAIN_ESCALATED,
            NotificationType.COMPLAIN_REPLY,
            NotificationType.COMPLAIN_STATUS_UPDATE,
            NotificationType.COMPLAIN_REPLY_AND_STATUS_UPDATE,
            NotificationType.COMPLAIN_ASSIGNED,
            NotificationType.COMPLAIN_REMINDER,
        ).forEach { type ->
            val named = notification(type).copy(complains = NotificationSubject(id = "c-1", subject = "Noise"))
            assertFor(NotificationDestination.ComplaintDetails("c-1"), named, *everyone.toTypedArray())
            assertFor(NotificationDestination.Complaints, notification(type), *everyone.toTypedArray())
        }
    }

    @Test
    fun `an attendance alert and a selfie warning open the selfie verification`() {
        val alert = notification(NotificationType.ATTENDANCE_ALERT).copy(attendanceId = "att-1")
        val warning = notification(NotificationType.SELFIE_REMINDER_WARNING).copy(selfieReminderId = "rem-1")

        assertFor(NotificationDestination.SelfieVerification(attendanceId = "att-1"), alert, guard)
        assertFor(NotificationDestination.SelfieVerification(selfieReminderId = "rem-1", isWarning = true), warning, guard)
        // Without either id the screen opens bare, also for a warning.
        assertFor(NotificationDestination.SelfieVerification(), notification(NotificationType.SELFIE_REMINDER_WARNING), guard)
    }

    @Test
    fun `a site supervisor is led to the selfie as a guard is`() {
        val reminder = notification(NotificationType.ATTENDANCE_ALERT).copy(attendanceId = "att-1", selfieReminderId = "rem-1")
        val warning = notification(NotificationType.SELFIE_REMINDER_WARNING).copy(attendanceId = "att-1", selfieReminderId = "rem-1")

        assertFor(NotificationDestination.SelfieVerification("att-1", "rem-1"), reminder, guard, supervisor)
        assertFor(NotificationDestination.SelfieVerification("att-1", "rem-1", isWarning = true), warning, guard, supervisor)
    }

    @Test
    fun `a selfie notification opens nothing for the company, whose selfie the server refuses`() {
        listOf(NotificationType.ATTENDANCE_ALERT, NotificationType.SELFIE_REMINDER_WARNING).forEach { type ->
            val named = notification(type).copy(attendanceId = "att-1", selfieReminderId = "rem-1")
            assertFor(NotificationDestination.None, named, company, role)
            assertFor(NotificationDestination.None, notification(type), company, role)
        }
    }

    @Test
    fun `selfie reminders that need a decision open the missed selfies for those who decide`() {
        listOf(NotificationType.SELFIE_REMINDER_NEEDS_REVIEW, NotificationType.SELFIE_REMINDER_ESCALATED).forEach { type ->
            assertFor(NotificationDestination.MissedSelfieActions, notification(type), company, role, supervisor)
            assertFor(NotificationDestination.None, notification(type), guard)
        }
    }

    @Test
    fun `profile update notifications open the request, or the own profile`() {
        // The id arrives under the name the server uses today.
        fun named(type: NotificationType) = ApiJson.decodeFromString(
            AppNotification.serializer(),
            """{"notificationType":${type.value},"profileRequestId":"req-1"}""",
        )
        val request = NotificationDestination.ProfileUpdateRequestDetails("req-1")
        val unnamed = NotificationDestination.ProfileUpdateRequestDetails("")

        assertFor(request, named(NotificationType.PROFILE_UPDATE_REQUESTED), company, supervisor)
        assertFor(unnamed, notification(NotificationType.PROFILE_UPDATE_REQUESTED), company)
        assertFor(request, named(NotificationType.PROFILE_UPDATE_ESCALATED), company)

        assertFor(NotificationDestination.EditProfile, named(NotificationType.PROFILE_UPDATE_APPROVED), guard)
        assertFor(request, named(NotificationType.PROFILE_UPDATE_APPROVED), company, supervisor)

        assertFor(request, named(NotificationType.PROFILE_UPDATE_REJECTED), guard, company)
        assertFor(NotificationDestination.EditProfile, notification(NotificationType.PROFILE_UPDATE_REJECTED), guard, company)
    }

    @Test
    fun `attendance approvals and manual entries open their lists for those who approve`() {
        listOf(NotificationType.ATTENDANCE_APPROVAL_REQUEST, NotificationType.ATTENDANCE_APPROVAL_ESCALATED).forEach { type ->
            assertFor(NotificationDestination.AttendanceApproval, notification(type), company, role, supervisor)
            assertFor(NotificationDestination.None, notification(type), guard)
        }
        val manual = notification(NotificationType.MANUAL_ENTRY_REQUEST)
        assertFor(NotificationDestination.ManualEntry, manual, company, role)
        assertFor(NotificationDestination.None, manual, supervisor, guard)
    }

    @Test
    fun `every incident notification opens the report, or the reports without it`() {
        listOf(
            NotificationType.INCIDENT_REPORT_CREATED,
            NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE,
            NotificationType.INCIDENT_REPORT_SITE_RESPONSE,
            NotificationType.INCIDENT_REPORT_ASSIGNED,
            NotificationType.INCIDENT_REMINDER,
            NotificationType.INCIDENT_AUTO_UNASSIGNED,
        ).forEach { type ->
            val named = notification(type).copy(incidentReportDetails = NotificationSubject(id = "inc-1"))
            assertFor(NotificationDestination.IncidentReportDetails("inc-1"), named, *everyone.toTypedArray())
            assertFor(NotificationDestination.IncidentReports, notification(type), *everyone.toTypedArray())
        }
    }

    @Test
    fun `announcements and policies open the managing screen for the company and the reading one for the rest`() {
        assertFor(NotificationDestination.ManageAnnouncements, notification(NotificationType.ANNOUNCEMENT_CREATED), company, role)
        assertFor(NotificationDestination.MyAnnouncements, notification(NotificationType.ANNOUNCEMENT_CREATED), supervisor, guard)
        assertFor(NotificationDestination.ManagePolicies, notification(NotificationType.POLICY_POSTED), company, role)
        assertFor(NotificationDestination.MyPolicies, notification(NotificationType.POLICY_POSTED), supervisor, guard)
    }

    @Test
    fun `penalties open the penalties, and for a guard the own attendance`() {
        listOf(
            NotificationType.PENALTY_ISSUED,
            NotificationType.PENALTY_APPROVED,
            NotificationType.PENALTY_REJECTED,
            NotificationType.PENALTY_REVOKED,
        ).forEach { type ->
            assertFor(NotificationDestination.Penalties, notification(type), company, role, supervisor)
            assertFor(NotificationDestination.MyAttendancePenalties, notification(type), guard)
        }
    }

    @Test
    fun `deliveries open the delivery, or the deliveries without its id`() {
        listOf(
            NotificationType.DELIVERY_SUBMITTED,
            NotificationType.DELIVERY_EXPECTED,
            NotificationType.DELIVERY_ACCEPTED,
            NotificationType.DELIVERY_REMINDER,
            NotificationType.DELIVERY_RECEIVED,
            NotificationType.DELIVERY_APPROVED,
            NotificationType.DELIVERY_COMPLETED,
            NotificationType.DELIVERY_ASSIGNED,
        ).forEach { type ->
            assertFor(NotificationDestination.DeliveryDetails("del-1"), notification(type).copy(deliveryId = " del-1 "), guard, company)
            assertFor(NotificationDestination.Deliveries, notification(type).copy(deliveryId = "  "), guard, company)
            assertFor(NotificationDestination.Deliveries, notification(type), guard)
        }
    }

    @Test
    fun `an expiring document opens the employee for the company and the supervisor, the own profile for the rest`() {
        listOf(NotificationType.DOCUMENT_EXPIRY_REMINDER, NotificationType.DOCUMENT_EXPIRED_REMINDER).forEach { type ->
            val named = notification(type).copy(guardId = "g-1")
            assertFor(NotificationDestination.EmployeeDetails("g-1"), named, company, supervisor)
            assertFor(NotificationDestination.None, notification(type), company, supervisor)
            assertFor(NotificationDestination.EditProfile, named, guard, role)
        }
    }

    @Test
    fun `the remaining types with a destination`() {
        assertFor(NotificationDestination.AccountDeleteRequests, notification(NotificationType.ACCOUNT_DELETE_REQUEST), company, supervisor)
        assertFor(NotificationDestination.AccountDeleteRequests, notification(NotificationType.ACCOUNT_DELETE_ESCALATED), company)
        assertFor(NotificationDestination.Chat(), notification(NotificationType.CHAT_MESSAGE), *everyone.toTypedArray())
        listOf(
            NotificationType.PEER_VERIFICATION_ASSIGNED,
            NotificationType.PEER_VERIFICATION_VERIFIED,
            NotificationType.PEER_VERIFICATION_FAILED,
        ).forEach { type -> assertFor(NotificationDestination.PeerVerifications, notification(type), *everyone.toTypedArray()) }
    }

    @Test
    fun `types that only inform lead nowhere, and so does an unknown type`() {
        listOf(
            NotificationType.ATTENDANCE_APPROVAL_GRANTED,
            NotificationType.ATTENDANCE_APPROVAL_REJECTED,
            NotificationType.MANUAL_ENTRY_APPROVED,
            NotificationType.MANUAL_ENTRY_REJECTED,
            NotificationType.ACCOUNT_DELETE_APPROVED,
            NotificationType.ACCOUNT_DELETE_REJECTED,
            NotificationType.SEND_NOTIFICATION,
            NotificationType.LOCAL_DOWNLOAD,
        ).forEach { type -> assertFor(NotificationDestination.None, notification(type), *everyone.toTypedArray()) }

        assertEquals(NotificationDestination.None, destinationOf(AppNotification(notificationType = 999), company))
        assertEquals(NotificationDestination.None, destinationOf(AppNotification(), guard))
    }

    @Test
    fun `every notification type has a decision for every viewer`() {
        NotificationType.entries.forEach { type ->
            (everyone + null).forEach { viewer -> destinationOf(notification(type), viewer) }
        }
    }

    @Test
    fun `the type values are the server's, and 15 is the attendance alert`() {
        assertEquals(NotificationType.ATTENDANCE_ALERT, NotificationType.fromValue(15))
        assertEquals(NotificationType.CANCEL_LEAVE, NotificationType.fromValue(74))
        assertEquals(NotificationType.LEAVE_ESCALATED, NotificationType.fromValue(70))
        assertEquals(NotificationType.PENALTY_REVOKED, NotificationType.fromValue(60))
        assertEquals(NotificationType.LOCAL_DOWNLOAD, NotificationType.fromValue(100))
        assertEquals(null, NotificationType.fromValue(0))
        assertEquals(null, NotificationType.fromValue(null))
        assertEquals(NotificationType.entries.size, NotificationType.entries.map { it.value }.toSet().size)
    }

    @Test
    fun `which types change a waiting count`() {
        val without = setOf(
            NotificationType.SOS_NOTIFICATION, NotificationType.SCHEDULING_CREATED, NotificationType.SOS_RESPOND,
            NotificationType.TASK_REMINDER, NotificationType.ANNOUNCEMENT_CREATED, NotificationType.SEND_NOTIFICATION,
            NotificationType.POLICY_POSTED, NotificationType.DOCUMENT_EXPIRY_REMINDER,
            NotificationType.DOCUMENT_EXPIRED_REMINDER, NotificationType.INCIDENT_REPORT_ASSIGNED,
            NotificationType.INCIDENT_REMINDER, NotificationType.INCIDENT_AUTO_UNASSIGNED, NotificationType.CHAT_MESSAGE,
            NotificationType.DELIVERY_SUBMITTED, NotificationType.DELIVERY_EXPECTED, NotificationType.DELIVERY_ACCEPTED,
            NotificationType.DELIVERY_REMINDER, NotificationType.DELIVERY_RECEIVED, NotificationType.DELIVERY_APPROVED,
            NotificationType.DELIVERY_COMPLETED, NotificationType.DELIVERY_ASSIGNED, NotificationType.LOCAL_DOWNLOAD,
        )

        NotificationType.entries.forEach { type ->
            assertEquals(type.name, type !in without, type.refreshesPendingCounts)
        }
    }
}
