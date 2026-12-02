package solutions.maham.core.leave

import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Leave
import solutions.maham.core.model.LeaveDay
import solutions.maham.core.model.LeavePerson
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access

private val KUWAIT: ZoneId = ZoneId.of("Asia/Kuwait")
private val TODAY: LocalDate = LocalDate.of(2026, 12, 2)

/** A leave of the given days (stored as midnight in Kuwait), with its steps. */
internal fun leaveOn(
    vararg days: LocalDate,
    status: LeaveStatus = LeaveStatus.PENDING,
    site: LeaveStepStatus? = LeaveStepStatus.PENDING,
    company: LeaveStepStatus? = LeaveStepStatus.PENDING,
    subject: String = "g-1",
    subjectType: Int? = 5,
) = Leave(
    id = "l-1",
    userId = LeavePerson(id = subject, name = "Omar", userType = subjectType),
    status = status.value,
    siteStatus = site?.value,
    companyStatus = company?.value,
    leaveDate = days.map { LeaveDay(Instant.parse("${it.minusDays(1)}T21:00:00Z"), LeaveDuration.FULL_DAY.value) },
)

private fun viewer(type: AccountType, vararg keys: Permission, id: String = "me") =
    LeaveViewer(type, id, Access(type, keys.map { it.key }.toSet()))

class LeaveRulesTest {

    @Test
    fun `an escalated site step stays escalated, and an older record reads its steps from the overall state`() {
        val escalated = leaveOn(TODAY, site = LeaveStepStatus.ESCALATED)
        val older = leaveOn(TODAY, status = LeaveStatus.APPROVED, site = null, company = null)
        val cancelledOlder = leaveOn(TODAY, status = LeaveStatus.CANCELLED, site = null, company = null)

        assertEquals(LeaveStepStatus.ESCALATED, escalated.siteStep)
        assertEquals(LeaveStepStatus.APPROVED, older.siteStep)
        assertEquals(LeaveStepStatus.APPROVED, older.companyStep)
        assertNull(cancelledOlder.companyStep)
        assertEquals(LeaveStatus.PENDING, Leave().overallStatus)
    }

    @Test
    fun `the days are read on the company's clock`() {
        val leave = leaveOn(LocalDate.of(2026, 12, 10), LocalDate.of(2026, 12, 8))

        assertEquals(LocalDate.of(2026, 12, 8), leave.firstDay(KUWAIT))
        assertEquals(LocalDate.of(2026, 12, 10), leave.lastDay(KUWAIT))
        assertEquals(LocalDate.of(2026, 12, 7), leave.firstDay(ZoneId.of("UTC")))
    }

    @Test
    fun `a leave is locked once released, changed by policy, cancelled or rejected`() {
        val open = leaveOn(TODAY)
        assertFalse(open.isLocked)
        assertTrue(open.copy(isSalaryReleased = true).isLocked)
        assertTrue(open.copy(isPolicyChanged = true).isLocked)
        assertTrue(open.copy(isCancelled = true).isLocked)
        assertTrue(leaveOn(TODAY, status = LeaveStatus.REJECTED).isLocked)
    }

    @Test
    fun `the company decides while its step is pending, a site supervisor while both are`() {
        val company = viewer(AccountType.COMPANY)
        val supervisor = viewer(AccountType.SITE_SUPERVISOR)
        val waitingForSite = leaveOn(TODAY)
        val siteApproved = leaveOn(TODAY, site = LeaveStepStatus.APPROVED)

        assertTrue(company.canDecide(waitingForSite))
        assertTrue(company.canDecide(siteApproved))
        assertTrue(supervisor.canDecide(waitingForSite))
        assertFalse(supervisor.canDecide(siteApproved))
        assertFalse(viewer(AccountType.GUARD).canDecide(waitingForSite))
        assertFalse(company.canDecide(leaveOn(TODAY, company = LeaveStepStatus.APPROVED)))
        assertFalse(company.canDecide(waitingForSite.copy(isSalaryReleased = true)))
    }

    @Test
    fun `a company role needs leave_status_update to decide, and nobody decides their own leave`() {
        assertFalse(viewer(AccountType.COMPANY_ROLE, Permission.LEAVE_LIST).canDecide(leaveOn(TODAY)))
        assertTrue(viewer(AccountType.COMPANY_ROLE, Permission.LEAVE_STATUS_UPDATE).canDecide(leaveOn(TODAY)))
        assertFalse(viewer(AccountType.SITE_SUPERVISOR, id = "g-1").canDecide(leaveOn(TODAY)))
    }

    @Test
    fun `the company cancels an approved leave whose days are from the first of last month on`() {
        val company = viewer(AccountType.COMPANY)
        val approved = leaveOn(LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 2), status = LeaveStatus.APPROVED, company = LeaveStepStatus.APPROVED)
        val tooOld = leaveOn(LocalDate.of(2026, 10, 31), LocalDate.of(2026, 11, 2), status = LeaveStatus.APPROVED, company = LeaveStepStatus.APPROVED)

