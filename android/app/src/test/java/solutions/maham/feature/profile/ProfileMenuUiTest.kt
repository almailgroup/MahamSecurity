package solutions.maham.feature.profile

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.menu.ProfileMenu
import solutions.maham.core.menu.ProfileMenuItem
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.session.Access
import solutions.maham.navigation.AccountDeleteRequestsRoute
import solutions.maham.navigation.AttendanceApprovalRoute
import solutions.maham.navigation.AttendanceRoute
import solutions.maham.navigation.ChatRoute
import solutions.maham.navigation.ComplaintListRoute
import solutions.maham.navigation.ComplaintRoute
import solutions.maham.navigation.DeliveryRoute
import solutions.maham.navigation.EmployeeNotesRoute
import solutions.maham.navigation.IncidentReportsRoute
import solutions.maham.navigation.LeaveListRoute
import solutions.maham.navigation.ManageAnnouncementsRoute
import solutions.maham.navigation.ManageNewsRoute
import solutions.maham.navigation.ManualEntryRoute
import solutions.maham.navigation.MissedSelfieActionsRoute
import solutions.maham.navigation.MyAttendanceRoute
import solutions.maham.navigation.PenaltiesRoute
import solutions.maham.navigation.ProfileUpdateRequestsRoute
import solutions.maham.navigation.SosRoute
import solutions.maham.navigation.SupportTicketsRoute

class ProfileMenuUiTest {

    private fun routeOf(item: ProfileMenuItem): Any = (item.action as ProfileMenuAction.Open).route

    @Test
    fun `the three lines that are not screens`() {
        assertEquals(ProfileMenuAction.OpenDashboard, ProfileMenuItem.DASHBOARD.action)
        assertEquals(ProfileMenuAction.AskToSignOut, ProfileMenuItem.LOGOUT.action)
        assertEquals(ProfileMenuAction.AskToDeleteAccount, ProfileMenuItem.DELETE_ACCOUNT.action)
    }

    @Test
    fun `every plain line of every account type leads somewhere, and a group nowhere`() {
        listOf(AccountType.COMPANY, AccountType.SITE_SUPERVISOR, AccountType.GUARD).forEach { type ->
            ProfileMenu.entries(Access(type, emptySet()), null).forEach { entry ->
                if (entry.isGroup) {
                    // The one line that is a group for the company and a plain line for a supervisor.
                    if (entry.item != ProfileMenuItem.ACCOUNT_DELETE_REQUESTS) {
                        assertEquals("$type ${entry.item}", ProfileMenuAction.None, entry.item.action)
                    }
                    entry.children.orEmpty().forEach { child ->
                        assertTrue("$type ${child.item}", child.item.action is ProfileMenuAction.Open)
                    }
                } else {
                    assertTrue("$type ${entry.item}", entry.item.action != ProfileMenuAction.None)
                }
            }
        }
    }

    @Test
    fun `complaint lines carry the Flutter arguments`() {
        assertEquals(ComplaintRoute(), routeOf(ProfileMenuItem.COMPLAINT))
        assertEquals(ComplaintListRoute(complainType = 1), routeOf(ProfileMenuItem.COMPLAINT_EMPLOYEE))
        assertEquals(
            ComplaintListRoute(complainType = 2, creatorUserType = 6),
            routeOf(ProfileMenuItem.COMPLAINT_SITE_MANAGEMENT),
        )
        assertEquals(
            ComplaintListRoute(complainType = 3, creatorUserType = 8),
            routeOf(ProfileMenuItem.COMPLAINT_SITE_SUPERVISOR),
        )
        assertEquals(ComplaintListRoute(complainType = 3, listScope = "own"), routeOf(ProfileMenuItem.COMPLAINT_OWN))
        assertEquals(
            ComplaintListRoute(complainType = 1, listScope = "assigned"),
            routeOf(ProfileMenuItem.COMPLAINT_ASSIGNED_EMPLOYEES),
        )
    }

    @Test
    fun `account delete lines name whose requests are listed`() {
        assertEquals(AccountDeleteRequestsRoute(requesterUserType = null), routeOf(ProfileMenuItem.ACCOUNT_DELETE_REQUESTS))
        assertEquals(AccountDeleteRequestsRoute(5), routeOf(ProfileMenuItem.ACCOUNT_DELETE_EMPLOYEE))
        assertEquals(AccountDeleteRequestsRoute(6), routeOf(ProfileMenuItem.ACCOUNT_DELETE_SITE_MANAGEMENT))
        assertEquals(AccountDeleteRequestsRoute(8), routeOf(ProfileMenuItem.ACCOUNT_DELETE_SITE_SUPERVISOR))
        assertEquals(AccountDeleteRequestsRoute(4), routeOf(ProfileMenuItem.ACCOUNT_DELETE_COMPANY_ROLE))
    }

