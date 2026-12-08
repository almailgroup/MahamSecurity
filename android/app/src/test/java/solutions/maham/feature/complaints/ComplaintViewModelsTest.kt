package solutions.maham.feature.complaints

import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.complaint.ComplaintAssignType
import solutions.maham.core.complaint.ComplaintAssignmentBody
import solutions.maham.core.complaint.ComplaintAssignmentError
import solutions.maham.core.complaint.ComplaintListQuery
import solutions.maham.core.complaint.ComplaintPriority
import solutions.maham.core.complaint.ComplaintRecords
import solutions.maham.core.complaint.ComplaintType
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.Complaint
import solutions.maham.core.model.ComplaintAssigneeOption
import solutions.maham.core.model.ComplaintDefaultSites
import solutions.maham.core.model.ComplaintParty
import solutions.maham.core.model.ComplaintReviewStatus
import solutions.maham.core.model.ComplaintStatus
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.Permission
import solutions.maham.core.model.RoleMember
import solutions.maham.core.model.SiteOption
import solutions.maham.core.session.SessionManager
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.ScriptedComplaintRepository
import solutions.maham.testing.ScriptedDashboardRepository
import solutions.maham.testing.ScriptedLookupRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val NOW = Instant.parse("2026-12-02T10:00:00Z")

private fun session(type: AccountType, vararg permissions: Permission): suspend () -> SessionManager =
    { signedInSession(testUser(type).copy(attendanceTimezone = "Asia/Kuwait"), *permissions) }

private val waiting = Complaint(
    id = "c-1",
    subject = "Leak",
    description = "Water leak",
    status = ComplaintStatus.PENDING,
    reviewStatus = ComplaintReviewStatus.PENDING_REVIEW,
    priority = 3,
    complainType = 1,
    assignToRoleData = ComplaintParty(roleName = "Ops"),
    documents = listOf(AttachedFile(id = "d-1", fileUrl = "document/a.pdf")),
)

private val approved = waiting.copy(id = "c-2", reviewStatus = ComplaintReviewStatus.APPROVED, status = ComplaintStatus.IN_PROGRESS)

