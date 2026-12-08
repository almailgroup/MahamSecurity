package solutions.maham.core.dashboard

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import solutions.maham.core.attendance.AttendanceStatusFilter
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access

class PendingWorkTest {

    private val company = Access(AccountType.COMPANY, emptySet())
    private val supervisor = Access(AccountType.SITE_SUPERVISOR, emptySet())
    private val guard = Access(AccountType.GUARD, emptySet())

    private fun role(vararg permissions: Permission) = Access(AccountType.COMPANY_ROLE, permissions.map { it.key }.toSet())

    private val everything = DashboardSummary(
        onTime = 12,
        late = 3,
        notIn = 2,
        onLeave = 1,
        pendingApprovals = 2,
        pendingApprovalsSiteSupervisors = 1,
        pendingManualEntries = 4,
        pendingLeaveRequests = 3,
        pendingLeaveRequestsSiteSupervisors = 2,
        pendingMissedSelfieActions = 6,
        pendingEmployeeComplaints = 1,
        pendingSiteComplaints = 2,
        pendingEmployeeSupportTickets = 7,
        pendingProfileRequests = 8,
        pendingGuardIncidentReports = 1,
        pendingSiteSupervisorIncidentReports = 1,
        pendingSiteManagementIncidentReports = 5,
    )

    @Test
    fun `the company sees every kind that waits, with the menu's counts, in card order`() {
        assertEquals(
            listOf(
                PendingRow(PendingKind.ATTENDANCE_APPROVAL, 3),
                PendingRow(PendingKind.MANUAL_ENTRY, 4),
                PendingRow(PendingKind.LEAVE, 5),
                PendingRow(PendingKind.MISSED_SELFIE_ACTIONS, 6),
                PendingRow(PendingKind.COMPLAINTS, 3),
                PendingRow(PendingKind.SUPPORT, 7),
                PendingRow(PendingKind.PROFILE_UPDATE_REQUESTS, 8),
                PendingRow(PendingKind.INCIDENT_REPORTS, 7),
            ),
            PendingWork.rows(company, everything),
        )
    }

    @Test
    fun `a kind with nothing waiting has no row`() {
        val rows = PendingWork.rows(company, DashboardSummary(pendingLeaveRequests = 2, pendingProfileRequests = 0))
        assertEquals(listOf(PendingRow(PendingKind.LEAVE, 2)), rows)
    }

    @Test
    fun `a company role sees only the rows of the lists it may open, and support always`() {
        assertEquals(
            listOf(PendingKind.LEAVE, PendingKind.SUPPORT),
            PendingWork.rows(role(Permission.LEAVE_LIST), everything).map { it.kind },
        )
        assertEquals(
            listOf(PendingKind.ATTENDANCE_APPROVAL, PendingKind.SUPPORT, PendingKind.INCIDENT_REPORTS),
            PendingWork.rows(role(Permission.ATTENDANCE_APPROVAL_LIST, Permission.INCIDENT_REPORT_LIST), everything).map { it.kind },
        )
    }

    @Test
    fun `a site supervisor counts the own and the guards' incident reports only`() {
        val rows = PendingWork.rows(supervisor, everything)
        assertEquals(PendingKind.entries, rows.map { it.kind })
        assertEquals(PendingRow(PendingKind.INCIDENT_REPORTS, 2), rows.last())
    }

    @Test
    fun `a guard and a summary not loaded yet show nothing`() {
        assertEquals(emptyList<PendingRow>(), PendingWork.rows(guard, everything))
        assertEquals(emptyList<PendingRow>(), PendingWork.rows(company, null))
    }

    @Test
    fun `today's figures are on time, late, absent and on leave, for those who may open the attendance`() {
        val expected = listOf(
            TodayCount(AttendanceStatusFilter.ON_TIME, 12),
            TodayCount(AttendanceStatusFilter.LATE, 3),
            TodayCount(AttendanceStatusFilter.ABSENT, 2),
            TodayCount(AttendanceStatusFilter.LEAVE, 1),
        )
        assertEquals(expected, PendingWork.today(supervisor, everything))
        assertEquals(expected, PendingWork.today(company, everything))
        assertEquals(expected, PendingWork.today(role(Permission.ATTENDANCE_LIST), everything))
        assertNull(PendingWork.today(role(Permission.LEAVE_LIST), everything))
        assertNull(PendingWork.today(guard, everything))
        assertNull(PendingWork.today(supervisor, null))
    }

    @Test
    fun `a figure the server leaves out is zero`() {
        assertEquals(listOf(0, 0, 0, 0), PendingWork.today(supervisor, DashboardSummary())?.map { it.count })
    }
}
