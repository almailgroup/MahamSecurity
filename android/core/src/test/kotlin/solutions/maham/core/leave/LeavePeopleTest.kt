package solutions.maham.core.leave

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AdvanceNotice
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.EmployeeSite
import solutions.maham.core.model.Leave
import solutions.maham.core.model.LeaveAssignment
import solutions.maham.core.model.LeaveBalance
import solutions.maham.core.model.LeaveBalances
import solutions.maham.core.model.LeaveTypeOption
import solutions.maham.core.model.SiteSupervisorOption

class LeavePeopleTest {

    @Test
    fun `two people of the same name are told apart by number, else by the end of the id`() {
        val labels = employeeLabels(
            listOf(
                EmployeeOption(id = "a1b2c3d4e5f6", name = "Omar", email = "omar@example.com", guard = EmployeeSite(guardNumber = "E-1")),
                EmployeeOption(id = "z9y8x7w6v5u4", name = "Omar", email = "omar@example.com", guard = EmployeeSite(guardNumber = "E-1")),
                EmployeeOption(id = "g-3", name = "Ali"),
                EmployeeOption(id = "g-4", name = "Sara", email = "sara@example.com", guard = EmployeeSite(guardNumber = "E-4")),
                EmployeeOption(id = "g-5", name = "Sara", email = "sara@example.com", guard = EmployeeSite(guardNumber = "E-5")),
                EmployeeOption(name = "No id"),
            ),
        )

        assertEquals(
            mapOf(
                "a1b2c3d4e5f6" to "Omar (omar@example.com) · d4e5f6",
                "z9y8x7w6v5u4" to "Omar (omar@example.com) · w6v5u4",
                "g-3" to "Ali",
                "g-4" to "Sara (sara@example.com) · E-4",
                "g-5" to "Sara (sara@example.com) · E-5",
            ),
            labels,
        )
    }

    @Test
    fun `site supervisors of the same name and email get the end of their id`() {
        val labels = supervisorLabels(
            listOf(
                SiteSupervisorOption(id = "ss-000001", name = "Sara", email = "sara@example.com"),
                SiteSupervisorOption(id = "ss-000002", name = "Sara", email = "sara@example.com"),
                SiteSupervisorOption(id = "ss-3", email = "only@example.com"),
            ),
        )

        assertEquals(
            mapOf(
                "ss-000001" to "Sara (sara@example.com) · 000001",
                "ss-000002" to "Sara (sara@example.com) · 000002",
                "ss-3" to "only@example.com",
            ),
            labels,
        )
    }

    @Test
    fun `an edited leave finds its type by id, name, code, or as the only one of its kind`() {
        val sick = LeaveTypeOption(id = "type-1", leaveName = "Sick", leaveCode = "SL", leaveType = 1)
        val casual = LeaveTypeOption(id = "type-2", leaveName = "Casual", leaveCode = "CL", leaveType = 1)
        val unpaid = LeaveTypeOption(id = "type-3", leaveName = "Unpaid", leaveCode = "UL", leaveType = 2)
        val types = listOf(sick, casual, unpaid)

        assertEquals(casual, matchEditedLeaveType(types, Leave(companyLeaveTypeId = "type-2")))
        assertEquals(sick, matchEditedLeaveType(types, Leave(companyLeaveTypeId = "gone", leaveName = " Sick ")))
        assertEquals(casual, matchEditedLeaveType(types, Leave(leaveCode = "CL")))
        assertEquals(unpaid, matchEditedLeaveType(types, Leave(leaveType = 2)))
        // Two paid types: the kind alone does not choose one.
        assertNull(matchEditedLeaveType(types, Leave(leaveType = 1)))
    }

    @Test
    fun `the balances name the types of the policy until the policy's list is read`() {
        val notice = listOf(AdvanceNotice(2.0, 7))
        val balances = LeaveBalances(
            assignment = LeaveAssignment(policyId = "p-1"),
            leaveBalances = listOf(
                LeaveBalance(companyLeaveTypeId = "type-1", leaveName = "Sick", leaveType = 1, allocatedDays = 12.0, medicalDocumentRequired = true, advanceNoticeRequired = true, advanceNoticeDays = notice),
                LeaveBalance(leaveName = "Without id", leaveType = 1),
            ),
        )

        val type = balances.leaveTypes().single()
        assertEquals("type-1", type.id)
        assertEquals(12.0, type.numberOfDaysPerYear)
        assertTrue(type.medicalDocumentRequired == true)
        assertEquals(notice, type.advanceNoticeDays)
        assertTrue(balances.copy(assignment = null).leaveTypes().isEmpty())
    }
}
