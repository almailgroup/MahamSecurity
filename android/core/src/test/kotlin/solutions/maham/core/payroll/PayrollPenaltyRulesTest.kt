package solutions.maham.core.payroll

import java.io.IOException
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AttendanceApproval
import solutions.maham.core.model.ManualEntryRequest
import solutions.maham.core.model.Penalty
import solutions.maham.core.model.Permission
import solutions.maham.core.repository.Workforce
import solutions.maham.core.session.Access
import solutions.maham.core.task.TaskWorkforce

/** The tabs, rows and counts of a payroll month's penalty list. */
class PayrollPenaltyRulesTest {

    @Test
    fun `the selfie tab is for employees only, and a supervisor's list falls back to the penalties`() {
        assertEquals(PayrollPenaltyTab.entries, PayrollPenaltyRules.tabs(TaskWorkforce.EMPLOYEES))
        assertFalse(PayrollPenaltyTab.SELFIE in PayrollPenaltyRules.tabs(TaskWorkforce.SITE_SUPERVISORS))
        assertEquals(PayrollPenaltyTab.PENALTIES, PayrollPenaltyRules.tab(PayrollPenaltyTab.SELFIE, TaskWorkforce.SITE_SUPERVISORS))
        assertEquals(PayrollPenaltyTab.MANUAL_ENTRIES, PayrollPenaltyRules.tab(PayrollPenaltyTab.MANUAL_ENTRIES, TaskWorkforce.SITE_SUPERVISORS))
    }

    @Test
    fun `a decided penalty stays while the tab lists its status`() {
        assertTrue(PayrollPenaltyRules.keeps(Penalty(id = "p-1", status = 2), PayrollPenaltyRules.PENALTY_STATUSES))
        assertTrue(PayrollPenaltyRules.keeps(Penalty(id = "p-1", status = null), PayrollPenaltyRules.PENALTY_STATUSES))
        assertFalse(PayrollPenaltyRules.keeps(Penalty(id = "p-1", status = 3), PayrollPenaltyRules.PENALTY_STATUSES))
        assertFalse(PayrollPenaltyRules.keeps(Penalty(id = "p-1", status = 4), PayrollPenaltyRules.SELFIE_STATUSES))
    }

    @Test
    fun `an approval is listed while at the company's step or while its rejection can be revoked`() {
        val revocable = AttendanceApproval(id = "a-2", companyStatus = 3, isDayFinalAttendanceAction = true, rejectionActionType = 1)

        assertTrue(PayrollPenaltyRules.isReviewRow(AttendanceApproval(id = "a-1", companyStatus = 1)))
        assertTrue(PayrollPenaltyRules.isReviewRow(AttendanceApproval(id = "a-1", companyStatus = null)))
        assertTrue(PayrollPenaltyRules.isReviewRow(revocable))
        assertFalse(PayrollPenaltyRules.isReviewRow(revocable.copy(penaltyRevoked = true)))
        assertFalse(PayrollPenaltyRules.isReviewRow(revocable.copy(isDayFinalAttendanceAction = false)))
        assertFalse(PayrollPenaltyRules.isReviewRow(revocable.copy(rejectionActionType = 9)))
        assertFalse(PayrollPenaltyRules.isReviewRow(AttendanceApproval(id = "a-3", companyStatus = 2)))
    }

    @Test
    fun `a manual entry is listed while pending or while its applied action can be revoked`() {
        val applied = ManualEntryRequest(id = "m-2", status = 2, isDayFinalAttendanceAction = true, appliedActionType = 3)

        assertTrue(PayrollPenaltyRules.isReviewRow(ManualEntryRequest(id = "m-1", status = 1)))
        assertTrue(PayrollPenaltyRules.isReviewRow(applied))
        assertFalse(PayrollPenaltyRules.isReviewRow(applied.copy(isDayFinalAttendanceAction = false)))
        assertFalse(PayrollPenaltyRules.isReviewRow(applied.copy(appliedActionType = 5)))
        assertFalse(PayrollPenaltyRules.isReviewRow(ManualEntryRequest(id = "m-3", status = 3)))
    }

    @Test
    fun `the request lists name the workforce by their own type`() {
        assertEquals(Workforce.EMPLOYEES, PayrollPenaltyRules.workforce(TaskWorkforce.EMPLOYEES))
        assertEquals(Workforce.SITE_SUPERVISORS, PayrollPenaltyRules.workforce(TaskWorkforce.SITE_SUPERVISORS))
    }

    @Test
    fun `a workforce's badge adds what waits, and the task penalties have no count`() {
        val counts = PayrollPenaltyCounts(penalties = 1, selfie = 2, approvals = 3, manualEntries = 4)

        assertEquals(10, counts.total)
        assertEquals(2, counts.count(PayrollPenaltyTab.SELFIE))
        assertNull(counts.count(PayrollPenaltyTab.TASKS))
    }

    @Test
    fun `each tab checks its own list permission`() {
        val owner = PayrollPenaltyAccess.of(Access(AccountType.COMPANY, emptySet()))
        val staff = PayrollPenaltyAccess.of(Access(AccountType.COMPANY_ROLE, setOf(Permission.ATTENDANCE_APPROVAL_LIST.key)))
        val reviewer = PayrollPenaltyAccess.of(Access(AccountType.COMPANY_ROLE, setOf(Permission.PENALTY_LIST.key, Permission.PENALTY_REVIEW.key)))

        assertTrue(PayrollPenaltyTab.entries.all(owner::canView))
        assertTrue(owner.canRevokeTaskPenalties)
        assertEquals(listOf(PayrollPenaltyTab.APPROVALS), PayrollPenaltyTab.entries.filter(staff::canView))
        assertFalse(staff.canRevokeTaskPenalties)
        assertEquals(
            listOf(PayrollPenaltyTab.PENALTIES, PayrollPenaltyTab.SELFIE, PayrollPenaltyTab.TASKS),
            PayrollPenaltyTab.entries.filter(reviewer::canView),
        )
        assertTrue(reviewer.canRevokeTaskPenalties)
    }

    @Test
    fun `a count is not asked for without the list, and a failed one reads as zero`() = runBlocking {
        var asked = 0

        assertEquals(0, PayrollPenaltyRules.count(false) { asked++ })
        assertEquals(0, asked)
        assertEquals(7, PayrollPenaltyRules.count(true) { 7 })
        assertEquals(0, PayrollPenaltyRules.count(true) { null })
        assertEquals(0, PayrollPenaltyRules.count(true) { throw IOException("offline") })
    }
}
