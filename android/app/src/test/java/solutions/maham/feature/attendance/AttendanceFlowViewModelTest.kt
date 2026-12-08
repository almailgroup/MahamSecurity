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
import solutions.maham.core.attendance.PunchBlocker
import solutions.maham.core.attendance.PunchGate
import solutions.maham.core.attendance.PunchNextStep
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
    private val gate = PunchGate()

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
        gate = gate,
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

    /** A guard who has scanned the code and taken a selfie with the camera that opened by itself. */
    private suspend fun guardWithSelfie(code: String = "site-code"): AttendanceFlowViewModel {
        val flow = flowOf(guard)
        flow.onCodeScanned(code)
        flow.onSelfieTaken(photo())
        return flow
    }

    /** The flow went back to Home, whose attendance card says [blocker], and nothing was said in a banner. */
    private fun TestScope.assertStoppedAtHome(blocker: PunchBlocker, flow: AttendanceFlowViewModel, shown: List<AppMessage>) {
        assertEquals(blocker, gate.blocker.value)
        assertEquals(listOf(AttendanceFlowEvent.Close), eventsOf(flow))
        assertEquals(emptyList<AppMessage>(), shown)
    }

    // Starting

    @Test
    fun `it reads the schedule, yesterday's and today's attendance and today's schedules, then opens the scanner without a question`() = runTest {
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
        assertEquals(AttendanceStep.Scan(camera = CameraAccess.GRANTED), flow.step)
        assertTrue(flow.scan.isScanning)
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

        assertEquals(AttendanceStep.Scan(camera = CameraAccess.GRANTED), flow.step)
    }

    @Test
    fun `a guard without a profile picture goes back to Home, whose card says to upload one`() = runTest {
        val shown = record(messenger)

        val flow = flowOf(guard.copy(profileImage = null))

        assertStoppedAtHome(PunchBlocker.PROFILE_IMAGE_MISSING, flow, shown)
        assertEquals(AttendanceStep.Preparing, flow.step)
        assertEquals(PunchNextStep.EDIT_PROFILE, gate.blocker.value?.nextStep)
    }

    @Test
    fun `a guard without a profile picture may still check out`() = runTest {
        checkedInSince(time.now - 3.hours)

        val flow = flowOf(guard.copy(profileImage = null))

        assertEquals(AttendanceStep.Scan(camera = CameraAccess.GRANTED), flow.step)
    }

    @Test
    fun `without a running schedule it goes back to Home, whose card says so`() = runTest {
        val shown = record(messenger)
        home.runningScheduleAnswer = { RunningSchedule() }

        val flow = flowOf(supervisor)

        assertStoppedAtHome(PunchBlocker.NO_ACTIVE_SCHEDULE, flow, shown)
    }

    @Test
    fun `with location switched off it goes back to Home, whose card offers the settings`() = runTest {
        val shown = record(messenger)
        locator.serviceOn = false

        val flow = flowOf(guard)

        assertStoppedAtHome(PunchBlocker.LOCATION_OFF, flow, shown)
        assertEquals(PunchNextStep.OPEN_LOCATION_SETTINGS, gate.blocker.value?.nextStep)
    }

    @Test
    fun `checks that pass clear what Home's card said last time`() = runTest {
        gate.block(PunchBlocker.LOCATION_OFF)

        flowOf(guard)

        assertNull(gate.blocker.value)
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

        assertEquals(AttendanceStep.Scan(camera = CameraAccess.GRANTED), flow.step)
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

    // The place, looked for while the code is scanned

    @Test
    fun `the address is looked for again while the code is scanned, and goes with the punch`() = runTest {
        locator.place = atSite.copy(address = null)
        val flow = flowOf(guard)
        assertEquals(AttendanceStep.Scan(camera = CameraAccess.GRANTED), flow.step)

        locator.place = atSite
        advanceTimeBy(3.seconds)
        runCurrent()
        flow.onCodeScanned("site-code")
        flow.onSelfieTaken(photo())
        flow.submitSelfie()

        assertEquals(address, attendance.checkIns.single().punch.address)
    }

    @Test
    fun `a place without an address is enough, as the server takes the punch without one`() = runTest {
        locator.place = atSite.copy(address = null)
        val flow = guardWithSelfie()

        flow.submitSelfie()

        val sent = attendance.checkIns.single().punch
        assertEquals(atSite.position, sent.position)
        assertNull(sent.address)
    }

    @Test
    fun `a place outside the site found while scanning takes the guard back to Home before the photo`() = runTest {
        val shown = record(messenger)
        locator.place = atSite.copy(latitude = 29.40)

        val flow = flowOf(guard)

        assertStoppedAtHome(PunchBlocker.OUTSIDE_SITE, flow, shown)
        assertTrue(uploads.uploads.isEmpty())
    }

    @Test
    fun `a phone that cannot find itself takes the guard back to Home before the photo`() = runTest {
        val shown = record(messenger)
        locator.place = null

        val flow = flowOf(guard)

        assertStoppedAtHome(PunchBlocker.LOCATION_UNAVAILABLE, flow, shown)
    }

    @Test
    fun `back on the scanner closes the flow and sends nothing`() = runTest {
        val flow = flowOf(guard)

        flow.onBack()

        assertEquals(listOf(AttendanceFlowEvent.Close), eventsOf(flow))
        assertTrue(attendance.checkIns.isEmpty())
    }

    // The scanner's camera

    @Test
    fun `without the camera permission the scanner asks for it and says when it is refused`() = runTest {
        camera.granted = false
        val flow = flowOf(guard)
        val events = eventsOf(flow)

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

        flow.toggleTorch()
        assertTrue(flow.scan.torchOn)
        flow.toggleTorch()
        assertFalse(flow.scan.torchOn)
    }

    // A guard

    @Test
    fun `a guard's scan leads to the selfie and sends nothing yet`() = runTest {
        val flow = flowOf(guard)

        flow.onCodeScanned("   ")
        assertTrue("an empty reading is not a code", flow.step is AttendanceStep.Scan)

        flow.onCodeScanned("site-code")

        assertEquals("the camera opens by itself", AttendanceStep.Selfie(isCapturing = true), flow.step)
        assertTrue(attendance.checkIns.isEmpty())
    }

    @Test
    fun `a guard within two minutes of a check-in goes back to Home, whose card says to wait, before the scanner`() = runTest {
        val shown = record(messenger)
        checkedInSince(time.now - 119.seconds)

        val flow = flowOf(guard)

        assertStoppedAtHome(PunchBlocker.SCANNED_TOO_SOON, flow, shown)
        assertEquals(AttendanceStep.Preparing, flow.step)
        assertTrue(attendance.checkOuts.isEmpty())
    }

    @Test
    fun `submitting without a selfie asks for one`() = runTest {
        val shown = record(messenger)
        val flow = flowOf(guard)
        flow.onCodeScanned("site-code")
        flow.closeCamera()

        flow.submitSelfie()

        assertEquals(listOf(error(R.string.please_capture_your_selfie_first)), shown)
        assertTrue(uploads.uploads.isEmpty())
    }

    @Test
    fun `the selfie camera opens by itself, a tap on the picture takes another, and it is kept until it is removed`() = runTest {
        val flow = flowOf(guard)
        flow.onCodeScanned("site-code")
        assertTrue(flow.selfie.isCapturing)

        val first = photo()
        flow.onSelfieTaken(first)
        assertEquals(AttendanceStep.Selfie(photo = first), flow.step)

        flow.openCamera()
        assertTrue(flow.selfie.isCapturing)
        flow.closeCamera()

        flow.removeSelfie()
        assertEquals(AttendanceStep.Selfie(), flow.step)
        assertFalse("a dropped picture does not stay on the phone", first.exists())
    }

    @Test
    fun `a refused camera permission shows the alert and leaves the selfie step open`() = runTest {
        val flow = flowOf(guard)
        val events = eventsOf(flow)
        camera.granted = false

        flow.onCodeScanned("site-code")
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
    fun `the selfie camera opens as soon as the camera is allowed`() = runTest {
        val flow = flowOf(guard)
        camera.granted = false
        flow.onCodeScanned("site-code")

        camera.granted = true
        flow.onCameraPermissionAnswered(canAskAgain = true)

        assertTrue(flow.selfie.isCapturing)
    }

    @Test
    fun `a camera that takes no picture closes with a message`() = runTest {
        val shown = record(messenger)
        val flow = flowOf(guard)
        flow.onCodeScanned("site-code")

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
        flow.onCodeScanned("  NjRhMWIy.a3f9c2e1 \n")
        val picture = photo()
        flow.onSelfieTaken(picture)
        // By now the guard has walked on a little.
        locator.position = DevicePosition(latitude = 29.3761, longitude = 47.9776)

        flow.submitSelfie()

        assertEquals(listOf(ScriptedUploadRepository.Upload(picture.name, "image/jpeg", "attendance-selfie")), uploads.uploads)
        val sent = attendance.checkIns.single()
        assertEquals("schedule-1", sent.schedulingId)
        assertEquals("samsungSM-A546E", sent.punch.deviceInfo)
        assertEquals("the place found while the code was scanned", atSite.position, sent.punch.position)
        assertEquals(address, sent.punch.address)
        assertEquals("the position when sending", DevicePosition(29.3761, 47.9776), sent.punch.reportedPosition)
        assertEquals("the code as scanned, without the white space around it", "NjRhMWIy.a3f9c2e1", sent.punch.qrKey)
        assertEquals("attendance-selfie/1_abc.jpg", sent.punch.selfieKey)
        assertTrue(attendance.checkOuts.isEmpty())

        assertEquals(listOf(success(R.string.attendance_checked_in)), shown)
        assertEquals(listOf(AttendanceFlowEvent.Close), events)
        assertFalse("a sent picture does not stay on the phone", picture.exists())
    }

    @Test
    fun `a guard's check-out closes the open check-in`() = runTest {
        val shown = record(messenger)
        checkedInSince(time.now - 3.hours)
        val flow = guardWithSelfie()

        flow.submitSelfie()

        val sent = attendance.checkOuts.single()
        assertEquals("punch-1", sent.attendanceId)
        assertEquals("site-code", sent.punch.qrKey)
        assertEquals("attendance-selfie/stored.jpg", sent.punch.selfieKey)
        assertTrue(attendance.checkIns.isEmpty())
        assertEquals(listOf(success(R.string.attendance_checked_out)), shown)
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
    fun `a selfie taken outside the site's radius is not sent, and Home's card says why`() = runTest {
        val shown = record(messenger)
        val flow = guardWithSelfie()
        locator.position = DevicePosition(latitude = 29.40, longitude = 47.9774)

        flow.submitSelfie()

        assertStoppedAtHome(PunchBlocker.OUTSIDE_SITE, flow, shown)
        assertTrue(uploads.uploads.isEmpty())
        assertTrue(attendance.checkIns.isEmpty())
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
    fun `without a position the selfie is not sent, and Home's card says why`() = runTest {
        val shown = record(messenger)
        val flow = guardWithSelfie()
        locator.serviceOn = false

        flow.submitSelfie()

        assertStoppedAtHome(PunchBlocker.LOCATION_OFF, flow, shown)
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
        flow.onCodeScanned("site-code")

        flow.onBack()
        assertEquals(AttendanceStep.Selfie(), flow.step)
        assertTrue(events.isEmpty())

        flow.onBack()
        assertEquals(listOf(AttendanceFlowEvent.Close), events)
    }

    // A site supervisor

    /** A site supervisor who has scanned the code and taken a selfie. */
    private suspend fun supervisorWithSelfie(user: User = supervisor): AttendanceFlowViewModel {
        val flow = flowOf(user)
        flow.onCodeScanned("site-code")
        flow.onSelfieTaken(photo())
        return flow
    }

    @Test
    fun `a site supervisor's scan leads to the same selfie step and sends nothing yet`() = runTest {
        val flow = flowOf(supervisor)

        flow.onCodeScanned("site-code")

        assertEquals(AttendanceStep.Selfie(isCapturing = true), flow.step)
        assertTrue(attendance.checkIns.isEmpty())
        assertTrue(uploads.uploads.isEmpty())
    }

    @Test
    fun `a site supervisor's check-in uploads the selfie as a guard's is, then sends it with the punch`() = runTest {
        val shown = record(messenger)
        uploads.answer = { "attendance-selfie/2_def.jpg" }
        val flow = flowOf(supervisor)
        val events = eventsOf(flow)
        flow.onCodeScanned("site-code")
        val picture = photo()
        flow.onSelfieTaken(picture)

        flow.submitSelfie()

        assertEquals(listOf(ScriptedUploadRepository.Upload(picture.name, "image/jpeg", "attendance-selfie")), uploads.uploads)
        val sent = attendance.checkIns.single()
        assertEquals("schedule-1", sent.schedulingId)
        assertEquals("site-code", sent.punch.qrKey)
        assertEquals("attendance-selfie/2_def.jpg", sent.punch.selfieKey)
        assertEquals(atSite.position, sent.punch.position)
        assertEquals(address, sent.punch.address)
        assertEquals(listOf(success(R.string.attendance_checked_in)), shown)
        assertEquals(listOf(AttendanceFlowEvent.Close), events)
    }

    @Test
    fun `a site supervisor's check-out sends the selfie with the open check-in`() = runTest {
        checkedInSince(time.now - 3.hours)
        val flow = supervisorWithSelfie()

        flow.submitSelfie()

        val sent = attendance.checkOuts.single()
        assertEquals("punch-1", sent.attendanceId)
        assertEquals("attendance-selfie/stored.jpg", sent.punch.selfieKey)
        assertTrue(attendance.checkIns.isEmpty())
    }

    @Test
    fun `a site supervisor needs no profile picture, for the server does not compare the selfie with one`() = runTest {
        val flow = supervisorWithSelfie(supervisor.copy(profileImage = null))

        flow.submitSelfie()

        assertEquals("attendance-selfie/stored.jpg", attendance.checkIns.single().punch.selfieKey)
    }

    @Test
    fun `a site supervisor has the same fifteen minutes for the selfie`() = runTest {
        val shown = record(messenger)
        val flow = supervisorWithSelfie()
        val events = eventsOf(flow)

        advanceTimeBy(15.minutes)
        runCurrent()

        assertEquals(
            listOf(error(R.string.selfie_verification_not_submitted_within15_minutes_marked_as_noncompliance)),
            shown,
        )
        assertEquals(listOf(AttendanceFlowEvent.Close), events)
        assertTrue(attendance.checkIns.isEmpty())
    }

    @Test
    fun `a site supervisor's selfie taken outside the site's radius is not sent`() = runTest {
        val shown = record(messenger)
        val flow = supervisorWithSelfie()
        locator.position = DevicePosition(latitude = 29.40, longitude = 47.9774)

        flow.submitSelfie()

        assertStoppedAtHome(PunchBlocker.OUTSIDE_SITE, flow, shown)
        assertTrue(uploads.uploads.isEmpty())
        assertTrue(attendance.checkIns.isEmpty())
    }

    @Test
    fun `a site supervisor waits two minutes after a check-in before any scan`() = runTest {
        val shown = record(messenger)
        checkedInSince(time.now - 30.seconds)

        val flow = flowOf(supervisor)

        assertStoppedAtHome(PunchBlocker.SCANNED_TOO_SOON, flow, shown)
        assertTrue(attendance.checkOuts.isEmpty())
    }

    @Test
    fun `a site supervisor who checks in again within two minutes is told to wait`() = runTest {
        val shown = record(messenger)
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

        assertStoppedAtHome(PunchBlocker.SCANNED_TOO_SOON, flow, shown)
        assertTrue(attendance.checkIns.isEmpty())
    }
}
