package solutions.maham.feature.home

import java.time.ZoneId
import kotlin.time.Duration.Companion.hours
import kotlin.time.Duration.Companion.minutes
import kotlin.time.Instant
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.toList
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.attendance.AttendanceStatusFilter
import solutions.maham.core.attendance.PunchBlocker
import solutions.maham.core.attendance.PunchGate
import solutions.maham.core.attendance.PunchNextStep
import solutions.maham.core.dashboard.PendingKind
import solutions.maham.core.dashboard.PendingRow
import solutions.maham.core.dashboard.TodayCount
import solutions.maham.core.home.AttendancePhase
import solutions.maham.core.home.AvailabilityOverview
import solutions.maham.core.home.GuardShortcut
import solutions.maham.core.home.HomeShortcut
import solutions.maham.core.location.DevicePlace
import solutions.maham.core.location.PlaceAddress
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Address
import solutions.maham.core.model.AppNotification
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.DashboardData
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.EmployeeAvailability
import solutions.maham.core.model.EmployeeCounts
import solutions.maham.core.model.NotificationType
import solutions.maham.core.model.Permission
import solutions.maham.core.model.RunningSchedule
import solutions.maham.core.model.ScheduleSite
import solutions.maham.core.model.ShiftTimes
import solutions.maham.core.model.SiteCounts
import solutions.maham.core.model.User
import solutions.maham.core.network.ApiException
import solutions.maham.core.realtime.ActiveSosAlerts
import solutions.maham.core.realtime.RealtimeSession
import solutions.maham.core.realtime.SocketEvents
import solutions.maham.core.realtime.UnreadNotifications
import solutions.maham.core.repository.Workforce
import solutions.maham.core.session.SessionManager
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.navigation.EditProfileRoute
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.navigation.SelfieVerificationRoute
import solutions.maham.testing.FakeDeviceLocator
import solutions.maham.testing.FakeSocketClient
import solutions.maham.testing.ScriptedAccountRepository
import solutions.maham.testing.ScriptedDashboardRepository
import solutions.maham.testing.ScriptedHomeRepository
import solutions.maham.testing.ScriptedNotificationRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

