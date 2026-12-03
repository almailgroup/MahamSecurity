package solutions.maham.core.support

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.model.ComplaintAssigneeOption
import solutions.maham.core.model.RoleMember
import solutions.maham.core.model.SupportAssignee
import solutions.maham.core.model.SupportTicket
import solutions.maham.core.network.ApiJson
import solutions.maham.core.task.LocalFile
import solutions.maham.core.task.TaskTextError

class SupportTicketFormTest {

    private val roles = listOf(AssignableRole(id = "r-1", roleName = "Operations"), AssignableRole(id = "r-2", roleName = "HR", hasSupportPermission = false))

    private fun file(name: String) = LocalFile("/cache/$name", name, "application/octet-stream", 10)

    @Test
    fun `a guard and a site supervisor choose the role their ticket goes to`() {
        assertTrue(SupportTicketDraft.forAccount(AccountType.GUARD).needsRole)
        assertTrue(SupportTicketDraft.forAccount(AccountType.SITE_SUPERVISOR).needsRole)
        assertFalse(SupportTicketDraft.forAccount(AccountType.COMPANY).needsRole)
        assertFalse(SupportTicketDraft.forAccount(AccountType.COMPANY_ROLE).needsRole)
    }

    @Test
    fun `the subject takes 5 to 100 characters and the message 10 to the server's 500, both with a letter`() {
        val draft = SupportTicketDraft(needsRole = false, titleTouched = true, messageTouched = true)

        assertEquals(TaskTextError.REQUIRED, draft.titleError)
        assertEquals(TaskTextError.TOO_SHORT, draft.copy(title = " Gate ").titleError)
        assertEquals(TaskTextError.NO_LETTER, draft.copy(title = "12345").titleError)
        assertEquals(TaskTextError.TOO_LONG, draft.copy(title = "a".repeat(101)).titleError)
        assertEquals(TaskTextError.TOO_SHORT, draft.copy(message = "Too short").messageError)
        assertEquals(TaskTextError.TOO_LONG, draft.copy(message = "a".repeat(501)).messageError)
        assertNull(draft.copy(message = "a".repeat(500)).messageError)
        assertNull("untouched fields show no error", SupportTicketDraft(needsRole = false).titleError)
        assertEquals(500, SUPPORT_MESSAGE_LIMIT)
    }

    @Test
    fun `the form is ready once both texts are right and, where needed, a known role is chosen`() {
        val filled = SupportTicketDraft(needsRole = true, title = "Broken gate", message = "The north gate does not close.")

        assertFalse(filled.isValid(roles))
        assertFalse(filled.copy(roleName = "Unknown").isValid(roles))
        assertTrue(filled.copy(roleName = "Operations").isValid(roles))
        assertTrue(filled.copy(needsRole = false).isValid(emptyList()))
    }

    @Test
    fun `a new ticket sends the trimmed texts, the stored files and the role`() {
        val draft = SupportTicketDraft(needsRole = true, title = " Broken gate ", message = " The north gate does not close. ", roleName = "Operations")

        val body = draft.request(draft.roleIdIn(roles), listOf("support/a.jpg"))

        assertEquals(
            ApiJson.parseToJsonElement(
                """{"subject":"Broken gate","msgType":2,"message":"The north gate does not close.","mediaMessage":["support/a.jpg"],"assignToRoleId":"r-1"}""",
            ),
            ApiJson.encodeToJsonElement(CreateSupportTicketBody.serializer(), body),
        )
        assertNull("the company names no role", draft.copy(needsRole = false).request("r-1", emptyList()).assignToRoleId)
    }

    @Test
    fun `a message's type follows its files`() {
        assertEquals(SupportMessageType.TEXT, SupportMessageType.of(emptyList()))
        assertEquals(SupportMessageType.IMAGE, SupportMessageType.of(listOf(file("a.JPG"), file("b.webp"))))
        assertEquals(SupportMessageType.VIDEO, SupportMessageType.of(listOf(file("a.mov"))))
        assertEquals(SupportMessageType.PDF, SupportMessageType.of(listOf(file("a.jpg"), file("b.mp4"))))
        assertEquals(SupportMessageType.PDF, SupportMessageType.of(listOf(file("a.pdf"))))
    }

    @Test
    fun `a ticket takes five files and a message six, of the server's kinds`() {
        assertEquals(5, SUPPORT_TICKET_FILE_RULES.maxCount)
        assertEquals(6, SUPPORT_MESSAGE_FILE_RULES.maxCount)
        assertEquals(30, SUPPORT_TICKET_FILE_RULES.maxSizeMb)
        assertEquals(setOf("pdf", "jpeg", "jpg", "png", "webp", "mp4", "mov", "mkv"), SUPPORT_MESSAGE_FILE_RULES.extensions)
    }

    @Test
    fun `an employee's ticket goes to a role, a site supervisor or a site management`() {
        val employee = SupportAssignmentDraft(ticketId = "t-1", writerType = AccountType.GUARD.value, escalated = false)
        val supervisorTicket = employee.copy(writerType = AccountType.SITE_SUPERVISOR.value)
        val companyTicket = employee.copy(writerType = AccountType.COMPANY.value)

        assertEquals(listOf(SupportAssignType.ROLE, SupportAssignType.SITE_SUPERVISOR, SupportAssignType.SITE_MANAGEMENT), employee.kinds)
        assertEquals(listOf(SupportAssignType.ROLE, SupportAssignType.SITE_MANAGEMENT), supervisorTicket.kinds)
        assertTrue(employee.showsKind)
        assertFalse(companyTicket.showsKind)
    }

