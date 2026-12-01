package solutions.maham.feature.attendance

import androidx.lifecycle.viewModelScope
import java.io.File
import kotlin.time.Duration.Companion.hours
import kotlin.time.Duration.Companion.minutes
import kotlin.time.Duration.Companion.seconds
import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.toList
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.location.DevicePlace
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.location.PlaceAddress
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.GeoPoint
import solutions.maham.core.model.RunningSchedule
import solutions.maham.core.model.ScheduleSite
import solutions.maham.core.model.User
import solutions.maham.core.network.ApiException
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.FakeCameraPermission
import solutions.maham.testing.FakeDeviceLocator
import solutions.maham.testing.ScriptedAttendanceRepository
import solutions.maham.testing.ScriptedHomeRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

@OptIn(ExperimentalCoroutinesApi::class)
class AttendanceFlowViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val time = TestTime(Instant.parse("2026-03-10T12:00:00Z"))
    private val home = ScriptedHomeRepository()
    private val attendance = ScriptedAttendanceRepository()
    private val uploads = ScriptedUploadRepository()
    private val messenger = AppMessenger()
    private val camera = FakeCameraPermission()

    private val address = PlaceAddress(
        fullAddress = "Tower 4, Block 2, Sharq, Kuwait City, Al Asimah, 15000, Kuwait",
        street = "Block 2",
        city = "Kuwait City",
        state = "Al Asimah",
        country = "Kuwait",
        postalCode = "15000",
    )

    /** The site, and a place a few metres from it. */
    private val site = GeoPoint(coordinates = listOf(47.9774, 29.3759))
    private val atSite = DevicePlace(latitude = 29.3760, longitude = 47.9775, address = address)
    private val locator = FakeDeviceLocator(place = atSite)

    private val guard = testUser(AccountType.GUARD).copy(profileImage = "profile/me.jpg")
    private val supervisor = testUser(AccountType.SITE_SUPERVISOR)

    private val created = mutableListOf<AttendanceFlowViewModel>()
    private val photos = mutableListOf<File>()

    init {
        home.runningScheduleAnswer = {
            RunningSchedule(id = "schedule-1", site = ScheduleSite(id = "site-1", allowedRadius = 0.2))
        }
        home.shiftsAnswer = {
            listOf(AssignedShift(id = "schedule-1", site = ScheduleSite(id = "site-1", location = site)))
        }
    }

    @After
    fun tearDown() {
        created.forEach { it.viewModelScope.cancel() }
        photos.forEach(File::delete)
    }

    private suspend fun flowOf(user: User): AttendanceFlowViewModel = AttendanceFlowViewModel(
        sessionManager = signedInSession(user),
        home = home,
        attendance = attendance,
        uploads = uploads,
        locator = locator,
        camera = camera,
        device = { "samsungSM-A546E" },
        messenger = messenger,
        time = time,
    ).also(created::add)

    private fun TestScope.eventsOf(flow: AttendanceFlowViewModel): List<AttendanceFlowEvent> {
        val seen = mutableListOf<AttendanceFlowEvent>()
        backgroundScope.launch(UnconfinedTestDispatcher(testScheduler)) { flow.events.toList(seen) }
        return seen
    }

    private fun checkedInSince(since: Instant) {
        home.attendanceAnswer = {
            listOf(DailyAttendance(id = "day-1", date = time.now, attendances = listOf(AttendancePunch(id = "punch-1", checkIn = since))))
        }
    }

    private fun photo(): File = File.createTempFile("selfie_", ".jpg").also(photos::add)

    private fun error(id: Int) = AppMessage(uiText(id), MessageKind.ERROR)

    private fun success(id: Int) = AppMessage(uiText(id), MessageKind.SUCCESS)

    private val AttendanceFlowViewModel.step: AttendanceStep
        get() = state.value.step

    private val AttendanceFlowViewModel.scan: AttendanceStep.Scan
        get() = step as AttendanceStep.Scan

    private val AttendanceFlowViewModel.selfie: AttendanceStep.Selfie
        get() = step as AttendanceStep.Selfie

    /** A guard who has said yes, scanned the code and taken a selfie. */
    private suspend fun guardWithSelfie(code: String = "site-code"): AttendanceFlowViewModel {
        val flow = flowOf(guard)
        flow.confirm()
        flow.onCodeScanned(code)
        flow.openCamera()
        flow.onSelfieTaken(photo())
        return flow
    }

    // Starting

    @Test
    fun `it reads the schedule, yesterday's and today's attendance and today's schedules, then asks`() = runTest {
        val flow = flowOf(guard)

        val today = time.now.dayAt(CompanyTime.zoneOf(guard))
        assertEquals(
            setOf(
                "runningSchedule",
                "attendance(${today.minusDays(1)}..$today)",
                "assignedShifts($today..$today)",
            ),
            home.calls.toSet(),
        )
        assertEquals(AttendanceStep.Question(isReady = true), flow.step)
        assertFalse(flow.state.value.isCheckOut)
    }

    @Test
    fun `an open check-in makes it a check-out, whatever the button said`() = runTest {
        checkedInSince(time.now - 3.hours)

        val flow = flowOf(guard)

        assertTrue(flow.state.value.isCheckOut)
    }

    @Test
    fun `when the schedule cannot be read it says why and closes`() = runTest {
        val shown = record(messenger)
        home.runningScheduleAnswer = { throw ApiException.NoConnection() }

        val flow = flowOf(guard)

        assertEquals(listOf(error(R.string.internet_error_description)), shown)
        assertEquals(listOf(AttendanceFlowEvent.Close), eventsOf(flow))
    }

    @Test
    fun `today's schedules are not needed to go on`() = runTest {
        home.shiftsAnswer = { throw httpFailure(500) }

        val flow = flowOf(guard)

        assertEquals(AttendanceStep.Question(isReady = true), flow.step)
    }

    @Test
    fun `a guard without a profile picture is told to upload one and cannot check in`() = runTest {
        val shown = record(messenger)

        val flow = flowOf(guard.copy(profileImage = null))

        assertEquals(listOf(error(R.string.please_upload_profile_image_first_to_check_in)), shown)
        assertEquals(listOf(AttendanceFlowEvent.Close), eventsOf(flow))
        assertEquals(AttendanceStep.Preparing, flow.step)
    }

    @Test
    fun `a guard without a profile picture may still check out`() = runTest {
        checkedInSince(time.now - 3.hours)

        val flow = flowOf(guard.copy(profileImage = null))

        assertEquals(AttendanceStep.Question(isReady = true), flow.step)
    }

    @Test
    fun `without a running schedule it says so and closes`() = runTest {
        val shown = record(messenger)
        home.runningScheduleAnswer = { RunningSchedule() }

        val flow = flowOf(supervisor)

        assertEquals(listOf(error(R.string.you_do_not_have_an_active_schedule_at_the_moment)), shown)
        assertEquals(listOf(AttendanceFlowEvent.Close), eventsOf(flow))
    }

    @Test
    fun `with location switched off it says so and closes`() = runTest {
        val shown = record(messenger)
        locator.serviceOn = false

        val flow = flowOf(guard)

        assertEquals(listOf(error(R.string.please_enable_location_services_in_settings)), shown)
        assertEquals(listOf(AttendanceFlowEvent.Close), eventsOf(flow))
    }

    // Location permission

    @Test
    fun `without the location permission it asks for it, and goes on once it is given`() = runTest {
        locator.permission = false
        val flow = flowOf(guard)
        val events = eventsOf(flow)

        assertEquals(listOf(AttendanceFlowEvent.RequestLocationPermission), events)
        assertEquals(AttendanceStep.Preparing, flow.step)

        locator.permission = true
        flow.onLocationPermissionAnswered(canAskAgain = false)

        assertEquals(AttendanceStep.Question(isReady = true), flow.step)
        assertNull(flow.state.value.permissionAlert)
    }

    @Test
    fun `a refused location permission shows the alert, and closing the alert ends the flow`() = runTest {
        locator.permission = false
        val flow = flowOf(guard)
        val events = eventsOf(flow)

        flow.onLocationPermissionAnswered(canAskAgain = true)

        assertEquals(PermissionAlert(FlowPermission.LOCATION, isPermanent = false), flow.state.value.permissionAlert)

        flow.dismissPermissionAlert()

        assertNull(flow.state.value.permissionAlert)
        assertEquals(AttendanceFlowEvent.Close, events.last())
    }

    @Test
    fun `a location permission the system no longer asks for is reported as permanent`() = runTest {
        locator.permission = false
        val flow = flowOf(guard)

        flow.onLocationPermissionAnswered(canAskAgain = false)

        assertEquals(PermissionAlert(FlowPermission.LOCATION, isPermanent = true), flow.state.value.permissionAlert)
    }

    // The question

    @Test
    fun `the question waits until the phone's place has an address`() = runTest {
        locator.place = null
        val flow = flowOf(guard)

        assertEquals(AttendanceStep.Question(isReady = false), flow.step)
        flow.confirm()
        assertEquals("yes cannot be said yet", AttendanceStep.Question(isReady = false), flow.step)

        locator.place = atSite.copy(address = null)
        advanceTimeBy(3.seconds)
        runCurrent()
        assertEquals(AttendanceStep.Question(isReady = false), flow.step)

        locator.place = atSite
        advanceTimeBy(3.seconds)
        runCurrent()
        assertEquals(AttendanceStep.Question(isReady = true), flow.step)
    }

    @Test
    fun `cancel closes the flow and sends nothing`() = runTest {
        val flow = flowOf(guard)

        flow.cancel()

        assertEquals(listOf(AttendanceFlowEvent.Close), eventsOf(flow))
        assertTrue(attendance.checkIns.isEmpty())
    }

    // The scanner's camera

    @Test
    fun `yes opens the scanner`() = runTest {
        val flow = flowOf(guard)

        flow.confirm()

        assertEquals(AttendanceStep.Scan(camera = CameraAccess.GRANTED), flow.step)
        assertTrue(flow.scan.isScanning)
    }

    @Test
    fun `without the camera permission the scanner asks for it and says when it is refused`() = runTest {
        camera.granted = false
        val flow = flowOf(guard)
        val events = eventsOf(flow)

        flow.confirm()

        assertEquals(CameraAccess.ASKING, flow.scan.camera)
        assertEquals(listOf(AttendanceFlowEvent.RequestCameraPermission), events)

        flow.onCameraPermissionAnswered(canAskAgain = false)

        assertEquals(CameraAccess.DENIED, flow.scan.camera)
        assertFalse(flow.scan.isScanning)
        assertNull("the scanner says it in place of the camera, not in an alert", flow.state.value.permissionAlert)
    }

    @Test
    fun `the scanner starts when the camera was allowed in the settings meanwhile`() = runTest {
        camera.granted = false
        val flow = flowOf(guard)
        flow.confirm()
        flow.onCameraPermissionAnswered(canAskAgain = false)

        flow.onResume()
        assertEquals(CameraAccess.DENIED, flow.scan.camera)

        camera.granted = true
        flow.onResume()
        assertEquals(CameraAccess.GRANTED, flow.scan.camera)
    }

    @Test
    fun `the torch can be switched while scanning`() = runTest {
        val flow = flowOf(guard)
        flow.confirm()

        flow.toggleTorch()
        assertTrue(flow.scan.torchOn)
        flow.toggleTorch()
        assertFalse(flow.scan.torchOn)
    }

    // A guard

    @Test
    fun `a guard's scan leads to the selfie and sends nothing yet`() = runTest {
        val flow = flowOf(guard)
        flow.confirm()

        flow.onCodeScanned("   ")
        assertTrue("an empty reading is not a code", flow.step is AttendanceStep.Scan)

        flow.onCodeScanned("site-code")

        assertEquals(AttendanceStep.Selfie(), flow.step)
        assertTrue(attendance.checkIns.isEmpty())
    }

    @Test
    fun `a guard who scans within two minutes of a check-in is told to wait`() = runTest {
        val shown = record(messenger)
        checkedInSince(time.now - 119.seconds)
        val flow = flowOf(guard)
        val events = eventsOf(flow)
        flow.confirm()

        flow.onCodeScanned("site-code")

        assertEquals(listOf(error(R.string.you_already_checked_in_recently_please_wait_before_scanning_again)), shown)
        assertEquals(listOf(AttendanceFlowEvent.Close), events)
        assertTrue(attendance.checkOuts.isEmpty())
    }

    @Test
    fun `submitting without a selfie asks for one`() = runTest {
        val shown = record(messenger)
        val flow = flowOf(guard)
        flow.confirm()
        flow.onCodeScanned("site-code")

        flow.submitSelfie()

        assertEquals(listOf(error(R.string.please_capture_your_selfie_first)), shown)
        assertTrue(uploads.uploads.isEmpty())
    }

    @Test
    fun `the selfie camera opens, and its picture is kept until it is removed`() = runTest {
        val flow = flowOf(guard)
        flow.confirm()
        flow.onCodeScanned("site-code")

        flow.openCamera()
        assertTrue(flow.selfie.isCapturing)

        val first = photo()
        flow.onSelfieTaken(first)
        assertEquals(AttendanceStep.Selfie(photo = first), flow.step)

        flow.removeSelfie()
        assertEquals(AttendanceStep.Selfie(), flow.step)
        assertFalse("a dropped picture does not stay on the phone", first.exists())
    }

    @Test
    fun `a refused camera permission shows the alert and leaves the selfie step open`() = runTest {
        val flow = flowOf(guard)
        val events = eventsOf(flow)
        flow.confirm()
        flow.onCodeScanned("site-code")
        camera.granted = false

        flow.openCamera()
        assertEquals(listOf(AttendanceFlowEvent.RequestCameraPermission), events)
        assertFalse(flow.selfie.isCapturing)

        flow.onCameraPermissionAnswered(canAskAgain = false)
        assertEquals(PermissionAlert(FlowPermission.CAMERA, isPermanent = true), flow.state.value.permissionAlert)

        flow.dismissPermissionAlert()
        assertNull(flow.state.value.permissionAlert)
        assertEquals(AttendanceStep.Selfie(), flow.step)
        assertEquals("the flow goes on", listOf(AttendanceFlowEvent.RequestCameraPermission), events)
    }

    @Test
    fun `a camera that takes no picture closes with a message`() = runTest {
        val shown = record(messenger)
        val flow = flowOf(guard)
        flow.confirm()
        flow.onCodeScanned("site-code")
        flow.openCamera()

        flow.onCaptureFailed()

        assertEquals(AttendanceStep.Selfie(), flow.step)
        assertEquals(listOf(error(R.string.attendance_camera_unavailable)), shown)
    }

    @Test
    fun `a guard's check-in uploads the selfie, then sends the punch`() = runTest {
        val shown = record(messenger)
        uploads.answer = { "attendance-selfie/1_abc.jpg" }
        val flow = flowOf(guard)
        val events = eventsOf(flow)
        flow.confirm()
        flow.onCodeScanned("  NjRhMWIy.a3f9c2e1 \n")
        flow.openCamera()
        val picture = photo()
        flow.onSelfieTaken(picture)
        // By now the guard has walked on a little.
        locator.position = DevicePosition(latitude = 29.3761, longitude = 47.9776)

        flow.submitSelfie()

        assertEquals(listOf(ScriptedUploadRepository.Upload(picture.name, "image/jpeg", "attendance-selfie")), uploads.uploads)
        val sent = attendance.checkIns.single()
        assertEquals("schedule-1", sent.schedulingId)
        assertEquals("samsungSM-A546E", sent.punch.deviceInfo)
        assertEquals("the place where yes was said", atSite.position, sent.punch.position)
        assertEquals(address, sent.punch.address)
        assertEquals("the position when sending", DevicePosition(29.3761, 47.9776), sent.punch.reportedPosition)
        assertEquals("the code as scanned, without the white space around it", "NjRhMWIy.a3f9c2e1", sent.punch.qrKey)
        assertEquals("attendance-selfie/1_abc.jpg", sent.punch.selfieKey)
        assertTrue(attendance.checkOuts.isEmpty())

        assertEquals(listOf(success(R.string.selfie_verification_submitted_successfully)), shown)
        assertEquals(listOf(AttendanceFlowEvent.Close), events)
        assertFalse("a sent picture does not stay on the phone", picture.exists())
    }

    @Test
    fun `a guard's check-out closes the open check-in`() = runTest {
        checkedInSince(time.now - 3.hours)
        val flow = guardWithSelfie()

        flow.submitSelfie()

        val sent = attendance.checkOuts.single()
        assertEquals("punch-1", sent.attendanceId)
        assertEquals("site-code", sent.punch.qrKey)
        assertEquals("attendance-selfie/stored.jpg", sent.punch.selfieKey)
        assertTrue(attendance.checkIns.isEmpty())
    }

    @Test
    fun `a night shift's check-in from yesterday is the one a check-out closes`() = runTest {
        home.attendanceAnswer = {
            listOf(
                DailyAttendance(id = "today", date = time.now),
                DailyAttendance(
                    id = "yesterday",
                    date = time.now - 24.hours,
                    attendances = listOf(AttendancePunch(id = "night-punch", checkIn = time.now - 17.hours)),
                ),
            )
        }
        val flow = guardWithSelfie()

        flow.submitSelfie()

        assertEquals("night-punch", attendance.checkOuts.single().attendanceId)
    }

    @Test
    fun `a second check-in of the day is a check-in like the first`() = runTest {
        home.attendanceAnswer = {
            listOf(
                DailyAttendance(
                    id = "day-1",
                    date = time.now,
                    attendances = listOf(AttendancePunch(id = "punch-1", checkIn = time.now - 5.hours, checkOut = time.now - 1.hours)),
                ),
            )
        }
        val flow = guardWithSelfie()

        flow.submitSelfie()

        assertEquals("schedule-1", attendance.checkIns.single().schedulingId)
    }

    @Test
    fun `a selfie taken outside the site's radius is not sent`() = runTest {
        val shown = record(messenger)
        val flow = guardWithSelfie()
        locator.position = DevicePosition(latitude = 29.40, longitude = 47.9774)

        flow.submitSelfie()

        assertEquals(listOf(error(R.string.you_are_outside_the_allowed_site_location_radius_for_selfie)), shown)
        assertTrue(uploads.uploads.isEmpty())
        assertTrue(attendance.checkIns.isEmpty())
        assertFalse(flow.selfie.isSubmitting)
    }

    @Test
    fun `when the site's place is unknown the distance is left to the server`() = runTest {
        home.shiftsAnswer = { emptyList() }
        val flow = guardWithSelfie()
        locator.position = DevicePosition(latitude = 29.40, longitude = 47.9774)

        flow.submitSelfie()

        assertEquals(1, attendance.checkIns.size)
    }

    @Test
    fun `without a position the selfie is not sent`() = runTest {
        val shown = record(messenger)
        val flow = guardWithSelfie()
        locator.serviceOn = false

        flow.submitSelfie()

        assertEquals(listOf(error(R.string.please_enable_location_services_or_grant_permission_in_app_settings)), shown)
        assertTrue(uploads.uploads.isEmpty())
    }

    @Test
    fun `a selfie that cannot be stored is not followed by a punch`() = runTest {
        val shown = record(messenger)
        uploads.answer = { throw httpFailure(403) }
        val flow = guardWithSelfie()

        flow.submitSelfie()

        assertEquals(listOf(error(R.string.unable_to_submit_selfie_please_retry)), shown)
        assertTrue(attendance.checkIns.isEmpty())
        assertFalse(flow.selfie.isSubmitting)
    }

    @Test
    fun `a selfie that cannot be stored for lack of a connection says so`() = runTest {
        val shown = record(messenger)
        uploads.answer = { throw ApiException.NoConnection() }
        val flow = guardWithSelfie()

        flow.submitSelfie()

        assertEquals(listOf(error(R.string.internet_error_description)), shown)
    }

    @Test
    fun `a refused punch shows the server's reason and can be tried again with the same selfie`() = runTest {
        val shown = record(messenger)
        attendance.checkInAnswer = { throw httpFailure(400, "Face verification failed.") }
        val flow = guardWithSelfie()
        val events = eventsOf(flow)

        flow.submitSelfie()

        assertEquals(listOf(AppMessage(uiText("Face verification failed."), MessageKind.ERROR)), shown)
        assertTrue(events.isEmpty())
        assertFalse(flow.selfie.isSubmitting)
        assertTrue(flow.selfie.photo?.exists() == true)

        attendance.checkInAnswer = {}
        flow.submitSelfie()

        assertEquals(2, attendance.checkIns.size)
        assertEquals(2, uploads.uploads.size)
        assertEquals(listOf(AttendanceFlowEvent.Close), events)
    }

    @Test
    fun `every refusal of the server is shown in its own words`() = runTest {
        val refusals = listOf(
            400 to "Invalid or tampered QR code.",
            400 to "The QR code does not belong to your scheduled site.",
            400 to "You are not within the site location.",
            400 to "Check-in is not allowed after the shift has ended.",
            400 to "You are already checked in.",
            404 to "No active check-in found.",
            409 to "A request is already in progress.",
        )
        val shown = record(messenger)
        val flow = guardWithSelfie()

        refusals.forEach { (status, text) ->
            attendance.checkInAnswer = { throw httpFailure(status, text) }
            flow.submitSelfie()
        }

        assertEquals(refusals.map { (_, text) -> AppMessage(uiText(text), MessageKind.ERROR) }, shown)
    }

    @Test
    fun `a selfie that is not sent within fifteen minutes ends the flow`() = runTest {
        val shown = record(messenger)
        val flow = guardWithSelfie()
        val events = eventsOf(flow)

        advanceTimeBy(15.minutes - 1.seconds)
        runCurrent()
        assertTrue(events.isEmpty())

        advanceTimeBy(1.seconds)
        runCurrent()

        assertEquals(
            listOf(error(R.string.selfie_verification_not_submitted_within15_minutes_marked_as_noncompliance)),
            shown,
        )
        assertEquals(listOf(AttendanceFlowEvent.Close), events)
        assertTrue(attendance.checkIns.isEmpty())
    }

    @Test
    fun `a selfie sent after the fifteen minutes is refused even if the timer slept`() = runTest {
        val shown = record(messenger)
        val flow = guardWithSelfie()
        time.now += 15.minutes

        flow.submitSelfie()

        assertEquals(
            listOf(error(R.string.selfie_verification_not_submitted_within15_minutes_marked_as_noncompliance)),
            shown,
        )
        assertTrue(uploads.uploads.isEmpty())
    }

    @Test
    fun `back closes the camera first, then the flow`() = runTest {
        val flow = flowOf(guard)
        val events = eventsOf(flow)
        flow.confirm()
        flow.onCodeScanned("site-code")
        flow.openCamera()

        flow.onBack()
        assertEquals(AttendanceStep.Selfie(), flow.step)
        assertTrue(events.isEmpty())

        flow.onBack()
        assertEquals(listOf(AttendanceFlowEvent.Close), events)
    }

    // A site supervisor

    @Test
    fun `a site supervisor's scan is the check-in, with the place of that moment and no selfie`() = runTest {
        val shown = record(messenger)
        val flow = flowOf(supervisor)
        val events = eventsOf(flow)
        flow.confirm()
        val later = DevicePlace(latitude = 29.3761, longitude = 47.9776, address = address.copy(street = "Block 3"))
        locator.place = later

        flow.onCodeScanned("site-code")

        val sent = attendance.checkIns.single()
        assertEquals("schedule-1", sent.schedulingId)
        assertEquals("samsungSM-A546E", sent.punch.deviceInfo)
        assertEquals(later.position, sent.punch.position)
        assertEquals(later.position, sent.punch.reportedPosition)
        assertEquals("Block 3", sent.punch.address?.street)
        assertEquals("site-code", sent.punch.qrKey)
        assertNull(sent.punch.selfieKey)
        assertTrue(uploads.uploads.isEmpty())

        assertEquals(listOf(success(R.string.qr_scan_success)), shown)
        assertEquals(listOf(AttendanceFlowEvent.Close), events)
    }

    @Test
    fun `a site supervisor needs no profile picture`() = runTest {
        val flow = flowOf(supervisor.copy(profileImage = null))

        assertEquals(AttendanceStep.Question(isReady = true), flow.step)
    }

    @Test
    fun `a site supervisor's check-out closes the open check-in and says attendance recorded`() = runTest {
        val shown = record(messenger)
        checkedInSince(time.now - 30.seconds)
        val flow = flowOf(supervisor)
        flow.confirm()

        flow.onCodeScanned("site-code")

        assertEquals("punch-1", attendance.checkOuts.single().attendanceId)
        assertEquals(listOf(success(R.string.attendance_recorded)), shown)
    }

    @Test
    fun `when the place cannot be read again the one from the question is sent`() = runTest {
        val flow = flowOf(supervisor)
        flow.confirm()
        locator.place = null

        flow.onCodeScanned("site-code")

        val sent = attendance.checkIns.single()
        assertEquals(atSite.position, sent.punch.position)
        assertEquals(address, sent.punch.address)
    }

    @Test
    fun `a place without a name keeps the address from the question`() = runTest {
        val flow = flowOf(supervisor)
        flow.confirm()
        locator.place = DevicePlace(latitude = 29.3762, longitude = 47.9777, address = null)

        flow.onCodeScanned("site-code")

        val sent = attendance.checkIns.single()
        assertEquals(DevicePosition(29.3762, 47.9777), sent.punch.position)
        assertEquals(address, sent.punch.address)
    }

    @Test
    fun `a refused scan shows the server's reason on the scanner, and Try Again scans anew`() = runTest {
        val shown = record(messenger)
        attendance.checkInAnswer = { throw httpFailure(400, "You are not within the site location.") }
        val flow = flowOf(supervisor)
        val events = eventsOf(flow)
        flow.confirm()

        flow.onCodeScanned("site-code")

        assertEquals(uiText("You are not within the site location."), flow.scan.error)
        assertFalse(flow.scan.isSubmitting)
        assertFalse(flow.scan.isScanning)
        assertTrue("the reason is on the screen, not in a passing message", shown.isEmpty())
        assertTrue(events.isEmpty())

        flow.onCodeScanned("site-code")
        assertEquals("nothing is read while the reason is shown", 1, attendance.checkIns.size)

        attendance.checkInAnswer = {}
        flow.retryScan()
        assertTrue(flow.scan.isScanning)
        flow.onCodeScanned("site-code")

        assertEquals(2, attendance.checkIns.size)
        assertEquals(listOf(AttendanceFlowEvent.Close), events)
    }

    @Test
    fun `validation refusals are shown one per line`() = runTest {
        attendance.checkInAnswer = {
            throw ApiException.Http(
                status = 422,
                serverMessage = null,
                fieldErrors = mapOf("street" to "Street is too long", "zipcode" to "Zip code is too short"),
            )
        }
        val flow = flowOf(supervisor)
        flow.confirm()

        flow.onCodeScanned("site-code")

        assertEquals(uiText("• Street is too long\n• Zip code is too short"), flow.scan.error)
    }

    @Test
    fun `a site supervisor who checks in again within two minutes is told to wait, on the scanner`() = runTest {
        home.attendanceAnswer = {
            listOf(
                DailyAttendance(
                    id = "day-1",
                    date = time.now,
                    attendances = listOf(AttendancePunch(id = "punch-1", checkIn = time.now - 100.seconds, checkOut = time.now - 20.seconds)),
                ),
            )
        }
        val flow = flowOf(supervisor)
        flow.confirm()

        flow.onCodeScanned("site-code")

        assertEquals(uiText(R.string.you_already_checked_in_recently_please_wait_before_scanning_again), flow.scan.error)
        assertTrue(attendance.checkIns.isEmpty())
    }

    @Test
    fun `when the session ends during the scan the flow closes without a word`() = runTest {
        val shown = record(messenger)
        attendance.checkInAnswer = { throw ApiException.SessionEnded() }
        val flow = flowOf(supervisor)
        val events = eventsOf(flow)
        flow.confirm()

        flow.onCodeScanned("site-code")

        assertTrue(shown.isEmpty())
        assertEquals(listOf(AttendanceFlowEvent.Close), events)
    }
}
