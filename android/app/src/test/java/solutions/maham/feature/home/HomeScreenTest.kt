package solutions.maham.feature.home

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import java.time.ZoneId
import kotlin.time.Duration.Companion.hours
import kotlin.time.Duration.Companion.minutes
import kotlin.time.Duration.Companion.seconds
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.robolectric.Shadows.shadowOf
import solutions.maham.R
import solutions.maham.core.attendance.AttendanceStatusFilter
import solutions.maham.core.attendance.PunchBlocker
import solutions.maham.core.attendance.PunchNextStep
import solutions.maham.core.dashboard.PendingKind
import solutions.maham.core.dashboard.PendingRow
import solutions.maham.core.dashboard.TodayCount
import solutions.maham.core.home.AttendancePhase
import solutions.maham.core.home.AttendanceStatus
import solutions.maham.core.home.AvailabilityState
import solutions.maham.core.home.GuardShortcut
import solutions.maham.core.home.HomeDashboard
import solutions.maham.core.home.HomeShortcut
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AppNotification
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.EmployeeAvailability
import solutions.maham.core.model.GeoPoint
import solutions.maham.core.model.NotificationType
import solutions.maham.core.network.ApiException
import solutions.maham.core.repository.Workforce
import solutions.maham.core.session.Access
import solutions.maham.designsystem.text.LocalTimeSource
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.feature.payroll.ManagePayslipsRoute
import solutions.maham.feature.profile.ProfileRoute
import solutions.maham.navigation.AssetsRoute
import solutions.maham.navigation.AttendanceInfoRoute
import solutions.maham.navigation.AttendanceRoute
import solutions.maham.navigation.ChatRoute
import solutions.maham.navigation.DeliveryRoute
import solutions.maham.navigation.DeliveryTypesRoute
import solutions.maham.navigation.EmployeeAvailabilityRoute
import solutions.maham.navigation.EmployeeListRoute
import solutions.maham.navigation.IncidentReportsRoute
import solutions.maham.navigation.LeaveListRoute
import solutions.maham.navigation.ManageNewsRoute
import solutions.maham.navigation.ManualEntryRoute
import solutions.maham.navigation.MissedSelfieActionsRoute
import solutions.maham.navigation.MyNewsRoute
import solutions.maham.navigation.PayslipsRoute
import solutions.maham.navigation.PenaltiesRoute
import solutions.maham.navigation.ScheduleListRoute
import solutions.maham.navigation.ShiftDetailsRoute
import solutions.maham.navigation.ShiftingListRoute
import solutions.maham.navigation.SiteListRoute
import solutions.maham.navigation.SiteSupervisorListRoute
import solutions.maham.navigation.SosAlertDetailsRoute
import solutions.maham.navigation.SupportTicketsRoute
import solutions.maham.navigation.TaskListRoute
import solutions.maham.navigation.TaskPenaltiesRoute
import solutions.maham.navigation.VisitorLogRoute
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.TestTime

class HomeScreenTest : ScreenTest() {

    private val kuwait = ZoneId.of("Asia/Kuwait")

    // Tuesday the 10th of March, 15:04:05 in Kuwait.
    private val time = TestTime(Instant.parse("2026-03-10T12:04:05Z"))

    private val opened = mutableListOf<Any>()
    private var attendanceActions = 0
    private val nextSteps = mutableListOf<PunchNextStep>()
    private var reminders = 0
    private val workforces = mutableListOf<Workforce>()
    private var profile = 0
    private var notifications = 0
    private var sos = 0
    private var retries = 0

    private fun state(body: HomeBody, unread: Int = 0, sosButton: Boolean = false) = HomeUiState(
        name = "Aisha Rahman",
        address = "Gulf Road, Kuwait City",
        unreadCount = unread,
        showsSosButton = sosButton,
        zone = kuwait,
        body = body,
    )

    @Composable
    private fun Home(state: HomeUiState) {
        CompositionLocalProvider(LocalTimeSource provides time) {
            HomeContent(
                state = state,
                onOpenProfile = { profile++ },
                onOpenNotifications = { notifications++ },
                onSos = { sos++ },
                onRefresh = {},
                onRetry = { retries++ },
                onOpen = { opened += it },
                onAttendanceAction = { attendanceActions++ },
                onNextStep = { nextSteps += it },
                onSelfieReminder = { reminders++ },
                onWorkforce = { workforces += it },
            )
        }
    }

