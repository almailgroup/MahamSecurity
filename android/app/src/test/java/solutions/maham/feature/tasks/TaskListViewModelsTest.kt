package solutions.maham.feature.tasks

import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteOption
import solutions.maham.core.model.Task
import solutions.maham.core.model.TaskCreator
import solutions.maham.core.model.TaskDay
import solutions.maham.core.model.TaskPenaltyRecord
import solutions.maham.core.model.TaskPenaltyRef
import solutions.maham.core.model.TaskPerson
import solutions.maham.core.network.ApiException
import solutions.maham.core.session.SessionManager
import solutions.maham.core.task.RevokeReasonError
import solutions.maham.core.task.TaskActiveStatus
import solutions.maham.core.task.TaskFormMode
import solutions.maham.core.task.TaskPenaltyDecision
import solutions.maham.core.task.TaskPenaltyFilter
import solutions.maham.core.task.TaskRecords
import solutions.maham.core.task.TaskStatus
import solutions.maham.core.task.TaskType
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.navigation.TaskListRoute
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.ScriptedDashboardRepository
import solutions.maham.testing.ScriptedHomeRepository
import solutions.maham.testing.ScriptedLookupRepository
import solutions.maham.testing.ScriptedTaskRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val NOW = Instant.parse("2026-12-02T10:00:00Z")

/** A running task of an active employee, created by the test company ("user-3"). */
internal fun managedTask(id: String, creator: String = "user-3") = Task(
    id = id,
    title = "Patrol $id",
    type = TaskType.DAILY.value,
    userType = 5,
    startDate = Instant.parse("2026-12-01T00:00:00Z"),
    endDate = Instant.parse("2027-01-31T00:00:00Z"),
    createdBy = TaskCreator(id = creator),
    guard = TaskPerson(id = "g-1", name = "Omar", isActive = 1),
)

