package solutions.maham.feature.sos

import java.time.LocalDate
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.minutes
import kotlin.time.Duration.Companion.seconds
import kotlin.time.Instant
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.attendance.PunchGate
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.location.DevicePlace
import solutions.maham.core.location.PlaceAddress
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.Permission
import solutions.maham.core.model.PersonSummary
import solutions.maham.core.model.SosHistoryEntry
import solutions.maham.core.model.User
import solutions.maham.core.session.SessionManager
import solutions.maham.core.sos.SosDay
import solutions.maham.core.sos.SosWindow
import solutions.maham.core.storage.InMemoryPreferenceStore
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.navigation.SosAlertDetailsRoute
import solutions.maham.testing.FakeDeviceLocator
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.FakeShakeSensor
import solutions.maham.testing.FakeSystemSettings
import solutions.maham.testing.ScriptedHomeRepository
import solutions.maham.testing.ScriptedSosRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val NOW = Instant.parse("2026-12-02T10:00:00Z")

private fun sosUser(type: AccountType): User = testUser(type).copy(attendanceTimezone = "Asia/Kuwait")

private val PLACE = DevicePlace(
    latitude = 29.37,
    longitude = 47.98,
    address = PlaceAddress("Gate 2, Kuwait City, Kuwait", street = "Gate 2", city = "Kuwait City", state = "Capital", country = "Kuwait", postalCode = ""),
)

