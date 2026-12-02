package solutions.maham.core.complaint

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.Complaint
import solutions.maham.core.model.ComplaintAssigneeOption
import solutions.maham.core.model.ComplaintParty
import solutions.maham.core.model.ComplaintStatus
import solutions.maham.core.model.FileBody
import solutions.maham.core.model.RoleMember
import solutions.maham.core.network.ApiJson
import solutions.maham.core.task.LocalFile
import solutions.maham.core.task.TaskTextError

class ComplaintFormTest {

    private val ops = AssignableRole(id = "r-1", roleName = "Ops")
    private val upload = FileBody.uploaded("document/new.pdf", "new.pdf", 10, "document")

    @Test
    fun `a new complaint needs a title, a description of five and a known role`() {
        var draft = ComplaintDraft.add()
        assertEquals(TaskTextError.REQUIRED, draft.titleError)
        draft = draft.copy(title = "No", titleTouched = true, description = "Too", descriptionTouched = true)
        assertNull(draft.titleError)
        assertEquals(TaskTextError.TOO_SHORT, draft.descriptionError)
        draft = draft.copy(description = "Water leak", roleName = "Ops")
        assertFalse(draft.isValid(emptyList()))
        assertTrue(draft.isValid(listOf(ops)))
        assertEquals(TaskTextError.NO_LETTER, draft.copy(title = "123").titleError)
        assertEquals(ComplaintPriority.MEDIUM, draft.priority)
    }

    @Test
    fun `adding sends the files, the role and the priority, without removals`() {
        val body = ComplaintDraft(title = " Leak ", description = " Water leak ", roleName = "Ops", priority = ComplaintPriority.HIGH)
            .request("r-1", listOf(upload))
        val sent = ApiJson.encodeToJsonElement(ComplaintBody.serializer(), body).jsonObject
        assertEquals(
            Json.parseToJsonElement(
                """{"subject":"Leak","description":"Water leak","assignToRoleId":"r-1","priority":3,
                   "complainDocument":[{"path":"document/new.pdf","fileUrl":"document/new.pdf","name":"new.pdf","size":10,"type":"document"}]}""",
            ),
            sent,
        )
    }

    @Test
    fun `a change sends the new files and the ids of the removed ones`() {
        val stored = AttachedFile(id = "d-1", fileUrl = "document/old.pdf")
        val complaint = Complaint(
            id = "c-1",
            subject = "Leak",
            description = "Water leak",
            priority = 4,
            documents = listOf(stored),
            assignToRoleData = ComplaintParty(roleName = "Ops"),
        )
        val draft = ComplaintDraft.edit(complaint)
        assertEquals(ComplaintPriority.URGENT, draft.priority)
        assertFalse(draft.differsFrom(complaint, ComplaintDraft.originalRoleName(complaint, emptyList())))

        val changed = draft.withoutExistingFile(stored)
        assertTrue(changed.differsFrom(complaint, "Ops"))
        val body = changed.request("r-1", emptyList())
        assertEquals("c-1", body.complainId)
        assertEquals(listOf("d-1"), body.removecomplainDocument)
        assertEquals(emptyList<FileBody>(), body.complainDocument)
    }

    @Test
    fun `the original role is found by its id when the name is missing`() {
        val complaint = Complaint(assignToRoleId = "r-1")
        assertEquals("Ops", ComplaintDraft.originalRoleName(complaint, listOf(ops)))
        assertNull(ComplaintDraft.originalRoleName(Complaint(), listOf(ops)))
    }

    @Test
    fun `a reply needs two characters once typed and sends the status number`() {
        val complaint = Complaint(id = "c-1", status = ComplaintStatus.IN_PROGRESS, reply = "On it", replyDocuments = listOf(AttachedFile(id = "d-1")))
        val draft = ComplaintReplyDraft.of(complaint)
        assertTrue(draft.isValid)
        assertFalse(draft.differsFrom(complaint))
        assertEquals(TaskTextError.REQUIRED, draft.copy(reply = "").replyError)
        assertEquals(TaskTextError.NO_LETTER, draft.copy(reply = "12", replyTouched = true).replyError)

        val resolved = draft.copy(status = ComplaintStatus.RESOLVED).withoutExistingFile(complaint.replyDocuments.single())
        assertTrue(resolved.differsFrom(complaint))
        assertEquals(
            ComplaintReplyBody("c-1", 2, "On it", listOf(upload), listOf("d-1")),
            resolved.request(listOf(upload)),
        )
        assertEquals(listOf(ComplaintStatus.PENDING, ComplaintStatus.IN_PROGRESS, ComplaintStatus.RESOLVED), COMPLAINT_REPLY_STATUSES)
    }

