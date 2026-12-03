package solutions.maham.core.support

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SupportAssignee
import solutions.maham.core.model.SupportTicket
import solutions.maham.core.model.SupportTicketReviewStatus
import solutions.maham.core.model.SupportTicketStatus
import solutions.maham.core.session.Access

class SupportTicketRulesTest {

    private fun viewer(type: AccountType, vararg permissions: Permission, id: String = "me", roleId: String? = null) =
        SupportViewer(Access(type, permissions.mapTo(mutableSetOf()) { it.key }), id, roleId)

    private val company = viewer(AccountType.COMPANY)
    private val bareRole = viewer(AccountType.COMPANY_ROLE, roleId = "r-1")
    private val guard = viewer(AccountType.GUARD)
    private val supervisor = viewer(AccountType.SITE_SUPERVISOR)

    private fun guardTicket(review: SupportTicketReviewStatus?, status: SupportTicketStatus = SupportTicketStatus.PENDING) = SupportTicket(
        ticketId = "t-1",
        userType = AccountType.GUARD.value,
        status = status.value,
        reviewStatus = review?.value,
    )

    @Test
    fun `a ticket waiting for approval opens for its writer and for nobody below the company`() {
        assertTrue(guard.canShowChat(SupportTicketReviewStatus.PENDING_REVIEW.value, AccountType.GUARD.value))
        assertTrue(supervisor.canShowChat(SupportTicketReviewStatus.PENDING_REVIEW.value, AccountType.GUARD.value))
        assertFalse(company.canShowChat(SupportTicketReviewStatus.PENDING_REVIEW.value, AccountType.GUARD.value))
        assertTrue(company.canShowChat(SupportTicketReviewStatus.APPROVED.value, AccountType.GUARD.value))
        assertTrue("the company's own tickets", company.canShowChat(SupportTicketReviewStatus.PENDING_REVIEW.value, AccountType.COMPANY_ROLE.value))
        assertTrue("no review status", company.canShowChat(null, AccountType.GUARD.value))
    }

    @Test
    fun `a company role sees conversations only with the view permission`() {
        val ticket = guardTicket(SupportTicketReviewStatus.APPROVED)

        assertFalse(bareRole.canOpenChat(ticket))
        assertTrue(viewer(AccountType.COMPANY_ROLE, Permission.SUPERVISOR_SUPPORT_TICKET_VIEW_CHAT).canOpenChat(ticket))
        assertTrue(company.canOpenChat(ticket))
    }

    @Test
    fun `a ticket is assigned to its users, its site accounts or its role`() {
        assertTrue(bareRole.isAssigned(SupportTicket(assignToUserIds = listOf("x", "me"))))
        assertTrue(supervisor.isAssigned(SupportTicket(assignToSiteSupervisorId = "me")))
        assertTrue(bareRole.isAssigned(SupportTicket(assignType = AccountType.COMPANY_ROLE.value, assignToRoleId = "r-1")))
        assertFalse(
            "a role is not assigned when the ticket names its users",
            bareRole.isAssigned(SupportTicket(assignToUserIds = listOf("x"), assignToRoleId = "r-1")),
        )
        assertFalse("another kind of assignee", bareRole.isAssigned(SupportTicket(assignType = AccountType.SITE_SUPERVISOR.value, assignToRoleId = "r-1")))
        assertFalse(SupportViewer(Access(AccountType.COMPANY_ROLE, emptySet()), null, "r-1").isAssigned(SupportTicket(assignToRoleId = "r-1")))
    }

    @Test
    fun `the company writes in a ticket until it is approved or handled after an escalation`() {
        assertTrue(company.canSend(SupportTicket(ticketId = "t", userType = AccountType.COMPANY.value, status = 1)))
        assertFalse(company.canSend(guardTicket(SupportTicketReviewStatus.APPROVED)))
        assertTrue(company.canSend(guardTicket(SupportTicketReviewStatus.ESCALATED)))
        assertFalse(company.canSend(guardTicket(SupportTicketReviewStatus.ESCALATED).copy(assignToRoleId = "r-9")))
        assertFalse("closed", guard.canSend(guardTicket(SupportTicketReviewStatus.APPROVED, SupportTicketStatus.CLOSED)))
        assertTrue(guard.canSend(guardTicket(SupportTicketReviewStatus.PENDING_REVIEW)))
    }