@OptIn(ExperimentalCoroutinesApi::class)
class SosAlerterTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedSosRepository()
    private val locator = FakeDeviceLocator(place = PLACE)
    private val preferences = InMemoryPreferenceStore()
    private val shakes = FakeShakeSensor()
    private val messenger = AppMessenger()
    private val settings = FakeSystemSettings()
    private val time = TestTime(NOW)

    private suspend fun TestScope.alerter(type: AccountType = AccountType.SITE_SUPERVISOR, scope: CoroutineScope = backgroundScope): Pair<SosAlerter, SessionManager> {
        val session = signedInSession(sosUser(type))
        val alerter = SosAlerter(server, locator, preferences, session, shakes, messenger, settings, time, scope)
        runCurrent()
        return alerter to session
    }

    @Test
    fun `a press counts down five seconds, finds the phone and sends the alert`() = runTest {
        val shown = record(messenger)
        val (alerter, _) = alerter()

        assertTrue(alerter.press())
        assertEquals(SosPhase.COUNTING_DOWN, alerter.state.value.phase)
        advanceTimeBy(4_999)
        assertTrue(server.sent.isEmpty())
        advanceTimeBy(2)
        runCurrent()

        val body = server.sent.single()
        assertEquals(listOf(29.37, 47.98), body.coordinates)
        assertEquals("Gate 2, Kuwait City, Kuwait", body.address)
        assertEquals("Kuwait", body.country)
        assertNull(body.message)
        assertEquals(SosPhase.IDLE, alerter.state.value.phase)
        assertEquals(SosWindow(1, NOW), alerter.state.value.window)
        assertEquals("1:${NOW.toEpochMilliseconds()}", preferences.string(SosAlerter.WINDOW_KEY))
        assertEquals(uiText(R.string.sos_alert_desc), shown.last().text)
    }

    @Test
    fun `each second of the countdown is counted down, and a call-off forgets it`() = runTest {
        val (alerter, _) = alerter()
        val seen = mutableListOf<Int?>()
        backgroundScope.launch(UnconfinedTestDispatcher(testScheduler)) { alerter.state.collect { seen += it.secondsLeft } }

        alerter.press()
        advanceTimeBy(5_001)
        runCurrent()

        assertEquals(listOf(null, 5, 4, 3, 2, 1, null), seen.distinctConsecutive())

        alerter.press()
        advanceTimeBy(2_500)
        alerter.cancel()
        assertNull(alerter.state.value.secondsLeft)
    }

    @Test
    fun `an alert sent while the SOS screen shows is said there until the screen is left, without a banner`() = runTest {
        val shown = record(messenger)
        val (alerter, _) = alerter()
        alerter.screenShown(true)

        alerter.press()
        advanceTimeBy(5_001)
        runCurrent()

        assertEquals(1, server.sent.size)
        assertEquals(SosPhase.SENT, alerter.state.value.phase)
        assertTrue("the screen says it", shown.isEmpty())

        alerter.screenShown(false)

        assertEquals(SosPhase.IDLE, alerter.state.value.phase)
        assertTrue(shown.isEmpty())
    }

    @Test
    fun `after a sent alert the button raises another one`() = runTest {
        val (alerter, _) = alerter()
        alerter.screenShown(true)
        alerter.press()
        advanceTimeBy(5_001)
        runCurrent()

        assertTrue(alerter.press())

        assertEquals(SosPhase.COUNTING_DOWN, alerter.state.value.phase)
    }

    @Test
    fun `an alert that goes out after the screen was left is said in the banner`() = runTest {
        val shown = record(messenger)
        val (alerter, _) = alerter()
        alerter.screenShown(true)
        alerter.press()

        alerter.screenShown(false)
        advanceTimeBy(5_001)
        runCurrent()

        assertEquals(SosPhase.IDLE, alerter.state.value.phase)
        assertEquals(listOf(AppMessage(uiText(R.string.sos_alert_desc), MessageKind.SUCCESS)), shown.map { AppMessage(it.text, it.kind) })
    }

    @Test
    fun `a second press while counting down calls the alert off without a word`() = runTest {
        val shown = record(messenger)
        val (alerter, _) = alerter()

        alerter.press()
        advanceTimeBy(2_000)
        alerter.cancel()
        advanceTimeBy(10_000)
        runCurrent()

        assertTrue(server.sent.isEmpty())
        assertEquals(SosPhase.IDLE, alerter.state.value.phase)
        assertTrue(shown.isEmpty())
        // The window opened with the press, though nothing went out.
        assertEquals(SosWindow(0, NOW), alerter.state.value.window)
    }

    @Test
    fun `from the third alert in five minutes the note is required`() = runTest {
        preferences.putString(SosAlerter.WINDOW_KEY, SosWindow(2, NOW - 1.minutes).encode())
        val shown = record(messenger)
        val (alerter, _) = alerter()

        assertTrue(alerter.isNoteRequired)
        assertFalse(alerter.press())
        assertEquals(uiText(R.string.please_enter_emergency_note), shown.single().text)

        alerter.note.type(" Fire at the north gate ")
        assertTrue(alerter.press())
        advanceTimeBy(6_000)
        runCurrent()

        assertEquals("Fire at the north gate", server.sent.single().message)
        assertEquals(SosWindow(3, NOW - 1.minutes), alerter.state.value.window)

        // Five minutes after the window opened, no note is needed again.
        time.now = NOW + 4.minutes + 1.seconds
        assertFalse(alerter.isNoteRequired)
    }

    @Test
    fun `without location services or a position nothing is sent`() = runTest {
        val shown = record(messenger)
        val (alerter, _) = alerter()

        locator.serviceOn = false
        assertFalse(alerter.press())
        assertEquals(uiText(R.string.please_enable_location_services_in_settings), shown.last().text)
        val openSettings = checkNotNull(shown.last().action) { "location off says the way to switch it on" }
        assertEquals(uiText(R.string.open_settings_button_label), openSettings.label)
        openSettings.perform()
        assertEquals(1, settings.locationSettingsOpened)

        locator.serviceOn = true
        locator.place = null
        alerter.press()
        advanceTimeBy(6_000)
        runCurrent()

        assertTrue(server.sent.isEmpty())
        assertEquals(uiText(R.string.please_enable_location_services_or_grant_permission_in_app_settings), shown.last().text)
        assertEquals(SosPhase.IDLE, alerter.state.value.phase)
    }

    @Test
    fun `a refused alert shows the server's words and counts nothing`() = runTest {
        server.changeFailure = httpFailure(400, "A message is required")
        val shown = record(messenger)
        val (alerter, _) = alerter()

        alerter.press()
        advanceTimeBy(6_000)
        runCurrent()

        assertEquals(uiText("A message is required"), shown.last().text)
        assertEquals(MessageKind.ERROR, shown.last().kind)
        assertEquals(SosWindow(0, NOW), alerter.state.value.window)
        assertEquals(SosPhase.IDLE, alerter.state.value.phase)
    }

    @Test
    fun `the company side raises no alert`() = runTest {
        val (alerter, _) = alerter(AccountType.COMPANY)

        assertFalse(alerter.press())
        alerter.armShake()
        assertEquals(0, shakes.starts)
    }

    @Test
    fun `two shakes ask for the SOS screen and its press`() = runTest {
        val (alerter, _) = alerter()
        alerter.armShake()
        assertEquals(1, shakes.starts)
        val opened = backgroundScope.launch { alerter.openRequests.first() }

        shakes.read(19.0)
        time.now = NOW + 800.milliseconds
        shakes.read(19.0)
        runCurrent()

        assertTrue(alerter.state.value.shakePending)
        assertTrue(opened.isCompleted)
        assertTrue(alerter.takeShakePress())
        assertFalse(alerter.state.value.shakePending)
    }

    @Test
    fun `signing out stops the alert, the shake and forgets the note`() = runTest {
        val (alerter, session) = alerter()
        alerter.armShake()
        alerter.note.type("Fire")
        alerter.press()

        session.signOut()
        runCurrent()
        advanceTimeBy(6_000)
        runCurrent()

        assertTrue(server.sent.isEmpty())
        assertEquals(SosAlerterState(), alerter.state.value)
        assertEquals("", alerter.note.text.toString())
        assertNull(shakes.listener)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class SosViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedSosRepository()
    private val home = ScriptedHomeRepository()
    private val locator = FakeDeviceLocator(place = PLACE)
    private val shakes = FakeShakeSensor()
    private val messenger = AppMessenger()
    private val gate = PunchGate()
    private val time = TestTime(NOW)

    private suspend fun TestScope.screen(type: AccountType): Pair<SosViewModel, SosAlerter> {
        val session = signedInSession(sosUser(type))
        val alerter = SosAlerter(server, locator, InMemoryPreferenceStore(), session, shakes, messenger, FakeSystemSettings(), time, backgroundScope)
        val viewModel = SosViewModel(alerter, session, home, locator, messenger, time, gate)
        runCurrent()
        return viewModel to alerter
    }

    @Test
    fun `a guard who is not checked in is told why, and the screen closes`() = runTest {
        val shown = record(messenger)
        val (viewModel, _) = screen(AccountType.GUARD)

        assertEquals(SosEntry.REFUSED, viewModel.state.value.entry)
        assertEquals(SosEvent.Close, viewModel.events.first())
        assertEquals(uiText(R.string.sos_alert_message), shown.single().text)
        assertEquals(0, shakes.starts)
    }

    @Test
    fun `the refusal's Check-in button asks for the check-in, which Home starts`() = runTest {
        val shown = record(messenger)
        screen(AccountType.GUARD)
        val requested = backgroundScope.launch { gate.checkInRequests.first() }

        val checkIn = checkNotNull(shown.single().action)
        assertEquals(uiText(R.string.attendance_check_in), checkIn.label)
        checkIn.perform()
        runCurrent()

        assertTrue(requested.isCompleted)
    }

    @Test
    fun `the countdown's seconds reach the screen`() = runTest {
        val (viewModel, _) = screen(AccountType.SITE_SUPERVISOR)

        viewModel.press()
        assertEquals(5, viewModel.state.value.secondsLeft)
        advanceTimeBy(1_001)
        runCurrent()
        assertEquals(4, viewModel.state.value.secondsLeft)
    }

    @Test
    fun `a checked-in guard may raise an alert, and the shake listens from now on`() = runTest {
        home.attendanceAnswer = { listOf(DailyAttendance(id = "a-1", attendances = listOf(AttendancePunch(id = "p-1", checkIn = NOW - 2.minutes)))) }
        val (viewModel, alerter) = screen(AccountType.GUARD)

        assertEquals(SosEntry.READY, viewModel.state.value.entry)
        assertEquals(1, shakes.starts)
        viewModel.press()
        assertEquals(SosPhase.COUNTING_DOWN, viewModel.state.value.phase)
        assertTrue(viewModel.state.value.canCancel)
        viewModel.press()
        assertEquals(SosPhase.IDLE, alerter.state.value.phase)
    }

    @Test
    fun `when the server cannot be asked the screen stays usable`() = runTest {
        home.attendanceAnswer = { throw httpFailure(500) }
        val (viewModel, _) = screen(AccountType.GUARD)

        assertEquals(SosEntry.READY, viewModel.state.value.entry)
    }

    @Test
    fun `a site supervisor needs no check-in, and a shake raises the alert here`() = runTest {
        val (viewModel, alerter) = screen(AccountType.SITE_SUPERVISOR)
        assertEquals(SosEntry.READY, viewModel.state.value.entry)
        assertTrue(home.calls.isEmpty())

        shakes.read(19.0)
        time.now = NOW + 800.milliseconds
        shakes.read(19.0)
        runCurrent()

        assertEquals(SosPhase.COUNTING_DOWN, alerter.state.value.phase)
        assertFalse(alerter.state.value.shakePending)
    }

    @Test
    fun `the note shows its problem once typed in, and the location question is answered`() = runTest {
        val (viewModel, alerter) = screen(AccountType.SITE_SUPERVISOR)
        assertNull(viewModel.state.value.noteError)

        viewModel.note.type("a")
        assertEquals(solutions.maham.core.sos.SosNoteError.TOO_SHORT, viewModel.state.value.noteError)

        viewModel.onLocationAnswered(granted = false, pressWhenGranted = true)
        assertTrue(viewModel.state.value.showsLocationDenied)
        viewModel.dismissLocationDenied()
        assertEquals(SosEvent.Close, viewModel.events.first())

        viewModel.onLocationAnswered(granted = true, pressWhenGranted = true)
        assertEquals(SosPhase.COUNTING_DOWN, alerter.state.value.phase)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class SosHistoryViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedSosRepository()
    private val messenger = AppMessenger()
    private val files = FakeExportFileStore()
    private val time = TestTime(NOW)

    private suspend fun viewModel(type: AccountType, vararg permissions: Permission): SosHistoryViewModel =
        SosHistoryViewModel(server, signedInSession(sosUser(type), *permissions), time, testMediaUrls, messenger, files)

    @Test
    fun `a company role needs sos_list`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY_ROLE)

        assertFalse(viewModel.state.value.canView)
        assertTrue(server.calls.isEmpty())
        assertTrue(viewModel(AccountType.COMPANY_ROLE, Permission.SOS_LIST).state.value.canView)
    }

    @Test
    fun `alerts are listed under their days, the user's own without the name`() = runTest {
        server.history = listOf(
            SosHistoryEntry(id = "a", createdAt = NOW - 1.minutes, sender = PersonSummary(id = "user-5", name = "Me")),
            SosHistoryEntry(id = "b", createdAt = NOW - 2.minutes, sender = PersonSummary(id = "g-2", name = "Omar")),
            SosHistoryEntry(id = "c", createdAt = Instant.parse("2026-12-01T10:00:00Z")),
        )
        val viewModel = viewModel(AccountType.GUARD)

        val rows = viewModel.state.value.list.items
        assertEquals(listOf(SosDay.Today, null, SosDay.Yesterday), rows.map { it.heading })
        assertEquals(listOf(true, false, false), rows.map { it.isMine })
    }

    @Test
    fun `the filter narrows the list and the export`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY)
        server.history = listOf(SosHistoryEntry(id = "a", createdAt = NOW))

        viewModel.openFilter()
        val sheet = viewModel.state.value.filterSheet!!
        assertEquals(LocalDate.of(2024, 1, 1), sheet.earliestDay)
        assertEquals(LocalDate.of(2026, 12, 2), sheet.today)
        viewModel.chooseFromDate(LocalDate.of(2026, 11, 1))
        viewModel.applyFilter()
        viewModel.export(ExportFormat.EXCEL)

        assertEquals(LocalDate.of(2026, 11, 1), server.filters.last().fromDate)
        assertTrue(files.saved.single().file.name.startsWith("sos-history-"))
        assertTrue(viewModel.state.value.filter.isApplied)

        viewModel.clearFilter()
        assertFalse(server.filters.last().isApplied)
    }

    @Test
    fun `an alert without an id cannot be opened`() = runTest {
        val shown = record(messenger)
        val viewModel = viewModel(AccountType.COMPANY)

        viewModel.open(SosHistoryEntry(id = " "))
        assertEquals(uiText(R.string.unknown_error_description), shown.single().text)

        viewModel.open(SosHistoryEntry(id = "sos-1"))
        assertEquals(SosHistoryEvent.OpenAlert("sos-1"), viewModel.events.first())
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class SosAlertDetailsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedSosRepository()
    private val messenger = AppMessenger()
    private val time = TestTime(NOW)

    private suspend fun viewModel(type: AccountType, id: String = "sos-1", vararg permissions: Permission): SosAlertDetailsViewModel =
        SosAlertDetailsViewModel(SosAlertDetailsRoute(id), server, signedInSession(sosUser(type), *permissions), testMediaUrls, messenger, time)

    @Test
    fun `the company replies, and the reply joins the list`() = runTest {
        val shown = record(messenger)
        server.alert = { id -> SosHistoryEntry(id = id, message = "Fire") }
        val viewModel = viewModel(AccountType.COMPANY)
        assertTrue(viewModel.state.value.canReply)

        viewModel.startReply()
        viewModel.reply.type("   ")
        viewModel.sendReply()
        assertTrue(server.replies.isEmpty())
        assertTrue(viewModel.state.value.isReplying)

        viewModel.reply.type(" On our way ")
        viewModel.sendReply()

        assertEquals("sos-1" to "On our way", server.replies.single())
        val reply = viewModel.state.value.alert!!.responses.single()
        assertEquals("On our way", reply.message)
        assertEquals("Aisha Rahman", reply.user?.name)
        assertEquals(NOW, reply.createdAt)
        assertFalse(viewModel.state.value.isReplying)
        assertEquals(uiText(R.string.sos_alert_details_reply_submitted), shown.last().text)
    }

    @Test
    fun `only the company is offered Reply`() = runTest {
        listOf(AccountType.GUARD, AccountType.SITE_SUPERVISOR).forEach { type ->
            assertFalse(viewModel(type).state.value.canReply)
        }
        assertFalse(viewModel(AccountType.COMPANY_ROLE, "sos-1", Permission.SOS_LIST).state.value.canReply)
    }

    @Test
    fun `an alert that cannot be loaded says so`() = runTest {
        server.alert = { throw httpFailure(404, "Not found") }
        val shown = record(messenger)
        val viewModel = viewModel(AccountType.COMPANY)

        assertTrue(viewModel.state.value.failed)
        assertNull(viewModel.state.value.alert)
        assertEquals(uiText("Not found"), shown.single().text)
    }
}

/** The values without the repeats that follow each other: what a screen sees change. */
private fun <T> List<T>.distinctConsecutive(): List<T> = filterIndexed { index, value -> index == 0 || this[index - 1] != value }
