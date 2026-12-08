package solutions.maham.feature.tasks

import java.io.File
import java.time.LocalDate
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
import solutions.maham.core.location.DevicePlace
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.LocalizedText
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.model.TaskAttempt
import solutions.maham.core.model.Permission
import solutions.maham.core.model.TaskDay
import solutions.maham.core.model.TaskPerson
import solutions.maham.core.task.LocalFile
import solutions.maham.core.task.TaskDayAction
import solutions.maham.core.task.TaskDayUpdateRequest
import solutions.maham.core.task.TaskPenaltyRequest
import solutions.maham.core.task.TaskRecords
import solutions.maham.core.task.TaskStatus
import solutions.maham.core.task.TaskTextError
import solutions.maham.core.task.UploadedDocument
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.navigation.TaskDetailsRoute
import solutions.maham.testing.FakeDeviceLocator
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.ScriptedDashboardRepository
import solutions.maham.testing.ScriptedHomeRepository
import solutions.maham.testing.ScriptedTaskRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val NOW = Instant.parse("2026-12-02T10:00:00Z")
private val PAST = Instant.parse("2026-11-30T10:00:00Z")

@OptIn(ExperimentalCoroutinesApi::class)
class TaskDaysViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedTaskRepository()
    private val records = TaskRecords()
    private val messenger = AppMessenger()
    private val dashboard = ScriptedDashboardRepository()
    private val locator = FakeDeviceLocator(permission = false, place = DevicePlace(29.3, 47.9, null))

    private suspend fun viewModel(type: AccountType = AccountType.COMPANY, vararg permissions: Permission): TaskDaysViewModel {
        val session = signedInSession(testUser(type), *permissions)
        return TaskDaysViewModel(
            TaskDetailsRoute("t-1"), server, records, session, pendingCountsOf(session, dashboard), locator, TestTime(NOW),
            testMediaUrls, messenger, FakeExportFileStore(),
        )
    }

    private fun completedDay(id: String = "d-1") =
        TaskDay(id = id, status = TaskStatus.COMPLETED.value, isApproved = 0, task = managedTask("t-1"), guard = TaskPerson(id = "g-1", name = "Omar"))

    private fun overdueDay(id: String = "d-2") =
        TaskDay(id = id, status = TaskStatus.PENDING.value, deadlineAt = PAST, task = managedTask("t-1", creator = "x"), guard = TaskPerson(id = "g-1", name = "Omar"))

    @Test
    fun `a company role needs both task keys to see the days`() = runTest {
        assertFalse(viewModel(AccountType.COMPANY_ROLE, Permission.TASK_SCHEDULED_LIST).state.value.canView)
        assertTrue(server.calls.isEmpty())
        assertTrue(viewModel(AccountType.COMPANY_ROLE, Permission.TASK_MAIN_LIST, Permission.TASK_SCHEDULED_LIST).state.value.canView)
        assertEquals(listOf("taskDays(t-1, 1)"), server.calls)
    }

    @Test
    fun `approving a completed day reloads the days and the badges`() = runTest {
        server.days = listOf(completedDay())
        val viewModel = viewModel()
        val day = viewModel.state.value.list.items.single()
        assertTrue(TaskDayAction.APPROVE in viewModel.state.value.actionsOf(day))

        viewModel.perform(TaskDayAction.APPROVE, day)
        assertTrue(viewModel.state.value.confirmation is TaskDayConfirmation.Approve)
        viewModel.confirm()

        assertTrue("approveDay(d-1)" in server.calls)
        assertEquals(2, server.calls.count { it.startsWith("taskDays") })
        assertEquals(1, dashboard.calls)
        assertNull(viewModel.state.value.confirmation)
    }

    @Test
    fun `an action the day does not offer is ignored`() = runTest {
        server.days = listOf(completedDay())
        val viewModel = viewModel()

        viewModel.perform(TaskDayAction.DELETE, viewModel.state.value.list.items.single())

        assertNull(viewModel.state.value.confirmation)
    }

    @Test
    fun `a reschedule needs a reason and a day, then moves the day`() = runTest {
        server.days = listOf(completedDay())
        val viewModel = viewModel()
        viewModel.perform(TaskDayAction.RESCHEDULE, viewModel.state.value.list.items.single())

        viewModel.submitReschedule()
        val dialog = checkNotNull(viewModel.state.value.reschedule)
        assertTrue(dialog.showsErrors && dialog.dateMissing)
        assertFalse(server.calls.any { it.startsWith("rescheduleDay") })

        viewModel.rescheduleReason.type("The gate was locked all day")
        viewModel.chooseRescheduleDate(LocalDate.of(2026, 12, 9))
        viewModel.submitReschedule()

        assertTrue("rescheduleDay(d-1, The gate was locked all day, 2026-12-09)" in server.calls)
        assertNull(viewModel.state.value.reschedule)
    }

    @Test
    fun `the company applies a penalty without its location`() = runTest {
        server.days = listOf(overdueDay())
        server.options = listOf(PenaltyOption(id = "opt-1", title = LocalizedText(mapOf("en" to "Late")), amount = 7.5))
        val viewModel = viewModel()
        val day = viewModel.state.value.list.items.single()
        assertTrue(TaskDayAction.APPLY_PENALTY in viewModel.state.value.actionsOf(day))

        viewModel.perform(TaskDayAction.APPLY_PENALTY, day)
        val sheet = checkNotNull(viewModel.state.value.penalty)
        assertEquals(LocationPhase.NOT_NEEDED, sheet.location)
        assertEquals("Omar", sheet.employeeName)

        viewModel.submitPenalty()
        assertTrue(server.penalties.isEmpty())

        viewModel.choosePenaltyOption(checkNotNull(viewModel.state.value.penalty).options.single())
        assertEquals("7.50", viewModel.penaltyAmount.text.toString())
        viewModel.penaltyComments.type("Not done at all")
        viewModel.submitPenalty()

        assertEquals(listOf(TaskPenaltyRequest("d-2", "g-1", 7.5, "Not done at all", "opt-1")), server.penalties)
        assertNull(viewModel.state.value.penalty)
    }

    @Test
    fun `a company role is asked for the location first and sends it`() = runTest {
        server.days = listOf(overdueDay())
        server.options = listOf(PenaltyOption(id = "opt-1", amount = 3.0))
        val viewModel = viewModel(AccountType.COMPANY_ROLE, Permission.TASK_MAIN_LIST, Permission.TASK_SCHEDULED_LIST)

        viewModel.perform(TaskDayAction.APPLY_PENALTY, viewModel.state.value.list.items.single())
        assertEquals(TaskDaysEvent.AskLocationPermission, viewModel.events.first())
        assertEquals(LocationPhase.NEEDS_PERMISSION, viewModel.state.value.penalty?.location)

        viewModel.choosePenaltyOption(checkNotNull(viewModel.state.value.penalty).options.single())
        viewModel.penaltyComments.type("Not done at all")
        viewModel.onLocationPermission(false)
        val shown = record(messenger)
        viewModel.submitPenalty()
        assertEquals(listOf(AppMessage(uiText(R.string.location_required), MessageKind.ERROR)), shown)

        locator.permission = true
        viewModel.onLocationPermission(true)
        assertEquals(LocationPhase.FOUND, viewModel.state.value.penalty?.location)
        viewModel.submitPenalty()

        assertEquals(29.3, server.penalties.single().latitude)
        assertEquals(47.9, server.penalties.single().longitude)
    }

    @Test
    fun `deleting a pending day takes it out of the list`() = runTest {
        server.days = listOf(TaskDay(id = "d-3", status = 1, task = managedTask("t-1")), completedDay())
        val shown = record(messenger)
        val viewModel = viewModel()

        viewModel.perform(TaskDayAction.DELETE, viewModel.state.value.list.items.first())
        viewModel.confirm()

        assertTrue("deleteDay(d-3)" in server.calls)
        assertEquals(listOf("d-1"), viewModel.state.value.list.items.map { it.id })
        assertEquals(listOf(AppMessage(uiText(R.string.task_detail_delete_successfully), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `add task hands the day to the form, an earlier attempt shows no actions`() = runTest {
        val moved = completedDay().copy(attempts = listOf(TaskAttempt(status = 3), TaskAttempt(status = 3)))
        server.days = listOf(moved)
        val viewModel = viewModel()
        val day = viewModel.state.value.list.items.single()

        viewModel.selectAttempt(day, 0)
        assertTrue(viewModel.state.value.actionsOf(day).isEmpty())
        viewModel.refresh()
        assertEquals(1, viewModel.state.value.attemptOf(day))

        viewModel.perform(TaskDayAction.ADD_TASK, day)
        assertEquals(TaskDaysEvent.AddTask("d-1"), viewModel.events.first())
        assertEquals("d-1", records.day("d-1")?.id)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class AssignedTaskDayViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedTaskRepository()
    private val home = ScriptedHomeRepository()
    private val records = TaskRecords()
    private val messenger = AppMessenger()

    private suspend fun viewModel(type: AccountType = AccountType.GUARD) = AssignedTaskDayViewModel(
        "d-1", server, home, records, signedInSession(testUser(type)), TestTime(NOW), testMediaUrls, messenger,
    )

    @Test
    fun `the day comes from the list, or from the server when the list did not hand it over`() = runTest {
        records.rememberDay(TaskDay(id = "d-1", status = 2))
        assertEquals(2, viewModel().state.value.day?.status)
        assertTrue(server.calls.isEmpty())

        server.dayAnswer = { TaskDay(id = it, status = 1) }
        val fresh = AssignedTaskDayViewModel("d-9", server, home, TaskRecords(), signedInSession(testUser(AccountType.GUARD)), TestTime(NOW), testMediaUrls, messenger)
        assertEquals(1, fresh.state.value.day?.status)
        assertEquals(listOf("assignedDay(d-9)"), server.calls)
    }

    @Test
    fun `update opens the form only while checked in`() = runTest {
        records.rememberDay(TaskDay(id = "d-1", status = 1))
        val shown = record(messenger)
        val viewModel = viewModel()
        assertTrue(viewModel.state.value.canUpdate)

        viewModel.update()
        assertEquals(
            listOf(AppMessage(uiText(R.string.to_change_task_status_please_ensure_you_have_checked_in), MessageKind.ERROR)),
            shown,
        )

        home.attendanceAnswer = { listOf(DailyAttendance(id = "a-1", attendances = listOf(AttendancePunch(id = "p-1", checkIn = PAST)))) }
        viewModel.update()
        assertEquals(AssignedTaskDayEvent.OpenUpdate("d-1"), viewModel.events.first())
    }

    private fun checkIn() {
        home.attendanceAnswer = { listOf(DailyAttendance(id = "a-1", attendances = listOf(AttendancePunch(id = "p-1", checkIn = PAST)))) }
    }

    @Test
    fun `In-progress sends the status at once while checked in, and the day shows it`() = runTest {
        records.rememberDay(TaskDay(id = "d-1", status = TaskStatus.PENDING.value))
        server.dayAnswer = { TaskDay(id = it, status = TaskStatus.IN_PROGRESS.value) }
        val shown = record(messenger)
        val viewModel = viewModel()
        assertTrue(viewModel.state.value.canStart)
        assertTrue(viewModel.state.value.canComplete)

        viewModel.start()
        assertTrue("nothing is sent before the check-in", server.updates.isEmpty())

        checkIn()
        viewModel.start()

        assertEquals(listOf(TaskDayUpdateRequest(taskId = "d-1", type = 1, status = 2)), server.updates)
        assertEquals(TaskStatus.IN_PROGRESS.value, viewModel.state.value.day?.status)
        assertFalse("a day in progress is not started again", viewModel.state.value.canStart)
        assertEquals(AppMessage(uiText(R.string.task_updated_successfully), MessageKind.SUCCESS), shown.last())
    }

    @Test
    fun `Complete opens the form on Complete while checked in`() = runTest {
        records.rememberDay(TaskDay(id = "d-1", status = TaskStatus.IN_PROGRESS.value))
        val viewModel = viewModel()
        assertFalse(viewModel.state.value.canStart)

        checkIn()
        viewModel.complete()

        assertEquals(AssignedTaskDayEvent.OpenUpdate("d-1", completes = true), viewModel.events.first())
        assertTrue(server.updates.isEmpty())
    }

    @Test
    fun `a site supervisor reads an employee's day without updating it`() = runTest {
        records.rememberDay(TaskDay(id = "d-1", status = 1, task = managedTask("t-1")))

        assertFalse(viewModel(AccountType.SITE_SUPERVISOR).state.value.canUpdate)
    }

    @Test
    fun `an update made on the form shows at once, with the newest attempt`() = runTest {
        records.rememberDay(TaskDay(id = "d-1", status = 1, deadlineAt = Instant.parse("2026-12-03T00:00:00Z")))
        val viewModel = viewModel()

        records.recordUpdate(TaskDay(id = "d-1", status = 2, attempts = listOf(TaskAttempt(), TaskAttempt())))

        assertEquals(2, viewModel.state.value.day?.status)
        assertEquals(1, viewModel.state.value.attemptIndex)
        assertEquals(Instant.parse("2026-12-03T00:00:00Z"), viewModel.state.value.day?.deadlineAt)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class TaskDayUpdateViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedTaskRepository()
    private val uploads = ScriptedUploadRepository().apply { answer = { "document/stored.jpg" } }
    private val records = TaskRecords()
    private val messenger = AppMessenger()

    private fun viewModel() = TaskDayUpdateViewModel("d-1", server, uploads, records, messenger)

    private val photo = LocalFile(File("build/a.jpg").path, "a.jpg", "image/jpeg", 2048)

    @Test
    fun `completing without a file is refused before anything is sent`() = runTest {
        records.rememberDay(TaskDay(id = "d-1", status = 2))
        val shown = record(messenger)
        val viewModel = viewModel()

        viewModel.chooseStatus(TaskStatus.COMPLETED)
        assertEquals(TaskTextError.REQUIRED, viewModel.state.value.draft?.shownNoteError)
        viewModel.submit()

        assertEquals(listOf(AppMessage(uiText(R.string.please_select_document), MessageKind.ERROR)), shown)
        assertTrue(server.updates.isEmpty())
    }

    @Test
    fun `the first pick takes photos only, then also PDF files`() = runTest {
        records.rememberDay(TaskDay(id = "d-1", status = 2))
        val shown = record(messenger)
        val viewModel = viewModel()

        viewModel.addFiles(listOf(LocalFile("/x/a.pdf", "a.pdf", "application/pdf", 10)))
        assertTrue(viewModel.state.value.draft?.files.isNullOrEmpty())
        assertEquals(listOf(AppMessage(uiText(R.string.files_unsupported_type_desc), MessageKind.ERROR)), shown)

        viewModel.addFiles(listOf(photo))
        viewModel.addFiles(listOf(LocalFile("/x/a.pdf", "a.pdf", "application/pdf", 10)))
        assertEquals(listOf("a.jpg", "a.pdf"), viewModel.state.value.draft?.files?.map { it.name })
    }

    @Test
    fun `completing uploads the files, sends both, reads the day again and announces it`() = runTest {
        records.rememberDay(TaskDay(id = "d-1", status = 2, deadlineAt = Instant.parse("2026-12-03T00:00:00Z")))
        server.dayAnswer = { TaskDay(id = it, status = 3) }
        val shown = record(messenger)
        val viewModel = viewModel()

        viewModel.chooseStatus(TaskStatus.COMPLETED)
        viewModel.note.type("All gates locked")
        viewModel.addFiles(listOf(photo))
        viewModel.submit()

        assertEquals(
            listOf(TaskDayUpdateRequest("d-1", 3, 3, "All gates locked", listOf(UploadedDocument("document/stored.jpg", "a.jpg", 2048, "image/jpeg")))),
            server.updates,
        )
        assertEquals("document", uploads.uploads.single().folder)
        assertEquals(TaskDayUpdateEvent.Done(refreshed = true), viewModel.events.first())
        assertEquals(3, records.updatedDay.value?.status)
        assertEquals(Instant.parse("2026-12-03T00:00:00Z"), records.updatedDay.value?.deadlineAt)
        assertEquals(listOf(AppMessage(uiText(R.string.task_updated_successfully), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `opened from Complete it starts on Complete with the camera, and the note waits for typing`() = runTest {
        records.rememberDay(TaskDay(id = "d-1", status = TaskStatus.IN_PROGRESS.value))
        server.dayAnswer = { TaskDay(id = it, status = 3) }
        val viewModel = TaskDayUpdateViewModel("d-1", server, uploads, records, messenger, completes = true)

        val state = viewModel.state.value
        assertEquals(TaskStatus.COMPLETED, state.draft?.status)
        assertNull(state.draft?.shownNoteError)
        assertTrue(state.photoFirst)
        assertTrue(state.takesPhotoNow)
        viewModel.photoTaken()
        assertFalse("the camera opens once", viewModel.state.value.takesPhotoNow)

        viewModel.addFiles(listOf(photo))
        viewModel.note.type("All gates locked")
        viewModel.submit()

        assertEquals(TaskStatus.COMPLETED.value, server.updates.single().status)
    }

    @Test
    fun `nothing changed reads as saved and leads back to the list`() = runTest {
        records.rememberDay(TaskDay(id = "d-1", status = 2))
        val viewModel = viewModel()

        viewModel.submit()

        assertTrue(server.updates.isEmpty())
        assertEquals(TaskDayUpdateEvent.Done(refreshed = false), viewModel.events.first())
    }

    @Test
    fun `a day that cannot be read again after the update sends the user back to the list`() = runTest {
        records.rememberDay(TaskDay(id = "d-1", status = 1))
        server.dayAnswer = { throw httpFailure(404, "Not found") }
        val viewModel = viewModel()

        viewModel.chooseStatus(TaskStatus.IN_PROGRESS)
        viewModel.submit()

        assertEquals(listOf(TaskDayUpdateRequest("d-1", 1, 2)), server.updates)
        assertEquals(TaskDayUpdateEvent.Done(refreshed = false), viewModel.events.first())
    }
}
