package solutions.maham.core.model

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import solutions.maham.core.network.ApiJson

class DashboardSummaryTest {

    @Test
    fun `an empty summary counts nothing`() {
        val empty = DashboardSummary()

        assertEquals(0, empty.pendingApprovalsCount)
        assertEquals(0, empty.pendingLeaveRequestsCount)
        assertEquals(0, empty.pendingManualEntriesCount)
        assertEquals(0, empty.pendingAttendanceMenuCount)
        assertEquals(0, empty.pendingPenaltiesMenuCount)
        assertEquals(0, empty.pendingComplaintsMenuCount)
        assertEquals(0, empty.pendingIncidentReportsMenuCount)
        assertEquals(0, empty.pendingTasksMenuCount)
        assertEquals(0, empty.pendingSupportTicketsMenuCount)
        assertEquals(0, empty.pendingAccountDeleteRequestsMenuCount(includeCompanyRole = true))
    }

    @Test
    fun `complaints use the split counts when the server sends either, else the combined one`() {
        val split = DashboardSummary(
            pendingEmployeeComplaints = 1,
            pendingSiteComplaints = 40,
            pendingSiteSupervisorComplaints = 3,
        )
        assertEquals("site management falls back to the combined count", 40, split.pendingSiteManagementComplaintsCount)
        assertEquals(1 + 40 + 3, split.pendingComplaintsMenuCount)

        val combined = DashboardSummary(pendingEmployeeComplaints = 1, pendingSiteComplaints = 40)
        assertEquals(1 + 40, combined.pendingComplaintsMenuCount)
        assertEquals(0, combined.pendingSiteSupervisorComplaintsCount)
    }

    @Test
    fun `account delete requests use the split counts when any is sent, else the combined one`() {
        val combined = DashboardSummary(pendingAccountDeleteRequests = 9)
        assertEquals(9, combined.pendingAccountDeleteRequestsMenuCount(includeCompanyRole = true))
        assertEquals(9, combined.pendingAccountDeleteRequestsMenuCount(includeCompanyRole = false))

        val split = DashboardSummary(
            pendingAccountDeleteRequests = 9,
            pendingAccountDeleteRequestsEmployee = 1,
            pendingAccountDeleteRequestsCompanyRole = 4,
        )
        assertEquals(5, split.pendingAccountDeleteRequestsMenuCount(includeCompanyRole = true))
        assertEquals(1, split.pendingAccountDeleteRequestsMenuCount(includeCompanyRole = false))
    }

    @Test
    fun `decodes numbers, numeric strings and missing members`() {
        val summary = ApiJson.decodeFromString(
            DashboardSummary.serializer(),
            """{"onTime":12,"late":"3","pendingApprovals":4.0,"pendingLeaveRequests":null,"somethingNew":true}""",
        )

        assertEquals(12, summary.onTime)
        assertEquals(3, summary.late)
        assertEquals(4, summary.pendingApprovals)
        assertNull(summary.pendingLeaveRequests)
        assertNull(summary.pendingSiteTasks)
    }
}