@OptIn(ExperimentalCoroutinesApi::class)
class TaskListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedTaskRepository()
    private val lookups = ScriptedLookupRepository(
        sites = listOf(SiteOption(id = "site-1", name = "North")),
        employees = listOf(EmployeeOption(id = "g-1", name = "Omar", assignedSiteId = "site-1")),
    )
    private val records = TaskRecords()
    private val messenger = AppMessenger()
    private val files = FakeExportFileStore()
    private val dashboard = ScriptedDashboardRepository()

    private suspend fun viewModel(
        type: AccountType = AccountType.COMPANY,
        vararg permissions: Permission,
        route: TaskListRoute = TaskListRoute(),
    ): TaskListViewModel {
        val session: SessionManager = signedInSession(testUser(type), *permissions)
        return TaskListViewModel(
            route, server, lookups, records, session, pendingCountsOf(session, dashboard), TestTime(NOW), testMediaUrls, messenger, files,
        )
    }

    @Test
    fun `a company lists its employees' tasks and switches to the site supervisors'`() = runTest {
        server.tasks = { listOf(managedTask("t-1")) }
        val viewModel = viewModel()

        val state = viewModel.state.value
        assertTrue(state.showsWorkforceTabs)
        assertTrue(state.canAdd)
        assertEquals(TaskWorkforce.EMPLOYEES, server.taskQueries.single().workforce)
        assertEquals(listOf("t-1"), state.list.items.map { it.id })
        assertTrue(state.rightsOf(state.list.items.single()).canEdit)

        viewModel.selectWorkforce(TaskWorkforce.SITE_SUPERVISORS)

        assertEquals(TaskWorkforce.SITE_SUPERVISORS, server.taskQueries.last().workforce)
        assertEquals(0, dashboard.calls)
    }

    @Test
    fun `a company role without the list permission sees nothing and asks nothing`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY_ROLE, Permission.TASK_MAIN_ADD)

        assertFalse(viewModel.state.value.canView)
        viewModel.refresh()
        assertTrue(server.calls.isEmpty())
        // Adding also needs the list permission.
        assertFalse(viewModel(AccountType.COMPANY_ROLE, Permission.TASK_MAIN_LIST).state.value.canAdd)
    }

    @Test
    fun `a site supervisor has the site and employee tabs with the dashboard's badges`() = runTest {
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR)

        assertTrue(viewModel.state.value.isSiteSupervisor)
        assertFalse(viewModel.state.value.showsWorkforceTabs)
        assertEquals(1, dashboard.calls)
        assertEquals(TaskWorkforce.EMPLOYEES, server.taskQueries.single().workforce)
    }

    @Test
    fun `the search is sent in lower case once the user stops typing`() = runTest {
        val viewModel = viewModel()

        viewModel.search.type("  North GATE ")
        advanceTimeBy(501)
        runCurrent()

        assertEquals("north gate", server.taskQueries.last().search)
    }

    @Test
    fun `the filter is applied, then cleared, and a list opened for a site keeps its site`() = runTest {
        val viewModel = viewModel(route = TaskListRoute(siteId = "site-9"))

        viewModel.openFilter()
        val sheet = checkNotNull(viewModel.state.value.filterSheet)
        // The site cannot be changed on a list opened for one site.
        assertFalse(sheet.showsSite)
        assertEquals(listOf("employees"), lookups.calls)
        viewModel.chooseType(TaskType.WEEKLY)
        viewModel.chooseActive(TaskActiveStatus.INACTIVE)
        viewModel.chooseAwaitingApproval(true)
        viewModel.applyFilter()

        val query = server.taskQueries.last()
        assertEquals(TaskType.WEEKLY, query.filter.type)
        assertEquals(TaskActiveStatus.INACTIVE, query.filter.active)
        assertTrue(query.filter.awaitingApproval)
        assertEquals("site-9", query.siteId)

        viewModel.clearFilter()
        assertFalse(server.taskQueries.last().filter.isApplied)
        assertEquals("site-9", server.taskQueries.last().siteId)
    }

    @Test
    fun `the creator deletes a task after confirming`() = runTest {
        server.tasks = { listOf(managedTask("t-1"), managedTask("t-2")) }
        val shown = record(messenger)
        val viewModel = viewModel()

        viewModel.askToDelete(viewModel.state.value.list.items.first())
        viewModel.confirmDelete()

        assertTrue("deleteTask(t-1)" in server.calls)
        assertEquals(listOf("t-2"), viewModel.state.value.list.items.map { it.id })
        assertEquals(listOf(AppMessage(uiText(R.string.task_deleted_successfully), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `someone else's task can neither be changed nor deleted`() = runTest {
        server.tasks = { listOf(managedTask("t-1", creator = "someone")) }
        val viewModel = viewModel()
        val task = viewModel.state.value.list.items.single()

        viewModel.askToDelete(task)
        viewModel.edit(task)

        assertNull(viewModel.state.value.deleting)
        assertNull(records.task("t-1"))
    }

    @Test
    fun `editing hands the task to the form through the records`() = runTest {
        server.tasks = { listOf(managedTask("t-1")) }
        val viewModel = viewModel()

        viewModel.edit(viewModel.state.value.list.items.single())

        assertEquals(TaskListEvent.OpenForm(TaskFormMode.EDIT, TaskWorkforce.EMPLOYEES, "t-1"), viewModel.events.first())
        assertEquals("t-1", records.task("t-1")?.id)
        viewModel.add()
        assertEquals(TaskListEvent.OpenForm(TaskFormMode.ADD, TaskWorkforce.EMPLOYEES), viewModel.events.first())
    }

    @Test
    fun `the export is narrowed like the list and saved`() = runTest {
        val shown = record(messenger)
        val viewModel = viewModel()

        viewModel.export(ExportFormat.EXCEL)

        assertTrue("exportTasks(EXCEL)" in server.calls)
        assertTrue(files.saved.single().file.name.startsWith("task-summary-"))
        assertEquals(uiText(R.string.file_downloaded_successfully), shown.single().text)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class AssignedTasksViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedTaskRepository()
    private val home = ScriptedHomeRepository()
    private val records = TaskRecords()

    @Test
    fun `before the check-in the empty list says why, and after it the plain empty text returns`() = runTest {
        val viewModel = AssignedTasksViewModel(server, home, records, signedInSession(testUser(AccountType.GUARD)), TestTime(NOW), testMediaUrls, remembersFilters = false)

        viewModel.refresh()
        assertTrue(viewModel.state.value.needsCheckIn)

        home.attendanceAnswer = { listOf(DailyAttendance(id = "a-1", attendances = listOf(AttendancePunch(id = "p-1", checkIn = NOW)))) }
        viewModel.refresh()
        assertFalse(viewModel.state.value.needsCheckIn)

        home.attendanceAnswer = { throw ApiException.NoConnection() }
        viewModel.refresh()
        assertFalse("an unknown check-in keeps the plain text", viewModel.state.value.needsCheckIn)
    }

    @Test
    fun `the company is never told to check in`() = runTest {
        val viewModel = AssignedTasksViewModel(server, home, records, signedInSession(testUser(AccountType.COMPANY)), TestTime(NOW), testMediaUrls, remembersFilters = false)
        viewModel.refresh()
        assertFalse(viewModel.state.value.needsCheckIn)
        assertTrue(home.calls.isEmpty())
    }

    @Test
    fun `the assigned days load when shown, open through the records, and show an update in place`() = runTest {
        server.assigned = listOf(TaskDay(id = "d-1", status = 1), TaskDay(id = "d-2", status = 1))
        val viewModel = AssignedTasksViewModel(server, home, records, signedInSession(testUser(AccountType.GUARD)), TestTime(NOW), testMediaUrls, remembersFilters = false)
        assertTrue(server.calls.isEmpty())

        viewModel.refresh()
        assertEquals(listOf("d-1", "d-2"), viewModel.state.value.list.items.map { it.id })

        viewModel.open(viewModel.state.value.list.items.first())
        assertEquals(AssignedTasksEvent.OpenDay("d-1"), viewModel.events.first())
        assertEquals("d-1", records.day("d-1")?.id)

        records.recordUpdate(TaskDay(id = "d-1", status = TaskStatus.IN_PROGRESS.value))
        assertEquals(listOf(2, 1), viewModel.state.value.list.items.map { it.status })
    }

    @Test
    fun `the site tab of a site supervisor filters its days`() = runTest {
        val viewModel = AssignedTasksViewModel(server, home, records, signedInSession(testUser(AccountType.SITE_SUPERVISOR)), TestTime(NOW), testMediaUrls, remembersFilters = true)

        viewModel.openFilter()
        viewModel.chooseType(TaskType.ONE_TIME)
        viewModel.chooseStatus(TaskStatus.COMPLETED)
        viewModel.chooseAwaitingApproval(true)
        viewModel.applyFilter()

        val (_, filter) = server.assignedQueries.last()
        assertEquals(TaskType.ONE_TIME, filter.type)
        assertEquals(TaskStatus.COMPLETED, filter.status)
        assertTrue(filter.awaitingApproval)
        assertTrue(viewModel.state.value.filter.isApplied)
    }

    @Test
    fun `the site tab keeps its filter for the session, and the list without a filter button never starts on it`() = runTest {
        val session = signedInSession(testUser(AccountType.SITE_SUPERVISOR))
        val siteTab = AssignedTasksViewModel(server, home, records, session, TestTime(NOW), testMediaUrls, remembersFilters = true)
        siteTab.openFilter()
        siteTab.chooseStatus(TaskStatus.COMPLETED)
        siteTab.applyFilter()

        val ownTasks = AssignedTasksViewModel(server, home, records, session, TestTime(NOW), testMediaUrls, remembersFilters = false)
        assertFalse(ownTasks.state.value.filter.isApplied)
        val reopened = AssignedTasksViewModel(server, home, records, session, TestTime(NOW), testMediaUrls, remembersFilters = true)
        assertEquals(TaskStatus.COMPLETED, reopened.state.value.filter.status)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class TaskPenaltiesViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedTaskRepository()
    private val messenger = AppMessenger()
    private val dashboard = ScriptedDashboardRepository()

    private fun row(id: String, decision: Int?) = TaskPenaltyRecord(
        id = id,
        incompletePenaltyDecision = decision,
        incompletePenaltyAmount = 5.0,
        guard = TaskPenaltyRef(id = "g-1", name = "Omar"),
        task = TaskPenaltyRef(id = "t-$id", title = "Patrol"),
    )

    private suspend fun viewModel(type: AccountType = AccountType.COMPANY, vararg permissions: Permission): TaskPenaltiesViewModel {
        val session = signedInSession(testUser(type), *permissions)
        return TaskPenaltiesViewModel(server, session, pendingCountsOf(session, dashboard), TestTime(NOW), messenger)
    }

    @Test
    fun `the list starts without a workforce, as the server's default, and a tab names one`() = runTest {
        val viewModel = viewModel()

        assertNull(server.penaltyQueries.single().workforce)
        assertEquals(TaskWorkforce.EMPLOYEES, viewModel.state.value.workforce)
        viewModel.selectWorkforce(TaskWorkforce.SITE_SUPERVISORS)
        assertEquals(TaskWorkforce.SITE_SUPERVISORS, server.penaltyQueries.last().workforce)
    }

    @Test
    fun `a company role needs the list permission to see it and the review permission to revoke`() = runTest {
        assertFalse(viewModel(AccountType.COMPANY_ROLE).state.value.canView)
        assertTrue(server.calls.isEmpty())
        val viewer = viewModel(AccountType.COMPANY_ROLE, Permission.PENALTY_LIST)
        assertTrue(viewer.state.value.canView)
        assertFalse(viewer.state.value.canRevoke)
        assertTrue(viewModel(AccountType.COMPANY_ROLE, Permission.PENALTY_LIST, Permission.PENALTY_REVIEW).state.value.canRevoke)
        // A site supervisor lists, never revokes.
        assertFalse(viewModel(AccountType.SITE_SUPERVISOR).state.value.canRevoke)
    }

    @Test
    fun `revoking needs a reason with a Latin letter, then marks the row revoked`() = runTest {
        server.penaltyRows = listOf(row("d-1", 1), row("d-2", 2))
        val shown = record(messenger)
        val viewModel = viewModel()
        val applied = viewModel.state.value.list.items.first()
        assertTrue(viewModel.state.value.canRevoke(applied))
        assertFalse(viewModel.state.value.canRevoke(viewModel.state.value.list.items.last()))

        viewModel.askToRevoke(applied)
        viewModel.revokeReason.type("خطأ")
        viewModel.confirmRevoke()
        assertEquals(RevokeReasonError.NO_LATIN_LETTER, viewModel.state.value.revoke?.error)
        assertFalse(server.calls.any { it.startsWith("revoke") })

        viewModel.revokeReason.type(" Wrong person ")
        viewModel.confirmRevoke()

        assertTrue("revoke(d-1, Wrong person)" in server.calls)
        val revoked = viewModel.state.value.list.items.first()
        assertEquals(TaskPenaltyDecision.REVOKED.value, revoked.incompletePenaltyDecision)
        assertEquals("Wrong person", revoked.incompletePenaltyComments)
        assertEquals(NOW, revoked.incompletePenaltyDecidedAt)
        assertNull(viewModel.state.value.revoke)
        assertEquals(listOf(AppMessage(uiText(R.string.penalty_revoked_successfully), MessageKind.SUCCESS)), shown)
        assertEquals(1, dashboard.calls)
    }

    @Test
    fun `a revoked row leaves a list filtered to applied penalties, a refusal keeps it`() = runTest {
        server.penaltyRows = listOf(row("d-1", 1))
        val viewModel = viewModel()
        viewModel.openFilter()
        viewModel.chooseDecision(TaskPenaltyDecision.APPLIED)
        viewModel.applyFilter()
        assertEquals(TaskPenaltyFilter(decision = TaskPenaltyDecision.APPLIED), server.penaltyQueries.last().filter)

        server.changeFailure = httpFailure(400, "Salary released")
        viewModel.askToRevoke(viewModel.state.value.list.items.single())
        viewModel.revokeReason.type("Wrong person")
        viewModel.confirmRevoke()
        assertEquals(1, viewModel.state.value.list.items.size)

        server.changeFailure = null
        viewModel.confirmRevoke()
        assertTrue(viewModel.state.value.list.items.isEmpty())
    }

    @Test
    fun `a row opens its task's days`() = runTest {
        server.penaltyRows = listOf(row("d-1", 1))
        val viewModel = viewModel()

        viewModel.open(viewModel.state.value.list.items.single())

        assertEquals(TaskPenaltiesEvent.OpenTask("t-d-1"), viewModel.events.first())
    }
}