    @Test
    fun `a company role writes to an employee only with the send permission, unless the ticket is assigned to it`() {
        val ticket = guardTicket(SupportTicketReviewStatus.APPROVED)

        assertFalse(bareRole.canSend(ticket))
        assertTrue(viewer(AccountType.COMPANY_ROLE, Permission.SUPERVISOR_SUPPORT_TICKET_SEND_MESSAGE).canSend(ticket))
        assertTrue(bareRole.canSend(ticket.copy(assignToUserIds = listOf("me"))))
    }

    @Test
    fun `closing belongs to the company while it handles the ticket, a permitted role and the assigned site accounts`() {
        val approved = guardTicket(SupportTicketReviewStatus.APPROVED)

        assertFalse(company.canClose(approved))
        assertTrue(company.canClose(guardTicket(SupportTicketReviewStatus.PENDING_REVIEW)))
        assertFalse(bareRole.canClose(approved))
        assertTrue(viewer(AccountType.COMPANY_ROLE, Permission.SUPERVISOR_SUPPORT_TICKET_CLOSE).canClose(approved))
        assertTrue(supervisor.canClose(approved.copy(assignToSiteSupervisorId = "me")))
        assertFalse(supervisor.canClose(approved))
        assertFalse(guard.canClose(approved))
        assertFalse(company.canClose(guardTicket(null, SupportTicketStatus.CLOSED)))
    }

    @Test
    fun `the approve button follows the server, for the company and a role that may view chats`() {
        val ticket = SupportTicket(canApprove = true)

        assertTrue(company.canApprove(ticket))
        assertFalse(company.canApprove(ticket.copy(canApprove = null)))
        assertFalse(bareRole.canApprove(ticket))
        assertTrue(viewer(AccountType.COMPANY_ROLE, Permission.SUPERVISOR_SUPPORT_TICKET_VIEW_CHAT).canApprove(ticket))
        assertFalse(supervisor.canApprove(ticket))
    }

    @Test
    fun `only the company, its roles and site supervisors export, and the managing accounts see the history`() {
        assertTrue(company.canExport)
        assertTrue(bareRole.canExport)
        assertTrue(supervisor.canExport)
        assertFalse(guard.canExport)
        assertTrue(supervisor.seesHistory)
        assertFalse(guard.seesHistory)
        assertFalse(guard.seesTicketDetails)
    }

    @Test
    fun `the company sees every reply to an employee's ticket on its side, the writer stays opposite`() {
        val employee = AccountType.GUARD.value

        assertFalse(company.isOnViewerSide(employee, employee))
        assertTrue(company.isOnViewerSide(AccountType.SITE_SUPERVISOR.value, employee))
        assertTrue(guard.isOnViewerSide(employee, employee))
        assertFalse(guard.isOnViewerSide(AccountType.COMPANY.value, employee))
        assertTrue(
            "the company and its roles are one side of their own ticket",
            bareRole.isOnViewerSide(AccountType.COMPANY.value, AccountType.COMPANY_ROLE.value),
        )
        assertFalse(bareRole.isOnViewerSide(AccountType.ADMIN.value, AccountType.COMPANY_ROLE.value))
    }

    @Test
    fun `a card names who handles the ticket`() {
        assertEquals(SupportAssigneeLabel.PendingApproval, SupportAssigneeLabel.of(SupportTicket(reviewStatus = 0)))
        assertEquals(
            SupportAssigneeLabel.Name("Operations"),
            SupportAssigneeLabel.of(SupportTicket(assignToRoleData = SupportAssignee(roleName = " Operations "))),
        )
        assertEquals(
            SupportAssigneeLabel.Name("Sara"),
            SupportAssigneeLabel.of(SupportTicket(reviewStatus = 1, assignedTo = "Sara", assignToRoleData = SupportAssignee(roleName = "Operations"))),
        )
        assertEquals(
            SupportAssigneeLabel.SiteSupervisor("Ali"),
            SupportAssigneeLabel.of(SupportTicket(reviewStatus = 2, assignToSiteSupervisorData = SupportAssignee(name = "Ali"))),
        )
        assertEquals(
            SupportAssigneeLabel.SiteManagement("North"),
            SupportAssigneeLabel.of(SupportTicket(reviewStatus = 1, assignToSiteManagementData = SupportAssignee(name = "North"))),
        )
        assertEquals(SupportAssigneeLabel.Nobody, SupportAssigneeLabel.of(SupportTicket(reviewStatus = 1)))
    }

    @Test
    fun `a list asks for its writers' account types and scope`() {
        assertEquals("3,4", SupportListArgs(adminTickets = true).userTypeQuery)
        assertEquals("3,4", SupportListArgs(filterUserType = AccountType.COMPANY_ROLE.value).userTypeQuery)
        assertEquals("5", SupportListArgs(filterUserType = AccountType.GUARD.value).userTypeQuery)
        assertNull(SupportListArgs().userTypeQuery)
        assertTrue(SupportListArgs(filterUserType = AccountType.SITE_SUPERVISOR.value).isManagedCompanyList)
        assertFalse(SupportListArgs(filterUserType = AccountType.GUARD.value, adminTickets = true).isManagedCompanyList)
    }

