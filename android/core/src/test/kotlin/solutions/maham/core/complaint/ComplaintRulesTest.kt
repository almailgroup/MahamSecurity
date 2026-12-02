package solutions.maham.core.complaint

import java.time.LocalDate
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Complaint
import solutions.maham.core.model.ComplaintParty
import solutions.maham.core.model.ComplaintReviewStatus
import solutions.maham.core.model.ComplaintStatus
import solutions.maham.core.model.Permission
import solutions.maham.core.network.ApiJson
import solutions.maham.core.session.Access

class ComplaintRulesTest {

    private fun viewer(type: AccountType, vararg permissions: Permission) =
        ComplaintViewer(Access(type, permissions.map { it.key }.toSet()))

    private fun complaint(
        review: ComplaintReviewStatus? = ComplaintReviewStatus.APPROVED,
        status: ComplaintStatus? = ComplaintStatus.IN_PROGRESS,
        canApprove: Boolean? = null,
        supervisorId: String? = null,
        roleId: String? = null,
    ) = Complaint(
        id = "c-1",
        reviewStatus = review,
        status = status,
        canApprove = canApprove,
        assignToSiteSupervisorId = supervisorId,
        assignToRoleId = roleId,
    )

    @Test
    fun `the model reads numbers and the names the Flutter model also reads`() {
        val read = ApiJson.decodeFromString(
            Complaint.serializer(),
            """{"_id":"c-1","status":"in_progress","reviewStatus":2,"priority":"3","canApprove":1,
               "assignToUserIds":[{"_id":"u-1"},"u-2"],"documents":[{"fileUrl":"document/a.pdf"},7],
               "history":[{"action":"COMPLAINT_CREATED","actionBy":{"name":"Omar"},"createdAt":"2026-12-01T08:00:00.000Z"}]}""",
        )
        assertEquals(ComplaintStatus.IN_PROGRESS, read.status)
        assertEquals(ComplaintReviewStatus.ESCALATED, read.reviewStatus)
        assertEquals(3, read.priority)
        assertEquals(true, read.canApprove)
        assertEquals(listOf("u-1", "u-2"), read.assignToUserIds)
        assertEquals(listOf("document/a.pdf"), read.documents.map { it.fileUrl })
        assertEquals("Omar", read.history.single().actionBy?.name)
        assertNull(Json { ignoreUnknownKeys = true }.decodeFromString(Complaint.serializer(), "{}").status)
    }

    @Test
    fun `the company replies only once the complaint is escalated without an assignee`() {
        val company = viewer(AccountType.COMPANY)
        assertFalse(company.canReply(complaint(review = ComplaintReviewStatus.PENDING_REVIEW)))
        assertFalse(company.canReply(complaint(review = ComplaintReviewStatus.APPROVED)))
        assertFalse(company.canReply(complaint(review = ComplaintReviewStatus.ESCALATED, roleId = "r-1")))
        assertTrue(company.canReply(complaint(review = ComplaintReviewStatus.ESCALATED)))
        assertFalse(company.canReply(complaint(review = ComplaintReviewStatus.ESCALATED, status = ComplaintStatus.RESOLVED)))
    }

    @Test
    fun `a role needs complaint_reply and a site supervisor must be the assignee`() {
        val approved = complaint()
        assertFalse(viewer(AccountType.COMPANY_ROLE, Permission.COMPLAINT_LIST).canReply(approved))
        assertTrue(viewer(AccountType.COMPANY_ROLE, Permission.COMPLAINT_REPLY).canReply(approved))
        assertFalse(viewer(AccountType.SITE_SUPERVISOR).canReply(approved))
        assertTrue(viewer(AccountType.SITE_SUPERVISOR).canReply(complaint(supervisorId = "ss-1")))
        assertFalse(viewer(AccountType.GUARD).canReply(approved))
    }

    @Test
    fun `approve follows the server's flag and the review state`() {
        val company = viewer(AccountType.COMPANY)
        assertTrue(company.canApprove(complaint(review = ComplaintReviewStatus.PENDING_REVIEW, canApprove = true)))
        assertFalse(company.canApprove(complaint(review = ComplaintReviewStatus.APPROVED, canApprove = true)))
        assertFalse(company.canApprove(complaint(review = ComplaintReviewStatus.PENDING_REVIEW, canApprove = false)))
        assertTrue(viewer(AccountType.COMPANY_ROLE).canApprove(complaint(canApprove = true)))
        assertFalse(viewer(AccountType.GUARD).canApprove(complaint(canApprove = true)))

        assertTrue(company.reassigns(complaint(review = ComplaintReviewStatus.ESCALATED)))
        assertFalse(company.reassigns(complaint(review = ComplaintReviewStatus.PENDING_REVIEW)))
        assertTrue(viewer(AccountType.COMPANY_ROLE).reassigns(complaint(review = ComplaintReviewStatus.PENDING_REVIEW)))
    }

    @Test
    fun `a guard's own list sends no type, the company's lists send theirs`() {
        val guard = ComplaintListSpec(viewer(AccountType.GUARD), complainType = null)
        val query = ComplaintListQuery.of(guard, " Noise ", ComplaintFilter(status = ComplaintStatus.PENDING))
        assertEquals(ComplaintListQuery(search = "noise", status = ComplaintStatus.PENDING), query)
        assertTrue(guard.canAdd)

        val managers = ComplaintListSpec(
            viewer(AccountType.COMPANY),
            ComplaintType.SITE_MANAGEMENT,
            creatorUserType = AccountType.SITE_MANAGEMENT.value,
        )
        assertTrue(managers.showsSiteFilter)
        assertFalse(managers.canAdd)
        assertEquals(
            ComplaintListQuery(siteId = "s-1", complainType = 2, creatorUserType = 6, fromDate = LocalDate.of(2026, 12, 1)),
            ComplaintListQuery.of(managers, "", ComplaintFilter(siteId = "s-1", fromDate = LocalDate.of(2026, 12, 1))),
        )

        // An employees' list of all sites sends no site.
        val employees = ComplaintListSpec(viewer(AccountType.COMPANY), ComplaintType.EMPLOYEE)
        assertEquals(ComplaintListQuery(complainType = 1), ComplaintListQuery.of(employees, "", ComplaintFilter(siteId = "s-1")))
        assertFalse(employees.showsSiteFilter)
    }

