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
import androidx.compose.ui.test.hasTestTag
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
import solutions.maham.core.attendance.PunchGate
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
import solutions.maham.designsystem.message.MESSAGE_BANNER_TAG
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
import solutions.maham.testing.ScriptedNotificationRepository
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
    private val gate = PunchGate()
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
                            locator, testMediaUrls, messenger, time, gate, ScriptedNotificationRepository(),
                            pendingCountsOf(sessionManager),
                        )
                    }
                }
            },
            AppFeature { app ->
                AttendanceFeature(cameras, gate).register(
                    app,
                    object : AttendanceViewModels {
                        @Composable
                        override fun flow(): AttendanceFlowViewModel = viewModel {
                            AttendanceFlowViewModel(
                                sessionManager, home, attendance, uploads, locator, FakeCameraPermission(),
                                { "samsungSM-A546E" }, messenger, time, gate,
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

    /** The message banner's text, apart from the same words on Home's card. */
    private fun inBanner(text: String) = compose.onNode(hasTestTag(MESSAGE_BANNER_TAG) and hasText(text))

    private fun scan(code: String) {
        compose.onNodeWithTag(FakeAttendanceCameras.QR_SCANNER).assertIsDisplayed()
        compose.runOnIdle { assertTrue(cameras.scan(code)) }
    }

    /** The shutter of the selfie camera, which opened by itself after the scan. */
    private fun takeSelfie() {
        compose.onNodeWithTag(FakeAttendanceCameras.SELFIE_CAMERA).assertIsDisplayed()
        compose.onNode(hasClickAction() and hasContentDescription(string(R.string.capture_selfie))).performClick()
        compose.onNodeWithText(string(R.string.selfie_description)).assertIsDisplayed()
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

        // No question: the scanner comes first, the camera opens by itself, and the last
        // button is named after the punch.
        tap(string(R.string.attendance_check_in))
        scan("NjRhMWIy.a3f9c2e1")
        takeSelfie()
        button(string(R.string.attendance_check_in)).performClick()

        // Back on Home, which has read the attendance again.
        button(string(R.string.attendance_check_out)).performScrollTo().assertIsDisplayed()
        inBanner(string(R.string.attendance_checked_in)).assertIsDisplayed()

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

        tap(string(R.string.attendance_check_out))
        scan("site-code")
        takeSelfie()
        button(string(R.string.attendance_check_out)).performClick()

        button(string(R.string.attendance_check_in)).performScrollTo().assertIsDisplayed()
        inBanner(string(R.string.attendance_checked_out)).assertIsDisplayed()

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

        tap(string(R.string.attendance_check_in))
        scan("site-code")
        takeSelfie()
        button(string(R.string.attendance_check_in)).performClick()

        compose.onNodeWithText("You are not within the site location.").assertIsDisplayed()

        // The message is shown under the top bar, so the button can be tapped again at once.
        attendance.checkInAnswer = { home.attendanceAnswer = { openPunch() } }
        button(string(R.string.attendance_check_in)).performClick()

        assertEquals(2, attendance.checkIns.size)
        button(string(R.string.attendance_check_out)).performScrollTo().assertIsDisplayed()
        assertEquals("attendance-selfie/stored.jpg", attendance.checkIns.last().punch.selfieKey)
    }

    @Test
    fun `a guard without a profile picture stays on Home, whose card says why and leads to the profile`() {
        open(testUser(AccountType.GUARD))

        tap(string(R.string.attendance_check_in))

        compose.onNodeWithText(string(R.string.please_upload_profile_image_first_to_check_in)).performScrollTo().assertIsDisplayed()
        button(string(R.string.edit_profile)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag(FakeAttendanceCameras.QR_SCANNER).assertDoesNotExist()
        button(string(R.string.attendance_check_in)).performScrollTo().assertIsDisplayed()
        assertTrue(attendance.checkIns.isEmpty())
    }

    @Test
    fun `a guard found outside the site while scanning is taken back to Home, whose card says why`() {
        locator.place = DevicePlace(latitude = 29.40, longitude = 47.9775, address = address)
        open(testUser(AccountType.GUARD).copy(profileImage = "profile/me.jpg"))

        tap(string(R.string.attendance_check_in))

        compose.onNodeWithText(string(R.string.you_are_outside_the_allowed_site_location_radius_for_selfie))
            .performScrollTo().assertIsDisplayed()
        button(string(R.string.attendance_check_in)).performScrollTo().assertIsDisplayed()
        assertTrue(uploads.uploads.isEmpty())
    }

    @Test
    fun `back on the scanner returns to Home`() {
        open(testUser(AccountType.SITE_SUPERVISOR))

        tap(string(R.string.attendance_check_in))
        compose.onNodeWithText(string(R.string.qr_scan_title)).assertIsDisplayed()
        pressBack()

        compose.onNodeWithText(string(R.string.total_hours)).performScrollTo().assertIsDisplayed()
        assertTrue(attendance.checkIns.isEmpty())
    }
}