    @Test
    fun `a role without the support permission, or without members, cannot take the ticket`() {
        val draft = SupportAssignmentDraft(ticketId = "t-1", writerType = AccountType.GUARD.value, escalated = false)

        val unpermitted = draft.withRole(roles[1])
        assertTrue(unpermitted.roleLacksPermission)
        assertFalse(unpermitted.membersLoading)
        assertFalse(unpermitted.canSubmit)

        val loading = draft.withRole(roles[0])
        assertTrue(loading.membersLoading)
        assertTrue(loading.canSubmit)
        assertFalse(loading.copy(membersLoading = false).canSubmit)
        assertTrue(loading.copy(membersLoading = false, members = listOf(RoleMember(id = "u-1"))).canSubmit)
    }

    @Test
    fun `what is missing is said for the chosen kind`() {
        val draft = SupportAssignmentDraft(ticketId = "t-1", writerType = AccountType.GUARD.value, escalated = false)

        assertEquals(SupportAssignmentError.ROLE_MISSING, draft.missing())
        assertNull(draft.withRole(roles[0]).missing())
        val supervisorKind = draft.withKind(SupportAssignType.SITE_SUPERVISOR)
        assertTrue(supervisorKind.sitesLoading)
        assertEquals(SupportAssignmentError.SITE_SUPERVISOR_MISSING, supervisorKind.missing())
        val withOne = supervisorKind.withDefaultSites(emptyList(), listOf(ComplaintAssigneeOption("ss-1", "Ali")))
        assertEquals("an only supervisor is chosen at once", "ss-1", withOne.supervisorId)
        assertNull(withOne.missing())
        assertNull(
            "the server finds the employee's site management itself",
            draft.withKind(SupportAssignType.SITE_MANAGEMENT).withDefaultSites(emptyList(), emptyList()).missing(),
        )
        assertEquals(
            "an escalated ticket names it",
            SupportAssignmentError.SITE_MANAGEMENT_MISSING,
            draft.copy(escalated = true).withKind(SupportAssignType.SITE_MANAGEMENT).missing(),
        )
        val severalSites = draft.copy(writerType = AccountType.SITE_SUPERVISOR.value)
            .withKind(SupportAssignType.SITE_MANAGEMENT)
            .withDefaultSites(listOf(ComplaintAssigneeOption("s-1", "North"), ComplaintAssigneeOption("s-2", "South")), emptyList())
        assertTrue(severalSites.picksSite)
        assertEquals(SupportAssignmentError.SITE_MANAGEMENT_MISSING, severalSites.missing())
    }

    @Test
    fun `the assignment sends the chosen role with its picked members, or the chosen site account`() {
        val draft = SupportAssignmentDraft(ticketId = "t-1", writerType = AccountType.GUARD.value, escalated = false)
            .withRole(roles[0])
            .copy(members = listOf(RoleMember(id = "u-1"), RoleMember(id = "u-2")), membersLoading = false)
            .toggleMember("u-1")
            .toggleMember("u-2")
            .toggleMember("u-2")

        assertEquals(
            SupportAssignmentBody(ticketId = "t-1", assignType = 4, assignmentNotes = "Please check", assignTo = "r-1", assignToUserIds = listOf("u-1")),
            draft.request(" Please check "),
        )
        assertEquals(
            SupportAssignmentBody(ticketId = "t-1", assignType = 4, assignmentNotes = "", assignTo = "r-1"),
            draft.toggleMember("u-1").request(""),
        )

        val supervisor = draft.withKind(SupportAssignType.SITE_SUPERVISOR).withDefaultSites(emptyList(), listOf(ComplaintAssigneeOption("ss-1", "Ali")))
        assertEquals(
            "a new kind clears the picked members",
            SupportAssignmentBody(ticketId = "t-1", assignType = 8, assignmentNotes = "", assignTo = "ss-1"),
            supervisor.request(""),
        )
        assertEquals(
            ApiJson.parseToJsonElement("""{"ticketId":"t-1","assignType":6,"assignmentNotes":""}"""),
            ApiJson.encodeToJsonElement(SupportAssignmentBody.serializer(), draft.withKind(SupportAssignType.SITE_MANAGEMENT).request("")),
        )
    }

    @Test
    fun `the role the ticket was opened for is chosen first, by name, else by id`() {
        val escalated = SupportTicket(ticketId = "t-1", userType = AccountType.GUARD.value, reviewStatus = 2, assignToRoleId = "r-1")
        val draft = SupportAssignmentDraft.of(escalated)

        assertTrue(draft.escalated)
        assertEquals("r-1", draft.withOriginalRole(escalated, roles).role?.id)
        assertEquals(
            "HR",
            draft.withOriginalRole(escalated.copy(assignToRoleData = SupportAssignee(roleName = "HR")), roles).role?.roleName,
        )
        assertEquals(
            "a role the list lacks is still chosen",
            AssignableRole(id = "r-9", roleName = "Night"),
            draft.withOriginalRole(escalated.copy(assignToRoleId = "r-9", assignToRoleData = SupportAssignee(roleName = "Night")), roles).role,
        )
        assertNull(draft.withOriginalRole(escalated.copy(assignToRoleId = null), roles).role)
        assertEquals(roles, draft.withOriginalRole(escalated.copy(assignToRoleId = null), roles).roles)
    }
}
