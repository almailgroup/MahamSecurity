package solutions.maham.feature.attendance.records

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
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasScrollToNodeAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.attendance.AttendanceChanges
import solutions.maham.core.attendance.AttendanceWorkforce
import solutions.maham.core.attendance.OpenedAttendanceDay
import solutions.maham.core.chat.ChatHub
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.ApprovalRequest
import solutions.maham.core.model.ApprovalStatus
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.AttendanceSchedule
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.PendingManualEntryRequest
import solutions.maham.core.model.Permission
import solutions.maham.core.model.PersonSummary
import solutions.maham.core.model.User
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.core.session.SessionManager
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageEffect
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.profile.ProfileFeature
import solutions.maham.feature.profile.ProfileRoute
import solutions.maham.feature.profile.ProfileViewModel
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.AttendanceDayRoute
import solutions.maham.navigation.AttendanceInfoRoute
import solutions.maham.navigation.AttendanceRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.MyAttendanceRoute
import solutions.maham.navigation.SignedInNavHost
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.FakeSocketClient
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedAccountRepository
import solutions.maham.testing.ScriptedAttendanceRepository
import solutions.maham.testing.ScriptedHomeRepository
import solutions.maham.testing.ScriptedLookupRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

/**
 * The attendance records as the app wires them: the real feature and the real profile menu in
 * the real signed-in navigation, on a real session. Only the server and Hilt are replaced.
 */
class AttendanceRecordsFlowTest : ScreenTest() {

    // 15:00 on the 12th of November in Kuwait.
    private val time = TestTime(Instant.parse("2026-11-12T12:00:00Z"))
    private val accounts = ScriptedAccountRepository()
    private val home = ScriptedHomeRepository()
    private val server = ScriptedAttendanceRepository()
    private val lookups = ScriptedLookupRepository()
    private val opened = OpenedAttendanceDay()
    private val changes = AttendanceChanges()
    private val files = FakeExportFileStore()
    private val messenger = AppMessenger()
    private lateinit var sessionManager: SessionManager
    private var navigation by mutableStateOf(MainNavigationState())

    private val viewModels = object : AttendanceRecordsViewModels {
        @Composable
        override fun own() = viewModel { OwnAttendanceViewModel(home, sessionManager, time) }

        @Composable
        override fun ownDay(route: AttendanceInfoRoute) = viewModel { OwnAttendanceDayViewModel(route, server, sessionManager) }

        @Composable
        override fun employees(route: AttendanceRoute) = viewModel {
            EmployeeAttendanceViewModel(
                route, server, lookups, sessionManager, opened, time, testMediaUrls, messenger, files, changes,
            )
        }

        @Composable
        override fun day(route: AttendanceDayRoute) = viewModel {
            AttendanceDayViewModel(route, server, sessionManager, opened, time, testMediaUrls, messenger, changes)
        }
    }

    private val features by lazy {
        FeatureRegistry.of(
            listOf(
                // Stands in for Home: the ways the app reaches these screens.
                AppFeature { app ->
                    app.tab(MainDestination.HOME) { navigator ->
                        Column {
                            TextButton(onClick = { navigator.open(ProfileRoute) }) { Text("to profile") }
                            TextButton(onClick = { navigator.open(AttendanceRoute()) }) { Text("to attendance") }
                            TextButton(onClick = { navigator.open(MyAttendanceRoute) }) { Text("to my attendance") }
                            // What the arrow of Home's attendance card does.
                            TextButton(onClick = { navigator.open(AttendanceInfoRoute(attendanceId = "day-1")) }) {
                                Text("to my day")
                            }
                        }
                    }
                },
                AppFeature { app ->
                    ProfileFeature().register(app) {
                        viewModel {
                            ProfileViewModel(sessionManager, pendingCountsOf(sessionManager), accounts, testMediaUrls, messenger, ChatHub(FakeSocketClient()))
                        }
                    }
                },
                AppFeature { app -> AttendanceRecordsFeature(sessionManager, messenger).register(app, viewModels) },
            ),
        )
    }

