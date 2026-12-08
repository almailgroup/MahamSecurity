package solutions.maham.feature.support

import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.model.ComplaintAssigneeOption
import solutions.maham.core.model.ComplaintDefaultSites
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.Permission
import solutions.maham.core.model.RoleMember
import solutions.maham.core.model.SupportHistoryEntry
import solutions.maham.core.model.SupportMessage
import solutions.maham.core.model.SupportPerson
import solutions.maham.core.model.SupportTicket
import solutions.maham.core.model.SupportTicketReviewStatus
import solutions.maham.core.model.SupportTicketStatus
import solutions.maham.core.realtime.SupportChatEvents
import solutions.maham.core.repository.SupportTicketQuery
import solutions.maham.core.session.SessionManager
import solutions.maham.core.support.CreateSupportTicketBody
import solutions.maham.core.support.SupportAssignType
import solutions.maham.core.support.SupportAssignmentBody
import solutions.maham.core.support.SupportListArgs
import solutions.maham.core.support.SupportMenuLine
import solutions.maham.core.support.SupportMessageBody
import solutions.maham.core.support.SupportTicketUpdates
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.navigation.SupportTicketConversationRoute
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.FakeSocketClient
import solutions.maham.testing.ScriptedDashboardRepository
import solutions.maham.testing.ScriptedSupportTicketRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val NOW = Instant.parse("2026-12-02T10:00:00Z")

private val waiting = SupportTicket(
    ticketId = "t-1",
    userType = AccountType.GUARD.value,
    subject = "Broken gate",
    status = SupportTicketStatus.PENDING.value,
    reviewStatus = SupportTicketReviewStatus.PENDING_REVIEW.value,
    assignToRoleId = "r-1",
    canApprove = true,
)

private val approved = waiting.copy(ticketId = "t-2", reviewStatus = SupportTicketReviewStatus.APPROVED.value, canApprove = false)

private val ops = AssignableRole(id = "r-1", roleName = "Ops")
private val hr = AssignableRole(id = "r-2", roleName = "HR")

private suspend fun session(type: AccountType, vararg permissions: Permission): SessionManager =
    signedInSession(testUser(type), *permissions)