@OptIn(ExperimentalCoroutinesApi::class)
class ComplaintListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedComplaintRepository()
    private val lookups = ScriptedLookupRepository()
    private val records = ComplaintRecords()
    private val messenger = AppMessenger()
    private val files = FakeExportFileStore()
    private val dashboard = ScriptedDashboardRepository()

    private suspend fun viewModel(type: AccountType, vararg permissions: Permission, args: ComplaintListArgs = ComplaintListArgs()): ComplaintListViewModel {
        val sessionManager = session(type, *permissions)()
        return ComplaintListViewModel(
            args,
            server,
            lookups,
            records,
            pendingCountsOf(sessionManager, dashboard),
            sessionManager,
            TestTime(NOW),
            testMediaUrls,
            messenger,
            files,
        )
    }

    @Test
    fun `a company role needs complaint_list before anything is loaded`() = runTest {
        val blind = viewModel(AccountType.COMPANY_ROLE, Permission.COMPLAINT_REPLY, args = ComplaintListArgs(complainType = 1))
        assertFalse(blind.state.value.viewer.canView)
        assertTrue(server.queries.isEmpty())

        viewModel(AccountType.COMPANY_ROLE, Permission.COMPLAINT_LIST, args = ComplaintListArgs(complainType = 1))
        assertEquals(1, server.queries.size)
    }

    @Test
    fun `a guard lists their own, writes, changes and deletes a waiting complaint, and has no export`() = runTest {
        val shown = record(messenger)
        server.rows = listOf(waiting, approved)
        val viewModel = viewModel(AccountType.GUARD)

        assertEquals(ComplaintListQuery(), server.queries.single())
        assertTrue(viewModel.state.value.spec.canAdd)
        assertFalse(viewModel.state.value.canExport)
        assertTrue(viewModel.state.value.rightsOf(waiting).canManage)
        assertFalse(viewModel.state.value.rightsOf(approved).canManage)

        viewModel.add()
        assertEquals(ComplaintListEvent.OpenForm(), viewModel.events.first())
        viewModel.edit(waiting)
        assertEquals(ComplaintListEvent.OpenForm("c-1"), viewModel.events.first())
        assertEquals(waiting, records.complaint("c-1"))

        viewModel.askToDelete(waiting)
        viewModel.confirmDelete()
        assertTrue("delete(c-1)" in server.calls)
        assertEquals(listOf("c-2"), viewModel.state.value.list.items.map { it.id })
        assertEquals(uiText(R.string.complain_deleted_successfully), shown.last().text)
        viewModel.export(ExportFormat.PDF)
        assertFalse(server.calls.any { it.startsWith("export") })
    }

    @Test
    fun `the company filters a site management list by state and site, and exports it so`() = runTest {
        lookups.sites = listOf(SiteOption(id = "s-1", name = "North"))
        server.rows = listOf(approved)
        val viewModel = viewModel(AccountType.COMPANY, args = ComplaintListArgs(complainType = 2, creatorUserType = 6))

        viewModel.openFilter()
        val sheet = viewModel.state.value.filterSheet!!
        assertTrue(sheet.showsSite)
        viewModel.chooseSite(sheet.sites.single())
        viewModel.chooseStatus(ComplaintStatus.RESOLVED)
        viewModel.applyFilter()
        viewModel.export(ExportFormat.EXCEL)

        assertEquals(
            ComplaintListQuery(status = ComplaintStatus.RESOLVED, siteId = "s-1", complainType = 2, creatorUserType = 6),
            server.queries.last(),
        )
        assertTrue("export(EXCEL)" in server.calls)
        assertEquals(1, files.saved.size)
        assertTrue(viewModel.state.value.filter.isApplied)

        viewModel.clearFilter()
        assertEquals(ComplaintListQuery(complainType = 2, creatorUserType = 6), server.queries.last())
    }

    @Test
    fun `a list opened from a count asks for the pending complaints, and Clear shows them all`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY, args = ComplaintListArgs(complainType = 1, pending = true))

        assertEquals(ComplaintListQuery(status = ComplaintStatus.PENDING, complainType = 1), server.queries.last())
        assertEquals(ComplaintStatus.PENDING, viewModel.state.value.filter.status)

        viewModel.clearFilter()
        assertEquals(ComplaintListQuery(complainType = 1), server.queries.last())
    }

    @Test
    fun `an employees' list offers no site filter and the search is sent in lower case`() = runTest {
        server.rows = listOf(approved)
        val viewModel = viewModel(AccountType.COMPANY, args = ComplaintListArgs(complainType = 1))
        viewModel.openFilter()
        assertFalse(viewModel.state.value.filterSheet!!.showsSite)
        assertTrue(lookups.calls.isEmpty())
        viewModel.dismissFilter()

        viewModel.search.type(" Leak ")
        testScheduler.advanceTimeBy(600)
        testScheduler.runCurrent()
        assertEquals("leak", server.queries.last().search)
    }

    @Test
    fun `the company approves a waiting complaint and replies to an escalated one`() = runTest {
        val company = viewModel(AccountType.COMPANY, args = ComplaintListArgs(complainType = 1))
        val pending = waiting.copy(canApprove = true)
        val escalated = approved.copy(id = "c-3", reviewStatus = ComplaintReviewStatus.ESCALATED, canApprove = true)

        assertTrue(company.state.value.rightsOf(pending).canApprove)
        assertFalse(company.state.value.rightsOf(pending).canReply)
        assertTrue(company.state.value.rightsOf(escalated).canReply)

        company.approve(pending)
        assertEquals(ComplaintListEvent.OpenAssign("c-1", reassign = false), company.events.first())
        company.approve(escalated)
        assertEquals(ComplaintListEvent.OpenAssign("c-3", reassign = true), company.events.first())
        company.reply(escalated)
        assertEquals(ComplaintListEvent.OpenReply("c-3"), company.events.first())
    }

    @Test
    fun `a site supervisor writes on their own list and replies on the assigned one`() = runTest {
        val own = viewModel(AccountType.SITE_SUPERVISOR, args = ComplaintListArgs(complainType = 3, listScope = "own"))
        assertTrue(own.state.value.spec.canAdd)
        assertEquals(ComplaintListQuery(complainType = 3, listScope = "own"), server.queries.last())

        val assigned = viewModel(AccountType.SITE_SUPERVISOR, args = ComplaintListArgs(complainType = 1, listScope = "assigned"))
        assertFalse(assigned.state.value.spec.canAdd)
        assertTrue(assigned.state.value.rightsOf(approved.copy(assignToSiteSupervisorId = "ss-1")).canReply)
    }

    @Test
    fun `a list opened for a site shows the site's Site Management complaints`() = runTest {
        viewModel(AccountType.COMPANY, args = ComplaintListArgs(siteId = "s-9"))
        assertEquals(ComplaintListQuery(siteId = "s-9", complainType = 2, creatorUserType = 6), server.queries.single())
    }

    @Test
    fun `a change elsewhere loads the list again`() = runTest {
        viewModel(AccountType.GUARD)
        records.markChanged()
        assertEquals(2, server.queries.size)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class ComplaintMenuViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    @Test
    fun `the company's menu has three lines with their waiting counts, a site supervisor's two`() = runTest {
        val dashboard = ScriptedDashboardRepository().apply {
            answer = { DashboardSummary(pendingEmployeeComplaints = 2, pendingSiteManagementComplaints = 1, pendingSiteSupervisorComplaints = 4) }
        }
        val company = session(AccountType.COMPANY)()
        val menu = ComplaintMenuViewModel(company, pendingCountsOf(company, dashboard))
        menu.refresh()
        assertEquals(listOf(ComplaintType.EMPLOYEE, ComplaintType.SITE_MANAGEMENT, ComplaintType.SITE_SUPERVISOR), menu.state.value.lines.map { it.type })
        assertEquals(listOf(2, 1, 4), menu.state.value.lines.map { it.badge })
        assertEquals(ComplaintListArgs(complainType = 2, creatorUserType = 6), menu.state.value.lines[1].args)
        // A line with complaints waiting opens on them; one without opens the whole list.
        assertEquals(ComplaintListArgs(complainType = 2, creatorUserType = 6, pending = true), menu.state.value.lines[1].opens)

        val supervisor = session(AccountType.SITE_SUPERVISOR)()
        val own = ComplaintMenuViewModel(supervisor, pendingCountsOf(supervisor, dashboard))
        assertEquals(
            listOf(ComplaintListArgs(3, listScope = "own"), ComplaintListArgs(1, listScope = "assigned")),
            own.state.value.lines.map { it.args },
        )
        assertEquals(ComplaintListArgs(3, listScope = "own"), own.state.value.lines.first().opens)

        val role = session(AccountType.COMPANY_ROLE)()
        assertFalse(ComplaintMenuViewModel(role, pendingCountsOf(role)).state.value.canView)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class ComplaintDetailsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedComplaintRepository()
    private val records = ComplaintRecords()

    private suspend fun viewModel(type: AccountType, vararg permissions: Permission, id: String = "c-1") =
        ComplaintDetailsViewModel(id, server, records, session(type, *permissions)(), testMediaUrls)

    @Test
    fun `the details are read and a guard changes a waiting complaint`() = runTest {
        server.rows = listOf(waiting)
        val viewModel = viewModel(AccountType.GUARD)
        assertEquals(listOf("complaint(c-1)"), server.calls)
        assertTrue(viewModel.state.value.hasDetails)
        assertTrue(viewModel.state.value.canEdit)
        viewModel.edit()
        assertEquals(ComplaintDetailsEvent.OpenForm("c-1"), viewModel.events.first())
        assertFalse(viewModel.state.value.canReply)
    }

    @Test
    fun `a role needs complaint_view_details and assigns again from here`() = runTest {
        server.rows = listOf(approved.copy(canApprove = true))
        val blind = viewModel(AccountType.COMPANY_ROLE, Permission.COMPLAINT_LIST, id = "c-2")
        assertFalse(blind.state.value.canView)
        assertTrue(server.calls.isEmpty())

        val role = viewModel(AccountType.COMPANY_ROLE, Permission.COMPLAINT_LIST, Permission.COMPLAINT_VIEW_DETAILS, id = "c-2")
        assertTrue(role.state.value.canApprove)
        role.approve()
        assertEquals(ComplaintDetailsEvent.OpenAssign("c-2", reassign = true), role.events.first())
    }

    @Test
    fun `a failed load with nothing known is shown, and a change elsewhere reads it again`() = runTest {
        server.details = { throw httpFailure(404, "Complaint not found") }
        val viewModel = viewModel(AccountType.COMPANY)
        assertNull(viewModel.state.value.complaint)
        assertTrue(viewModel.state.value.error != null)

        server.details = { waiting }
        records.markChanged()
        assertEquals("c-1", viewModel.state.value.complaint?.id)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class ComplaintFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedComplaintRepository().apply { roles = listOf(AssignableRole(id = "r-1", roleName = "Ops")) }
    private val uploads = ScriptedUploadRepository().apply { answer = { "document/new.pdf" } }
    private val records = ComplaintRecords()
    private val messenger = AppMessenger()

    private suspend fun viewModel(id: String? = null): ComplaintFormViewModel {
        val sessionManager = session(AccountType.GUARD)()
        return ComplaintFormViewModel(id, server, uploads, records, pendingCountsOf(sessionManager), testMediaUrls, messenger)
    }

    @Test
    fun `a new complaint is sent with the picked role, priority and files`() = runTest {
        val shown = record(messenger)
        val viewModel = viewModel()
        assertFalse(viewModel.state.value.canSave)

        viewModel.title.type("Leak")
        viewModel.description.type("Water leak in the lobby")
        viewModel.chooseRole("Ops")
        viewModel.choosePriority(ComplaintPriority.URGENT)
        viewModel.onFilesPicked(listOf(LocalFile("/cache/a.pdf", "a.pdf", "application/pdf", 10), LocalFile("/cache/b.exe", "b.exe", "application/exe", 1)))
        assertTrue(viewModel.state.value.canSave)
        viewModel.save()

        val body = server.saved.single()
        assertEquals("r-1", body.assignToRoleId)
        assertEquals(4, body.priority)
        assertEquals(listOf("document/new.pdf"), body.complainDocument.map { it.path })
        assertNull(body.removecomplainDocument)
        assertEquals(1, records.version.value)
        assertEquals(ComplaintFormEvent.Saved, viewModel.events.first())
        assertEquals(
            listOf(uiText(R.string.files_unsupported_type_desc), uiText(R.string.complaint_added)),
            shown.map { it.text },
        )
    }

    @Test
    fun `the only role is chosen by itself and shown as fixed`() = runTest {
        val viewModel = viewModel()

        assertEquals("Ops", viewModel.state.value.draft.roleName)
        assertTrue(viewModel.state.value.hasOnlyRole)
        viewModel.title.type("Leak")
        viewModel.description.type("Water leak in the lobby")
        viewModel.save()

        assertEquals("r-1", server.saved.single().assignToRoleId)
    }

    @Test
    fun `a tap on an unfinished complaint turns on every missing field's message`() = runTest {
        server.roles = listOf(AssignableRole(id = "r-1", roleName = "Ops"), AssignableRole(id = "r-2", roleName = "HR"))
        val viewModel = viewModel()
        assertFalse(viewModel.state.value.roleMissing)
        assertNull("an untouched subject says nothing yet", viewModel.state.value.draft.titleError?.takeIf { viewModel.state.value.draft.titleTouched })

        viewModel.showAllErrors()

        val state = viewModel.state.value
        assertTrue(state.showsAllErrors && state.roleMissing)
        assertTrue(state.draft.titleTouched && state.draft.descriptionTouched)
        assertNotNull(state.draft.titleError)
        assertNotNull(state.draft.descriptionError)
        viewModel.chooseRole("HR")
        assertFalse("a chosen role says nothing", viewModel.state.value.roleMissing)
    }

    @Test
    fun `with two roles none is chosen until the guard picks one`() = runTest {
        server.roles = listOf(AssignableRole(id = "r-1", roleName = "Ops"), AssignableRole(id = "r-2", roleName = "HR"))
        val viewModel = viewModel()

        assertEquals("", viewModel.state.value.draft.roleName)
        assertFalse(viewModel.state.value.hasOnlyRole)
        viewModel.chooseRole("HR")
        assertFalse(viewModel.state.value.hasOnlyRole)
    }

    @Test
    fun `a change without a difference reads as saved, a removed file is named`() = runTest {
        records.remember(waiting)
        val viewModel = viewModel("c-1")
        assertEquals("Ops", viewModel.state.value.draft.roleName)
        viewModel.save()
        assertTrue(server.saved.isEmpty())
        assertEquals(ComplaintFormEvent.Saved, viewModel.events.first())

        viewModel.removeExistingFile(waiting.documents.single())
        viewModel.save()
        assertEquals(listOf("d-1"), server.saved.single().removecomplainDocument)
        assertEquals("c-1", server.saved.single().complainId)
    }

    @Test
    fun `a complaint the records no longer hold cannot be changed`() = runTest {
        assertTrue(viewModel("gone").state.value.missing)
    }

    @Test
    fun `a refusal keeps the form open with the server's words`() = runTest {
        val shown = record(messenger)
        server.changeFailure = httpFailure(400, "Subject is too long")
        val viewModel = viewModel()
        viewModel.title.type("Leak")
        viewModel.description.type("Water leak in the lobby")
        viewModel.chooseRole("Ops")
        viewModel.save()
        assertEquals(MessageKind.ERROR, shown.last().kind)
        assertFalse(viewModel.state.value.isSaving)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class ComplaintReplyViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedComplaintRepository()
    private val records = ComplaintRecords()
    private val messenger = AppMessenger()

    private suspend fun viewModel(type: AccountType, vararg permissions: Permission): ComplaintReplyViewModel {
        val sessionManager = session(type, *permissions)()
        return ComplaintReplyViewModel("c-2", server, ScriptedUploadRepository(), records, pendingCountsOf(sessionManager), sessionManager, testMediaUrls, messenger)
    }

    @Test
    fun `an unchanged reply closes without a request, a new state is sent`() = runTest {
        records.remember(approved.copy(reply = "On it"))
        val viewModel = viewModel(AccountType.COMPANY)
        viewModel.save()
        assertTrue(server.replies.isEmpty())
        assertEquals(ComplaintReplyEvent.Done, viewModel.events.first())

        viewModel.chooseStatus(ComplaintStatus.RESOLVED)
        viewModel.reply.type("Fixed the pipe")
        viewModel.save()
        assertEquals(2, server.replies.single().status)
        assertEquals("Fixed the pipe", server.replies.single().reply)
        assertEquals(1, records.version.value)
    }

    @Test
    fun `Save on an empty reply shows the reply's message and sends nothing`() = runTest {
        records.remember(approved.copy(reply = ""))
        val viewModel = viewModel(AccountType.COMPANY)
        // The screen shows the reply's message only once it is touched.
        assertFalse("an untouched reply says nothing yet", viewModel.state.value.draft.replyTouched)

        viewModel.showAllErrors()

        assertTrue(viewModel.state.value.draft.replyTouched)
        assertNotNull(viewModel.state.value.draft.replyError)
        assertFalse(viewModel.state.value.canSave)
        assertTrue(server.replies.isEmpty())
    }

    @Test
    fun `a role needs complaint_reply`() = runTest {
        records.remember(approved)
        assertFalse(viewModel(AccountType.COMPANY_ROLE, Permission.COMPLAINT_LIST).state.value.canOpen)
        assertTrue(viewModel(AccountType.COMPANY_ROLE, Permission.COMPLAINT_REPLY).state.value.canOpen)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class ComplaintAssignViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedComplaintRepository().apply {
        roles = listOf(AssignableRole(id = "r-1", roleName = "Ops"), AssignableRole(id = "r-2", roleName = "Empty"))
        members = mapOf("r-1" to listOf(RoleMember(id = "u-1", name = "Sara")))
    }
    private val records = ComplaintRecords()
    private val messenger = AppMessenger()

    private suspend fun viewModel(reassign: Boolean): ComplaintAssignViewModel {
        val sessionManager = session(AccountType.COMPANY)()
        return ComplaintAssignViewModel("c-1", reassign, server, records, pendingCountsOf(sessionManager), messenger)
    }

    @Test
    fun `the role the complaint was made for is picked with its members, and the approval sends them`() = runTest {
        val shown = record(messenger)
        records.remember(waiting.copy(assignmentNotes = "Check today"))
        val viewModel = viewModel(reassign = false)
        val draft = viewModel.state.value.draft
        assertEquals("r-1", draft.role?.id)
        assertEquals(listOf("u-1"), draft.members.mapNotNull { it.id })
        assertEquals("Check today", viewModel.notes.text.toString())

        viewModel.toggleMember("u-1")
        viewModel.submit()
        assertEquals(ComplaintAssignmentBody("c-1", 4, "r-1", "Check today", listOf("u-1")), server.assignments.single())
        assertTrue("approve" in server.calls)
        assertEquals(uiText(R.string.approve_complaint_success), shown.last().text)
        assertEquals(ComplaintAssignEvent.Done, viewModel.events.first())
    }

    @Test
    fun `a role without members cannot take the complaint`() = runTest {
        records.remember(waiting)
        val viewModel = viewModel(reassign = true)
        viewModel.chooseRole(server.roles[1])
        assertFalse(viewModel.state.value.canSubmit)
    }

    @Test
    fun `a tap on an unfinished assignment names what is missing and sends nothing`() = runTest {
        server.defaultSites = ComplaintDefaultSites(
            sites = listOf(ComplaintAssigneeOption("s-1", "North")),
            supervisors = listOf(ComplaintAssigneeOption("ss-1", "Ali"), ComplaintAssigneeOption("ss-2", "Omar")),
        )
        records.remember(waiting)
        val viewModel = viewModel(reassign = true)
        viewModel.chooseRole(server.roles[1])

        viewModel.showAllErrors()

        assertTrue("the role's own message stays under the members", viewModel.state.value.draft.roleHasNoMembers)
        assertNull("a chosen role is not missing", viewModel.state.value.draft.error)
        viewModel.chooseKind(ComplaintAssignType.SITE_SUPERVISOR)
        viewModel.showAllErrors()
        assertEquals(ComplaintAssignmentError.SITE_SUPERVISOR_MISSING, viewModel.state.value.draft.error)
        assertTrue(server.assignments.isEmpty())
    }

    @Test
    fun `a site supervisor is chosen from the employee's site and the reassignment sends it`() = runTest {
        server.defaultSites = ComplaintDefaultSites(
            sites = listOf(ComplaintAssigneeOption("s-1", "North")),
            supervisors = listOf(ComplaintAssigneeOption("ss-1", "Ali"), ComplaintAssigneeOption("ss-2", "Omar")),
        )
        records.remember(waiting)
        val viewModel = viewModel(reassign = true)
        viewModel.chooseKind(ComplaintAssignType.SITE_SUPERVISOR)
        assertEquals("s-1", viewModel.state.value.draft.siteId)
        viewModel.submit()
        assertEquals(ComplaintAssignmentError.SITE_SUPERVISOR_MISSING, viewModel.state.value.draft.error)
        assertTrue(server.assignments.isEmpty())

        viewModel.chooseSupervisor(ComplaintAssigneeOption("ss-2", "Omar"))
        viewModel.notes.type("")
        viewModel.submit()
        assertEquals(ComplaintAssignmentBody("c-1", 8, "ss-2"), server.assignments.single())
        assertTrue("reassign" in server.calls)
    }
}
