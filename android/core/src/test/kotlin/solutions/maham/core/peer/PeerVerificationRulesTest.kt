package solutions.maham.core.peer

import java.time.LocalDate
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.PeerPerson
import solutions.maham.core.model.PeerVerification
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteOption
import solutions.maham.core.session.Access

class PeerVerificationRulesTest {

    private fun rights(type: AccountType, vararg permissions: Permission) =
        PeerVerificationRights.of(Access(type, permissions.map { it.key }.toSet()))

    private fun row(status: PeerVerificationStatus, assignedBy: AccountType) =
        PeerVerification(id = "pv-1", status = status.value, assignedBy = PeerPerson(id = "u-1", name = "Aisha", userType = assignedBy.value))

    @Test
    fun theCompanyAndSiteSupervisorsMayDoEverything_aRoleNeedsEachPermission() {
        listOf(AccountType.COMPANY, AccountType.SITE_SUPERVISOR).forEach { type ->
            val all = rights(type)
            assertTrue(all.canList && all.canAssign && all.canReassign && all.canClose && all.canViewPhoto)
        }
        val listOnly = rights(AccountType.COMPANY_ROLE, Permission.PEER_VERIFICATION_LIST)
        assertTrue(listOnly.canList)
        assertFalse(listOnly.canAssign || listOnly.canReassign || listOnly.canClose || listOnly.canViewPhoto)
        val reviewer = rights(
            AccountType.COMPANY_ROLE,
            Permission.PEER_VERIFICATION_ADD,
            Permission.PEER_VERIFICATION_UPDATE,
            Permission.PEER_VERIFICATION_CLOSE,
            Permission.PEER_VERIFICATION_VIEW,
        )
        assertFalse(reviewer.canList)
        assertTrue(reviewer.canAssign && reviewer.canReassign && reviewer.canClose && reviewer.canViewPhoto)
        val guard = rights(AccountType.GUARD)
        assertFalse(guard.canList || guard.canAssign)
        assertTrue(PeerVerificationRights.answersChecks(AccountType.GUARD))
        assertFalse(PeerVerificationRights.answersChecks(AccountType.SITE_SUPERVISOR))
    }

    @Test
    fun onlyTheCompanySideFiltersBySite() {
        assertTrue(rights(AccountType.COMPANY).filtersBySite)
        assertTrue(rights(AccountType.COMPANY_ROLE).filtersBySite)
        assertFalse(rights(AccountType.SITE_SUPERVISOR).filtersBySite)
    }

    @Test
    fun aCheckIsClosedFromTheSideThatAssignedIt_whilePendingOrFailed() {
        val company = rights(AccountType.COMPANY)
        val role = rights(AccountType.COMPANY_ROLE, Permission.PEER_VERIFICATION_CLOSE)
        val supervisor = rights(AccountType.SITE_SUPERVISOR)

        assertTrue(company.canClose(row(PeerVerificationStatus.PENDING, AccountType.COMPANY_ROLE)))
        assertTrue(role.canClose(row(PeerVerificationStatus.FAILED, AccountType.COMPANY)))
        assertFalse(company.canClose(row(PeerVerificationStatus.PENDING, AccountType.SITE_SUPERVISOR)))
        assertTrue(supervisor.canClose(row(PeerVerificationStatus.PENDING, AccountType.SITE_SUPERVISOR)))
        assertFalse(supervisor.canClose(row(PeerVerificationStatus.PENDING, AccountType.COMPANY)))
        assertFalse(company.canClose(row(PeerVerificationStatus.VERIFIED, AccountType.COMPANY)))
        assertFalse(company.canClose(row(PeerVerificationStatus.CLOSED, AccountType.COMPANY)))
        assertFalse(company.canClose(PeerVerification(id = "pv-1", status = 0)))
        assertTrue(PeerVerificationRights.sameSideMayClose(AccountType.SITE_MANAGEMENT.value, AccountType.SITE_MANAGEMENT.value))
        assertFalse(PeerVerificationRights.sameSideMayClose(null, AccountType.COMPANY.value))
    }