    @Test
    fun `the kinds of assignee follow the writer of the complaint`() {
        val employee = ComplaintAssignmentDraft.of(Complaint(id = "c-1", complainType = 1))
        assertEquals(listOf(ComplaintAssignType.ROLE, ComplaintAssignType.SITE_SUPERVISOR, ComplaintAssignType.SITE_MANAGEMENT), employee.kinds)
        val supervisor = ComplaintAssignmentDraft.of(Complaint(id = "c-1", complainType = 3))
        assertEquals(listOf(ComplaintAssignType.ROLE, ComplaintAssignType.SITE_MANAGEMENT), supervisor.kinds)
        val management = ComplaintAssignmentDraft.of(Complaint(id = "c-1", complainType = 2))
        assertEquals(listOf(ComplaintAssignType.ROLE), management.kinds)
    }

    @Test
    fun `the original role is picked, or named when it may not handle complaints`() {
        val complaint = Complaint(id = "c-1", complainType = 1, assignToRoleData = ComplaintParty(roleName = "Ops"), assignmentNotes = " urgent ")
        val draft = ComplaintAssignmentDraft.of(complaint)
        assertEquals("urgent", draft.notes)
        assertEquals(ops, draft.withOriginalRole(complaint, listOf(ops)).role)

        val barred = draft.withOriginalRole(complaint, listOf(ops.copy(hasComplainPermission = false)))
        assertNull(barred.role)
        assertTrue(barred.originalRoleLacksPermission)
        assertEquals("Ops", barred.originalRoleName)
        assertTrue(draft.withOriginalRole(complaint, emptyList()).originalRoleLacksPermission)
    }

    @Test
    fun `a role without members cannot take the complaint, and members are optional`() {
        val complaint = Complaint(id = "c-1", complainType = 1)
        val withRole = ComplaintAssignmentDraft.of(complaint).withRole(ops)
        assertFalse(withRole.canSubmit)
        val withMembers = withRole.copy(members = listOf(RoleMember(id = "u-1")))
        assertTrue(withMembers.canSubmit)
        assertNull(withMembers.missing())
        assertEquals(
            ComplaintAssignmentBody(complainId = "c-1", assignType = 4, assignTo = "r-1"),
            withMembers.request(),
        )
        assertEquals(listOf("u-1"), withMembers.toggleMember("u-1").request().assignToUserIds)
        assertEquals(ComplaintAssignmentError.ROLE_MISSING, ComplaintAssignmentDraft.of(complaint).missing())
    }

    @Test
    fun `a site assignment needs the supervisor, and the site for a site supervisor's complaint`() {
        val north = ComplaintAssigneeOption("s-1", "North")
        val south = ComplaintAssigneeOption("s-2", "South")
        val employee = ComplaintAssignmentDraft.of(Complaint(id = "c-1", complainType = 1))
        val toSupervisor = employee.withKind(ComplaintAssignType.SITE_SUPERVISOR).withDefaultSites(listOf(north), emptyList())
        assertEquals("s-1", toSupervisor.siteId)
        assertEquals(ComplaintAssignmentError.SITE_SUPERVISOR_MISSING, toSupervisor.missing())
        // An employee's complaint goes to the default site management when none is picked.
        assertNull(employee.withKind(ComplaintAssignType.SITE_MANAGEMENT).missing())

        val supervisor = ComplaintAssignmentDraft.of(Complaint(id = "c-2", complainType = 3))
            .withKind(ComplaintAssignType.SITE_MANAGEMENT)
            .withDefaultSites(listOf(north, south), emptyList())
        assertEquals(ComplaintAssignmentError.SITE_MANAGEMENT_MISSING, supervisor.missing())
        val picked = supervisor.copy(siteId = "s-2", notes = "  ")
        assertNull(picked.missing())
        assertEquals(ComplaintAssignmentBody(complainId = "c-2", assignType = 6, assignTo = "s-2"), picked.request())
    }
}
