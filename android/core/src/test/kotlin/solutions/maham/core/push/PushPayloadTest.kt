package solutions.maham.core.push

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.NotificationType
import solutions.maham.core.notification.NotificationDestination
import solutions.maham.core.notification.NotificationDestination.Companion.ofPush

class PushPayloadTest {

    private val company = AccountType.COMPANY
    private val role = AccountType.COMPANY_ROLE
    private val supervisor = AccountType.SITE_SUPERVISOR
    private val guard = AccountType.GUARD

    private fun push(type: NotificationType, vararg members: Pair<String, String>) =
        PushPayload(mapOf("notificationType" to type.value.toString(), "_id" to "n-1", "userId" to "user-1") + members)

    private fun assertFor(expected: NotificationDestination, push: PushPayload, vararg viewers: AccountType) {
        viewers.forEach { viewer -> assertEquals("for $viewer", expected, ofPush(push, viewer)) }
    }

    @Test
    fun `the members are read as the server writes them`() {
        val payload = PushPayload(
            mapOf(
                "notificationType" to " 4 ",
                "_id" to "665f1c2a9b1e8a0012345678",
                "userId" to "user-7",
                "leaveId" to "null",
                "guardId" to "undefined",
                "message" to "  ",
            ),
        )

        assertEquals(NotificationType.LEAVE_APPLIED, payload.type)
        assertEquals("665f1c2a9b1e8a0012345678", payload.notificationId)
        assertEquals("user-7", payload.recipientId)
        assertNull(payload.text("leaveId"))
        assertNull(payload.text("guardId"))
        assertNull(payload.text("message"))
        assertNull(payload.text("missing"))
    }

    @Test
    fun `a notification id the Flutter app expected is read before the document id`() {
        assertEquals("n-9", PushPayload(mapOf("notificationId" to "n-9", "_id" to "n-1")).notificationId)
    }

    @Test
    fun `an unknown or missing type is no type`() {
        assertNull(PushPayload(mapOf("notificationType" to "999")).type)
        assertNull(PushPayload(mapOf("notificationType" to "four")).type)
        assertNull(PushPayload(emptyMap()).type)
    }

    @Test
    fun `the push names records by id where the list joins them in`() {
        val notification = push(
            NotificationType.TASK_STATUS_UPDATE,
            "senderType" to "5",
            "taskId" to "sched-1",
            "leaveId" to "leave-1",
            "complaintId" to "c-1",
            "incidentReportId" to "inc-1",
            "profileRequestId" to "req-1",
            "attendanceId" to "att-1",
            "selfieReminderId" to "rem-1",
            "deliveryId" to "del-1",
            "guardId" to "g-1",
            "sosId" to "sos-1",
            "ticketId" to "t-1",
            "subject" to "Uniform",
            "status" to "2",
        ).toNotification()

        assertEquals("n-1", notification.id)
        assertEquals(NotificationType.TASK_STATUS_UPDATE, notification.type)
        assertEquals(5, notification.senderType)
        assertEquals("sched-1", notification.scheduledTask?.task?.id)
        assertEquals("leave-1", notification.leaves?.id)
        assertEquals("c-1", notification.complains?.id)
        assertEquals("inc-1", notification.incidentReportDetails?.id)
        assertEquals("req-1", notification.profileRequestId)
        assertEquals("att-1", notification.attendanceId)
        assertEquals("rem-1", notification.selfieReminderId)
        assertEquals("del-1", notification.deliveryId)
        assertEquals("g-1", notification.guardId)
        assertEquals("sos-1", notification.sosId)
        assertEquals("t-1", notification.supportTicketDetails?.ticketId)
        assertEquals("Uniform", notification.supportTicketDetails?.subject)
        assertEquals(2, notification.supportTicketDetails?.status)
        assertNull(notification.supportTicketDetails?.userType)
    }

    @Test
    fun `the complaint is read under both of its names, the first one first`() {
        assertEquals("c-1", push(NotificationType.COMPLAIN, "complainId" to "c-1", "complaintId" to "c-2").toNotification().complains?.id)
        assertNull(push(NotificationType.COMPLAIN).toNotification().complains)
        assertNull(push(NotificationType.COMPLAIN).toNotification().supportTicketDetails)
    }

    @Test
    fun `an SOS opens its alert, and Home without one`() {
        listOf(NotificationType.SOS_NOTIFICATION, NotificationType.SOS_RESPOND).forEach { type ->
            assertFor(NotificationDestination.SosAlertDetails("sos-1"), push(type, "sosId" to "sos-1"), company, guard)
            assertFor(NotificationDestination.Home, push(type), company, supervisor, guard)
            assertFor(NotificationDestination.Home, push(type, "sosId" to "null"), company)
        }
    }

