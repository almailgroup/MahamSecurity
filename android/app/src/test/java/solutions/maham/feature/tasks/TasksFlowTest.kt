package solutions.maham.feature.tasks

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.TaskDay
import solutions.maham.core.model.TaskPenaltyRecord
import solutions.maham.core.model.TaskPenaltyRef
import solutions.maham.core.model.TaskPerson
import solutions.maham.core.model.User
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.core.session.SessionManager
import solutions.maham.core.task.TaskRecords
import solutions.maham.core.task.TaskStatus
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageEffect
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.AttendanceScanRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.SignedInNavHost
import solutions.maham.navigation.TaskDetailsRoute
import solutions.maham.navigation.TaskListRoute
import solutions.maham.navigation.TaskPenaltiesRoute
import solutions.maham.testing.FakeDeviceLocator
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedHomeRepository
import solutions.maham.testing.ScriptedLookupRepository
import solutions.maham.testing.ScriptedTaskRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

/**
 * The task screens as the app wires them: the real feature in the real signed-in navigation, on
 * a real session. Only the server and Hilt are replaced.
 */
class TasksFlowTest : ScreenTest() {

    private val time = TestTime(Instant.parse("2026-12-02T10:00:00Z"))
    private val server = ScriptedTaskRepository()
    private val home = ScriptedHomeRepository()
    private val records = TaskRecords()
    private val messenger = AppMessenger()
    private lateinit var sessionManager: SessionManager
    private var navigation by mutableStateOf(MainNavigationState())

    private val viewModels = object : TaskViewModels {
        @Composable
        override fun assigned(remembersFilters: Boolean) =
            viewModel { AssignedTasksViewModel(server, home, records, sessionManager, time, testMediaUrls, remembersFilters) }

        @Composable
        override fun assignedDay(route: AssignedTaskDayRoute) =
            viewModel { AssignedTaskDayViewModel(route.dayId, server, home, records, sessionManager, time, testMediaUrls, messenger) }

        @Composable
        override fun dayUpdate(route: TaskDayUpdateRoute) =
            viewModel { TaskDayUpdateViewModel(route.dayId, server, ScriptedUploadRepository(), records, messenger, route.completes) }

        @Composable
        override fun list(route: TaskListRoute) = viewModel {
            TaskListViewModel(
                route, server, ScriptedLookupRepository(), records, sessionManager, pendingCountsOf(sessionManager), time,
                testMediaUrls, messenger, FakeExportFileStore(),
            )
        }

        @Composable
        override fun days(route: TaskDetailsRoute) = viewModel {
            TaskDaysViewModel(
                route, server, records, sessionManager, pendingCountsOf(sessionManager), FakeDeviceLocator(), time, testMediaUrls,
                messenger, FakeExportFileStore(),
            )
        }

        @Composable
        override fun form(route: TaskFormRoute) = viewModel {
            TaskFormViewModel(route, server, ScriptedLookupRepository(), ScriptedUploadRepository(), records, sessionManager, time, testMediaUrls, messenger)
        }

        @Composable override fun penalties() = viewModel { TaskPenaltiesViewModel(server, sessionManager, pendingCountsOf(sessionManager), time, messenger) }
    }

    private val features by lazy {
        FeatureRegistry.of(
            listOf(
                // Stands in for Home, the profile menu and a notification: the ways the app reaches these screens.
                AppFeature { app ->
                    app.tab(MainDestination.HOME) { navigator ->
                        Column {
                            TextButton(onClick = { navigator.open(TaskListRoute()) }) { Text("to task list") }
                            TextButton(onClick = { navigator.open(TaskDetailsRoute("t-1")) }) { Text("to task notification") }
                            TextButton(onClick = { navigator.open(TaskPenaltiesRoute) }) { Text("to task penalties") }
                        }
                    }
                },
                AppFeature { app -> TasksFeature(messenger).register(app, viewModels) },
                // Stands in for the attendance feature, whose scanner the empty Tasks tab opens.
                AppFeature { app ->
                    app.signedInScreens {
                        screen<AttendanceScanRoute> { route -> Text("scanner, check-out ${route.checkOut}") }
                    }
                },
            ),
        )
    }