    private fun show(state: HomeUiState) = compose.setContent { MahamTheme { Home(state) } }

    private fun tap(text: String) = compose.onNode(hasText(text) and hasClickAction()).performScrollTo().performClick()

    private fun tap(id: Int) = tap(string(id))

    private fun checkedIn(since: String) = AttendanceStatus.of(
        listOf(
            DailyAttendance(
                id = "day-1",
                date = Instant.parse("2026-03-09T21:00:00Z"),
                attendances = listOf(AttendancePunch(id = "a-1", checkIn = Instant.parse(since))),
            ),
        ),
        time.now,
        kuwait,
    )

    private val nightShift = ScheduleCardUi.Shifts(
        entries = listOf(
            ScheduleEntryUi(shiftName = "Night", startTime = "21:00", endTime = "05:00", siteName = "Marina Mall", address = "Salmiya, Kuwait"),
        ),
        detailsId = "sch-1",
    )

    private fun guard(
        attendance: AttendanceCardUi = AttendanceCardUi(isKnown = true, showsAction = true),
        schedule: ScheduleCardUi = nightShift,
        alerts: List<SosAlertUi> = emptyList(),
    ) = HomeBody.Guard(sosAlerts = alerts, attendance = attendance, shortcuts = GuardShortcut.entries, schedule = schedule)

    private fun dashboard(type: AccountType, change: (HomeBody.Dashboard) -> HomeBody.Dashboard = { it }) = change(
        HomeBody.Dashboard(
            sites = CountCardUi(total = 12, today = 1).takeIf { HomeDashboard.showsSiteCounts(type) },
            employees = CountCardUi(total = 80, today = 2),
            shortcuts = HomeDashboard.shortcuts(Access(type, emptySet())),
        ),
    )

    @Test
    fun `the bar shows who is signed in and where, and leads to the profile and the notifications`() {
        show(state(guard(), unread = 3, sosButton = true))

        compose.onNodeWithText("Aisha Rahman").assertIsDisplayed()
        compose.onNodeWithText("Gulf Road, Kuwait City").assertIsDisplayed()
        compose.onNodeWithText("3").assertIsDisplayed()

        compose.onNodeWithContentDescription(string(R.string.user_profile)).performClick()
        compose.onNodeWithContentDescription(string(R.string.notification_screen_title)).performClick()
        compose.onNodeWithContentDescription(string(R.string.sos)).performClick()

        assertEquals(listOf(1, 1, 1), listOf(profile, notifications, sos))
    }

    @Test
    fun `no badge without unread notifications, 99+ beyond that, and no SOS button for the company`() {
        show(state(dashboard(AccountType.COMPANY), unread = 250))

        compose.onNodeWithText("99+").assertIsDisplayed()
        compose.onNodeWithContentDescription(string(R.string.sos)).assertDoesNotExist()
    }

    @Test
    fun `a guard who is not checked in sees the day, the clock, a zero total and the check-in button`() {
        show(state(guard()))

        compose.onNodeWithText("Tuesday 10, Mar 2026").assertIsDisplayed()
        compose.onNodeWithText("03:04:05 PM").assertIsDisplayed()
        compose.onNodeWithText("00:00:00").assertIsDisplayed()
        compose.onNodeWithText(string(R.string.attendance_not_checked_in)).assertIsDisplayed()
        compose.onNodeWithContentDescription(string(R.string.view_details)).assertDoesNotExist()

        tap(R.string.attendance_check_in)

        assertEquals(1, attendanceActions)
    }

    @Test
    fun `a checked-in guard sees the time worked, the check-out button and the way to the details`() {
        show(state(guard(AttendanceCardUi(status = checkedIn("2026-03-10T09:34:00Z"), isKnown = true, showsAction = true))))

        compose.onNodeWithText("02:30:05").assertIsDisplayed()
        compose.onNodeWithText(string(R.string.attendance_checked_in)).assertIsDisplayed()

        tap(R.string.attendance_check_out)
        compose.onNodeWithContentDescription(string(R.string.view_details)).performClick()

        assertEquals(1, attendanceActions)
        assertEquals(listOf<Any>(AttendanceInfoRoute(attendanceId = "day-1")), opened)
    }