    @Test
    fun `a decision on a late check-in takes a guard Home and nobody else anywhere`() {
        listOf(NotificationType.ATTENDANCE_APPROVAL_GRANTED, NotificationType.ATTENDANCE_APPROVAL_REJECTED).forEach { type ->
            assertFor(NotificationDestination.Home, push(type), guard)
            assertFor(NotificationDestination.None, push(type), company, role, supervisor)
        }
    }

    @Test
    fun `everything else leads where the list leads, with the ids the push carries`() {
        assertFor(NotificationDestination.LeaveDetails("leave-1"), push(NotificationType.APPROVE_LEAVE, "leaveId" to "leave-1"), guard, company)
        assertFor(NotificationDestination.LeaveList, push(NotificationType.APPROVE_LEAVE), guard)
        assertFor(NotificationDestination.ComplaintDetails("c-1"), push(NotificationType.COMPLAIN_REPLY, "complainId" to "c-1"), company)
        assertFor(NotificationDestination.IncidentReportDetails("inc-1"), push(NotificationType.INCIDENT_REMINDER, "incidentReportId" to "inc-1"), supervisor)
        assertFor(NotificationDestination.DeliveryDetails("del-1"), push(NotificationType.DELIVERY_ASSIGNED, "deliveryId" to "del-1"), guard)
        assertFor(NotificationDestination.ProfileUpdateRequestDetails("req-1"), push(NotificationType.PROFILE_UPDATE_REQUESTED, "profileRequestId" to "req-1"), company)
        assertFor(NotificationDestination.EditProfile, push(NotificationType.PROFILE_UPDATE_APPROVED), guard)
        assertFor(NotificationDestination.EmployeeDetails("g-1"), push(NotificationType.DOCUMENT_EXPIRY_REMINDER, "guardId" to "g-1"), company)
        assertFor(NotificationDestination.SelfieVerification("att-1", "rem-1", isWarning = true),
            push(NotificationType.SELFIE_REMINDER_WARNING, "attendanceId" to "att-1", "selfieReminderId" to "rem-1"), guard)
        assertFor(NotificationDestination.MyAnnouncements, push(NotificationType.ANNOUNCEMENT_CREATED), guard)
        // A chat push opens its own conversation, with the writer of a one-to-one message.
        assertFor(NotificationDestination.Chat("chat-1"), push(NotificationType.CHAT_MESSAGE, "commonId" to "chat-1"), guard)
        assertFor(
            NotificationDestination.Chat("a_b", "u-2"),
            push(NotificationType.CHAT_MESSAGE, "commonId" to "a_b", "senderId" to "u-2"),
            company,
        )
        assertFor(NotificationDestination.Chat(), push(NotificationType.CHAT_MESSAGE, "commonId" to "null"), guard)
        assertFor(NotificationDestination.None, push(NotificationType.SEND_NOTIFICATION), guard, company)
        assertFor(NotificationDestination.None, PushPayload(mapOf("notificationType" to "999")), guard)
    }

    @Test
    fun `a task leads a guard to the assigned tasks and the company to the scheduled task`() {
        assertFor(NotificationDestination.AssignedTasks, push(NotificationType.TASK_SCHEDULE, "taskId" to "sched-1"), guard)
        assertFor(NotificationDestination.TaskDetails("sched-1"), push(NotificationType.TASK_SCHEDULE, "taskId" to "sched-1"), company, role)
        assertFor(NotificationDestination.TaskList, push(NotificationType.TASK_SCHEDULE), company)
        // As in the list: a supervisor's own task, unless a guard reports on one the supervisor set.
        assertFor(NotificationDestination.AssignedTasks, push(NotificationType.TASK_SCHEDULE, "taskId" to "sched-1"), supervisor)
        assertFor(
            NotificationDestination.TaskDetails("sched-1"),
            push(NotificationType.TASK_STATUS_UPDATE, "taskId" to "sched-1", "senderType" to AccountType.GUARD.value.toString()),
            supervisor,
        )
    }

    @Test
    fun `a support ticket push opens the conversation as the viewer's own`() {
        val reminder = push(NotificationType.SUPPORT_TICKET_REMINDER, "ticketId" to "t-1", "subject" to "Uniform", "status" to "1")

        assertFor(NotificationDestination.SupportTicketConversation("t-1", "Uniform", 1, company.value), reminder, company)
        assertFor(NotificationDestination.SupportTicketConversation("t-1", "Uniform", 1, guard.value), reminder, guard)
        assertFor(NotificationDestination.MySupportTickets, push(NotificationType.CREATE_SUPPORT_TICKET), guard, supervisor)
        assertFor(NotificationDestination.SupportTicketsOf(null), push(NotificationType.CREATE_SUPPORT_TICKET), company)
        assertFor(
            NotificationDestination.SupportTicketConversation(null, null, null, guard.value),
            push(NotificationType.SUPPORT_TICKET_CHAT),
            guard,
        )
    }
}
