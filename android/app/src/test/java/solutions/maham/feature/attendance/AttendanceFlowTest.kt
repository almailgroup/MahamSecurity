package solutions.maham.feature.attendance

import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlin.time.Duration.Companion.hours
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.home.AvailabilityOverview
import solutions.maham.core.location.DevicePlace
import solutions.maham.core.location.PlaceAddress
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.GeoPoint
import solutions.maham.core.model.RunningSchedule
import solutions.maham.core.model.ScheduleSite
import solutions.maham.core.model.User
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.navigation.MainNavigationState
import solutions.maham.core.realtime.ActiveSosAlerts
import solutions.maham.core.realtime.RealtimeSession
import solutions.maham.core.realtime.UnreadNotifications
import solutions.maham.core.session.SessionManager
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageEffect
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.home.HomeFeature
import solutions.maham.feature.home.HomeViewModel
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.SelfieVerificationRoute
import solutions.maham.navigation.SignedInNavHost
import solutions.maham.testing.FakeAttendanceCameras
import solutions.maham.testing.FakeCameraPermission
import solutions.maham.testing.FakeDeviceLocator
import solutions.maham.testing.FakeSocketClient
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.ScriptedAccountRepository
import solutions.maham.testing.ScriptedAttendanceRepository
import solutions.maham.testing.ScriptedHomeRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

/**
 * Check-in and check-out as the app wires them: the real Home and the real attendance flow in
 * the real signed-in navigation, on a real session. Only the server, the socket, the location,
 * the cameras and Hilt are replaced.
 */
class AttendanceFlowTest : ScreenTest() {