@OptIn(ExperimentalCoroutinesApi::class)
class SupportTicketListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedSupportTicketRepository()
    private val updates = SupportTicketUpdates()
    private val messenger = AppMessenger()
    private val files = FakeExportFileStore()

    private suspend fun viewModel(type: AccountType, args: SupportListArgs = SupportListArgs(), vararg permissions: Permission): SupportTicketListViewModel {
        val sessionManager = session(type, *permissions)
        return SupportTicketListViewModel(
            args,
            server,
            updates,
            pendingCountsOf(sessionManager, ScriptedDashboardRepository()),
            sessionManager,
            TestTime(NOW),
            messenger,
            files,
        )
    }

    @Test
    fun `a guard lists their own tickets, writes one, and opens one still waiting for approval`() = runTest {
        server.rows = listOf(waiting)
        val viewModel = viewModel(AccountType.GUARD)

        assertEquals(SupportTicketQuery(), server.queries.single())
        assertTrue(viewModel.state.value.spec.canCreate)
        assertFalse("a guard has no export", viewModel.state.value.canExport)

        viewModel.add()
        assertEquals(SupportListEvent.OpenForm, viewModel.events.first())

        viewModel.open(waiting)
        assertEquals(SupportListEvent.OpenConversation(waiting, canSend = true, canClose = false), viewModel.events.first())
        assertEquals("the conversation finds the ticket the list handed over", waiting, updates.ticket("t-1"))
    }

    @Test
    fun `the company filters its employees' tickets by review status, exports them so, and approves one`() = runTest {
        server.rows = listOf(waiting, approved)
        val viewModel = viewModel(AccountType.COMPANY, SupportListArgs(filterUserType = AccountType.GUARD.value))

        assertFalse("the company cannot read a ticket it has not approved", viewModel.state.value.rightsOf(waiting).canOpenChat)
        viewModel.open(waiting)
        assertNull(updates.ticket("t-1"))

        viewModel.openFilter()
        viewModel.chooseReviewStatus(SupportTicketReviewStatus.APPROVED)
        viewModel.chooseStatus(SupportTicketStatus.CLOSED)
        viewModel.applyFilter()
        val filtered = SupportTicketQuery(SupportListArgs(filterUserType = AccountType.GUARD.value), status = 0, reviewStatus = 1)
        assertEquals(filtered, server.queries.last())

        viewModel.export(ExportFormat.EXCEL)
        assertEquals(filtered to ExportFormat.EXCEL, server.exports.single())
        assertEquals(1, files.saved.size)

        viewModel.approve(waiting)
        assertEquals(SupportListEvent.OpenAssign("t-1"), viewModel.events.first())
    }

    @Test
    fun `the review filter is the company's only, and a role needs the list permission`() = runTest {
        val supervisor = viewModel(AccountType.SITE_SUPERVISOR, SupportListArgs(AccountType.GUARD.value, SupportListArgs.SCOPE_ASSIGNED))
        supervisor.openFilter()
        supervisor.chooseReviewStatus(SupportTicketReviewStatus.ESCALATED)
        supervisor.applyFilter()
        assertNull(server.queries.last().reviewStatus)
        assertEquals(SupportListArgs.SCOPE_ASSIGNED, server.queries.last().args.listScope)

        server.queries.clear()
        val blind = viewModel(AccountType.COMPANY_ROLE, SupportListArgs(filterUserType = AccountType.GUARD.value))
        assertTrue(blind.state.value.spec.accessDenied)
        assertTrue(server.queries.isEmpty())
    }

    @Test
    fun `a new status from a conversation or a push shows on the list, and a new ticket loads it again`() = runTest {
        server.rows = listOf(waiting)
        val viewModel = viewModel(AccountType.GUARD)

        updates.reportStatus("t-1", SupportTicketStatus.CLOSED.value)
        assertEquals(0, viewModel.state.value.list.items.single().status)

        updates.markChanged()
        assertEquals(2, server.queries.size)
    }

    @Test
    fun `the managing accounts read a ticket's history`() = runTest {
        server.rows = listOf(approved)
        server.history = listOf(SupportHistoryEntry(action = "APPROVED"))
        val company = viewModel(AccountType.COMPANY, SupportListArgs(filterUserType = AccountType.GUARD.value))

        company.showHistory(approved)

        assertEquals(listOf("t-2"), server.historyCalls)
        assertEquals(server.history, company.state.value.history?.entries)
        company.dismissHistory()
        assertNull(company.state.value.history)

        viewModel(AccountType.GUARD).showHistory(approved)
        assertEquals(listOf("t-2"), server.historyCalls)
    }

    @Test
    fun `a list opened from a count asks for the tickets that wait, and Clear shows them all`() = runTest {
        val args = SupportListArgs(filterUserType = AccountType.GUARD.value, pending = true)
        val viewModel = viewModel(AccountType.COMPANY, args)

        assertEquals(SupportTicketStatus.PENDING, viewModel.state.value.filter.status)
        assertEquals(SupportTicketQuery(args, status = SupportTicketStatus.PENDING.value), server.queries.last())

        viewModel.clearFilter()
        assertEquals(SupportTicketQuery(args), server.queries.last())
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class SupportMenuViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    @Test
    fun `the company's menu shows each list with the tickets waiting in it`() = runTest {
        val dashboard = ScriptedDashboardRepository().apply {
            answer = { DashboardSummary(pendingAdminSupportTickets = 1, pendingEmployeeSupportTickets = 3, pendingSiteSupportTickets = 2) }
        }
        val sessionManager = session(AccountType.COMPANY)
        val viewModel = SupportMenuViewModel(sessionManager, pendingCountsOf(sessionManager, dashboard))

        viewModel.refresh()

        val lines = viewModel.state.value.lines
        assertEquals(
            listOf(SupportMenuLine.Kind.ADMIN, SupportMenuLine.Kind.EMPLOYEE, SupportMenuLine.Kind.SITE_MANAGEMENT, SupportMenuLine.Kind.SITE_SUPERVISOR),
            lines.map { it.kind },
        )
        assertEquals(listOf(1, 3, 2, 0), lines.map { it.badge })
        // A line with tickets waiting opens on them; the empty one opens the whole list.
        assertEquals(listOf(true, true, true, false), lines.map { it.opens.pending })
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class SupportTicketFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedSupportTicketRepository().apply { roles = listOf(ops, hr) }
    private val uploads = ScriptedUploadRepository().apply { answer = { "support/a.jpg" } }
    private val updates = SupportTicketUpdates()
    private val messenger = AppMessenger()
    private val dashboard = ScriptedDashboardRepository()

    private suspend fun viewModel(type: AccountType): SupportTicketFormViewModel {
        val sessionManager = session(type)
        return SupportTicketFormViewModel(sessionManager, server, uploads, updates, pendingCountsOf(sessionManager, dashboard), messenger)
    }

    private fun SupportTicketFormViewModel.fill() {
        title.type(" Broken gate ")
        message.type("The north gate does not close.")
    }

    @Test
    fun `a guard names the role, and the files are stored before the ticket is written`() = runTest {
        val viewModel = viewModel(AccountType.GUARD)
        assertEquals(1, server.roleCalls.size)

        viewModel.fill()
        assertFalse("the role is missing", viewModel.state.value.canSubmit)
        viewModel.chooseRole(ops)
        viewModel.onFilesPicked(listOf(LocalFile("/cache/a.jpg", "a.jpg", "image/jpeg", 10)))
        assertTrue(viewModel.state.value.canSubmit)

        viewModel.submit()

        assertEquals(listOf(ScriptedUploadRepository.Upload("a.jpg", "image/jpeg", "support")), uploads.uploads)
        assertEquals(
            listOf(CreateSupportTicketBody("Broken gate", 2, "The north gate does not close.", listOf("support/a.jpg"), "r-1")),
            server.created,
        )
        assertEquals(SupportTicketFormEvent.Saved, viewModel.events.first())
        assertEquals("the lists load again", 1, updates.version.value)
    }

    @Test
    fun `the only role is chosen by itself and the ticket goes to it`() = runTest {
        server.roles = listOf(AssignableRole(id = "r-9", roleName = ""), ops)
        val viewModel = viewModel(AccountType.GUARD)

        assertEquals("Ops", viewModel.state.value.draft.roleName)
        assertTrue(viewModel.state.value.hasOnlyRole)
        viewModel.fill()
        viewModel.submit()

        assertEquals("r-1", server.created.single().assignToRoleId)
    }

    @Test
    fun `a tap on an unfinished ticket turns on every missing field's message`() = runTest {
        val viewModel = viewModel(AccountType.GUARD)
        assertNull(viewModel.state.value.draft.titleError)

        viewModel.showAllErrors()

        val state = viewModel.state.value
        assertTrue(state.roleMissing)
        assertNotNull(state.draft.titleError)
        assertNotNull(state.draft.messageError)
        assertTrue(server.created.isEmpty())
    }

    @Test
    fun `with two roles none is chosen, and the field stays a picker`() = runTest {
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR)

        assertEquals("", viewModel.state.value.draft.roleName)
        assertFalse(viewModel.state.value.hasOnlyRole)
        viewModel.chooseRole(hr)
        assertFalse("a choice among two stays changeable", viewModel.state.value.hasOnlyRole)
    }

    @Test
    fun `a file that cannot be stored stops the ticket`() = runTest {
        val shown = record(messenger)
        uploads.answer = { throw httpFailure(413, "File too large") }
        val viewModel = viewModel(AccountType.COMPANY)
        assertTrue("the company names no role", server.roleCalls.isEmpty())
        viewModel.fill()
        viewModel.onFilesPicked(listOf(LocalFile("/cache/a.pdf", "a.pdf", "application/pdf", 10)))

        viewModel.submit()

        assertTrue(server.created.isEmpty())
        assertEquals(MessageKind.ERROR, shown.last().kind)
        assertFalse(viewModel.state.value.isSaving)
    }

    @Test
    fun `a message over the server's 500 characters is refused`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY)
        viewModel.title.type("Broken gate")
        viewModel.message.type("a".repeat(501))

        assertFalse(viewModel.state.value.canSubmit)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class SupportTicketAssignViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedSupportTicketRepository().apply {
        roles = listOf(ops)
        members = mapOf("r-1" to listOf(RoleMember(id = "u-1"), RoleMember(id = "u-2")))
    }
    private val updates = SupportTicketUpdates()
    private val messenger = AppMessenger()

    private suspend fun viewModel(ticketId: String): SupportTicketAssignViewModel {
        val sessionManager = session(AccountType.COMPANY)
        return SupportTicketAssignViewModel(ticketId, server, updates, pendingCountsOf(sessionManager, ScriptedDashboardRepository()), messenger)
    }

    @Test
    fun `a waiting ticket is approved to the members picked from the role it was opened for`() = runTest {
        val shown = record(messenger)
        updates.remember(waiting)
        val viewModel = viewModel("t-1")

        assertEquals(ops, viewModel.state.value.draft.role)
        assertEquals(2, viewModel.state.value.draft.members.size)
        assertFalse(viewModel.state.value.assigns)
        viewModel.toggleMember("u-1")
        viewModel.notes.type("Please check")

        viewModel.submit()

        assertEquals(listOf(SupportAssignmentBody("t-1", 4, "Please check", "r-1", listOf("u-1"))), server.approved)
        assertEquals(SupportAssignEvent.Done, viewModel.events.first())
        assertEquals(uiText(R.string.approve_ticket_success), shown.last().text)
        assertEquals(1, updates.version.value)
    }

    @Test
    fun `an escalated ticket is assigned, here to the employee's site supervisor`() = runTest {
        updates.remember(waiting.copy(reviewStatus = SupportTicketReviewStatus.ESCALATED.value))
        server.defaultSites = ComplaintDefaultSites(supervisors = listOf(ComplaintAssigneeOption("ss-1", "Ali")))
        val viewModel = viewModel("t-1")
        assertTrue(viewModel.state.value.assigns)

        viewModel.chooseKind(SupportAssignType.SITE_SUPERVISOR)
        viewModel.submit()

        assertEquals(listOf(SupportAssignmentBody("t-1", 8, "", "ss-1")), server.assigned)
        assertTrue(server.approved.isEmpty())
    }

    @Test
    fun `a tap while the escalated ticket has no site supervisor says so and sends nothing`() = runTest {
        updates.remember(waiting.copy(reviewStatus = SupportTicketReviewStatus.ESCALATED.value))
        server.defaultSites = ComplaintDefaultSites(
            supervisors = listOf(ComplaintAssigneeOption("ss-1", "Ali"), ComplaintAssigneeOption("ss-2", "Omar")),
        )
        val viewModel = viewModel("t-1")
        viewModel.chooseKind(SupportAssignType.SITE_SUPERVISOR)
        assertNull(viewModel.state.value.draft.error)

        viewModel.showAllErrors()

        assertNotNull(viewModel.state.value.draft.error)
        assertTrue(server.assigned.isEmpty() && server.approved.isEmpty())
    }

    @Test
    fun `a ticket the app no longer knows cannot be handed on`() = runTest {
        val viewModel = viewModel("t-9")

        viewModel.submit()

        assertTrue(viewModel.state.value.missing)
        assertTrue(server.approved.isEmpty() && server.roleCalls.isEmpty())
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class SupportConversationViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedSupportTicketRepository()
    private val uploads = ScriptedUploadRepository()
    private val updates = SupportTicketUpdates()
    private val socket = FakeSocketClient()
    private val messenger = AppMessenger()
    private val dashboard = ScriptedDashboardRepository()

    private val fromList = SupportTicketConversationRoute(
        ticketId = "t-1",
        subject = "Broken gate",
        status = SupportTicketStatus.PENDING.value,
        userType = AccountType.GUARD.value,
        canSend = true,
        canClose = false,
    )

    private suspend fun viewModel(route: SupportTicketConversationRoute, type: AccountType = AccountType.GUARD): SupportConversationViewModel {
        val sessionManager = session(type)
        return SupportConversationViewModel(
            route,
            sessionManager,
            server,
            uploads,
            updates,
            pendingCountsOf(sessionManager, dashboard),
            socket,
            testMediaUrls,
            TestTime(NOW),
            messenger,
        )
    }

    private fun companyReply(id: String = "m-9") =
        """{"ticketObj":{"_id":"$id","ticketId":"t-1","message":"We are on it","userData":{"userType":3},"createdAt":"2026-12-02T10:01:00Z"}}"""

    @Test
    fun `the conversation joins the ticket's room, again after a reconnect, and loads its messages`() = runTest {
        server.messages = listOf(SupportMessage(id = "m-1", message = "The gate is broken", userData = SupportPerson(userType = 5)))
        socket.connect()

        val viewModel = viewModel(fromList)

        val join = SupportChatEvents.JOIN to Json.parseToJsonElement("""{"ticketId":"t-1"}""")
        assertEquals(listOf(join), socket.sentWithPayload)
        assertEquals(listOf("t-1" to 1), server.messagePages)
        assertTrue("the list already said what the viewer may do", server.ticketCalls.isEmpty())
        assertEquals(SupportComposerMode.COMPOSER, viewModel.state.value.composer)
        assertTrue(viewModel.state.value.isOnViewerSide(viewModel.state.value.messages.single()))

        socket.disconnect()
        socket.connect()
        assertEquals(listOf(join, join), socket.sentWithPayload)
    }

    @Test
    fun `a reply from the room shows once and marks the ticket answered on the lists`() = runTest {
        updates.remember(waiting)
        socket.connect()
        val viewModel = viewModel(fromList)

        socket.receive(SupportChatEvents.MESSAGE, companyReply())
        socket.receive(SupportChatEvents.MESSAGE, companyReply("m-10"))
        socket.receive(SupportChatEvents.MESSAGE, """{"ticketObj":{"_id":"m-11","ticketId":"t-7","message":"Elsewhere"}}""")

        assertEquals(listOf("m-9"), viewModel.state.value.messages.map { it.id })
        assertEquals(SupportTicketStatus.RESPONDED, viewModel.state.value.status)
        assertEquals(SupportTicketStatus.RESPONDED.value, updates.ticket("t-1")?.status)

        socket.receive(SupportChatEvents.CLOSED, """{"ticketId":"t-1","message":"Closed"}""")
        assertEquals(SupportComposerMode.OPEN_AGAIN, viewModel.state.value.composer)
        viewModel.openAgain()
        assertEquals(SupportComposerMode.COMPOSER, viewModel.state.value.composer)
    }

    @Test
    fun `a message with photos keeps its text and goes as a photo message`() = runTest {
        uploads.answer = { "support/a.jpg" }
        socket.connect()
        val viewModel = viewModel(fromList)
        viewModel.onFilesPicked(listOf(LocalFile("/cache/a.jpg", "a.jpg", "image/jpeg", 10), LocalFile("/cache/b.png", "b.png", "image/png", 10)))
        viewModel.composer.type(" See the photos ")

        viewModel.send()

        assertEquals(List(2) { "support" }, uploads.uploads.map { it.folder })
        assertEquals(listOf(SupportMessageBody("t-1", 2, "See the photos", listOf("support/a.jpg", "support/a.jpg"))), server.sent)
        assertEquals("See the photos", viewModel.state.value.messages.first().message)
        assertEquals("", viewModel.composer.text.toString())
        assertTrue(viewModel.state.value.files.isEmpty())
    }

    @Test
    fun `a refused message gives back what was written`() = runTest {
        val shown = record(messenger)
        server.failure = httpFailure(400, "Ticket is closed")
        socket.connect()
        val viewModel = viewModel(fromList)
        val file = LocalFile("/cache/a.pdf", "a.pdf", "application/pdf", 10)
        viewModel.onFilesPicked(listOf(file))
        viewModel.composer.type("Hello")

        viewModel.send()

        assertEquals("Hello", viewModel.composer.text.toString())
        assertEquals(listOf(file), viewModel.state.value.files)
        assertEquals(MessageKind.ERROR, shown.last().kind)
    }

    @Test
    fun `without the live room nothing is sent and the user is asked to try again`() = runTest {
        val shown = record(messenger)
        val viewModel = viewModel(fromList)
        viewModel.composer.type("Hello")

        viewModel.send()

        assertTrue(server.sent.isEmpty())
        assertEquals(uiText(R.string.please_retry_after_some_time), shown.last().text)
        assertEquals("Hello", viewModel.composer.text.toString())
    }

    @Test
    fun `a conversation opened from a notification reads the ticket to learn who may write and close`() = runTest {
        val sessionManager = session(AccountType.SITE_SUPERVISOR)
        val supervisorId = testUser(AccountType.SITE_SUPERVISOR).id
        server.details = mapOf("t-1" to waiting.copy(reviewStatus = 1, assignToSiteSupervisorId = supervisorId))
        socket.connect()
        val viewModel = SupportConversationViewModel(
            SupportTicketConversationRoute(ticketId = "t-1"),
            sessionManager,
            server,
            uploads,
            updates,
            pendingCountsOf(sessionManager, dashboard),
            socket,
            testMediaUrls,
            TestTime(NOW),
            messenger,
        )

        assertEquals(listOf("t-1"), server.ticketCalls)
        assertEquals("Broken gate", viewModel.state.value.subject)
        assertTrue(viewModel.state.value.canSend)
        assertTrue(viewModel.state.value.showsClose)
    }

    @Test
    fun `closing changes the status at once, on the lists too, and ends writing`() = runTest {
        updates.remember(waiting)
        socket.connect()
        val viewModel = viewModel(fromList.copy(canClose = true), AccountType.COMPANY)

        viewModel.askToClose()
        assertTrue(viewModel.state.value.confirmingClose)
        viewModel.confirmClose()

        assertEquals(listOf("t-1"), server.closed)
        assertEquals(SupportTicketStatus.CLOSED, viewModel.state.value.status)
        assertEquals(SupportTicketStatus.CLOSED.value, updates.ticket("t-1")?.status)
        assertFalse(viewModel.state.value.showsClose)
        assertFalse(viewModel.state.value.canSend)
        assertEquals(SupportComposerMode.HIDDEN, viewModel.state.value.composer)
        assertEquals(1, dashboard.calls)
    }
}