    private fun open(user: User, tab: MainDestination = MainDestination.HOME) {
        sessionManager = runBlocking { signedInSession(user.copy(attendanceTimezone = "Asia/Kuwait")) }
        navigation = MainNavigationState(MainDestination.forAccountType(user.accountType), tab)
        compose.setContent {
            MahamTheme {
                val messages = remember { SnackbarHostState() }
                MessageEffect(messenger.messages, messages)
                SignedInNavHost(navigation = navigation, features = features, onSelectTab = { false }, onBackOnShell = {}, messages = messages)
            }
        }
    }

    private fun tap(text: String) = compose.onNode(hasText(text) and hasClickAction()).performClick()

    @Test
    fun `a guard's Tasks tab lists the assigned days and opens one with In-progress, Complete and Update Task`() {
        server.assigned = listOf(TaskDay(id = "d-1", status = TaskStatus.PENDING.value, task = managedTask("t-1"), guard = TaskPerson(name = "Omar")))
        open(testUser(AccountType.GUARD), MainDestination.TASKS)

        compose.onNodeWithText(string(R.string.tasks)).assertIsDisplayed()
        tap("Patrol t-1")

        compose.onNodeWithText(string(R.string.task_details)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.inprogress)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.complete)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.update_task)).assertIsDisplayed()
    }

    @Test
    fun `Complete opens the form with Complete chosen`() {
        server.assigned = listOf(TaskDay(id = "d-1", status = TaskStatus.IN_PROGRESS.value, task = managedTask("t-1"), guard = TaskPerson(name = "Omar")))
        home.attendanceAnswer = { listOf(DailyAttendance(id = "a-1", attendances = listOf(AttendancePunch(id = "p-1", checkIn = time.now)))) }
        open(testUser(AccountType.GUARD), MainDestination.TASKS)
        tap("Patrol t-1")

        tap(string(R.string.complete))

        compose.onNodeWithText(string(R.string.submit)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.complete)).assertIsDisplayed()
    }

    @Test
    fun `before the check-in the empty Tasks tab says why and its Check-in opens the scanner`() {
        open(testUser(AccountType.GUARD), MainDestination.TASKS)

        compose.onNodeWithText(string(R.string.tasks_check_in_first)).assertIsDisplayed()
        tap(string(R.string.attendance_check_in))

        compose.onNodeWithText("scanner, check-out false").assertIsDisplayed()
    }

    @Test
    fun `the company's task list leads to a task's days`() {
        server.tasks = { listOf(managedTask("t-1")) }
        server.days = listOf(TaskDay(id = "d-1", status = TaskStatus.COMPLETED.value, isApproved = 0, task = managedTask("t-1")))
        open(testUser(AccountType.COMPANY))

        tap("to task list")
        compose.onNodeWithText("Patrol t-1").assertIsDisplayed()
        compose.onNodeWithContentDescription(string(R.string.task_details)).performClick()

        compose.onNodeWithText(string(R.string.approve)).performScrollTo().assertIsDisplayed()
        assertTrue("taskDays(t-1, 1)" in server.calls)
    }

    @Test
    fun `a notification opens a task's days, and the task penalties open their list`() {
        server.penaltyRows = listOf(
            TaskPenaltyRecord(id = "d-1", incompletePenaltyDecision = 1, guard = TaskPenaltyRef(name = "Omar"), task = TaskPenaltyRef(id = "t-1", title = "Patrol")),
        )
        open(testUser(AccountType.COMPANY))

        tap("to task notification")
        compose.onNodeWithText(string(R.string.no_task_details_found)).assertIsDisplayed()
        pressBack()

        tap("to task penalties")
        compose.onNodeWithText(string(R.string.task_penalties)).assertIsDisplayed()
        compose.onNodeWithText("Omar").assertIsDisplayed()
        compose.onNodeWithText(string(R.string.revoke)).assertIsDisplayed()
    }
}