    private val time = TestTime(Instant.parse("2026-03-10T12:00:00Z"))
    private val accounts = ScriptedAccountRepository()
    private val home = ScriptedHomeRepository()
    private val attendance = ScriptedAttendanceRepository()
    private val uploads = ScriptedUploadRepository()
    private val socket = FakeSocketClient()
    private val unread = UnreadNotifications()
    private val sosAlerts = ActiveSosAlerts(socket, now = { time.now })
    private val messenger = AppMessenger()
    private val cameras = FakeAttendanceCameras()
    private val address = PlaceAddress(
        fullAddress = "Block 2, Sharq, Kuwait City, Kuwait",
        street = "Block 2",
        city = "Kuwait City",
        state = "Al Asimah",
        country = "Kuwait",
        postalCode = "15000",
    )
    private val locator = FakeDeviceLocator(place = DevicePlace(latitude = 29.3760, longitude = 47.9775, address = address))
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
                            locator, testMediaUrls, messenger, time,
                        )
                    }
                }
            },
            AppFeature { app ->
                AttendanceFeature(cameras).register(
                    app,
                    object : AttendanceViewModels {
                        @Composable
                        override fun flow(): AttendanceFlowViewModel = viewModel {
                            AttendanceFlowViewModel(
                                sessionManager, home, attendance, uploads, locator, FakeCameraPermission(),
                                { "samsungSM-A546E" }, messenger, time,
                            )
                        }

                        @Composable
                        override fun selfieVerification(route: SelfieVerificationRoute): SelfieVerificationViewModel = viewModel {
                            SelfieVerificationViewModel(
                                route, sessionManager, home, attendance, uploads, locator, FakeCameraPermission(), messenger, time,
                            )
                        }
                    },
                )
            },
        ),
    )

    init {
        home.runningScheduleAnswer = {
            RunningSchedule(id = "schedule-1", site = ScheduleSite(id = "site-1", name = "Tower 4", allowedRadius = 0.2))
        }
        home.shiftsAnswer = {
            listOf(
                AssignedShift(
                    id = "schedule-1",
                    site = ScheduleSite(id = "site-1", name = "Tower 4", location = GeoPoint(coordinates = listOf(47.9774, 29.3759))),
                ),
            )
        }
    }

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

    private fun button(text: String) = compose.onNode(hasText(text) and hasClickAction())

    private fun scan(code: String) {
        compose.onNodeWithTag(FakeAttendanceCameras.QR_SCANNER).assertIsDisplayed()
        compose.runOnIdle { assertTrue(cameras.scan(code)) }
    }

    private fun openPunch() = listOf(
        DailyAttendance(
            id = "day-1",
            date = time.now,
            attendances = listOf(AttendancePunch(id = "punch-1", checkIn = time.now - 3.hours)),
        ),
    )

    @Test
    fun `a guard checks in with a scan and a selfie, and Home then shows the check-in`() {
        attendance.checkInAnswer = { home.attendanceAnswer = { openPunch() } }
        open(testUser(AccountType.GUARD).copy(profileImage = "profile/me.jpg"))

        tap(string(R.string.checkin))
        compose.onNodeWithText(string(R.string.are_you_sure_want_to_checkin)).assertIsDisplayed()
        button(string(R.string.checkin)).performClick()

        scan("NjRhMWIy.a3f9c2e1")

        compose.onNodeWithText(string(R.string.selfie_description)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.tap_to_capture_selfie)).performClick()
        compose.onNode(hasClickAction() and hasContentDescription(string(R.string.capture_selfie))).performClick()
        button(string(R.string.submit_verification)).performClick()

        // Back on Home, which has read the attendance again.
        button(string(R.string.checkout)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.selfie_verification_submitted_successfully)).assertIsDisplayed()

        assertEquals(listOf("attendance-selfie"), uploads.uploads.map { it.folder })
        val sent = attendance.checkIns.single()
        assertEquals("schedule-1", sent.schedulingId)
        assertEquals("NjRhMWIy.a3f9c2e1", sent.punch.qrKey)
        assertEquals("attendance-selfie/stored.jpg", sent.punch.selfieKey)
        assertEquals(address, sent.punch.address)
    }

    @Test
    fun `a site supervisor without a profile picture checks out with a scan and a selfie, as a guard does`() {
        home.attendanceAnswer = { openPunch() }
        attendance.checkOutAnswer = { home.attendanceAnswer = { emptyList() } }
        open(testUser(AccountType.SITE_SUPERVISOR).copy(profileImage = null))

        tap(string(R.string.checkout))
        compose.onNodeWithText(string(R.string.are_you_sure_want_to_checkout)).assertIsDisplayed()
        button(string(R.string.checkout)).performClick()

        scan("site-code")

        compose.onNodeWithText(string(R.string.selfie_description)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.tap_to_capture_selfie)).performClick()
        compose.onNode(hasClickAction() and hasContentDescription(string(R.string.capture_selfie))).performClick()
        button(string(R.string.submit_verification)).performClick()

        button(string(R.string.checkin)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.selfie_verification_submitted_successfully)).assertIsDisplayed()

        assertEquals(listOf("attendance-selfie"), uploads.uploads.map { it.folder })
        val sent = attendance.checkOuts.single()
        assertEquals("punch-1", sent.attendanceId)
        assertEquals("site-code", sent.punch.qrKey)
        assertEquals("attendance-selfie/stored.jpg", sent.punch.selfieKey)
    }

    @Test
    fun `a site supervisor's refused check-in keeps the selfie, to send again`() {
        attendance.checkInAnswer = { throw httpFailure(400, "You are not within the site location.") }
        open(testUser(AccountType.SITE_SUPERVISOR))

        tap(string(R.string.checkin))
        button(string(R.string.checkin)).performClick()
        scan("site-code")
        compose.onNodeWithText(string(R.string.tap_to_capture_selfie)).performClick()
        compose.onNode(hasClickAction() and hasContentDescription(string(R.string.capture_selfie))).performClick()
        button(string(R.string.submit_verification)).performClick()

        compose.onNodeWithText("You are not within the site location.").assertIsDisplayed()

        // The message is shown under the top bar, so the button can be tapped again at once.
        attendance.checkInAnswer = { home.attendanceAnswer = { openPunch() } }
        button(string(R.string.submit_verification)).performClick()

        assertEquals(2, attendance.checkIns.size)
        button(string(R.string.checkout)).performScrollTo().assertIsDisplayed()
        assertEquals("attendance-selfie/stored.jpg", attendance.checkIns.last().punch.selfieKey)
    }

    @Test
    fun `a guard without a profile picture stays on Home and is told why`() {
        open(testUser(AccountType.GUARD))

        tap(string(R.string.checkin))

        compose.onNodeWithText(string(R.string.please_upload_profile_image_first_to_check_in)).assertIsDisplayed()
        button(string(R.string.checkin)).performScrollTo().assertIsDisplayed()
        assertTrue(attendance.checkIns.isEmpty())
    }

    @Test
    fun `cancel on the question and back on the scanner both return to Home`() {
        open(testUser(AccountType.SITE_SUPERVISOR))

        tap(string(R.string.checkin))
        button(string(R.string.cancel)).performClick()
        compose.onNodeWithText(string(R.string.total_hours)).performScrollTo().assertIsDisplayed()

        tap(string(R.string.checkin))
        button(string(R.string.checkin)).performClick()
        compose.onNodeWithText(string(R.string.qr_scan_title)).assertIsDisplayed()
        pressBack()

        compose.onNodeWithText(string(R.string.total_hours)).performScrollTo().assertIsDisplayed()
        assertTrue(attendance.checkIns.isEmpty())
    }
}
