package solutions.maham.feature.attendance

import androidx.lifecycle.viewModelScope
import java.io.File
import kotlin.time.Duration.Companion.hours
import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.toList
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.attendance.SelfieReasonError
import solutions.maham.core.attendance.SelfieVerificationRequest
import solutions.maham.core.location.DevicePlace
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.GeoPoint
import solutions.maham.core.model.RunningSchedule
import solutions.maham.core.model.ScheduleSite
import solutions.maham.core.model.User
import solutions.maham.core.network.ApiException
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.navigation.SelfieVerificationRoute
import solutions.maham.testing.FakeCameraPermission
import solutions.maham.testing.FakeDeviceLocator
import solutions.maham.testing.ScriptedAttendanceRepository
import solutions.maham.testing.ScriptedHomeRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

@OptIn(ExperimentalCoroutinesApi::class)
class SelfieVerificationViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val time = TestTime(Instant.parse("2026-03-10T12:00:00Z"))
    private val home = ScriptedHomeRepository()
    private val attendance = ScriptedAttendanceRepository()
    private val uploads = ScriptedUploadRepository()
    private val messenger = AppMessenger()
    private val camera = FakeCameraPermission()

    private val site = GeoPoint(coordinates = listOf(47.9774, 29.3759))
    private val atSite = DevicePosition(latitude = 29.3760, longitude = 47.9775)
    private val locator = FakeDeviceLocator(place = DevicePlace(latitude = 29.3760, longitude = 47.9775, address = null))

    private val guard = testUser(AccountType.GUARD)
    private val supervisor = testUser(AccountType.SITE_SUPERVISOR)

    private val created = mutableListOf<SelfieVerificationViewModel>()
    private val photos = mutableListOf<File>()

    init {
        home.runningScheduleAnswer = { RunningSchedule(id = "schedule-1", site = ScheduleSite(id = "site-1", allowedRadius = 0.2)) }
        home.shiftsAnswer = { listOf(AssignedShift(id = "schedule-1", site = ScheduleSite(id = "site-1", location = site))) }
        uploads.answer = { "attendance-selfie/1_abc.jpg" }
    }

    @After
    fun tearDown() {
        created.forEach { it.viewModelScope.cancel() }
        photos.forEach(File::delete)
    }

    private suspend fun screenOf(user: User, route: SelfieVerificationRoute): SelfieVerificationViewModel =
        SelfieVerificationViewModel(
            route = route,
            sessionManager = signedInSession(user),
            home = home,
            attendance = attendance,
            uploads = uploads,
            locator = locator,
            camera = camera,
            messenger = messenger,
            time = time,
        ).also(created::add)

    private fun TestScope.eventsOf(screen: SelfieVerificationViewModel): List<SelfieVerificationEvent> {
        val seen = mutableListOf<SelfieVerificationEvent>()
        backgroundScope.launch(UnconfinedTestDispatcher(testScheduler)) { screen.events.toList(seen) }
        return seen
    }

    private fun photo(): File = File.createTempFile("selfie_", ".jpg").also(photos::add)

    private fun SelfieVerificationViewModel.takeSelfie(): File {
        openCamera()
        return photo().also(::onSelfieTaken)
    }

    private fun openCheckIn(id: String = "punch-open") {
        home.attendanceAnswer = {
            listOf(DailyAttendance(id = "day-1", date = time.now, attendances = listOf(AttendancePunch(id = id, checkIn = time.now - 3.hours))))
        }
    }

    private fun error(id: Int) = AppMessage(uiText(id), MessageKind.ERROR)

    private fun success(id: Int) = AppMessage(uiText(id), MessageKind.SUCCESS)

    private val reminder = SelfieVerificationRoute(attendanceId = "att-1", selfieReminderId = "rem-1")
    private val warning = reminder.copy(isWarning = true)

    // What the screen offers

    @Test
    fun `a reminder opens the camera by itself and offers a reason in place of the selfie`() = runTest {
        val state = screenOf(guard, reminder).state.value

        assertTrue(state.mayUse)
        assertTrue("the screen's job is a photo", state.isCapturing)
        assertTrue(state.offersUnableNow)
        assertFalse(state.requiresReason)
        assertFalse(state.showsReason)
        assertTrue(state.showsPhoto)
    }

    @Test
    fun `a warning asks for the reason first and leaves the camera closed`() = runTest {
        val screen = screenOf(guard, warning)

        assertTrue(screen.state.value.requiresReason)
        assertTrue(screen.state.value.showsReason)
        assertFalse(screen.state.value.offersUnableNow)
        assertFalse(screen.state.value.isCapturing)
    }

    @Test
    fun `ticking unable now hides the picture and shows the reason`() = runTest {
        val screen = screenOf(guard, reminder)
        screen.closeCamera()

        screen.setUnableNow(true)

        assertTrue(screen.state.value.showsReason)
        assertFalse(screen.state.value.showsPhoto)
        screen.openCamera()
        assertFalse("no camera without a picture to send", screen.state.value.isCapturing)
    }

    @Test
    fun `an attendance alert offers no reason`() = runTest {
        val screen = screenOf(guard, SelfieVerificationRoute(attendanceId = "att-1"))

        assertFalse(screen.state.value.offersUnableNow)
        assertFalse(screen.state.value.requiresReason)
        screen.setUnableNow(true)
        assertFalse(screen.state.value.isUnableNow)
    }

    @Test
    fun `a site supervisor sends photos as a guard does, without the reminder's reason`() = runTest {
        val state = screenOf(supervisor, warning).state.value

        assertTrue(state.mayUse)
        assertFalse(state.requiresReason)
        assertFalse(state.offersUnableNow)
        assertTrue(state.isCapturing)
    }

    @Test
    fun `an account that takes no attendance selfies is refused and reads nothing`() = runTest {
        listOf(AccountType.COMPANY, AccountType.COMPANY_ROLE).forEach { type ->
            assertFalse(screenOf(testUser(type), reminder).state.value.mayUse)
        }
        assertTrue(home.calls.isEmpty())
    }

    // What is sent

    @Test
    fun `a guard answers the reminder with the selfie and where the phone is, then goes back`() = runTest {
        val shown = record(messenger)
        val screen = screenOf(guard, reminder)
        val events = eventsOf(screen)
        val picture = screen.takeSelfie()

        screen.submit()

        assertEquals(listOf(ScriptedUploadRepository.Upload(picture.name, "image/jpeg", "attendance-selfie")), uploads.uploads)
        assertEquals(
            listOf(SelfieVerificationRequest.Reminder("rem-1", "attendance-selfie/1_abc.jpg", atSite, reason = null)),
            attendance.selfieVerifications,
        )
        assertEquals(listOf(success(R.string.selfie_verification_submitted_successfully)), shown)
        assertEquals(listOf(SelfieVerificationEvent.Close), events)
        assertFalse("a sent picture does not stay on the phone", picture.exists())
    }

    @Test
    fun `a guard who cannot take a selfie now sends the trimmed reason alone`() = runTest {
        val shown = record(messenger)
        val screen = screenOf(guard, reminder)
        val events = eventsOf(screen)
        screen.takeSelfie()
        screen.setUnableNow(true)
        screen.reason.type("  The phone camera is broken  ")

        screen.submit()

        assertTrue("no picture is stored", uploads.uploads.isEmpty())
        assertEquals(
            listOf(SelfieVerificationRequest.Reminder("rem-1", reason = "The phone camera is broken")),
            attendance.selfieVerifications,
        )
        assertEquals(listOf(success(R.string.selfie_reminder_reason_submitted)), shown)
        assertEquals(listOf(SelfieVerificationEvent.Close), events)
    }

    @Test
    fun `a reason that is too short is not sent and says why, from the first try on`() = runTest {
        val screen = screenOf(guard, reminder)
        screen.closeCamera()
        screen.setUnableNow(true)
        screen.reason.type("abc")
        assertNull("nothing is said before the first try", screen.state.value.reasonError)

        screen.submit()

        assertEquals(SelfieReasonError.TOO_SHORT, screen.state.value.reasonError)
        assertTrue(attendance.selfieVerifications.isEmpty())

        screen.reason.type("abcde")
        assertNull(screen.state.value.reasonError)
    }

    @Test
    fun `the warning sends the reason with the selfie`() = runTest {
        val screen = screenOf(guard, warning)
        screen.takeSelfie()
        screen.reason.type("Was on patrol at gate 3")

        screen.submit()

        assertEquals(
            listOf(SelfieVerificationRequest.Reminder("rem-1", "attendance-selfie/1_abc.jpg", atSite, "Was on patrol at gate 3")),
            attendance.selfieVerifications,
        )
    }

    @Test
    fun `the warning may be answered with the reason alone`() = runTest {
        val shown = record(messenger)
        val screen = screenOf(guard, warning)
        screen.reason.type("Was on patrol at gate 3")

        screen.submit()

        assertEquals(listOf(SelfieVerificationRequest.Reminder("rem-1", reason = "Was on patrol at gate 3")), attendance.selfieVerifications)
        assertEquals(listOf(success(R.string.selfie_reminder_reason_submitted)), shown)
    }

    @Test
    fun `the warning needs its reason even with a selfie`() = runTest {
        val screen = screenOf(guard, warning)
        screen.takeSelfie()

        screen.submit()

        assertEquals(SelfieReasonError.TOO_SHORT, screen.state.value.reasonError)
        assertTrue(uploads.uploads.isEmpty())
        assertTrue(attendance.selfieVerifications.isEmpty())
    }

    @Test
    fun `an attendance alert confirms the visit it names`() = runTest {
        val screen = screenOf(guard, SelfieVerificationRoute(attendanceId = "att-1"))
        screen.takeSelfie()

        screen.submit()

        assertEquals(
            listOf(SelfieVerificationRequest.Visit("att-1", "attendance-selfie/1_abc.jpg", atSite)),
            attendance.selfieVerifications,
        )
    }

    @Test
    fun `a site supervisor's selfie confirms the visit, even for a reminder`() = runTest {
        val shown = record(messenger)
        val screen = screenOf(supervisor, reminder)
        screen.takeSelfie()

        screen.submit()

        assertEquals(
            listOf(SelfieVerificationRequest.Visit("att-1", "attendance-selfie/1_abc.jpg", atSite)),
            attendance.selfieVerifications,
        )
        assertEquals(listOf(success(R.string.selfie_verification_submitted_successfully)), shown)
    }

    @Test
    fun `a notification that names nothing confirms the open check-in, yesterday's night shift included`() = runTest {
        openCheckIn("punch-open")
        val screen = screenOf(supervisor, SelfieVerificationRoute())
        screen.takeSelfie()

        screen.submit()

        assertEquals("punch-open", (attendance.selfieVerifications.single() as SelfieVerificationRequest.Visit).attendanceId)
        assertTrue(home.calls.any { it == "attendance(2026-03-09..2026-03-10)" })
    }

    @Test
    fun `without an open check-in nothing is sent and the user is told to check in first`() = runTest {
        val shown = record(messenger)
        val screen = screenOf(guard, SelfieVerificationRoute())
        screen.takeSelfie()

        screen.submit()

        assertTrue(uploads.uploads.isEmpty())
        assertTrue(attendance.selfieVerifications.isEmpty())
        assertEquals(listOf(error(R.string.selfie_verification_not_checked_in)), shown)
        assertFalse(screen.state.value.isSubmitting)
    }

    @Test
    fun `without a selfie it asks for one`() = runTest {
        val shown = record(messenger)
        val screen = screenOf(guard, reminder)
        screen.closeCamera()

        screen.submit()

        assertEquals(listOf(error(R.string.please_capture_your_selfie_first)), shown)
        assertTrue(attendance.selfieVerifications.isEmpty())
    }

    @Test
    fun `a selfie taken outside the site's radius is not sent`() = runTest {
        val shown = record(messenger)
        locator.position = DevicePosition(latitude = 29.40, longitude = 48.00)
        val screen = screenOf(guard, reminder)
        screen.takeSelfie()

        screen.submit()

        assertTrue(uploads.uploads.isEmpty())
        assertTrue(attendance.selfieVerifications.isEmpty())
        assertEquals(listOf(error(R.string.you_are_outside_the_allowed_site_location_radius_for_selfie)), shown)
    }

    @Test
    fun `when the schedule cannot be read the distance is left to the server`() = runTest {
        home.runningScheduleAnswer = { throw httpFailure(400, "No running schedule") }
        locator.position = DevicePosition(latitude = 29.40, longitude = 48.00)
        val screen = screenOf(guard, reminder)
        screen.takeSelfie()

        screen.submit()

        assertEquals(1, attendance.selfieVerifications.size)
    }

    @Test
    fun `without the location permission it asks, and sends once it is given`() = runTest {
        locator.permission = false
        val screen = screenOf(guard, reminder)
        val events = eventsOf(screen)
        screen.takeSelfie()

        screen.submit()
        assertEquals(listOf(SelfieVerificationEvent.RequestLocationPermission), events)
        assertTrue(attendance.selfieVerifications.isEmpty())

        locator.permission = true
        screen.onLocationPermissionAnswered(canAskAgain = true)

        assertEquals(1, attendance.selfieVerifications.size)
    }

    @Test
    fun `a refused location permission shows the alert and keeps the selfie`() = runTest {
        locator.permission = false
        val screen = screenOf(guard, reminder)
        val picture = screen.takeSelfie()

        screen.submit()
        screen.onLocationPermissionAnswered(canAskAgain = false)

        assertEquals(PermissionAlert(FlowPermission.LOCATION, isPermanent = true), screen.state.value.permissionAlert)
        assertEquals(picture, screen.state.value.photo)
        screen.dismissPermissionAlert()
        assertNull(screen.state.value.permissionAlert)
    }

    @Test
    fun `a reason alone needs no location`() = runTest {
        locator.permission = false
        val screen = screenOf(guard, reminder)
        val events = eventsOf(screen)
        screen.closeCamera()
        screen.setUnableNow(true)
        screen.reason.type("Battery almost empty")

        screen.submit()

        assertEquals(listOf(SelfieVerificationRequest.Reminder("rem-1", reason = "Battery almost empty")), attendance.selfieVerifications)
        assertEquals(listOf(SelfieVerificationEvent.Close), events)
    }

    @Test
    fun `a selfie that cannot be stored is not sent`() = runTest {
        val shown = record(messenger)
        uploads.answer = { throw httpFailure(403) }
        val screen = screenOf(guard, reminder)
        screen.takeSelfie()

        screen.submit()

        assertTrue(attendance.selfieVerifications.isEmpty())
        assertEquals(listOf(error(R.string.unable_to_submit_selfie_please_retry)), shown)
    }

    @Test
    fun `a refusal shows the server's words and keeps the selfie to try again`() = runTest {
        val shown = record(messenger)
        attendance.selfieVerificationAnswer = { throw httpFailure(400, "The time to upload the selfie is over.") }
        val screen = screenOf(guard, reminder)
        val events = eventsOf(screen)
        val picture = screen.takeSelfie()

        screen.submit()

        assertEquals(listOf(AppMessage(uiText("The time to upload the selfie is over."), MessageKind.ERROR)), shown)
        assertTrue(events.isEmpty())
        assertFalse(screen.state.value.isSubmitting)
        assertEquals(picture, screen.state.value.photo)
        assertTrue(picture.exists())
    }

    @Test
    fun `a lost connection says so`() = runTest {
        val shown = record(messenger)
        attendance.selfieVerificationAnswer = { throw ApiException.NoConnection() }
        val screen = screenOf(guard, SelfieVerificationRoute(attendanceId = "att-1"))
        screen.takeSelfie()

        screen.submit()

        assertEquals(MessageKind.ERROR, shown.single().kind)
        assertTrue(screen.state.value.photo != null)
    }

    // The camera and leaving

    @Test
    fun `the camera asks for its permission as the screen opens and shows the alert when it is refused`() = runTest {
        camera.granted = false
        val screen = screenOf(guard, reminder)
        val events = eventsOf(screen)

        assertEquals(listOf(SelfieVerificationEvent.RequestCameraPermission), events)

        screen.onCameraPermissionAnswered(canAskAgain = true)
        assertEquals(PermissionAlert(FlowPermission.CAMERA, isPermanent = false), screen.state.value.permissionAlert)

        camera.granted = true
        screen.dismissPermissionAlert()
        screen.openCamera()
        assertTrue(screen.state.value.isCapturing)
    }

    @Test
    fun `back closes the camera first, then the screen`() = runTest {
        val screen = screenOf(guard, reminder)
        val events = eventsOf(screen)
        screen.openCamera()

        screen.onBack()
        assertFalse(screen.state.value.isCapturing)
        assertTrue(events.isEmpty())

        screen.onBack()
        assertEquals(listOf(SelfieVerificationEvent.Close), events)
    }

    @Test
    fun `a removed selfie is deleted from the phone`() = runTest {
        val screen = screenOf(guard, reminder)
        val picture = screen.takeSelfie()

        screen.removeSelfie()

        assertNull(screen.state.value.photo)
        assertFalse(picture.exists())
    }
}
