package solutions.maham.feature.tasks

import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.ActiveSchedule
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteSupervisorOption
import solutions.maham.core.model.TaskDay
import solutions.maham.core.model.TaskPerson
import solutions.maham.core.task.LocalFile
import solutions.maham.core.task.TaskAssignee
import solutions.maham.core.task.TaskChoice
import solutions.maham.core.task.TaskFormMode
import solutions.maham.core.task.TaskPriority
import solutions.maham.core.task.TaskRecords
import solutions.maham.core.task.TaskRequest
import solutions.maham.core.task.TaskType
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.core.task.UploadedDocument
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedLookupRepository
import solutions.maham.testing.ScriptedTaskRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

@OptIn(ExperimentalCoroutinesApi::class)
class TaskFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val now = Instant.parse("2026-12-02T10:00:00Z")
    private val today: LocalDate = LocalDate.ofInstant(java.time.Instant.ofEpochSecond(now.epochSeconds), ZoneId.systemDefault())
    private val server = ScriptedTaskRepository()
    private val lookups = ScriptedLookupRepository(
        employees = listOf(
            EmployeeOption(id = "g-1", name = "Omar", email = "omar@example.com", isActive = 1),
            EmployeeOption(id = "g-2", name = "Old", isActive = 2),
        ),
    )
    private val uploads = ScriptedUploadRepository().apply { answer = { "document/brief.pdf" } }
    private val records = TaskRecords()
    private val messenger = AppMessenger()
    private val schedule = ActiveSchedule(scheduleId = "s-1", label = "North | 01-Dec-2026 → 31-Dec-2026")

    private suspend fun viewModel(route: TaskFormRoute, type: AccountType = AccountType.COMPANY, vararg permissions: Permission) =
        TaskFormViewModel(route, server, lookups, uploads, records, signedInSession(testUser(type), *permissions), TestTime(now), testMediaUrls, messenger)

    @Test
    fun `a new employee's task offers the active employees and picks their only schedule`() = runTest {
        server.schedules = { listOf(schedule) }
        val viewModel = viewModel(TaskFormRoute(TaskFormMode.ADD.name, workforce = 5))

        assertEquals(listOf(TaskAssignee("g-1", "Omar (omar@example.com)")), viewModel.state.value.assignees)
        assertTrue(viewModel.state.value.showsAssigneeType)
        assertFalse(viewModel.state.value.canSave)

        viewModel.chooseAssignee(viewModel.state.value.assignees.single())

        assertEquals("activeSchedules(g-1)", server.calls.last())
        assertEquals(schedule, viewModel.state.value.draft.schedule)
    }

    @Test
    fun `a filled-in form uploads its files and creates the task`() = runTest {
        server.schedules = { listOf(schedule, schedule.copy(scheduleId = "s-2")) }
        val shown = record(messenger)
        val viewModel = viewModel(TaskFormRoute(TaskFormMode.ADD.name, workforce = 5))

        viewModel.chooseType(TaskType.ONE_TIME)
        viewModel.title.type("Check gates")
        viewModel.chooseAssignee(viewModel.state.value.assignees.single())
        // Two schedules: the user picks one.
        assertNull(viewModel.state.value.draft.schedule)
        viewModel.chooseSchedule(schedule)
        viewModel.chooseStartDate(today.plusDays(1))
        viewModel.choosePriority(TaskPriority.URGENT)
        viewModel.description.type("Walk the north gates")
        viewModel.onFilesPicked(listOf(LocalFile("/cache/brief.pdf", "brief.pdf", "application/pdf", 100)))
        assertTrue(viewModel.state.value.canSave)

        viewModel.save()

        assertEquals(
            listOf(
                TaskRequest(
                    title = "Check gates",
                    userType = 5,
                    guardId = "g-1",
                    scheduleId = "s-1",
                    description = "Walk the north gates",
                    startDate = today.plusDays(1).toString(),
                    type = 3,
                    priority = 4,
                    taskDocument = listOf(UploadedDocument("document/brief.pdf", "brief.pdf", 100, "document")),
                ),
            ),
            server.saved,
        )
        assertEquals(TaskFormEvent.Saved, viewModel.events.first())
        assertEquals(listOf(AppMessage(uiText(R.string.task_created_successfully), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `a tap on the unfinished form shows the texts' and empty pickers' messages and sends nothing`() = runTest {
        server.schedules = { listOf(schedule, schedule.copy(scheduleId = "s-2")) }
        val viewModel = viewModel(TaskFormRoute(TaskFormMode.ADD.name, workforce = 5))
        assertTrue(viewModel.state.value.canAskForMissing)
        assertEquals(emptySet<TaskChoice>(), viewModel.state.value.missingChoices)
        assertFalse(viewModel.state.value.showsAllErrors)

        viewModel.showAllErrors()

        val asked = viewModel.state.value
        assertEquals(setOf(TaskChoice.ASSIGNEE), asked.missingChoices)
        assertTrue(asked.showsAllErrors)
        assertTrue(asked.draft.titleError != null && asked.draft.descriptionError != null)
        // Once there is an assignee with two schedules, the schedule is the one left to pick.
        viewModel.chooseAssignee(asked.assignees.single())
        assertEquals(setOf(TaskChoice.SCHEDULE), viewModel.state.value.missingChoices)
        assertTrue(server.saved.isEmpty())
    }

    @Test
    fun `a short title shows its error once typed, and a past start cannot be picked`() = runTest {
        val viewModel = viewModel(TaskFormRoute(TaskFormMode.ADD.name))
        assertFalse(viewModel.state.value.draft.titleTouched)

        viewModel.title.type("Gate")

        assertTrue(viewModel.state.value.draft.titleTouched)
        assertTrue(viewModel.state.value.draft.titleError != null)
        assertEquals(today, viewModel.dateRange(TaskFormDate.START).start)
        viewModel.chooseStartDate(today.plusDays(3))
        assertEquals(today.plusDays(3), viewModel.dateRange(TaskFormDate.END).start)
    }

    @Test
    fun `the end can be picked only after the start`() = runTest {
        // A new task starts today, so its start is there from the first moment; an extra task
        // for a day starts without one.
        records.rememberDay(TaskDay(id = "d-1", task = managedTask("t-1"), guard = TaskPerson(id = "g-1", name = "Omar")))
        val shown = record(messenger)
        val viewModel = viewModel(TaskFormRoute(TaskFormMode.EXTRA.name, dayId = "d-1"))

        viewModel.pickEndDate()

        assertNull(viewModel.state.value.pickingDate)
        assertEquals(listOf(AppMessage(uiText(R.string.please_select_start_date_first), MessageKind.ERROR)), shown)
    }

    @Test
    fun `a new task starts as one time, of medium priority, today on the company's clock`() = runTest {
        val viewModel = viewModel(TaskFormRoute(TaskFormMode.ADD.name))

        val draft = viewModel.state.value.draft
        assertEquals(TaskType.ONE_TIME, draft.type)
        assertEquals(TaskPriority.MEDIUM, draft.priority)
        assertEquals(viewModel.state.value.today, draft.startDate)
        viewModel.pickEndDate()
        assertNull("a one-time task has no end", viewModel.state.value.draft.endDate)
    }

    @Test
    fun `a site supervisor assigns to employees only, the company to the tab's people`() = runTest {
        val supervisor = viewModel(TaskFormRoute(TaskFormMode.ADD.name, workforce = 8), AccountType.SITE_SUPERVISOR)
        assertEquals(TaskWorkforce.EMPLOYEES, supervisor.state.value.draft.workforce)
        assertFalse(supervisor.state.value.showsAssigneeType)

        server.supervisors = listOf(SiteSupervisorOption(id = "ss-1", name = "Sara"))
        val company = viewModel(TaskFormRoute(TaskFormMode.ADD.name, workforce = 8))
        assertEquals(TaskWorkforce.SITE_SUPERVISORS, company.state.value.draft.workforce)
        assertEquals(listOf(TaskAssignee("ss-1", "Sara")), company.state.value.assignees)
    }

    @Test
    fun `a company role without the add permission cannot open the form`() = runTest {
        val viewModel = viewModel(TaskFormRoute(TaskFormMode.ADD.name), AccountType.COMPANY_ROLE, Permission.TASK_MAIN_LIST)

        assertFalse(viewModel.state.value.canOpen)
        assertTrue(lookups.calls.isEmpty())
    }

    @Test
    fun `an unchanged edit reads as saved, a changed one sends the whole task`() = runTest {
        val task = managedTask("t-1").copy(scheduleId = "s-9", description = "Walk the fence line", priority = 2, startDate = now, endDate = Instant.parse("2027-01-31T10:00:00Z"))
        records.rememberTask(task)
        val shown = record(messenger)
        val viewModel = viewModel(TaskFormRoute(TaskFormMode.EDIT.name, taskId = "t-1"))
        assertTrue(viewModel.state.value.canSave)

        viewModel.save()
        assertTrue(server.saved.isEmpty())
        assertEquals(TaskFormEvent.Saved, viewModel.events.first())

        viewModel.choosePriority(TaskPriority.LOW)
        viewModel.save()

        val request = server.saved.single()
        assertEquals("t-1", request.taskId)
        assertEquals("s-9", request.scheduleId)
        assertEquals("g-1", request.guardId)
        assertEquals(1, request.priority)
        assertEquals(
            listOf(
                AppMessage(uiText(R.string.task_updated_successfully), MessageKind.SUCCESS),
                AppMessage(uiText(R.string.task_updated_successfully), MessageKind.SUCCESS),
            ),
            shown,
        )
    }

    @Test
    fun `an edit of a task the app no longer knows cannot be filled in`() = runTest {
        assertTrue(viewModel(TaskFormRoute(TaskFormMode.EDIT.name, taskId = "gone")).state.value.missing)
    }

    @Test
    fun `a further task is for the day's person, with their schedules and medium priority`() = runTest {
        server.schedules = { listOf(schedule) }
        records.rememberDay(TaskDay(id = "d-1", task = managedTask("t-1"), guard = TaskPerson(id = "g-1", name = "Omar")))
        val viewModel = viewModel(TaskFormRoute(TaskFormMode.EXTRA.name, dayId = "d-1"))

        val draft = viewModel.state.value.draft
        assertEquals(TaskAssignee("g-1", "Omar"), draft.assignee)
        assertEquals(TaskPriority.MEDIUM, draft.priority)
        assertEquals(schedule, draft.schedule)
        assertTrue(lookups.calls.isEmpty())
        // The person cannot be changed.
        viewModel.openPicker(TaskFormPicker.ASSIGNEE)
        assertNull(viewModel.state.value.picker)
    }
}
