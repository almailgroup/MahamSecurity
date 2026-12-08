package solutions.maham.feature.home

import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlin.time.Duration.Companion.minutes
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.attendance.PunchGate
import solutions.maham.core.chat.ChatHub
import solutions.maham.core.home.AvailabilityOverview
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AppNotification
import solutions.maham.core.model.DashboardData
import solutions.maham.core.model.EmployeeCounts
import solutions.maham.core.model.NotificationLeave
import solutions.maham.core.model.NotificationType
import solutions.maham.core.model.PersonSummary
import solutions.maham.core.model.RunningSchedule
import solutions.maham.core.model.User
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.core.realtime.ActiveSosAlerts
import solutions.maham.core.realtime.RealtimeSession
import solutions.maham.core.realtime.UnreadNotifications
import solutions.maham.core.session.SessionManager
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MESSAGE_BANNER_TAG
import solutions.maham.designsystem.message.MessageEffect
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.notifications.NotificationsFeature
import solutions.maham.feature.notifications.NotificationsViewModel
import solutions.maham.feature.profile.ProfileFeature
import solutions.maham.feature.profile.ProfileViewModel
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.SignedInNavHost
import solutions.maham.testing.FakeDeviceLocator
import solutions.maham.testing.FakeSocketClient
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedAccountRepository
import solutions.maham.testing.ScriptedHomeRepository
import solutions.maham.testing.ScriptedNotificationRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

/**
 * Home and the notification list as the app wires them: the real features in the real
 * signed-in navigation, on a real session. Only the server, the socket, the location and Hilt
 * are replaced.
 */
class HomeFlowTest : ScreenTest() {

    private val time = TestTime(Instant.parse("2026-03-10T12:00:00Z"))
    private val accounts = ScriptedAccountRepository()
    private val home = ScriptedHomeRepository()
    private val notifications = ScriptedNotificationRepository()
    private val socket = FakeSocketClient()
    private val unread = UnreadNotifications()
    private val sosAlerts = ActiveSosAlerts(socket, now = { time.now })
    private val messenger = AppMessenger()
    private lateinit var sessionManager: SessionManager
    private lateinit var realtime: RealtimeSession
    private var navigation by mutableStateOf(MainNavigationState())

    private val features = FeatureRegistry.of(
        listOf(
            AppFeature { app ->
                HomeFeature().register(app) {
                    viewModel {
                        HomeViewModel(
                            sessionManager, home, AvailabilityOverview(home), sosAlerts, unread, realtime,
                            FakeDeviceLocator(), testMediaUrls, messenger, time, PunchGate(), notifications, pendingCountsOf(sessionManager),
                        )
                    }
                }
            },
            AppFeature { app ->
                NotificationsFeature().register(app) {
                    viewModel { NotificationsViewModel(notifications, sessionManager, testMediaUrls, messenger) }
                }
            },
            AppFeature { app ->
                ProfileFeature().register(app) {
                    viewModel {
                        ProfileViewModel(sessionManager, pendingCountsOf(sessionManager), accounts, testMediaUrls, messenger, ChatHub(FakeSocketClient()))
                    }
                }
            },
        ),
    )

    /** Signs [user] in and shows the shell, which opens on Home. */
    private fun open(user: User) {
        sessionManager = runBlocking { signedInSession(user, accounts = accounts) }
        realtime = RealtimeSession(socket, sessionManager, pendingCountsOf(sessionManager), unread, sosAlerts)
        navigation = MainNavigationState(MainDestination.forAccountType(user.accountType), MainDestination.HOME)
        compose.setContent {
            MahamTheme {
                val messages = remember { SnackbarHostState() }
                MessageEffect(messenger.messages, messages)
                SignedInNavHost(
                    navigation = navigation,
                    features = features,
                    onSelectTab = { destination ->
                        val offered = destination in navigation.destinations
                        if (offered) navigation = navigation.copy(selected = destination)
                        offered
                    },
                    onBackOnShell = { navigation = navigation.copy(selected = MainDestination.HOME) },
                    messages = messages,
                )
            }
        }
    }

    private fun tap(text: String) = compose.onNode(hasText(text) and hasClickAction()).performScrollTo().performClick()

    private fun assertNotAvailable() =
        compose.onNodeWithText(string(R.string.feature_unavailable_title)).assertIsDisplayed()

    private fun leaveRequest(id: String) = AppNotification(
        id = id,
        notificationType = NotificationType.LEAVE_APPLIED.value,
        isRead = false,
        createdAt = time.now - 5.minutes,
        sender = PersonSummary(name = "Omar"),
        leaves = NotificationLeave(id = "leave-1", totalDays = 2.0),
    )

    @Test
    fun `the shell opens on the company's dashboard, loaded from the server`() {
        home.dashboardAnswer = { DashboardData(guard = EmployeeCounts(80, 2)) }

        open(testUser(AccountType.COMPANY))

        compose.onNodeWithText("Aisha Rahman").assertIsDisplayed()
        compose.onNodeWithText("80").assertIsDisplayed()
        assertTrue("dashboard" in home.calls)
        assertTrue("opening Home connects the socket", socket.isConnected)
    }