    @Test
    fun `lines with different names that open the same screen`() {
        assertEquals(AttendanceRoute(), routeOf(ProfileMenuItem.ATTENDANCE))
        assertEquals(AttendanceRoute(), routeOf(ProfileMenuItem.EMPLOYEE_ATTENDANCE))
        assertEquals(MyAttendanceRoute, routeOf(ProfileMenuItem.MY_ATTENDANCE))
        assertEquals(EmployeeNotesRoute(), routeOf(ProfileMenuItem.NOTES))
        assertEquals(EmployeeNotesRoute(), routeOf(ProfileMenuItem.MARK_OR_NOTE))
        assertEquals(DeliveryRoute, routeOf(ProfileMenuItem.DELIVERY))
        assertEquals(DeliveryRoute, routeOf(ProfileMenuItem.DELIVERIES))
        assertEquals("the support tickets of Settings", SupportTicketsRoute, routeOf(ProfileMenuItem.SUPPORT))
    }

    @Test
    fun `lines whose name does not give the screen away`() {
        assertEquals("Penalties is the attendance hub", PenaltiesRoute, routeOf(ProfileMenuItem.PENALTIES))
        assertEquals(ManageNewsRoute, routeOf(ProfileMenuItem.CREATE_NEWS))
        assertEquals(ManageAnnouncementsRoute, routeOf(ProfileMenuItem.CREATE_ANNOUNCEMENT))
        assertEquals(ChatRoute(), routeOf(ProfileMenuItem.CHAT))
        assertEquals(SosRoute, routeOf(ProfileMenuItem.SOS))
    }

    @Test
    fun `a line with a count opens its list on what waits`() {
        fun pendingRouteOf(item: ProfileMenuItem): Any = (item.action(pending = true) as ProfileMenuAction.Open).route
        assertEquals(LeaveListRoute(pending = true), pendingRouteOf(ProfileMenuItem.LEAVE))
        assertEquals(AttendanceApprovalRoute(pending = true), pendingRouteOf(ProfileMenuItem.ATTENDANCE_APPROVAL))
        assertEquals(ManualEntryRoute(status = 1), pendingRouteOf(ProfileMenuItem.MANUAL_ENTRY))
        assertEquals(MissedSelfieActionsRoute(pending = true), pendingRouteOf(ProfileMenuItem.SELFIE_REQUEST))
        assertEquals(ProfileUpdateRequestsRoute(pending = true), pendingRouteOf(ProfileMenuItem.PROFILE_UPDATE_REQUESTS))
        assertEquals(IncidentReportsRoute(pending = true), pendingRouteOf(ProfileMenuItem.INCIDENT_REPORTS))
        assertEquals(
            ComplaintListRoute(complainType = 1, listScope = "assigned", pending = true),
            pendingRouteOf(ProfileMenuItem.COMPLAINT_ASSIGNED_EMPLOYEES),
        )
        // Without a count the same lines open on everything, and lines without a list stay as they are.
        assertEquals(LeaveListRoute(), routeOf(ProfileMenuItem.LEAVE))
        assertEquals(ManualEntryRoute(), routeOf(ProfileMenuItem.MANUAL_ENTRY))
        assertEquals(ChatRoute(), pendingRouteOf(ProfileMenuItem.CHAT))
    }

    @Test
    fun `the count of a line is found inside its group`() {
        val summary = DashboardSummary(pendingManualEntries = 2, pendingLeaveRequests = 3)
        val state = ProfileUiState(entries = ProfileMenu.entries(Access(AccountType.COMPANY, emptySet()), summary))
        assertEquals(2, state.badgeOf(ProfileMenuItem.MANUAL_ENTRY))
        assertEquals(3, state.badgeOf(ProfileMenuItem.LEAVE))
        assertEquals(0, state.badgeOf(ProfileMenuItem.ATTENDANCE_APPROVAL))
    }

    @Test
    fun `every top-level line has an icon`() {
        listOf(AccountType.COMPANY, AccountType.SITE_SUPERVISOR, AccountType.GUARD).forEach { type ->
            ProfileMenu.entries(Access(type, emptySet()), null).forEach { entry ->
                assertTrue("$type ${entry.item}", entry.item.iconRes != null)
            }
        }
    }
}