    @Test
    fun `the clock and the running total tick`() {
        compose.mainClock.autoAdvance = false
        show(state(guard(AttendanceCardUi(status = checkedIn("2026-03-10T09:34:00Z"), isKnown = true, showsAction = true))))
        compose.onNodeWithText("02:30:05").assertIsDisplayed()

        time.now += 1.seconds
        compose.mainClock.advanceTimeBy(1_100)

        compose.onNodeWithText("03:04:06 PM").assertIsDisplayed()
        compose.onNodeWithText("02:30:06").assertIsDisplayed()
    }

    @Test
    fun `a guard who has checked out is told so, and the button is not shown before the schedule is known`() {
        val checkedOut = AttendanceStatus(phase = AttendancePhase.CHECKED_OUT, latestRecordId = "day-1")
        show(state(guard(AttendanceCardUi(status = checkedOut, isKnown = true, showsAction = false))))

        compose.onNodeWithText(string(R.string.attendance_checked_out)).assertIsDisplayed()
        compose.onNodeWithText("00:00:00").assertIsDisplayed()
        compose.onNodeWithText(string(R.string.attendance_check_in)).assertDoesNotExist()
        compose.onNodeWithText(string(R.string.attendance_check_out)).assertDoesNotExist()
    }

    @Test
    fun `what stopped the punch is said in the card, with the button of its next step`() {
        show(state(guard(AttendanceCardUi(isKnown = true, showsAction = true, blocker = PunchBlocker.PROFILE_IMAGE_MISSING))))

        compose.onNodeWithText(string(R.string.please_upload_profile_image_first_to_check_in)).performScrollTo().assertIsDisplayed()
        tap(R.string.edit_profile)

        assertEquals(listOf(PunchNextStep.EDIT_PROFILE), nextSteps)
    }

    @Test
    fun `location switched off offers the settings`() {
        show(state(guard(AttendanceCardUi(isKnown = true, showsAction = true, blocker = PunchBlocker.LOCATION_OFF))))

        tap(R.string.open_settings_button_label)

        assertEquals(listOf(PunchNextStep.OPEN_LOCATION_SETTINGS), nextSteps)
    }