    @Test
    fun `a site supervisor writes their own complaints and handles the assigned ones`() {
        val supervisor = viewer(AccountType.SITE_SUPERVISOR)
        val own = ComplaintListSpec(supervisor, ComplaintType.SITE_SUPERVISOR, listScope = ComplaintListSpec.SCOPE_OWN)
        val assigned = ComplaintListSpec(supervisor, ComplaintType.EMPLOYEE, listScope = ComplaintListSpec.SCOPE_ASSIGNED)
        assertTrue(own.canAdd)
        assertFalse(assigned.canAdd)
        assertEquals(ComplaintListQuery(complainType = 3, listScope = "own"), ComplaintListQuery.of(own, "", ComplaintFilter()))
        assertEquals(ComplaintListQuery(complainType = 1, listScope = "assigned"), ComplaintListQuery.of(assigned, "", ComplaintFilter()))

        val waiting = complaint(review = ComplaintReviewStatus.PENDING_REVIEW)
        assertTrue(own.canManage(waiting))
        assertFalse(own.canManage(complaint()))
        assertFalse(assigned.canManage(waiting))
    }

    @Test
    fun `a list opened for one site keeps it`() {
        val spec = ComplaintListSpec(
            viewer(AccountType.COMPANY),
            ComplaintType.SITE_MANAGEMENT,
            creatorUserType = AccountType.SITE_MANAGEMENT.value,
            fixedSiteId = "s-9",
        )
        assertFalse(spec.showsSiteFilter)
        assertEquals("s-9", ComplaintListQuery.of(spec, "", ComplaintFilter(siteId = "s-1")).siteId)
    }

    @Test
    fun `the assignee label reads the server's words, then the assignment`() {
        assertEquals(ComplaintAssigneeLabel.Text("Ops (Role)"), ComplaintAssigneeLabel.of(Complaint(assignedTo = " Ops (Role) ")))
        assertEquals(
            ComplaintAssigneeLabel.AwaitingReview("Ops"),
            ComplaintAssigneeLabel.of(Complaint(reviewStatus = ComplaintReviewStatus.PENDING_REVIEW, assignToRoleData = ComplaintParty(roleName = "Ops"))),
        )
        assertEquals(
            ComplaintAssigneeLabel.Role("Ops", listOf("Sara")),
            ComplaintAssigneeLabel.of(
                Complaint(
                    reviewStatus = ComplaintReviewStatus.APPROVED,
                    assignToRoleData = ComplaintParty(roleName = "Ops"),
                    assignToUsersData = listOf(ComplaintParty(name = "Sara"), ComplaintParty(name = "")),
                ),
            ),
        )
        assertEquals(
            ComplaintAssigneeLabel.SiteSupervisor("Ali"),
            ComplaintAssigneeLabel.of(Complaint(reviewStatus = ComplaintReviewStatus.APPROVED, assignToSiteSupervisorData = ComplaintParty(name = "Ali"))),
        )
        assertEquals(
            ComplaintAssigneeLabel.SiteManagement("North"),
            ComplaintAssigneeLabel.of(Complaint(reviewStatus = ComplaintReviewStatus.ESCALATED, assignToSiteManagementData = ComplaintParty(name = "North"))),
        )
        assertEquals(ComplaintAssigneeLabel.CompanyManagement, ComplaintAssigneeLabel.of(Complaint(reviewStatus = ComplaintReviewStatus.ESCALATED)))
        assertEquals(ComplaintAssigneeLabel.Nobody, ComplaintAssigneeLabel.of(Complaint(reviewStatus = ComplaintReviewStatus.APPROVED)))
    }

    @Test
    fun `the history knows the seven titled steps and keeps the others`() {
        assertEquals(ComplaintHistoryAction.REPLY_ADDED, ComplaintHistoryAction.of(" reply_added "))
        assertTrue(ComplaintHistoryAction.AUTO_ESCALATED_TO_COMPANY.hasOwnTitle)
        assertFalse(ComplaintHistoryAction.APPROVED.hasOwnTitle)
        assertNull(ComplaintHistoryAction.of("SOMETHING"))
        assertEquals(ComplaintPriority.MEDIUM, ComplaintPriority.of(null))
        assertEquals(ComplaintPriority.URGENT, ComplaintPriority.of(4))
    }

    @Test
    fun `the filter keeps its days in order`() {
        val filter = ComplaintFilter(fromDate = LocalDate.of(2026, 12, 5)).withToDate(LocalDate.of(2026, 12, 1))
        assertNull(filter.fromDate)
        assertTrue(filter.isApplied)
        assertFalse(ComplaintFilter().isApplied)
    }

    @Test
    fun `the records keep the latest complaints and count changes`() {
        val records = ComplaintRecords()
        records.remember(Complaint(id = "c-1", subject = "old"))
        records.remember(Complaint(id = "c-1", subject = "new"))
        assertEquals("new", records.complaint("c-1")?.subject)
        records.markChanged()
        assertEquals(1, records.version.value)
    }
}
