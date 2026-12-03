package solutions.maham.feature.notifications

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import solutions.maham.core.notification.NotificationDestination
import solutions.maham.navigation.AccountDeleteRequestsRoute
import solutions.maham.navigation.AssignedTaskListRoute
import solutions.maham.navigation.AttendanceApprovalRoute
import solutions.maham.navigation.AttendanceInfoRoute
import solutions.maham.navigation.ChatRoute
import solutions.maham.navigation.ComplaintDetailsRoute
import solutions.maham.navigation.ComplaintRoute
import solutions.maham.navigation.DeliveryDetailsRoute
import solutions.maham.navigation.DeliveryRoute
import solutions.maham.navigation.EditProfileRoute
import solutions.maham.navigation.EmployeeDetailsRoute
import solutions.maham.navigation.IncidentReportDetailsRoute
import solutions.maham.navigation.IncidentReportsRoute
import solutions.maham.navigation.LeaveDetailsRoute
import solutions.maham.navigation.LeaveListRoute
import solutions.maham.navigation.ManageAnnouncementsRoute
import solutions.maham.navigation.ManagePoliciesRoute
import solutions.maham.navigation.ManualEntryRoute
import solutions.maham.navigation.MissedSelfieActionsRoute
import solutions.maham.navigation.MyAnnouncementsRoute
import solutions.maham.navigation.MyPolicyRoute
import solutions.maham.navigation.MyShiftListRoute
import solutions.maham.navigation.PeerVerificationsRoute
import solutions.maham.navigation.PenaltiesRoute
import solutions.maham.navigation.ProfileUpdateRequestDetailsRoute
import solutions.maham.navigation.ScheduleListRoute
import solutions.maham.navigation.SelfieVerificationRoute
import solutions.maham.navigation.SosAlertDetailsRoute
import solutions.maham.navigation.SupportTicketConversationRoute
import solutions.maham.navigation.SupportTicketListRoute
import solutions.maham.navigation.SupportTicketsRoute
import solutions.maham.navigation.TaskDetailsRoute
import solutions.maham.navigation.TaskListRoute

class NotificationRoutesTest {

    @Test
    fun `a destination without a screen has no route`() {
        assertNull(NotificationDestination.None.toRoute())
    }

    @Test
    fun `destinations that carry an id hand it to their route`() {
        val expected = mapOf<NotificationDestination, Any>(
            NotificationDestination.SosAlertDetails("sos-1") to SosAlertDetailsRoute("sos-1"),
            NotificationDestination.TaskDetails("task-1") to TaskDetailsRoute("task-1"),
            NotificationDestination.LeaveDetails("leave-1") to LeaveDetailsRoute("leave-1"),
            NotificationDestination.ComplaintDetails("c-1") to ComplaintDetailsRoute("c-1"),
            NotificationDestination.IncidentReportDetails("inc-1") to IncidentReportDetailsRoute("inc-1"),
            NotificationDestination.DeliveryDetails("del-1") to DeliveryDetailsRoute("del-1"),
            NotificationDestination.EmployeeDetails("g-1") to EmployeeDetailsRoute("g-1"),
            NotificationDestination.ProfileUpdateRequestDetails("req-1") to ProfileUpdateRequestDetailsRoute("req-1"),
            NotificationDestination.SupportTicketsOf(5) to SupportTicketListRoute(5),
            NotificationDestination.SupportTicketConversation("t-1", "Uniform", 1, 5) to
                SupportTicketConversationRoute(ticketId = "t-1", subject = "Uniform", status = 1, userType = 5),
            NotificationDestination.SelfieVerification("att-1", "rem-1", isWarning = true) to
                SelfieVerificationRoute(attendanceId = "att-1", selfieReminderId = "rem-1", isWarning = true),
        )

        expected.forEach { (destination, route) -> assertEquals(route, destination.toRoute()) }
    }

    @Test
    fun `list destinations open the screens the menus open`() {
        val expected = mapOf<NotificationDestination, Any>(
            NotificationDestination.AssignedTasks to AssignedTaskListRoute,
            NotificationDestination.TaskList to TaskListRoute(),
            NotificationDestination.LeaveList to LeaveListRoute(),
            NotificationDestination.MyShifts to MyShiftListRoute,
            NotificationDestination.ScheduleList to ScheduleListRoute,
            NotificationDestination.MySupportTickets to SupportTicketsRoute,
            NotificationDestination.Complaints to ComplaintRoute(),
            NotificationDestination.MissedSelfieActions to MissedSelfieActionsRoute,
            NotificationDestination.EditProfile to EditProfileRoute,
            NotificationDestination.AttendanceApproval to AttendanceApprovalRoute,
            NotificationDestination.ManualEntry to ManualEntryRoute(),
            NotificationDestination.IncidentReports to IncidentReportsRoute(),
            NotificationDestination.AccountDeleteRequests to AccountDeleteRequestsRoute(),
            NotificationDestination.ManageAnnouncements to ManageAnnouncementsRoute,
            NotificationDestination.MyAnnouncements to MyAnnouncementsRoute,
            NotificationDestination.ManagePolicies to ManagePoliciesRoute,
            NotificationDestination.MyPolicies to MyPolicyRoute,
            NotificationDestination.Penalties to PenaltiesRoute,
            NotificationDestination.MyAttendancePenalties to AttendanceInfoRoute(initialTab = 0),
            NotificationDestination.PeerVerifications to PeerVerificationsRoute,
            NotificationDestination.Deliveries to DeliveryRoute,
            NotificationDestination.Chat() to ChatRoute(),
            NotificationDestination.Chat("c-1", "u-2") to ChatRoute(commonId = "c-1", senderId = "u-2"),
        )

        expected.forEach { (destination, route) -> assertEquals(route, destination.toRoute()) }
    }
}