    private fun open(user: User, vararg permissions: Permission) {
        sessionManager = runBlocking {
            signedInSession(user.copy(attendanceTimezone = "Asia/Kuwait"), *permissions, accounts = accounts)
        }
        navigation = MainNavigationState(MainDestination.forAccountType(user.accountType), MainDestination.HOME)
        compose.setContent {
            MahamTheme {
                val messages = remember { SnackbarHostState() }
                MessageEffect(messenger.messages, messages)
                SignedInNavHost(
                    navigation = navigation,
                    features = features,
                    onSelectTab = { false },
                    onBackOnShell = {},
                    messages = messages,
                )
            }
        }
    }

    private val day = DailyAttendance(
        id = "day-1",
        date = Instant.parse("2026-11-09T21:00:00Z"),
        effectiveMinutes = 470,
        grossMinutes = 480,
        guard = PersonSummary(id = "guard-1", name = "Omar Hassan"),
        schedule = AttendanceSchedule(id = "schedule-1"),
        attendances = listOf(
            AttendancePunch(
                id = "p-1",
                checkIn = Instant.parse("2026-11-10T05:00:00Z"),
                checkOut = Instant.parse("2026-11-10T13:00:00Z"),
            ),
        ),
    )

    /** One of the buttons that stand in for Home. */
    private fun go(text: String) = compose.onNodeWithText(text).performClick()

    private fun tap(text: String) = compose.onNode(hasText(text) and hasClickAction()).performScrollTo().performClick()

    /** A button outside the screen's scrolling content: in a dialog or on a message. */
    private fun button(text: String) = compose.onNode(hasText(text) and hasClickAction())

    private fun tapInList(text: String) {
        compose.onNode(hasScrollToNodeAction()).performScrollToNode(hasText(text) and hasClickAction())
        compose.onNode(hasText(text) and hasClickAction()).performClick()
    }

    private fun assertNotAvailable() =
        compose.onNodeWithText(string(R.string.feature_unavailable_title)).assertIsDisplayed()

    @Test
    fun `a guard reaches the own attendance from the profile menu`() {
        home.attendanceAnswer = { listOf(day.copy(guard = null, autoAttendanceStatus = 1)) }
        open(testUser(AccountType.GUARD))

        go("to profile")
        tap(string(R.string.attendance))

        compose.onNodeWithText(string(R.string.thirty_days)).assertIsDisplayed()
        compose.onNodeWithText("7h 50m").assertIsDisplayed()
        assertEquals(listOf("attendance(2026-10-13..2026-11-12)"), home.calls)
        assertTrue(server.dayRequests.isEmpty())

        pressBack()
        compose.onNodeWithText(string(R.string.logout), substring = true).assertExists()
    }

    @Test
    fun `the arrow of Home's attendance card opens the own day, and from there the own list`() {
        server.dayAnswer = { day.copy(guard = null) }
        open(testUser(AccountType.GUARD))

        go("to my day")
        compose.onNodeWithText(string(R.string.attendance_info)).assertIsDisplayed()
        compose.onNodeWithText("08:00:00 AM").assertIsDisplayed()
        assertEquals(listOf("day-1"), server.dayLookups)

        compose.onNodeWithContentDescription(string(R.string.attendance)).performClick()
        compose.onNodeWithText(string(R.string.thirty_days)).assertIsDisplayed()
        assertEquals(listOf("attendance(2026-10-13..2026-11-12)"), home.calls)

        pressBack()
        compose.onNodeWithText(string(R.string.attendance_info)).assertIsDisplayed()
    }

    @Test
    fun `a company opens a day from the list, and its ways into later stages are not available yet`() {
        server.storedDays = { listOf(day) }
        server.dayAnswer = { day }
        open(testUser(AccountType.COMPANY))

        go("to attendance")
        compose.onNodeWithText(string(R.string.employees)).assertIsDisplayed()
        compose.onNodeWithText("Omar Hassan").performClick()

        compose.onNodeWithText(string(R.string.view_attendance_info)).assertIsDisplayed()
        assertEquals(listOf("day-1"), server.dayLookups)

        compose.onNode(hasScrollToNodeAction()).performScrollToNode(hasText(string(R.string.attendance_records)))
        compose.onNodeWithContentDescription(string(R.string.add)).performClick()
        assertNotAvailable()

        pressBack()
        compose.onNodeWithText(string(R.string.view_attendance_info)).assertIsDisplayed()
        pressBack()
        compose.onNodeWithText("Omar Hassan").assertIsDisplayed()
    }