    @Test
    fun `the avatar opens the profile menu, and coming back loads Home again`() {
        open(testUser(AccountType.COMPANY))
        val loadsBefore = home.calls.count { it == "dashboard" }

        compose.onNodeWithContentDescription(string(R.string.user_profile)).performClick()
        compose.onNodeWithText("aisha@example.com").assertIsDisplayed()
        pressBack()

        compose.onNodeWithText(string(R.string.main_features)).performScrollTo().assertIsDisplayed()
        assertEquals(loadsBefore + 1, home.calls.count { it == "dashboard" })
    }

    @Test
    fun `the bell shows the unread count from the socket and opens the notifications`() {
        notifications.stored = listOf(leaveRequest("n-1"))
        open(testUser(AccountType.COMPANY))

        unread.report(1)
        compose.onNodeWithText("1").assertIsDisplayed()
        compose.onNodeWithContentDescription(string(R.string.notification_screen_title)).performClick()

        compose.onNodeWithText(string(R.string.leave_applied)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.total_days_leave_request_submitted, "Omar", "2")).assertIsDisplayed()
    }

    @Test
    fun `tapping a notification marks it as read and opens its destination, not built yet`() {
        notifications.stored = listOf(leaveRequest("n-1"))
        open(testUser(AccountType.COMPANY))
        compose.onNodeWithContentDescription(string(R.string.notification_screen_title)).performClick()

        compose.onNodeWithText(string(R.string.leave_applied)).performClick()

        assertNotAvailable()
        assertEquals("markRead(n-1)", notifications.calls.last())
        pressBack()
        compose.onNodeWithText(string(R.string.leave_applied)).assertIsDisplayed()
    }

    @Test
    fun `the check-in button opens the attendance route, whose screen is not part of this test`() {
        home.runningScheduleAnswer = { RunningSchedule(id = "schedule-1") }
        open(testUser(AccountType.GUARD).copy(profileImage = "profile/me.jpg"))

        tap(string(R.string.attendance_check_in))

        assertNotAvailable()
        pressBack()
        compose.onNodeWithText(string(R.string.total_hours)).assertIsDisplayed()
    }

    @Test
    fun `a guard's More button opens the profile menu, where every line stays`() {
        open(testUser(AccountType.GUARD))

        tap(string(R.string.home_more))

        compose.onNodeWithText("aisha@example.com").assertIsDisplayed()
        compose.onNodeWithText(string(R.string.payslips)).performScrollTo().assertIsDisplayed()
        assertEquals(MainDestination.HOME, navigation.selected)
    }

    @Test
    fun `a guard's name, not only the avatar, opens the profile menu`() {
        open(testUser(AccountType.GUARD))

        compose.onNodeWithText("Aisha Rahman").performClick()

        compose.onNodeWithText("aisha@example.com").assertIsDisplayed()
    }

    @Test
    fun `a dashboard card opens its screen, not built yet`() {
        open(testUser(AccountType.COMPANY))
        tap(string(R.string.site))
        assertNotAvailable()
    }

    @Test
    fun `a site supervisor may open SOS from the bar`() {
        open(testUser(AccountType.SITE_SUPERVISOR))

        compose.onNodeWithContentDescription(string(R.string.sos)).performClick()

        assertNotAvailable()
    }

    @Test
    fun `a guard who is not checked in is told why SOS does not open, with a button that starts the check-in`() {
        home.runningScheduleAnswer = { RunningSchedule(id = "schedule-1") }
        open(testUser(AccountType.GUARD).copy(profileImage = "profile/me.jpg"))

        compose.onNodeWithContentDescription(string(R.string.sos)).performClick()

        compose.onNodeWithText(string(R.string.sos_alert_message)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.total_hours)).assertIsDisplayed()

        // The banner's button, not the one on the card.
        compose.onNode(hasText(string(R.string.attendance_check_in)) and hasClickAction() and hasAnyAncestor(hasTestTag(MESSAGE_BANNER_TAG)))
            .performClick()
        assertNotAvailable()
    }

    @Test
    fun `an unread selfie reminder of today is a card on Home that opens it and marks it read`() {
        notifications.stored = listOf(
            AppNotification(
                id = "n-9",
                message = "Please confirm your presence at the site.",
                notificationType = NotificationType.ATTENDANCE_ALERT.value,
                isRead = false,
                createdAt = time.now - 5.minutes,
                attendanceId = "att-1",
                selfieReminderId = "rem-1",
            ),
        )
        open(testUser(AccountType.GUARD))

        compose.onNodeWithText("Please confirm your presence at the site.").assertIsDisplayed()
        tap(string(R.string.capture_selfie))

        assertNotAvailable()
        compose.waitUntil { "markRead(n-9)" in notifications.calls }
        pressBack()
        compose.onNodeWithText(string(R.string.capture_selfie)).assertDoesNotExist()
    }
}