@OptIn(ExperimentalCoroutinesApi::class)
class HomeViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    // 01:30 on the 10th in Kuwait, still the 9th in UTC.
    private val time = TestTime(Instant.parse("2026-03-09T22:30:00Z"))
    private val accounts = ScriptedAccountRepository()
    private val home = ScriptedHomeRepository()
    private val socket = FakeSocketClient()
    private val unread = UnreadNotifications()
    private val sosAlerts = ActiveSosAlerts(socket, now = { time.now })
    private val locator = FakeDeviceLocator()
    private val messenger = AppMessenger()
    private val gate = PunchGate()
    private val notifications = ScriptedNotificationRepository()
    private val dashboardSummary = ScriptedDashboardRepository()
    private lateinit var sessionManager: SessionManager

    private fun kuwaiti(type: AccountType) = testUser(type).copy(attendanceTimezone = "Asia/Kuwait")

    private suspend fun viewModel(user: User, vararg permissions: Permission): HomeViewModel {
        sessionManager = signedInSession(user, *permissions, accounts = accounts)
        accounts.calls.clear()
        val counts = pendingCountsOf(sessionManager, dashboardSummary)
        val realtime = RealtimeSession(socket, sessionManager, counts, unread, sosAlerts)
        return HomeViewModel(
            sessionManager, home, AvailabilityOverview(home), sosAlerts, unread, realtime, locator, testMediaUrls, messenger, time,
            gate, notifications, counts,
        )
    }

    private fun TestScope.eventsOf(viewModel: HomeViewModel): List<HomeEvent> {
        val seen = mutableListOf<HomeEvent>()
        backgroundScope.launch(UnconfinedTestDispatcher(testScheduler)) { viewModel.events.toList(seen) }
        return seen
    }

    private val HomeViewModel.dashboard get() = state.value.body as HomeBody.Dashboard
    private val HomeViewModel.guard get() = state.value.body as HomeBody.Guard

    private fun open(checkIn: String) = DailyAttendance(
        id = "day-1",
        date = Instant.parse("2026-03-09T21:00:00Z"),
        attendances = listOf(AttendancePunch(id = "a-1", checkIn = Instant.parse(checkIn))),
    )

    @Test
    fun `the header shows who is signed in, and the SOS button only to those who check in`() = runTest {
        val guard = viewModel(testUser(AccountType.GUARD).copy(profileImage = "profile/aisha.jpg")).state.value
        assertEquals("Aisha Rahman", guard.name)
        assertEquals("https://example-bucket.s3.me-south-1.amazonaws.com/profile/aisha.jpg", guard.imageUrl)
        assertTrue(guard.showsSosButton)

        assertTrue(viewModel(testUser(AccountType.SITE_SUPERVISOR)).state.value.showsSosButton)
        assertFalse(viewModel(testUser(AccountType.COMPANY)).state.value.showsSosButton)
        assertFalse(viewModel(testUser(AccountType.COMPANY_ROLE)).state.value.showsSosButton)
    }

    @Test
    fun `the unread count is the profile's until the socket reports one`() = runTest {
        val viewModel = viewModel(testUser(AccountType.GUARD).copy(notificationCount = 4))
        assertEquals(4, viewModel.state.value.unreadCount)

        unread.report(9)
        assertEquals(9, viewModel.state.value.unreadCount)

        unread.report(0)
        assertEquals(0, viewModel.state.value.unreadCount)
    }

    @Test
    fun `before the first answer a dashboard account sees the loading state`() = runTest {
        assertEquals(HomeBody.Loading, viewModel(testUser(AccountType.COMPANY)).state.value.body)
    }

    @Test
    fun `the company loads the dashboard and the availability, and nothing about attendance`() = runTest {
        home.dashboardAnswer = {
            DashboardData(sites = SiteCounts(12, 1), guard = EmployeeCounts(80, 2), isCeoAssigned = true)
        }
        home.availabilityAnswer = { daysLeft, _ -> listOf(EmployeeAvailability(guardName = "Omar $daysLeft")) }
        val viewModel = viewModel(testUser(AccountType.COMPANY))

        viewModel.refresh()

        assertEquals(
            setOf("dashboard", "availability(free, EMPLOYEES, 5)", "availability(7, EMPLOYEES, 5)"),
            home.calls.toSet(),
        )
        val body = viewModel.dashboard
        assertEquals(CountCardUi(total = 12, today = 1), body.sites)
        assertEquals(CountCardUi(total = 80, today = 2), body.employees)
        // The ten Flutter cards, then Payroll and News.
        assertEquals(12, body.shortcuts.size)
        assertNull(body.attendance)
        assertNull(body.schedule)
        assertFalse(body.showsCeoWarning)
        assertEquals(listOf("Omar free"), body.availability?.free?.map { it.guardName })
        assertEquals(listOf("Omar 7"), body.availability?.freeingUp?.map { it.guardName })
        assertEquals("a silent refresh leaves the profile alone", emptyList<String>(), accounts.calls)
    }

    @Test
    fun `the dashboard lists what waits and today's attendance, from the summary of the menu`() = runTest {
        dashboardSummary.answer = {
            DashboardSummary(onTime = 7, late = 2, notIn = 1, onLeave = 3, pendingLeaveRequests = 4, pendingManualEntries = 1)
        }
        val viewModel = viewModel(testUser(AccountType.COMPANY))

        viewModel.refresh()

        assertEquals(1, dashboardSummary.calls)
        assertEquals(
            listOf(PendingRow(PendingKind.MANUAL_ENTRY, 1), PendingRow(PendingKind.LEAVE, 4)),
            viewModel.dashboard.pending,
        )
        assertEquals(
            listOf(
                TodayCount(AttendanceStatusFilter.ON_TIME, 7),
                TodayCount(AttendanceStatusFilter.LATE, 2),
                TodayCount(AttendanceStatusFilter.ABSENT, 1),
                TodayCount(AttendanceStatusFilter.LEAVE, 3),
            ),
            viewModel.dashboard.today,
        )
    }

    @Test
    fun `a role sees only the pending rows and the figures its permissions allow`() = runTest {
        dashboardSummary.answer = { DashboardSummary(onTime = 7, pendingLeaveRequests = 4, pendingManualEntries = 1) }
        val viewModel = viewModel(testUser(AccountType.COMPANY_ROLE), Permission.COMPANY_DASHBOARD, Permission.LEAVE_LIST)

        viewModel.refresh()

        assertEquals(listOf(PendingRow(PendingKind.LEAVE, 4)), viewModel.dashboard.pending)
        assertNull("attendance_list is needed for the figures", viewModel.dashboard.today)
    }

    @Test
    fun `a guard's summary is not asked for`() = runTest {
        viewModel(kuwaiti(AccountType.GUARD)).refresh()
        assertEquals(0, dashboardSummary.calls)
    }

    @Test
    fun `missing counts show as zero`() = runTest {
        val viewModel = viewModel(testUser(AccountType.COMPANY))

        viewModel.refresh()

        assertEquals(CountCardUi(), viewModel.dashboard.sites)
        assertEquals(CountCardUi(), viewModel.dashboard.employees)
    }

    @Test
    fun `the company is warned only when the server says nobody holds the CEO role`() = runTest {
        home.dashboardAnswer = { DashboardData(isCeoAssigned = false) }
        val company = viewModel(testUser(AccountType.COMPANY))
        company.refresh()
        assertTrue(company.dashboard.showsCeoWarning)

        val role = viewModel(testUser(AccountType.COMPANY_ROLE), Permission.COMPANY_DASHBOARD)
        role.refresh()
        assertFalse(role.dashboard.showsCeoWarning)

        home.dashboardAnswer = { DashboardData() }
        val unknown = viewModel(testUser(AccountType.COMPANY))
        unknown.refresh()
        assertFalse(unknown.dashboard.showsCeoWarning)
    }

    @Test
    fun `a company role without the dashboard permission is refused, and nothing is loaded`() = runTest {
        val viewModel = viewModel(testUser(AccountType.COMPANY_ROLE), Permission.SITE_LIST)

        viewModel.refresh()

        assertEquals(HomeBody.AccessDenied, viewModel.state.value.body)
        assertEquals(emptyList<String>(), home.calls)
    }

    @Test
    fun `a company role sees the cards of its permissions, and the availability only with its permission`() = runTest {
        val limited = viewModel(testUser(AccountType.COMPANY_ROLE), Permission.COMPANY_DASHBOARD, Permission.LEAVE_LIST)
        limited.refresh()
        assertEquals(listOf(HomeShortcut.LEAVE), limited.dashboard.shortcuts)
        assertNull(limited.dashboard.availability)
        assertEquals(listOf("dashboard"), home.calls)
        assertNotNull(limited.dashboard.sites)

        home.calls.clear()
        val planner = viewModel(
            testUser(AccountType.COMPANY_ROLE),
            Permission.COMPANY_DASHBOARD,
            Permission.EMPLOYEE_AVAILABILITY_LIST,
        )
        planner.refresh()
        assertNotNull(planner.dashboard.availability)
        assertEquals(3, home.calls.size)
    }

    @Test
    fun `a role that gains a permission while Home is open gets the new section loaded`() = runTest {
        val viewModel = viewModel(testUser(AccountType.COMPANY_ROLE), Permission.COMPANY_DASHBOARD)
        viewModel.refresh()
        home.calls.clear()
        accounts.permissionsAnswer = { listOf("company_dashboard", "employee_availability_list", "site_list") }

        sessionManager.refreshPermissions()

        assertTrue("availability(free, EMPLOYEES, 5)" in home.calls)
        assertEquals(listOf(HomeShortcut.SITE), viewModel.dashboard.shortcuts)
        assertNotNull(viewModel.dashboard.availability)
    }

    @Test
    fun `switching the availability to the site supervisors loads their lists`() = runTest {
        home.availabilityAnswer = { _, workforce -> listOf(EmployeeAvailability(guardName = workforce.name)) }
        val viewModel = viewModel(testUser(AccountType.COMPANY))
        viewModel.refresh()

        viewModel.showWorkforce(Workforce.SITE_SUPERVISORS)

        assertEquals(Workforce.SITE_SUPERVISORS, viewModel.dashboard.availability?.workforce)
        assertEquals(listOf("SITE_SUPERVISORS"), viewModel.dashboard.availability?.free?.map { it.guardName })
    }

    @Test
    fun `a site supervisor loads the dashboard and the attendance side, dated on the company's clock`() = runTest {
        home.dashboardAnswer = { DashboardData(guard = EmployeeCounts(9, 0)) }
        val viewModel = viewModel(kuwaiti(AccountType.SITE_SUPERVISOR))

        viewModel.refresh()

        assertEquals(
            setOf(
                "dashboard",
                "runningSchedule",
                "attendance(2026-03-09..2026-03-10)",
                "assignedShifts(2026-03-10..2026-03-10)",
            ),
            home.calls.toSet(),
        )
        val body = viewModel.dashboard
        assertNull("a site supervisor has no site counts", body.sites)
        assertEquals(CountCardUi(total = 9, today = 0), body.employees)
        assertNotNull(body.attendance)
        assertNotNull(body.schedule)
        assertNull(body.availability)
        assertEquals(HomeShortcut.TASKS, body.shortcuts.first())
        assertEquals(7, body.shortcuts.size)
    }

    @Test
    fun `a guard loads only the attendance side and gets the guard's home`() = runTest {
        val viewModel = viewModel(kuwaiti(AccountType.GUARD))
        assertTrue("a guard's home never waits for the dashboard", viewModel.state.value.body is HomeBody.Guard)

        viewModel.refresh()

        assertEquals(
            setOf("runningSchedule", "attendance(2026-03-09..2026-03-10)", "assignedShifts(2026-03-10..2026-03-10)"),
            home.calls.toSet(),
        )
        assertEquals(GuardShortcut.entries, viewModel.guard.shortcuts)
    }

    @Test
    fun `without a company zone the days are the phone's`() = runTest {
        val viewModel = viewModel(testUser(AccountType.GUARD))
        val today = time.now.dayAt(ZoneId.systemDefault())

        viewModel.refresh()

        assertTrue("assignedShifts($today..$today)" in home.calls)
    }

    @Test
    fun `the attendance card follows the attendance, and offers its button once the schedule is known`() = runTest {
        val viewModel = viewModel(kuwaiti(AccountType.GUARD))
        assertFalse("nothing is known before the first answer", viewModel.guard.attendance.isKnown)
        assertFalse(viewModel.guard.attendance.showsAction)
        home.attendanceAnswer = { listOf(open("2026-03-09T20:30:00Z")) }

        viewModel.refresh()

        val card = viewModel.guard.attendance
        assertTrue(card.isKnown)
        assertTrue(card.showsAction)
        assertTrue(card.status.isCheckedIn)
        assertEquals("day-1", card.status.latestRecordId)
        assertEquals(2.hours, card.status.workedUntil(time.now))
    }

    @Test
    fun `a guard whose attendance is empty is known to be not checked in`() = runTest {
        val viewModel = viewModel(kuwaiti(AccountType.GUARD))

        viewModel.refresh()

        assertTrue(viewModel.guard.attendance.isKnown)
        assertEquals(AttendancePhase.NOT_CHECKED_IN, viewModel.guard.attendance.status.phase)
    }

    @Test
    fun `the button is not offered while the running schedule cannot be asked for`() = runTest {
        home.runningScheduleAnswer = { throw ApiException.NoConnection() }
        val viewModel = viewModel(kuwaiti(AccountType.GUARD))

        viewModel.refresh()

        assertFalse(viewModel.guard.attendance.showsAction)
    }

    @Test
    fun `a guard's schedule card lists every schedule of today`() = runTest {
        home.shiftsAnswer = {
            listOf(
                AssignedShift(
                    id = "sch-1",
                    site = ScheduleSite(id = "site-1", name = "Marina Mall", address = Address(fullAddress = "Salmiya")),
                    shift = ShiftTimes(shiftName = " Night ", startTime = "21:00", endTime = "05:00"),
                ),
                AssignedShift(id = "sch-2"),
            )
        }
        val viewModel = viewModel(kuwaiti(AccountType.GUARD))
        assertEquals(ScheduleCardUi.Loading, viewModel.guard.schedule)

        viewModel.refresh()

        val schedule = viewModel.guard.schedule as ScheduleCardUi.Shifts
        assertEquals("sch-1", schedule.detailsId)
        assertEquals(
            ScheduleEntryUi(shiftName = "Night", startTime = "21:00", endTime = "05:00", siteName = "Marina Mall", address = "Salmiya"),
            schedule.entries[0],
        )
        assertEquals(ScheduleEntryUi(), schedule.entries[1])
    }

    @Test
    fun `a guard without a schedule today, offline, or failing otherwise`() = runTest {
        val none = viewModel(kuwaiti(AccountType.GUARD))
        none.refresh()
        assertEquals(ScheduleCardUi.Empty, none.guard.schedule)

        home.shiftsAnswer = { throw ApiException.NoConnection() }
        val offline = viewModel(kuwaiti(AccountType.GUARD))
        offline.refresh()
        assertEquals(ScheduleCardUi.Offline, offline.guard.schedule)

        home.shiftsAnswer = { throw httpFailure(500) }
        val failing = viewModel(kuwaiti(AccountType.GUARD))
        failing.refresh()
        assertEquals(ScheduleCardUi.Empty, failing.guard.schedule)
    }

    @Test
    fun `a failed reload keeps the schedules that were shown`() = runTest {
        home.shiftsAnswer = { listOf(AssignedShift(id = "sch-1")) }
        val viewModel = viewModel(kuwaiti(AccountType.GUARD))
        viewModel.refresh()
        home.shiftsAnswer = { throw ApiException.NoConnection() }

        viewModel.refresh()

        assertTrue(viewModel.guard.schedule is ScheduleCardUi.Shifts)
    }

    @Test
    fun `a site supervisor's schedule card shows the running schedule with its shift of today`() = runTest {
        val site = ScheduleSite(id = "site-1", name = "Marina Mall", address = Address(fullAddress = "Salmiya"))
        home.runningScheduleAnswer = { RunningSchedule(id = "sch-1", site = site) }
        home.shiftsAnswer = {
            listOf(
                AssignedShift(id = "sch-0", site = ScheduleSite(id = "site-9")),
                AssignedShift(id = "sch-1", site = site, shift = ShiftTimes(shiftName = "Day", startTime = "07:00", endTime = "15:00")),
            )
        }
        val viewModel = viewModel(kuwaiti(AccountType.SITE_SUPERVISOR))

        viewModel.refresh()

        val schedule = viewModel.dashboard.schedule as ScheduleCardUi.Shifts
        assertEquals("sch-1", schedule.detailsId)
        assertEquals(
            listOf(ScheduleEntryUi(shiftName = "Day", startTime = "07:00", endTime = "15:00", siteName = "Marina Mall", address = "Salmiya")),
            schedule.entries,
        )
    }

    @Test
    fun `when the running schedule is not among today's, its own period and site are shown`() = runTest {
        val from = Instant.parse("2026-03-01T21:00:00Z")
        val to = Instant.parse("2026-03-31T20:59:59Z")
        home.runningScheduleAnswer = {
            RunningSchedule(id = "sch-1", site = ScheduleSite(id = "site-1", name = "Marina Mall"), fromDate = from, toDate = to)
        }
        val viewModel = viewModel(kuwaiti(AccountType.SITE_SUPERVISOR))

        viewModel.refresh()

        val schedule = viewModel.dashboard.schedule as ScheduleCardUi.Shifts
        assertNull("there is no entry of today to open", schedule.detailsId)
        assertEquals(
            listOf(ScheduleEntryUi(period = SchedulePeriod(from, to), siteName = "Marina Mall")),
            schedule.entries,
        )
    }

    @Test
    fun `a site supervisor without a running schedule sees the empty card`() = runTest {
        home.shiftsAnswer = { listOf(AssignedShift(id = "sch-1")) }
        val viewModel = viewModel(kuwaiti(AccountType.SITE_SUPERVISOR))

        viewModel.refresh()

        assertEquals(ScheduleCardUi.Empty, viewModel.dashboard.schedule)
    }

    @Test
    fun `a dashboard that cannot be loaded shows the failure, and Try Again loads it`() = runTest {
        home.dashboardAnswer = { throw ApiException.NoConnection() }
        val viewModel = viewModel(testUser(AccountType.COMPANY))
        val shown = record(messenger)

        viewModel.refresh()

        assertTrue((viewModel.state.value.body as HomeBody.Failed).error is ApiException.NoConnection)
        assertTrue("a silent refresh says nothing", shown.isEmpty())

        home.dashboardAnswer = { DashboardData(guard = EmployeeCounts(3, 0)) }
        viewModel.retry()

        assertEquals(3, viewModel.dashboard.employees.total)
    }

    @Test
    fun `a failed reload keeps the dashboard that was shown`() = runTest {
        home.dashboardAnswer = { DashboardData(guard = EmployeeCounts(3, 0)) }
        val viewModel = viewModel(testUser(AccountType.COMPANY))
        viewModel.refresh()
        home.dashboardAnswer = { throw httpFailure(500) }

        viewModel.refresh()

        assertEquals(3, viewModel.dashboard.employees.total)
    }

    @Test
    fun `pulling down also fetches the profile and asks for the SOS alerts again`() = runTest {
        val viewModel = viewModel(kuwaiti(AccountType.GUARD))
        accounts.profileAnswer = { kuwaiti(AccountType.GUARD).copy(name = "Aisha R.") }
        socket.connect()

        viewModel.pullToRefresh()

        assertEquals(listOf("profile"), accounts.calls)
        assertEquals("Aisha R.", viewModel.state.value.name)
        assertEquals(listOf(SocketEvents.GET_ACTIVE_SOS_ALERTS), socket.sent)
        assertEquals(3, home.calls.size)
        assertFalse(viewModel.state.value.isRefreshing)
    }

    @Test
    fun `the pull shows its progress until every answer is in, and a second pull waits for the first`() = runTest {
        val gate = CompletableDeferred<Unit>()
        home.runningScheduleAnswer = {
            gate.await()
            RunningSchedule()
        }
        val viewModel = viewModel(kuwaiti(AccountType.GUARD))
        accounts.profileAnswer = { kuwaiti(AccountType.GUARD) }

        viewModel.pullToRefresh()
        assertTrue(viewModel.state.value.isRefreshing)
        viewModel.pullToRefresh()
        assertEquals(1, home.calls.count { it == "runningSchedule" })

        gate.complete(Unit)
        assertFalse(viewModel.state.value.isRefreshing)
    }

    @Test
    fun `a pull that fails says so once, however many requests failed`() = runTest {
        home.runningScheduleAnswer = { throw ApiException.NoConnection() }
        home.attendanceAnswer = { throw ApiException.NoConnection() }
        home.shiftsAnswer = { throw ApiException.NoConnection() }
        val viewModel = viewModel(kuwaiti(AccountType.GUARD))
        val shown = record(messenger)

        viewModel.pullToRefresh()

        assertEquals(listOf(uiText(R.string.internet_error_description)), shown.map { it.text })
        assertEquals(MessageKind.ERROR, shown.single().kind)
        assertFalse(viewModel.state.value.isRefreshing)
    }

    @Test
    fun `opening Home connects the socket and looks up where the phone is`() = runTest {
        locator.place = DevicePlace(
            latitude = 29.37,
            longitude = 47.97,
            address = PlaceAddress.of("Tower 3", "Gulf Road", null, "Kuwait City", null, null, "Kuwait"),
        )
        val viewModel = viewModel(testUser(AccountType.COMPANY))
        assertEquals("", viewModel.state.value.address)

        viewModel.refresh()

        assertTrue(socket.isConnected)
        assertEquals("Tower 3, Gulf Road, Kuwait City, Kuwait", viewModel.state.value.address)
    }

    @Test
    fun `without the permission the address stays empty, and the question is asked once`() = runTest {
        locator.permission = false
        locator.place = DevicePlace(29.37, 47.97, PlaceAddress.of("Tower 3", null, null, null, null, null, null))
        val viewModel = viewModel(testUser(AccountType.GUARD))

        assertTrue(viewModel.shouldAskForLocation())
        assertFalse("it is asked once per session", viewModel.shouldAskForLocation())
        viewModel.refresh()
        assertEquals("", viewModel.state.value.address)

        locator.permission = true
        viewModel.onLocationPermissionAnswered()
        assertEquals("Tower 3", viewModel.state.value.address)
    }

    @Test
    fun `with the permission in place nothing is asked`() = runTest {
        assertFalse(viewModel(testUser(AccountType.GUARD)).shouldAskForLocation())
    }

    @Test
    fun `a site supervisor may always open SOS`() = runTest {
        val viewModel = viewModel(kuwaiti(AccountType.SITE_SUPERVISOR))
        val events = eventsOf(viewModel)

        viewModel.onSosPressed()

        assertEquals(listOf<HomeEvent>(HomeEvent.OpenSos), events)
    }

    @Test
    fun `a guard may open SOS only while checked in`() = runTest {
        val viewModel = viewModel(kuwaiti(AccountType.GUARD))
        val events = eventsOf(viewModel)
        val shown = record(messenger)

        viewModel.onSosPressed()

        assertTrue(events.isEmpty())
        assertEquals(listOf(uiText(R.string.sos_alert_message)), shown.map { it.text })
        assertEquals(MessageKind.ERROR, shown.single().kind)
        assertEquals("the refusal offers the check-in", uiText(R.string.attendance_check_in), shown.single().action?.label)

        home.attendanceAnswer = { listOf(open("2026-03-09T20:30:00Z")) }
        viewModel.refresh()
        viewModel.onSosPressed()

        assertEquals(listOf<HomeEvent>(HomeEvent.OpenSos), events)
    }

    @Test
    fun `the check-in button on the SOS refusal starts the check-in`() = runTest {
        home.runningScheduleAnswer = { RunningSchedule(id = "schedule-1") }
        val viewModel = viewModel(kuwaiti(AccountType.GUARD).copy(profileImage = "profile/aisha.jpg"))
        val events = eventsOf(viewModel)
        val shown = record(messenger)
        viewModel.refresh()

        viewModel.onSosPressed()
        checkNotNull(shown.single().action).perform()

        assertEquals(listOf<HomeEvent>(HomeEvent.StartAttendance(checkOut = false)), events)
    }

    // The attendance button and what stops it

    /** A guard with a picture and a running schedule, whom nothing stops. */
    private suspend fun readyGuard(): HomeViewModel {
        home.runningScheduleAnswer = { RunningSchedule(id = "schedule-1") }
        return viewModel(kuwaiti(AccountType.GUARD).copy(profileImage = "profile/aisha.jpg")).also { it.refresh() }
    }

    @Test
    fun `the attendance button opens the scanner when nothing stops the punch`() = runTest {
        gate.block(PunchBlocker.LOCATION_OFF)
        val viewModel = readyGuard()
        val events = eventsOf(viewModel)

        viewModel.onAttendanceAction()

        assertEquals(listOf<HomeEvent>(HomeEvent.StartAttendance(checkOut = false)), events)
        assertNull("what the card said last time is gone", viewModel.guard.attendance.blocker)
    }

    @Test
    fun `with a check-in open the button starts the check-out`() = runTest {
        home.attendanceAnswer = { listOf(open("2026-03-09T20:30:00Z")) }
        val viewModel = readyGuard()
        val events = eventsOf(viewModel)

        viewModel.onAttendanceAction()

        assertEquals(listOf<HomeEvent>(HomeEvent.StartAttendance(checkOut = true)), events)
    }

    @Test
    fun `a missing profile picture is said in the card, which leads to the profile, and the scanner stays closed`() = runTest {
        home.runningScheduleAnswer = { RunningSchedule(id = "schedule-1") }
        val viewModel = viewModel(kuwaiti(AccountType.GUARD))
        val events = eventsOf(viewModel)
        val shown = record(messenger)
        viewModel.refresh()

        viewModel.onAttendanceAction()

        assertEquals(PunchBlocker.PROFILE_IMAGE_MISSING, viewModel.guard.attendance.blocker)
        assertTrue(events.isEmpty())
        assertTrue("the card says it, not a banner", shown.isEmpty())

        viewModel.takeNextStep(PunchNextStep.EDIT_PROFILE)

        assertEquals(listOf<HomeEvent>(HomeEvent.Open(EditProfileRoute)), events)
        assertNull(viewModel.guard.attendance.blocker)
    }

    @Test
    fun `location switched off is said in the card, which opens the location settings`() = runTest {
        val viewModel = readyGuard()
        val events = eventsOf(viewModel)
        locator.serviceOn = false

        viewModel.onAttendanceAction()

        assertEquals(PunchBlocker.LOCATION_OFF, viewModel.guard.attendance.blocker)
        viewModel.takeNextStep(PunchNextStep.OPEN_LOCATION_SETTINGS)
        assertEquals(listOf<HomeEvent>(HomeEvent.OpenLocationSettings), events)
    }

    @Test
    fun `without a running schedule the card says so`() = runTest {
        val viewModel = viewModel(kuwaiti(AccountType.SITE_SUPERVISOR))
        viewModel.refresh()

        viewModel.onAttendanceAction()

        assertEquals(PunchBlocker.NO_ACTIVE_SCHEDULE, viewModel.dashboard.attendance?.blocker)
    }

    @Test
    fun `within two minutes of a check-in the card says to wait`() = runTest {
        home.attendanceAnswer = { listOf(open("2026-03-09T22:29:00Z")) }
        val viewModel = readyGuard()
        val events = eventsOf(viewModel)

        viewModel.onAttendanceAction()

        assertEquals(PunchBlocker.SCANNED_TOO_SOON, viewModel.guard.attendance.blocker)
        assertTrue(events.isEmpty())
    }

    @Test
    fun `what the attendance flow found is said in the card too`() = runTest {
        val viewModel = readyGuard()

        gate.block(PunchBlocker.OUTSIDE_SITE)

        assertEquals(PunchBlocker.OUTSIDE_SITE, viewModel.guard.attendance.blocker)
    }

    // The selfie reminder's card

    private fun reminder(
        id: String = "n-1",
        type: NotificationType = NotificationType.ATTENDANCE_ALERT,
        createdAt: Instant = time.now - 10.minutes,
        isRead: Boolean = false,
    ) = AppNotification(
        id = id,
        notificationType = type.value,
        isRead = isRead,
        createdAt = createdAt,
        attendanceId = "att-1",
        selfieReminderId = "rem-1",
    )

    @Test
    fun `an unread selfie reminder of today shows its card, which opens it and marks it read`() = runTest {
        notifications.stored = listOf(AppNotification(id = "other", notificationType = NotificationType.TASK_SCHEDULE.value), reminder())
        val viewModel = readyGuard()
        val events = eventsOf(viewModel)

        assertEquals("n-1", viewModel.guard.selfieReminder?.notification?.id)

        viewModel.openSelfieReminder()

        assertEquals(
            listOf<HomeEvent>(HomeEvent.Open(SelfieVerificationRoute(attendanceId = "att-1", selfieReminderId = "rem-1"))),
            events,
        )
        assertNull(viewModel.guard.selfieReminder)
        assertTrue("markRead(n-1)" in notifications.calls)
    }

    @Test
    fun `the card of a warning opens the warning`() = runTest {
        notifications.stored = listOf(reminder(type = NotificationType.SELFIE_REMINDER_WARNING))
        val viewModel = readyGuard()
        val events = eventsOf(viewModel)

        viewModel.openSelfieReminder()

        assertEquals(
            listOf<HomeEvent>(HomeEvent.Open(SelfieVerificationRoute(attendanceId = "att-1", selfieReminderId = "rem-1", isWarning = true))),
            events,
        )
    }

    @Test
    fun `a site supervisor gets the card on the dashboard`() = runTest {
        notifications.stored = listOf(reminder())
        val viewModel = viewModel(kuwaiti(AccountType.SITE_SUPERVISOR))

        viewModel.refresh()

        assertNotNull(viewModel.dashboard.selfieReminder)
    }

    @Test
    fun `a read reminder, or one of yesterday, shows no card`() = runTest {
        // 01:30 in Kuwait: two hours ago was yesterday there.
        notifications.stored = listOf(reminder(isRead = true), reminder(id = "n-2", createdAt = time.now - 2.hours))
        val viewModel = readyGuard()

        assertNull(viewModel.guard.selfieReminder)
    }

    @Test
    fun `the company reads no notifications for the card, and a failure says nothing`() = runTest {
        viewModel(testUser(AccountType.COMPANY)).refresh()
        assertTrue(notifications.calls.isEmpty())

        notifications.failure = ApiException.NoConnection()
        val shown = record(messenger)
        val viewModel = readyGuard()

        assertNull(viewModel.guard.selfieReminder)
        assertTrue(shown.isEmpty())
    }

    @Test
    fun `refusing the location for SOS shows the permission notice until it is dismissed`() = runTest {
        val viewModel = viewModel(kuwaiti(AccountType.GUARD))

        viewModel.onSosLocationDenied()
        assertTrue(viewModel.state.value.showsLocationDenied)

        viewModel.dismissLocationDenied()
        assertFalse(viewModel.state.value.showsLocationDenied)
    }

    private fun parse(text: String) = Json.parseToJsonElement(text)

    private fun sos(id: String, senderType: Int?, name: String? = "omar") =
        """{"type":"new","data":{"_id":"$id","message":" Help ","createdAt":"2026-03-09T22:29:00.000Z",
            "address":{"fullAddress":"Gate 2"},
            "sender":{"name":${name?.let { "\"$it\"" }},"profileImage":"profile/omar.jpg","userType":$senderType,"guardTypeTitle":" Armed Guard "}}}"""

    @Test
    fun `the company sees every fresh SOS alert`() = runTest {
        val viewModel = viewModel(testUser(AccountType.COMPANY))
        viewModel.refresh()

        sosAlerts.onMessage(parse(sos("sos-1", senderType = 5)))

        assertEquals(
            listOf(
                SosAlertUi(
                    id = "sos-1",
                    senderName = "omar",
                    senderImageUrl = "https://example-bucket.s3.me-south-1.amazonaws.com/profile/omar.jpg",
                    role = "Armed Guard",
                    senderType = AccountType.GUARD,
                    message = "Help",
                    address = "Gate 2",
                    raisedAt = Instant.parse("2026-03-09T22:29:00Z"),
                ),
            ),
            viewModel.dashboard.sosAlerts,
        )
    }

    @Test
    fun `a guard sees only the alerts of site supervisors and site management`() = runTest {
        val viewModel = viewModel(kuwaiti(AccountType.GUARD))

        sosAlerts.onMessage(parse(sos("from-guard", senderType = 5)))
        sosAlerts.onMessage(parse(sos("from-supervisor", senderType = 8)))
        sosAlerts.onMessage(parse(sos("from-site", senderType = 6, name = null)))
        sosAlerts.onMessage(parse(sos("from-nobody", senderType = null)))

        assertEquals(setOf("from-supervisor", "from-site"), viewModel.guard.sosAlerts.map { it.id }.toSet())
        assertNull(viewModel.guard.sosAlerts.first { it.id == "from-site" }.senderName)
    }
}
