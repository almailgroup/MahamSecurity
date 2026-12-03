package solutions.maham.feature.notifications

import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.onNodeWithText
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.NotificationType
import solutions.maham.core.model.User
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.core.notification.NotificationDestination
import solutions.maham.core.push.NotificationTaps
import solutions.maham.core.push.PushPayload
import solutions.maham.core.session.SessionManager
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.AppNavigator
import solutions.maham.navigation.ChatRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.LeaveDetailsRoute
import solutions.maham.navigation.MyAnnouncementsRoute
import solutions.maham.navigation.SignedInNavHost
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedAccountRepository
import solutions.maham.testing.ScriptedNotificationRepository
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

/** Where a tapped notification leads, and that it gets there from the real signed-in navigation. */
class NotificationTapTest : ScreenTest() {

    private class RecordingNavigator : AppNavigator {
        val calls = mutableListOf<Any>()

        override fun open(route: Any) {
            calls += route
        }

        override fun selectTab(destination: MainDestination): Boolean {
            calls += destination
            return true
        }

        override fun replace(route: Any) = error("not expected")

        override fun back(): Boolean = error("not expected")

        override fun backToRoot() = error("not expected")

        override fun backWithResult(key: String, value: Any): Boolean = error("not expected")
    }

    private fun navigateTo(destination: NotificationDestination): List<Any> =
        RecordingNavigator().apply { openFromNotification(destination) }.calls

    @Test
    fun `a destination opens on top of Home and the notification list, as in the Flutter app`() {
        assertEquals(
            listOf(MainDestination.HOME, NotificationsRoute, LeaveDetailsRoute("leave-1")),
            navigateTo(NotificationDestination.LeaveDetails("leave-1")),
        )
    }

    @Test
    fun `the announcements open from Home directly`() {
        assertEquals(listOf(MainDestination.HOME, MyAnnouncementsRoute), navigateTo(NotificationDestination.MyAnnouncements))
    }

    @Test
    fun `a chat push opens its conversation from Home directly, as the Flutter app does`() {
        assertEquals(
            listOf(MainDestination.HOME, ChatRoute(commonId = "a_b", senderId = "u-2")),
            navigateTo(NotificationDestination.Chat("a_b", "u-2")),
        )
    }

    @Test
    fun `Home closes everything above the shell and selects Home`() {
        assertEquals(listOf<Any>(MainDestination.HOME), navigateTo(NotificationDestination.Home))
    }

    @Test
    fun `a notification without a destination leaves the app where it was`() {
        assertTrue(navigateTo(NotificationDestination.None).isEmpty())
    }

    private val accounts = ScriptedAccountRepository()
    private val notifications = ScriptedNotificationRepository()
    private val messenger = AppMessenger()
    private lateinit var sessionManager: SessionManager
    private lateinit var taps: NotificationTaps
    private lateinit var user: User
    private var navigation by mutableStateOf(MainNavigationState())

    private fun signIn(type: AccountType, selected: MainDestination = MainDestination.HOME) {
        user = testUser(type)
        sessionManager = runBlocking { signedInSession(user, accounts = accounts) }
        taps = NotificationTaps({ sessionManager.state.value }, notifications)
        navigation = MainNavigationState(MainDestination.forAccountType(type), selected)
    }

    private fun showShell() {
        val features = FeatureRegistry.of(
            listOf(
                AppFeature { app ->
                    app.tab(MainDestination.HOME) { Text("Home tab") }
                    app.tab(MainDestination.SETTING) { Text("Settings tab") }
                },
                AppFeature { app ->
                    NotificationsFeature().register(app) {
                        viewModel { NotificationsViewModel(notifications, sessionManager, testMediaUrls, messenger) }
                    }
                },
                NotificationTapFeature(taps),
            ),
        )
        compose.setContent {
            MahamTheme {
                SignedInNavHost(
                    navigation = navigation,
                    features = features,
                    onSelectTab = { destination ->
                        val offered = destination in navigation.destinations
                        if (offered) navigation = navigation.copy(selected = destination)
                        offered
                    },
                    onBackOnShell = { navigation = navigation.copy(selected = MainDestination.HOME) },
                    messages = remember { SnackbarHostState() },
                )
            }
        }
    }

    private fun leaveApproved() = PushPayload(
        mapOf(
            "notificationType" to NotificationType.APPROVE_LEAVE.value.toString(),
            "_id" to "n-1",
            "userId" to checkNotNull(user.id),
            "leaveId" to "leave-1",
        ),
    )

    @Test
    fun `a tap that started the app opens its screen once the shell is there, and marks it read`() {
        signIn(AccountType.GUARD)
        taps.post(leaveApproved())

        showShell()

        // The leave screens are not built yet.
        compose.onNodeWithText(string(R.string.feature_unavailable_title)).assertIsDisplayed()
        compose.waitUntil { "markRead(n-1)" in notifications.calls }

        pressBack()
        compose.onNodeWithText(string(R.string.notification_screen_title)).assertIsDisplayed()
        pressBack()
        compose.onNodeWithText("Home tab").assertIsDisplayed()
    }

    @Test
    fun `a tap while the app is open leads a guard Home from another tab`() {
        signIn(AccountType.GUARD, selected = MainDestination.SETTING)
        showShell()
        compose.onNodeWithText("Settings tab").assertIsDisplayed()

        compose.runOnUiThread {
            taps.post(
                PushPayload(
                    mapOf(
                        "notificationType" to NotificationType.ATTENDANCE_APPROVAL_GRANTED.value.toString(),
                        "userId" to checkNotNull(user.id),
                    ),
                ),
            )
        }

        compose.onNodeWithText("Home tab").assertIsDisplayed()
        assertEquals(MainDestination.HOME, navigation.selected)
    }
}