    @Test
    fun `a wait is said in the card without a button`() {
        show(state(guard(AttendanceCardUi(isKnown = true, showsAction = true, blocker = PunchBlocker.SCANNED_TOO_SOON))))

        compose.onNodeWithText(string(R.string.you_already_checked_in_recently_please_wait_before_scanning_again))
            .performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.open_settings_button_label)).assertDoesNotExist()
        compose.onNodeWithText(string(R.string.edit_profile)).assertDoesNotExist()
    }

    @Test
    fun `a waiting selfie reminder shows its card above the attendance, and Capture Selfie opens it`() {
        val reminder = SelfieReminderUi(
            notification = AppNotification(
                id = "n-1",
                message = "Please confirm your presence at Marina Mall.",
                notificationType = NotificationType.ATTENDANCE_ALERT.value,
                createdAt = time.now - 5.minutes,
            ),
            viewer = AccountType.GUARD,
            viewerId = "user-5",
        )
        show(state(guard().copy(selfieReminder = reminder)))

        compose.onNodeWithText(string(R.string.selfie_verification)).assertIsDisplayed()
        compose.onNodeWithText("Please confirm your presence at Marina Mall.").assertIsDisplayed()
        tap(R.string.capture_selfie)

        assertEquals(1, reminders)
    }

    @Test
    fun `without a waiting reminder there is no reminder card`() {
        show(state(guard()))

        compose.onNodeWithText(string(R.string.capture_selfie)).assertDoesNotExist()
    }

    @Test
    fun `until the attendance is loaded the card claims nothing about it`() {
        show(state(guard(AttendanceCardUi())))

        compose.onNodeWithText("00:00:00").assertIsDisplayed()
        compose.onNodeWithText(string(R.string.attendance_not_checked_in)).assertDoesNotExist()
        compose.onNodeWithText(string(R.string.attendance_check_in)).assertDoesNotExist()
    }

    @Test
    fun `the guard's nine buttons open their screens, and More opens the profile menu`() {
        show(state(guard()))

        tap(R.string.leave)
        tap(R.string.payslips)
        tap(R.string.news_title)
        tap("Visitor Log")
        tap(R.string.delivery_title)
        tap(R.string.incident_report)
        tap(R.string.chat)
        tap(R.string.assets)
        tap(R.string.home_more)

        assertEquals(
            listOf(
                LeaveListRoute(), PayslipsRoute, MyNewsRoute, VisitorLogRoute(), DeliveryRoute, IncidentReportsRoute(), ChatRoute(),
                AssetsRoute, ProfileRoute,
            ),
            opened,
        )
        compose.onNodeWithText("Tasks And Logs").assertDoesNotExist()
    }

    @Test
    fun `a guard's shift sits right under the attendance card, above the buttons`() {
        show(state(guard()))

        val attendance = compose.onNodeWithText(string(R.string.total_hours)).fetchSemanticsNode().positionInRoot.y
        val shift = compose.onNodeWithText(string(R.string.today_schedule)).fetchSemanticsNode().positionInRoot.y
        val firstButton = compose.onNodeWithText(string(R.string.leave)).fetchSemanticsNode().positionInRoot.y

        assertTrue(attendance < shift)
        assertTrue(shift < firstButton)
    }

    @Test
    fun `the avatar and the name are one button into the profile menu`() {
        show(state(guard()))

        compose.onNodeWithText("Aisha Rahman").performClick()
        compose.onNodeWithText("Gulf Road, Kuwait City").performClick()

        assertEquals(2, profile)
    }

    @Test
    fun `today's schedule shows the shift, its hours, the site and the place, and opens the shift`() {
        show(state(guard()))

        compose.onNodeWithText(string(R.string.today_schedule)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.home_shift_title, "Night")).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.time_range, "09:00 PM", "05:00 AM")).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Marina Mall").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Salmiya, Kuwait").performScrollTo().assertIsDisplayed()

        compose.onNodeWithContentDescription(string(R.string.shift_details)).performScrollTo().performClick()

        assertEquals(listOf<Any>(ShiftDetailsRoute("sch-1")), opened)
    }

    @Test
    fun `the place of today's schedule offers View on map only when the site's position is known`() {
        show(state(guard()))
        compose.onNodeWithText("Salmiya, Kuwait").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.site_location_view_on_map)).assertDoesNotExist()
    }

    @Test
    fun `View on map on today's schedule opens the maps app at the site`() {
        val placed = nightShift.copy(entries = nightShift.entries.map { it.copy(location = GeoPoint(coordinates = listOf(48.0833, 29.3336))) })
        show(state(guard(schedule = placed)))

        tap(R.string.site_location_view_on_map)

        assertEquals("geo:29.333600,48.083300?q=29.333600,48.083300", shadowOf(compose.activity).nextStartedActivity.dataString)
    }

    @Test
    fun `a running schedule without a known shift shows the days it covers and no way to its details`() {
        val running = ScheduleCardUi.Shifts(
            entries = listOf(
                ScheduleEntryUi(
                    period = SchedulePeriod(Instant.parse("2026-03-01T21:00:00Z"), Instant.parse("2026-03-31T20:59:59Z")),
                    siteName = "Marina Mall",
                ),
            ),
            detailsId = null,
        )
        show(state(guard(schedule = running)))

        compose.onNodeWithText("2026-03-02 - 2026-03-31").performScrollTo().assertIsDisplayed()
        compose.onAllNodesWithText(string(R.string.today_schedule)).assertCountEquals(2)
        compose.onNodeWithContentDescription(string(R.string.shift_details)).assertDoesNotExist()
    }

    @Test
    fun `the schedule card says when there is no schedule today`() {
        show(state(guard(schedule = ScheduleCardUi.Empty)))
        compose.onNodeWithText(string(R.string.no_schedule_found_for_today)).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `the schedule card says when it could not be loaded for lack of a connection`() {
        show(state(guard(schedule = ScheduleCardUi.Offline)))

        compose.onNodeWithText(string(R.string.internet_error_title)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.internet_error_description)).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `the company's dashboard shows the counts and every card, each opening its screen, Payroll and News last`() {
        show(state(dashboard(AccountType.COMPANY)))

        compose.onNodeWithText("12").assertIsDisplayed()
        compose.onNodeWithText(string(R.string.total_sites)).assertIsDisplayed()
        compose.onNodeWithText("1 / " + string(R.string.today_sites)).assertIsDisplayed()
        compose.onNodeWithText("80").assertIsDisplayed()
        compose.onNodeWithText("Total Employees").assertIsDisplayed()
        compose.onNodeWithText("2 / " + string(R.string.today_employees)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.main_features)).performScrollTo().assertIsDisplayed()

        listOf(
            R.string.site, R.string.site_supervisor_list, R.string.employee, R.string.shifting,
            R.string.scheduling_list_title, R.string.task, R.string.penalties, R.string.leave,
            R.string.delivery_title, R.string.delivery_types, R.string.payroll, R.string.news_title,
        ).forEach { tap(it) }

        assertEquals(
            listOf(
                SiteListRoute, SiteSupervisorListRoute, EmployeeListRoute, ShiftingListRoute, ScheduleListRoute,
                TaskListRoute(), PenaltiesRoute, LeaveListRoute(), DeliveryRoute, DeliveryTypesRoute,
                ManagePayslipsRoute(AccountType.GUARD.value), ManageNewsRoute,
            ),
            opened,
        )
    }

    @Test
    fun `a site supervisor's dashboard has its own cards and no site count`() {
        show(
            state(
                dashboard(AccountType.SITE_SUPERVISOR) {
                    it.copy(attendance = AttendanceCardUi(showsAction = true), schedule = ScheduleCardUi.Empty)
                },
                sosButton = true,
            ),
        )

        compose.onNodeWithText(string(R.string.total_sites)).assertDoesNotExist()
        compose.onNodeWithText(string(R.string.attendance_check_in)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.no_schedule_found_for_today)).performScrollTo().assertIsDisplayed()

        tap(R.string.task_penalties)
        tap(R.string.visitor_log)

        assertEquals(listOf(TaskPenaltiesRoute, VisitorLogRoute()), opened)
    }

    @Test
    fun `the Pending card lists what waits with its count, and a row opens its list on what waits`() {
        val waiting = listOf(
            PendingRow(PendingKind.MANUAL_ENTRY, 2),
            PendingRow(PendingKind.LEAVE, 3),
            PendingRow(PendingKind.SUPPORT, 1),
        )
        show(state(dashboard(AccountType.COMPANY) { it.copy(shortcuts = emptyList(), pending = waiting) }))

        compose.onNodeWithText(string(R.string.pending)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("3").performScrollTo().assertIsDisplayed()
        val employees = compose.onNodeWithText("80").fetchSemanticsNode().positionInRoot.y
        val pending = compose.onNodeWithText(string(R.string.pending)).fetchSemanticsNode().positionInRoot.y
        assertTrue("the company reads it under its counts", employees < pending)

        tap(R.string.attendance_approval_manual_entry)
        tap(R.string.leave)
        tap(R.string.support)

        assertEquals(listOf(ManualEntryRoute(status = 1), LeaveListRoute(pending = true), SupportTicketsRoute), opened)
    }

    @Test
    fun `a site supervisor reads what waits right under the attendance card`() {
        show(
            state(
                dashboard(AccountType.SITE_SUPERVISOR) {
                    it.copy(
                        attendance = AttendanceCardUi(isKnown = true, showsAction = true),
                        schedule = ScheduleCardUi.Empty,
                        pending = listOf(PendingRow(PendingKind.MISSED_SELFIE_ACTIONS, 4)),
                    )
                },
            ),
        )

        val attendance = compose.onNodeWithText(string(R.string.total_hours)).fetchSemanticsNode().positionInRoot.y
        val pending = compose.onNodeWithText(string(R.string.pending)).fetchSemanticsNode().positionInRoot.y
        val schedule = compose.onNodeWithText(string(R.string.no_schedule_found_for_today)).fetchSemanticsNode().positionInRoot.y
        assertTrue(attendance < pending)
        assertTrue(pending < schedule)

        tap(R.string.missed_selfie_actions)
        assertEquals(listOf(MissedSelfieActionsRoute(pending = true)), opened)
    }

    @Test
    fun `without anything waiting there is no Pending card`() {
        show(state(dashboard(AccountType.COMPANY)))

        compose.onNodeWithText(string(R.string.pending)).assertDoesNotExist()
    }

    @Test
    fun `the Today figures open Employee Attendance on today and that status`() {
        val today = listOf(
            TodayCount(AttendanceStatusFilter.ON_TIME, 7),
            TodayCount(AttendanceStatusFilter.LATE, 2),
            TodayCount(AttendanceStatusFilter.ABSENT, 0),
            TodayCount(AttendanceStatusFilter.LEAVE, 4),
        )
        show(state(dashboard(AccountType.COMPANY) { it.copy(shortcuts = emptyList(), today = today) }))

        compose.onNodeWithText(string(R.string.today)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("7").performScrollTo().assertIsDisplayed()

        tap(R.string.on_time_guards)
        tap(R.string.late_checkins)
        tap(R.string.attendance_approval_absent)
        tap(R.string.leave)

        assertEquals(
            listOf("ON_TIME", "LATE", "ABSENT", "LEAVE").map { AttendanceRoute(todayStatus = it) },
            opened,
        )
    }

    @Test
    fun `a role without any card permission sees no Main Features heading`() {
        show(state(dashboard(AccountType.COMPANY) { it.copy(shortcuts = emptyList()) }))

        compose.onNodeWithText(string(R.string.main_features)).assertDoesNotExist()
        compose.onNodeWithText("80").assertIsDisplayed()
    }

    @Test
    fun `the CEO warning is shown when asked for`() {
        show(state(dashboard(AccountType.COMPANY) { it.copy(showsCeoWarning = true) }))

        compose.onNodeWithText(string(R.string.ceo_role_assignment_required_message), substring = true).assertIsDisplayed()
    }

    private fun person(name: String, daysLeft: Int?, free: Boolean = false, gap: Int? = null) = EmployeeAvailability(
        guardId = name,
        guardName = name,
        daysLeft = daysLeft,
        status = if (free) "free" else "scheduled",
        gapFreeDays = gap,
    )

    @Test
    fun `the availability overview lists who will be free and who is, four at most, with the way to the rest`() {
        val availability = AvailabilityState(
            freeingUp = listOf(person("Sara", 3, gap = 2), person("Huda", 0), person("Noor", 12)),
            free = (1..5).map { person("Free $it", null, free = true) },
        )
        // Without the cards: one of them is called "Site Supervisors" as well.
        show(state(dashboard(AccountType.COMPANY) { it.copy(availability = availability, shortcuts = emptyList()) }))

        compose.onNodeWithText(string(R.string.employee_availability)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.employees)).performScrollTo().assertIsSelected()
        compose.onNodeWithText(string(R.string.employee_will_be_free)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Sara").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.day3)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.free_days_before_next_scheduling, "2")).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.ends_today)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("12 " + string(R.string.days)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.free_employees)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Free 4").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Free 5").assertDoesNotExist()
        compose.onAllNodesWithText(string(R.string.free_employee)).assertCountEquals(4)

        tap(R.string.view_more)
        tap(R.string.site_supervisors)

        assertEquals(listOf<Any>(EmployeeAvailabilityRoute(siteSupervisors = false)), opened)
        assertEquals(listOf(Workforce.SITE_SUPERVISORS), workforces)
    }

    @Test
    fun `the availability of the site supervisors has its own headings and empty text`() {
        val availability = AvailabilityState(workforce = Workforce.SITE_SUPERVISORS)
        show(state(dashboard(AccountType.COMPANY) { it.copy(availability = availability, shortcuts = emptyList()) }))

        compose.onNodeWithText(string(R.string.site_supervisors)).performScrollTo().assertIsSelected()
        compose.onNodeWithText(string(R.string.supervisor_will_be_free)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.free_site_supervisors)).performScrollTo().assertIsDisplayed()
        compose.onAllNodesWithText(string(R.string.no_site_supervisors_match_availability)).assertCountEquals(2)
        compose.onNodeWithText(string(R.string.view_more)).assertDoesNotExist()
    }

    private fun alert(id: String, name: String?, role: String? = null, type: AccountType? = null, message: String? = "Intruder at gate") =
        SosAlertUi(
            id = id,
            senderName = name,
            senderImageUrl = null,
            role = role,
            senderType = type,
            message = message,
            address = "Gate 2, Marina Mall",
            raisedAt = time.now - 3.minutes,
        )

    @Test
    fun `fresh SOS alerts stand on top, with who, what, where and when, and open the alert`() {
        show(
            state(
                guard(
                    alerts = listOf(
                        alert("sos-1", "omar", role = "Armed Guard"),
                        alert("sos-2", null, type = AccountType.SITE_SUPERVISOR, message = null),
                    ),
                ),
            ),
        )

        compose.onNodeWithText(string(R.string.active) + " " + string(R.string.sos)).assertIsDisplayed()
        compose.onNodeWithText("Omar").assertIsDisplayed()
        compose.onNodeWithText("Armed Guard").assertIsDisplayed()
        compose.onNodeWithText("\"Intruder at gate\"").assertIsDisplayed()
        compose.onAllNodesWithText("Gate 2, Marina Mall").assertCountEquals(2)
        compose.onAllNodesWithText("Mar 10, 2026 • 03:01 PM").assertCountEquals(2)
        compose.onAllNodesWithText(string(R.string.time_minutes_short, 3)).assertCountEquals(2)
        // An alert that names nobody and says nothing.
        compose.onNodeWithText(string(R.string.someone)).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(string(R.string.site_supervisor)).assertIsDisplayed()
        compose.onNodeWithText("\"" + string(R.string.emergency) + "\"").assertIsDisplayed()

        compose.onNodeWithText("Omar").performClick()

        assertEquals(listOf<Any>(SosAlertDetailsRoute("sos-1")), opened)
    }

    @Test
    fun `without alerts there is no SOS heading`() {
        show(state(guard()))

        compose.onNodeWithText(string(R.string.active) + " " + string(R.string.sos)).assertDoesNotExist()
    }

    @Test
    fun `a role without the dashboard permission is told so`() {
        show(state(HomeBody.AccessDenied))

        compose.onNodeWithText(string(R.string.sorry_you_dont_have_permission_to_view_the_dashboard)).assertIsDisplayed()
        compose.onNodeWithText("Aisha Rahman").assertIsDisplayed()
    }

    @Test
    fun `a dashboard that failed to load offers to try again`() {
        show(state(HomeBody.Failed(ApiException.NoConnection())))

        compose.onNodeWithText(string(R.string.internet_error_title)).assertIsDisplayed()
        tap(R.string.try_again_button_label)

        assertEquals(1, retries)
    }

    @Test
    fun `loading shows the progress with the bar already in place`() {
        show(state(HomeBody.Loading, unread = 2))

        compose.onNodeWithContentDescription(string(R.string.loading)).assertIsDisplayed()
        compose.onNodeWithText("2").assertIsDisplayed()
    }

    private fun showDarkRtlLarge(state: HomeUiState) = compose.setContent {
        val density = LocalDensity.current
        CompositionLocalProvider(
            LocalLayoutDirection provides LayoutDirection.Rtl,
            LocalDensity provides Density(density.density, fontScale = 2f),
        ) {
            MahamTheme(darkTheme = true) { Home(state) }
        }
    }

    @Test
    fun `the guard's home draws in the dark, right to left and at twice the text size`() {
        val status = checkedIn((time.now - 2.hours).toString())
        showDarkRtlLarge(
            state(
                guard(AttendanceCardUi(status = status, isKnown = true, showsAction = true), alerts = listOf(alert("sos-1", "omar"))),
                unread = 120,
                sosButton = true,
            ),
        )

        compose.onNodeWithText("99+").assertIsDisplayed()
        compose.onNodeWithText("02:00:00").performScrollTo().assertIsDisplayed()
        tap(R.string.attendance_check_out)
        tap(R.string.delivery_title)
        compose.onNodeWithText("Marina Mall").performScrollTo().assertIsDisplayed()

        assertEquals(1, attendanceActions)
        assertEquals(listOf<Any>(DeliveryRoute), opened)
    }

    @Test
    fun `the company's dashboard draws in the dark, right to left and at twice the text size`() {
        val availability = AvailabilityState(free = listOf(person("Omar", null, free = true)))
        showDarkRtlLarge(
            state(dashboard(AccountType.COMPANY) { it.copy(availability = availability, showsCeoWarning = true) }),
        )

        compose.onNodeWithText("80").performScrollTo().assertIsDisplayed()
        tap(R.string.delivery_types)
        compose.onNodeWithText("Omar").performScrollTo().assertIsDisplayed()

        assertEquals(listOf<Any>(DeliveryTypesRoute), opened)
    }

    @Test
    fun `every dashboard card has a label and an icon`() {
        HomeShortcut.entries.forEach { shortcut ->
            string(shortcut.labelRes)
            shortcut.iconRes
            shortcut.route
        }
        GuardShortcut.entries.forEach { shortcut ->
            string(shortcut.labelRes)
            shortcut.iconRes
            shortcut.route
        }
    }
}