    @Test
    fun assignAgainIsOfferedForAFailedCheckOnly() {
        val company = rights(AccountType.COMPANY)

        assertTrue(company.canReassign(row(PeerVerificationStatus.FAILED, AccountType.COMPANY)))
        assertFalse(company.canReassign(row(PeerVerificationStatus.PENDING, AccountType.COMPANY)))
        assertFalse(rights(AccountType.COMPANY_ROLE).canReassign(row(PeerVerificationStatus.FAILED, AccountType.COMPANY)))
    }

    @Test
    fun statesAndReasons_readTheServersNumbers() {
        assertEquals(PeerVerificationStatus.VERIFIED, PeerVerification(status = 1).state)
        assertEquals(PeerVerificationStatus.PENDING, PeerVerification(status = 9).state)
        assertEquals(PeerVerificationStatus.PENDING, PeerVerification().state)
        assertEquals(PeerFailureReason.OUTSIDE_SITE, PeerVerification(failureReason = 2).reason)
        assertNull(PeerVerification(failureReason = 7).reason)
    }

    @Test
    fun theColleagues_areTheOneWhoAnswered_elseEverybodyAsked() {
        val asked = listOf(PeerPerson(id = "c-1", name = "Bilal"), PeerPerson(), PeerPerson(id = "c-2", name = " Sara "))

        assertEquals("Bilal, Sara", PeerVerification(assignedColleagues = asked).colleagueNames)
        assertEquals("Omar", PeerVerification(assignedColleagues = asked, colleague = PeerPerson(id = "c-3", name = "Omar")).colleagueNames)
        assertEquals("", PeerVerification().colleagueNames)
    }

    @Test
    fun theAssignForm_checksTheDeadline_theEmployee_thenTheColleagues() {
        assertEquals(30, PeerAssignRules.deadlineMinutes("30"))
        assertNull(PeerAssignRules.deadlineMinutes("4"))
        assertNull(PeerAssignRules.deadlineMinutes("241"))
        assertNull(PeerAssignRules.deadlineMinutes("ten"))

        assertEquals(PeerAssignProblem.DEADLINE_RANGE, PeerAssignRules.problem(false, null, null, "300", 0))
        assertEquals(PeerAssignProblem.NO_EMPLOYEE, PeerAssignRules.problem(false, "site-1", null, "30", 2))
        assertEquals(PeerAssignProblem.NO_COLLEAGUES, PeerAssignRules.problem(false, "site-1", "g-1", "30", 0))
        assertNull(PeerAssignRules.problem(false, "site-1", "g-1", " 240 ", 1))
        // Assigning again needs neither the site nor the employee.
        assertNull(PeerAssignRules.problem(true, null, null, "5", 1))
    }

    @Test
    fun theAnswer_sendsTheLongitudeFirst_andLeavesOutAnEmptyNote() {
        val body = PeerSubmitBody.of("pv-1", photoKey = "peer-verification/pv-1/1.jpg", note = "  ", position = DevicePosition(29.37, 47.98))

        assertEquals(listOf(47.98, 29.37), body.coordinates)
        assertNull(body.note)
        assertEquals("peer-verification/pv-1/1.jpg", body.photo)
        assertNull(PeerSubmitBody.of("pv-1", photoKey = null, note = " At the gate ", position = DevicePosition(1.0, 2.0)).photo)
        assertEquals("peer-verification/pv-1", peerVerificationPhotoFolder("pv-1"))
    }

    @Test
    fun theFilter_isAppliedByAnyOfItsParts() {
        assertFalse(PeerVerificationFilter().isApplied)
        assertTrue(PeerVerificationFilter(status = PeerVerificationStatus.PENDING).isApplied)
        assertTrue(PeerVerificationFilter(site = SiteOption(id = "s-1")).isApplied)
        assertFalse(PeerVerificationFilter(site = SiteOption(id = "")).isApplied)
        assertTrue(PeerVerificationFilter(toDate = LocalDate.of(2026, 12, 1)).isApplied)
    }

    @Test
    fun theRecords_keepTheRowsAndCountChanges_untilTheSessionEnds() = runBlocking {
        val records = PeerVerificationRecords()
        records.remember(PeerVerification(id = "pv-1", status = 0))
        records.remember(PeerVerification(id = "pv-1", status = 2))

        assertEquals(2, records.row("pv-1")?.status)
        records.markChanged()
        assertEquals(1, records.version.value)
        records.onSessionEnded()
        assertNull(records.row("pv-1"))
    }
}