        assertTrue(approved.isWithinCancellationWindow(TODAY, KUWAIT))
        assertTrue(company.canCancelForCompany(approved, TODAY, KUWAIT))
        assertFalse(company.canCancelForCompany(tooOld, TODAY, KUWAIT))
        assertFalse(company.canCancelForCompany(leaveOn(TODAY), TODAY, KUWAIT))
        assertFalse(company.canCancelForCompany(approved.copy(isPolicyChanged = true), TODAY, KUWAIT))
        // A role needs both keys; a site supervisor never cancels for the company.
        assertFalse(viewer(AccountType.COMPANY_ROLE, Permission.LEAVE_LIST).canCancelForCompany(approved, TODAY, KUWAIT))
        assertTrue(viewer(AccountType.COMPANY_ROLE, Permission.LEAVE_LIST, Permission.LEAVE_UPDATE).canCancelForCompany(approved, TODAY, KUWAIT))
        assertFalse(viewer(AccountType.SITE_SUPERVISOR).canCancelForCompany(approved, TODAY, KUWAIT))
        assertFalse(Leave(companyStatus = 2).isWithinCancellationWindow(TODAY, KUWAIT))
    }

    @Test
    fun `the list's edit needs a pending or approved company step and, for a role, leave_update`() {
        val approved = leaveOn(TODAY, status = LeaveStatus.APPROVED, company = LeaveStepStatus.APPROVED)

        assertTrue(viewer(AccountType.COMPANY).canEditInList(approved))
        assertTrue(viewer(AccountType.SITE_SUPERVISOR).canEditInList(leaveOn(TODAY)))
        assertFalse(viewer(AccountType.COMPANY_ROLE, Permission.LEAVE_LIST).canEditInList(approved))
        assertTrue(viewer(AccountType.COMPANY_ROLE, Permission.LEAVE_UPDATE).canEditInList(approved))
        assertFalse(viewer(AccountType.COMPANY).canEditInList(leaveOn(TODAY, company = LeaveStepStatus.REJECTED)))
        assertFalse(viewer(AccountType.COMPANY).canEditInList(approved.copy(isSalaryReleased = true)))
    }

    @Test
    fun `one's own leave is cancelled and changed only before it starts`() {
        val tomorrow = leaveOn(TODAY.plusDays(1))
        val today = leaveOn(TODAY)

        assertTrue(tomorrow.canCancelOwn(TODAY, KUWAIT))
        assertFalse(today.canCancelOwn(TODAY, KUWAIT))
        assertFalse(leaveOn(TODAY.plusDays(1), status = LeaveStatus.REJECTED).canCancelOwn(TODAY, KUWAIT))
        assertTrue(tomorrow.canGuardEdit(TODAY, KUWAIT))
        assertFalse(leaveOn(TODAY.plusDays(1), site = LeaveStepStatus.APPROVED).canGuardEdit(TODAY, KUWAIT))
        // A supervisor's own leave starts with the site step approved.
        assertTrue(leaveOn(TODAY.plusDays(1), site = LeaveStepStatus.APPROVED).canSupervisorEditOwn(TODAY, KUWAIT))
        assertFalse(today.canSupervisorEditOwn(TODAY, KUWAIT))
    }

    @Test
    fun `the details offer a guard their own actions and the company its own`() {
        val future = leaveOn(TODAY.plusDays(3))
        val guard = LeaveDetailsRights.of(future, viewer(AccountType.GUARD, id = "g-1"), TODAY, KUWAIT)
        val company = LeaveDetailsRights.of(future, viewer(AccountType.COMPANY), TODAY, KUWAIT)

        assertEquals(LeaveDetailsRights(canEdit = true, canCancelOwn = true, canCancelForCompany = false, canDecide = false), guard)
        assertEquals(LeaveDetailsRights(canEdit = true, canCancelOwn = false, canCancelForCompany = false, canDecide = true), company)
        // A role without leave_update sees no edit, which the server would refuse.
        assertFalse(LeaveDetailsRights.of(future, viewer(AccountType.COMPANY_ROLE, Permission.LEAVE_ADD), TODAY, KUWAIT).canEdit)
    }

    @Test
    fun `a site supervisor's own leave follows the employee's rules`() {
        val own = leaveOn(TODAY.plusDays(3), site = LeaveStepStatus.APPROVED, subject = "ss-1", subjectType = 8)
        val rights = LeaveDetailsRights.of(own, viewer(AccountType.SITE_SUPERVISOR, id = "ss-1"), TODAY, KUWAIT)

        assertEquals(LeaveDetailsRights(canEdit = true, canCancelOwn = true, canCancelForCompany = false, canDecide = false), rights)
        assertTrue(own.isSiteSupervisorLeave())
        assertTrue(leaveOn(TODAY, subjectType = null).isSiteSupervisorLeave(LeaveWorkforce.SITE_SUPERVISORS))
    }

    @Test
    fun `a card offers what the viewer may do`() {
        val approvedNow = leaveOn(TODAY, status = LeaveStatus.APPROVED, site = LeaveStepStatus.APPROVED, company = LeaveStepStatus.APPROVED)
        val rights = LeaveCardRights.of(approvedNow, viewer(AccountType.COMPANY), TODAY, KUWAIT)

        assertEquals(LeaveCardRights(canEdit = true, canCancel = true, canDecide = false), rights)
        assertFalse(LeaveCardRights.of(approvedNow.copy(isCancelled = true), viewer(AccountType.COMPANY), TODAY, KUWAIT).hasActions)
    }

    @Test
    fun `an answer changes the site's step for a supervisor and the whole leave for the company`() {
        val leave = leaveOn(TODAY)

        val bySite = leave.afterDecision(LeaveDecision.REJECT, bySite = true, reason = "Busy")
        assertEquals(LeaveStepStatus.REJECTED.value, bySite.siteStatus)
        assertEquals(LeaveStatus.PENDING.value, bySite.status)
        assertEquals("Busy", bySite.siteRejectionReason)

        val byCompany = leave.afterDecision(LeaveDecision.APPROVE, bySite = false)
        assertEquals(LeaveStatus.APPROVED.value, byCompany.status)
        assertEquals(LeaveStepStatus.APPROVED.value, byCompany.companyStatus)

        val cancelled = leave.afterCancel()
        assertTrue(cancelled.isCancelledLeave)
        assertEquals(LeaveStepStatus.REJECTED, cancelled.siteStep)
        assertEquals(LeaveStepStatus.REJECTED, cancelled.companyStep)
    }
}