    @Test
    fun `a company removes a check-in, and the list is fresh on the way back`() {
        server.storedDays = { listOf(day) }
        server.dayAnswer = { day }
        open(testUser(AccountType.COMPANY))
        go("to attendance")
        compose.onNodeWithText("Omar Hassan").performClick()
        compose.onNodeWithText(string(R.string.view_attendance_info)).assertIsDisplayed()
        // What the server holds once the check-in is gone.
        server.dayAnswer = { day.copy(attendances = emptyList(), effectiveMinutes = 0, grossMinutes = 0) }
        server.storedDays = { listOf(day.copy(attendances = emptyList(), effectiveMinutes = 0, grossMinutes = 0)) }

        compose.onNode(hasScrollToNodeAction()).performScrollToNode(hasContentDescription(string(R.string.delete)))
        compose.onNodeWithContentDescription(string(R.string.delete)).performClick()
        compose.onNodeWithText(string(R.string.delete_desc)).assertIsDisplayed()
        button(string(R.string.delete)).performClick()

        assertEquals(listOf("p-1"), server.deletedRecords)
        compose.onNodeWithText(string(R.string.attendance_deleted_successfully)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.delete_desc)).assertDoesNotExist()
        assertEquals(listOf("day-1", "day-1"), server.dayLookups)

        pressBack()
        compose.onNodeWithText("Omar Hassan").assertIsDisplayed()
        assertEquals(2, server.dayRequests.size)
        compose.onAllNodesWithText("00h 00m").onFirst().assertIsDisplayed()
    }

    @Test
    fun `a company exports the list and opens the file from the message`() {
        server.storedDays = { listOf(day) }
        open(testUser(AccountType.COMPANY))
        go("to attendance")

        compose.onNodeWithContentDescription(string(R.string.download)).performClick()
        compose.onNodeWithText(string(R.string.export_format_excel)).performClick()

        assertEquals(listOf(ExportFormat.EXCEL), server.exports.map { it.format })
        compose.onNodeWithText(string(R.string.file_downloaded_successfully)).assertIsDisplayed()
        button(string(R.string.open)).performClick()
        assertEquals(files.saved.map { it.file }, files.opened)
    }

    @Test
    fun `the answer to an approval and the review of a manual request lead to later stages too`() {
        val waiting = day.copy(
            pendingManualEntryRequests = listOf(PendingManualEntryRequest(id = "m-1", actionType = 4)),
            attendances = listOf(
                day.attendances.single().copy(
                    checkInApprovalRequest = ApprovalRequest("a-1", ApprovalStatus.PENDING, ApprovalStatus.PENDING),
                ),
            ),
        )
        server.storedDays = { listOf(waiting) }
        server.dayAnswer = { waiting }
        open(testUser(AccountType.COMPANY))
        go("to attendance")
        compose.onNodeWithText("Omar Hassan").performClick()

        tapInList(string(R.string.review_request))
        assertNotAvailable()
        pressBack()

        tapInList(string(R.string.approve))
        assertNotAvailable()
    }

    @Test
    fun `a site supervisor has the own attendance and the employees' attendance`() {
        server.storedDays = { listOf(day) }
        open(testUser(AccountType.SITE_SUPERVISOR))

        go("to my attendance")
        compose.onNodeWithText(string(R.string.thirty_days)).assertIsDisplayed()
        assertEquals(1, home.calls.size)
        pressBack()

        go("to attendance")
        compose.onNodeWithText("${string(R.string.employee)} ${string(R.string.attendance)}").assertIsDisplayed()
        compose.onNodeWithText("Omar Hassan").assertIsDisplayed()
        assertEquals(listOf(AttendanceWorkforce.EMPLOYEES), server.dayRequests.map { it.workforce })
        assertEquals(listOf("employees"), lookups.calls)
    }

    @Test
    fun `a company role without the permission is turned away`() {
        open(testUser(AccountType.COMPANY_ROLE))

        go("to attendance")

        compose.onNodeWithText(string(R.string.access_denied)).assertIsDisplayed()
        assertTrue(server.dayRequests.isEmpty())
        tap(string(R.string.go_back))
        compose.onNodeWithText("to attendance").assertIsDisplayed()
    }

    @Test
    fun `a company role with the permission sees the list`() {
        server.storedDays = { listOf(day) }
        open(testUser(AccountType.COMPANY_ROLE), Permission.ATTENDANCE_LIST)

        go("to attendance")

        compose.onNodeWithText("Omar Hassan").assertIsDisplayed()
    }
}
