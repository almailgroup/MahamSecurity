package solutions.maham.feature.attendance

import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.attendance.PunchGate
import solutions.maham.core.attendance.SelfieVerificationRequest
import solutions.maham.core.location.DevicePlace
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.NotificationType
import solutions.maham.core.model.User
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.core.push.NotificationTaps
import solutions.maham.core.push.PushPayload
import solutions.maham.core.session.SessionManager
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageEffect
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.notifications.NotificationTapFeature
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.SelfieVerificationRoute
import solutions.maham.navigation.SignedInNavHost
import solutions.maham.testing.FakeAttendanceCameras
import solutions.maham.testing.FakeCameraPermission
import solutions.maham.testing.FakeDeviceLocator
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedAccountRepository
import solutions.maham.testing.ScriptedAttendanceRepository
import solutions.maham.testing.ScriptedHomeRepository
import solutions.maham.testing.ScriptedNotificationRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

/**
 * The selfie a reminder asks for, as the app wires it: a tap on the push in the system tray opens
 * the real screen in the real signed-in navigation, and sending goes back where it came from.
 */
class SelfieVerificationFlowTest : ScreenTest() {

    private val time = TestTime(Instant.parse("2026-03-10T12:00:00Z"))
    private val accounts = ScriptedAccountRepository()
    private val notifications = ScriptedNotificationRepository()
    private val home = ScriptedHomeRepository()
    private val attendance = ScriptedAttendanceRepository()
    private val uploads = ScriptedUploadRepository()
    private val messenger = AppMessenger()
    private val cameras = FakeAttendanceCameras()
    private val locator = FakeDeviceLocator(place = DevicePlace(latitude = 29.3760, longitude = 47.9775, address = null))
    private lateinit var sessionManager: SessionManager
    private lateinit var taps: NotificationTaps
    private lateinit var user: User
    private var navigation by mutableStateOf(MainNavigationState())

    private fun open(type: AccountType) {
        user = testUser(type)
        sessionManager = runBlocking { signedInSession(user, accounts = accounts) }
        taps = NotificationTaps({ sessionManager.state.value }, notifications)
        navigation = MainNavigationState(MainDestination.forAccountType(type), MainDestination.HOME)
        val features = FeatureRegistry.of(
            listOf(
                AppFeature { app -> app.tab(MainDestination.HOME) { Text("Home tab") } },
                AppFeature { app ->
                    AttendanceFeature(cameras, PunchGate()).register(
                        app,
                        object : AttendanceViewModels {
                            @Composable
                            override fun flow(): AttendanceFlowViewModel = error("not opened here")

                            @Composable
                            override fun selfieVerification(route: SelfieVerificationRoute): SelfieVerificationViewModel = viewModel {
                                SelfieVerificationViewModel(
                                    route, sessionManager, home, attendance, uploads, locator, FakeCameraPermission(), messenger, time,
                                )
                            }
                        },
                    )
                },
                NotificationTapFeature(taps),
            ),
        )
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

    private fun tapPush(type: NotificationType, vararg members: Pair<String, String>) {
        compose.runOnUiThread {
            taps.post(PushPayload(mapOf("notificationType" to type.value.toString(), "userId" to checkNotNull(user.id)) + members))
        }
    }

    private fun button(text: String) = compose.onNode(hasText(text) and hasClickAction())

    /** The shutter of the camera that opened by itself with the reminder. */
    private fun takeSelfie() {
        compose.onNodeWithTag(FakeAttendanceCameras.SELFIE_CAMERA).assertIsDisplayed()
        compose.onNode(hasClickAction() and hasContentDescription(string(R.string.capture_selfie))).performClick()
    }

    @Test
    fun `a guard answers a reminder from the system tray and is told it was sent`() {
        open(AccountType.GUARD)

        tapPush(NotificationType.ATTENDANCE_ALERT, "attendanceId" to "att-1", "selfieReminderId" to "rem-1")

        takeSelfie()
        compose.onNodeWithText(string(R.string.selfie_description)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.selfie_reminder_unable_now)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.feature_unavailable_title)).assertDoesNotExist()
        button(string(R.string.submit_verification)).performClick()

        compose.onNodeWithText(string(R.string.selfie_verification_submitted_successfully)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.selfie_description)).assertDoesNotExist()
        assertEquals(
            listOf(SelfieVerificationRequest.Reminder("rem-1", "attendance-selfie/stored.jpg", DevicePosition(29.3760, 47.9775))),
            attendance.selfieVerifications,
        )
    }

    @Test
    fun `a site supervisor confirms the visit from the same notification`() {
        open(AccountType.SITE_SUPERVISOR)

        tapPush(NotificationType.ATTENDANCE_ALERT, "attendanceId" to "att-1", "selfieReminderId" to "rem-1")

        takeSelfie()
        compose.onNodeWithText(string(R.string.selfie_description)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.selfie_reminder_unable_now)).assertDoesNotExist()
        button(string(R.string.submit_verification)).performClick()

        compose.onNodeWithText(string(R.string.selfie_verification_submitted_successfully)).assertIsDisplayed()
        assertEquals(
            listOf(SelfieVerificationRequest.Visit("att-1", "attendance-selfie/stored.jpg", DevicePosition(29.3760, 47.9775))),
            attendance.selfieVerifications,
        )
    }

    @Test
    fun `the warning is a red note on the page, without a dialog or the camera, and asks for a reason`() {
        open(AccountType.GUARD)

        tapPush(NotificationType.SELFIE_REMINDER_WARNING, "attendanceId" to "att-1", "selfieReminderId" to "rem-1")

        compose.onNodeWithText(string(R.string.selfie_reminder_warning_title)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.selfie_reminder_attendance_at_risk)).assertIsDisplayed()
        compose.onNode(isDialog()).assertDoesNotExist()
        compose.onNodeWithTag(FakeAttendanceCameras.SELFIE_CAMERA).assertDoesNotExist()
        compose.onNodeWithText(string(R.string.selfie_reminder_reason_label)).assertIsDisplayed()

        button(string(R.string.submit_verification)).performClick()
        compose.onNodeWithText(string(R.string.selfie_reminder_reason_required)).assertIsDisplayed()
        assertEquals(emptyList<SelfieVerificationRequest>(), attendance.selfieVerifications)
    }
}