    @Test
    fun `a list's title, filter and create button depend on who looks`() {
        val employees = SupportListArgs(filterUserType = AccountType.GUARD.value)
        val own = SupportListArgs(listScope = SupportListArgs.SCOPE_OWN)

        assertEquals(SupportListTitle.EMPLOYEE_TICKETS, SupportListSpec(company, employees).title)
        assertEquals(SupportListTitle.ADMIN, SupportListSpec(company, SupportListArgs(adminTickets = true)).title)
        assertEquals(SupportListTitle.SITE_SUPERVISOR, SupportListSpec(supervisor, own).title)
        assertEquals(SupportListTitle.SUPPORT_TICKET, SupportListSpec(guard, SupportListArgs()).title)

        assertTrue(SupportListSpec(company, employees).showsReviewStatus)
        assertFalse(SupportListSpec(bareRole, employees).showsReviewStatus)
        assertTrue(SupportListSpec(bareRole, employees).accessDenied)
        assertFalse(SupportListSpec(viewer(AccountType.COMPANY_ROLE, Permission.SUPERVISOR_SUPPORT_TICKET_LIST), employees).accessDenied)

        assertTrue(SupportListSpec(company, SupportListArgs(adminTickets = true)).canCreate)
        assertFalse(SupportListSpec(company, employees).canCreate)
        assertTrue(SupportListSpec(supervisor, own).canCreate)
        assertFalse(SupportListSpec(supervisor, SupportListArgs(AccountType.GUARD.value, SupportListArgs.SCOPE_ASSIGNED)).canCreate)
        assertTrue(SupportListSpec(guard, SupportListArgs()).canCreate)
    }

    @Test
    fun `the support menu lists the platform and the managed tickets with their pending counts`() {
        val counts = DashboardSummary(
            pendingAdminSupportTickets = 1,
            pendingEmployeeSupportTickets = 2,
            pendingSiteSupportTickets = 3,
            pendingSiteSupervisorSupportTickets = 4,
        )

        val companyLines = SupportMenuLine.of(company, counts)
        assertEquals(
            listOf(SupportMenuLine.Kind.ADMIN, SupportMenuLine.Kind.EMPLOYEE, SupportMenuLine.Kind.SITE_MANAGEMENT, SupportMenuLine.Kind.SITE_SUPERVISOR),
            companyLines.map { it.kind },
        )
        assertEquals(listOf(1, 2, 3, 4), companyLines.map { it.badge })
        assertEquals(listOf(SupportMenuLine.Kind.ADMIN), SupportMenuLine.of(bareRole, counts).map { it.kind })

        val supervisorLines = SupportMenuLine.of(supervisor, counts)
        assertEquals(listOf(SupportListArgs.SCOPE_OWN, SupportListArgs.SCOPE_ASSIGNED), supervisorLines.map { it.args.listScope })
        assertEquals(listOf(0, 2), supervisorLines.map { it.badge })
        assertTrue(SupportMenuLine.of(guard, counts).isEmpty())
    }

    @Test
    fun `history steps are read whatever their case`() {
        assertEquals(SupportHistoryAction.ESCALATED, SupportHistoryAction.of(" escalated "))
        assertNull(SupportHistoryAction.of("MOVED"))
        assertNull(SupportHistoryAction.of(null))
    }

    @OptIn(ExperimentalCoroutinesApi::class)
    @Test
    fun `a new status reaches the lists and the remembered ticket, and sign-out forgets the tickets`() = runTest(UnconfinedTestDispatcher()) {
        val updates = SupportTicketUpdates()
        val heard = mutableListOf<SupportStatusChange>()
        backgroundScope.launch { updates.statusChanges.collect { heard += it } }
        updates.remember(SupportTicket(ticketId = "t-1", status = 1))

        updates.reportStatus("t-1", SupportTicketStatus.CLOSED.value)
        updates.reportStatus("t-1", 7)
        updates.reportStatus("", 0)
        updates.markChanged()

        assertEquals(listOf(SupportStatusChange("t-1", 0)), heard)
        assertEquals(0, updates.ticket("t-1")?.status)
        assertEquals(1, updates.version.value)

        updates.onSessionEnded()
        assertNull(updates.ticket("t-1"))
    }
}
