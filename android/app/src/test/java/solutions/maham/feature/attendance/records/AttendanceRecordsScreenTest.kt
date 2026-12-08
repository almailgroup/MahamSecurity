package solutions.maham.feature.attendance.records

import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasScrollToNodeAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onAllNodesWithContentDescription
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.attendance.AttendanceFilter
import solutions.maham.core.attendance.AttendancePeriod
import solutions.maham.core.attendance.AttendanceStatusFilter
import solutions.maham.core.attendance.AttendanceWorkforce
import solutions.maham.core.attendance.DayAction
import solutions.maham.core.attendance.DayOutcome
import solutions.maham.core.attendance.DayOutcomeSource
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.Address
import solutions.maham.core.model.ApprovalRequest
import solutions.maham.core.model.ApprovalStatus
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.GeoPoint
import solutions.maham.core.model.PendingManualEntryRequest
import solutions.maham.core.model.PersonSummary
import solutions.maham.core.model.PunchLocation
import solutions.maham.core.model.ScheduleSite
import solutions.maham.core.model.SelfieReminder
import solutions.maham.core.model.SelfieVerification
import solutions.maham.core.model.ShiftTimes
import solutions.maham.core.model.SiteOption
import solutions.maham.core.network.ApiException
import solutions.maham.core.paging.PagedList
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.testing.ScreenTest

class AttendanceRecordsScreenTest : ScreenTest() {

    private val kuwait = ZoneId.of("Asia/Kuwait")
    private val today = LocalDate.of(2026, 11, 12)

    private val gate = PunchLocation(
        address = Address(fullAddress = "Gate 1, Sharq"),
        location = GeoPoint(type = "Point", coordinates = listOf(47.9774, 29.3759)),
    )

    // 08:00 to 16:00 in Kuwait on the 10th of November, a Tuesday.
    private val punch = AttendancePunch(
        id = "p-1",
        checkIn = Instant.parse("2026-11-10T05:00:00Z"),
        checkOut = Instant.parse("2026-11-10T13:00:00Z"),
        checkInLocation = gate,
    )

    private val workedDay = DailyAttendance(
        id = "day-1",
        date = Instant.parse("2026-11-09T21:00:00Z"),
        status = 1,
        autoAttendanceStatus = 1,
        effectiveMinutes = 470,
        grossMinutes = 480,
        guard = PersonSummary(id = "guard-1", name = "omar hassan"),
        site = ScheduleSite(id = "site-1", name = "North Gate"),
        shifting = ShiftTimes(shiftName = "Morning", startTime = "08:00", endTime = "16:00"),
        attendances = listOf(punch),
    )

    private val absentDay = DailyAttendance(id = "day-2", date = Instant.parse("2026-11-08T21:00:00Z"), autoAttendanceStatus = 2)

    private fun tap(text: String) = compose.onNode(hasText(text) and hasClickAction()).performScrollTo().performClick()

    private fun assertShown(text: String) = compose.onNodeWithText(text, substring = true).assertIsDisplayed()

    /** Brings a line of the day's list on screen first: the list only builds what is in view. */
    private fun assertShownInList(text: String) {
        compose.onNode(hasScrollToNodeAction()).performScrollToNode(hasText(text, substring = true))
        assertShown(text)
    }

    private fun tapInList(text: String) {
        compose.onNode(hasScrollToNodeAction()).performScrollToNode(hasText(text) and hasClickAction())
        compose.onNode(hasText(text) and hasClickAction()).performClick()
    }

    // The user's own attendance

    private val selectedPeriods = mutableListOf<Int>()
    private val mapsOpened = mutableListOf<Pair<Double, Double>>()
    private var retries = 0
    private var back = 0

    private fun showOwn(content: OwnAttendanceContent, selected: Int = 0) = compose.setContent {
        MahamTheme {
            OwnAttendanceContent(
                state = OwnAttendanceUiState(
                    periods = AttendancePeriod.choices(today),
                    selected = selected,
                    content = content,
                    zone = kuwait,
                    userName = "Sara Ali",
                ),
                onBack = { back++ },
                onSelectPeriod = { selectedPeriods += it },
                onRetry = { retries++ },
                onOpenMap = { latitude, longitude -> mapsOpened += latitude to longitude },
            )
        }
    }

    @Test
    fun `the own list offers thirty days and six months`() {
        showOwn(OwnAttendanceContent.Days(listOf(workedDay)))

        assertShown(string(R.string.attendance))
        assertShown(string(R.string.thirty_days))
        compose.onNodeWithText("OCT").performClick()

        assertEquals(listOf(1), selectedPeriods)
    }

    @Test
    fun `a worked day shows its date and hours, an absent day its status`() {
        showOwn(OwnAttendanceContent.Days(listOf(workedDay, absentDay)))

        assertShown("Nov 10, Tue")
        assertShown("7h 50m")
        assertShown("Nov 9, Mon")
        assertShown(string(R.string.attendance_approval_absent))
        // Only the worked day has places and a time log.
        compose.onAllNodesWithContentDescription(string(R.string.attendance_view_places)).assertCountEquals(1)
        compose.onAllNodesWithContentDescription(string(R.string.time_logs)).assertCountEquals(1)
    }

    @Test
    fun `the info button shows the exact times of the day`() {
        showOwn(OwnAttendanceContent.Days(listOf(workedDay)))

        compose.onNodeWithContentDescription(string(R.string.time_logs)).performClick()

        assertShown(string(R.string.time_logs))
        assertShown("Morning Shift (Nov 10)")
        assertShown("08:00 AM - 04:00 PM")
        assertShown("08:00:00 AM")
        assertShown("04:00:00 PM")

        // The dialog's buttons stay in view under its scrolling content, so there is nothing to scroll.
        compose.onNode(hasText(string(R.string.close)) and hasClickAction()).performClick()
        compose.onNodeWithText("08:00:00 AM").assertDoesNotExist()
    }

    @Test
    fun `a check-in without a check-out is marked as missing in the time log`() {
        showOwn(OwnAttendanceContent.Days(listOf(workedDay.copy(attendances = listOf(punch.copy(checkOut = null))))))

        compose.onNodeWithContentDescription(string(R.string.time_logs)).performClick()

        assertShown(string(R.string.missing))
    }

    @Test
    fun `the places of a day lead to the maps app`() {
        showOwn(OwnAttendanceContent.Days(listOf(workedDay)))

        compose.onNodeWithContentDescription(string(R.string.attendance_view_places)).performClick()

        assertShown("${string(R.string.map_view)} - Sara Ali")
        assertShown("Gate 1, Sharq")
        assertShown("${string(R.string.coordinates)}: 29.3759, 47.9774")
        tap(string(R.string.sos_alert_details_open_in_maps))

        assertEquals(listOf(29.3759 to 47.9774), mapsOpened)
    }

    @Test
    fun `an entry without a place says so and offers no map`() {
        showOwn(OwnAttendanceContent.Days(listOf(workedDay)))
        compose.onNodeWithContentDescription(string(R.string.attendance_view_places)).performClick()

        // The check-out of the day has no place.
        compose.onNodeWithText("04:00 PM").performClick()

        assertShown(string(R.string.attendance_no_place))
        compose.onNodeWithText(string(R.string.sos_alert_details_open_in_maps)).assertDoesNotExist()
    }

    @Test
    fun `a period without attendance says so`() {
        showOwn(OwnAttendanceContent.Days(emptyList()), selected = 2)

        assertShown(string(R.string.no_attendance_data_found_for_this_month))
        // The periods stay on offer.
        assertShown("OCT")
    }

    @Test
    fun `a failure can be retried`() {
        showOwn(OwnAttendanceContent.Failed(ApiException.NoConnection()))

        tap(string(R.string.try_again_button_label))

        assertEquals(1, retries)
    }

    // The user's own day

    private var historyOpened = 0

    private fun showOwnDay(content: OwnAttendanceDayContent) = compose.setContent {
        MahamTheme {
            OwnAttendanceDayContent(
                state = OwnAttendanceDayUiState(content = content, zone = kuwait),
                onBack = { back++ },
                onOpenHistory = { historyOpened++ },
                onRetry = { retries++ },
                onOpenMap = { latitude, longitude -> mapsOpened += latitude to longitude },
            )
        }
    }

    @Test
    fun `the own day shows the shift, the first check-in and the last check-out`() {
        showOwnDay(OwnAttendanceDayContent.Day(workedDay))

        assertShown(string(R.string.attendance_info))
        assertShown("10 Nov Tuesday")
        assertShown("Morning Shift (08:00 AM - 04:00 PM)")
        // Each time under its label, read as one.
        compose.onNode(hasText(string(R.string.clock_in)) and hasText("08:00 AM")).assertIsDisplayed()
        compose.onNode(hasText(string(R.string.clock_out)) and hasText("04:00 PM")).assertIsDisplayed()
        assertShown(string(R.string.time_logs))
        assertShown("08:00:00 AM")
        assertShown("Gate 1, Sharq")
        assertShown("04:00:00 PM")
    }

    @Test
    fun `the place of a check-in opens in the maps app`() {
        showOwnDay(OwnAttendanceDayContent.Day(workedDay))

        // Only the check-in of this day has a place.
        compose.onNodeWithContentDescription("${string(R.string.check_in)}: ${string(R.string.location)}").performClick()
        compose.onNodeWithContentDescription("${string(R.string.check_out)}: ${string(R.string.location)}").assertDoesNotExist()

        assertEquals(listOf(29.3759 to 47.9774), mapsOpened)
    }

    @Test
    fun `a check-in without a check-out says the out is missing`() {
        showOwnDay(OwnAttendanceDayContent.Day(workedDay.copy(attendances = listOf(punch.copy(checkOut = null)))))

        assertShown(string(R.string.out_missing))
        assertShown(string(R.string.missing))
    }

    @Test
    fun `the info button of the own day opens the attendance list`() {
        showOwnDay(OwnAttendanceDayContent.Empty)

        assertShown(string(R.string.no_attendance_data_found_for_this_month))
        compose.onNodeWithContentDescription(string(R.string.attendance)).performClick()

        assertEquals(1, historyOpened)
    }

    @Test
    fun `a failed own day can be retried`() {
        showOwnDay(OwnAttendanceDayContent.Failed(ApiException.NoConnection()))

        tap(string(R.string.try_again_button_label))

        assertEquals(1, retries)
    }

    // The employees' attendance

    private val openedDays = mutableListOf<String?>()
    private val workforces = mutableListOf<AttendanceWorkforce>()
    private val filterCalls = mutableListOf<String>()
    private val exports = mutableListOf<ExportFormat>()

    private val filterActions = AttendanceFilterActions(
        onOpen = { filterCalls += "open" },
        onDismiss = { filterCalls += "dismiss" },
        onChooseSite = { filterCalls += "site(${it?.id})" },
        onChooseEmployee = { filterCalls += "employee(${it?.id})" },
        onChooseStatus = { filterCalls += "status($it)" },
        onChooseFromDate = { filterCalls += "from($it)" },
        onChooseToDate = { filterCalls += "to($it)" },
        onApply = { filterCalls += "apply" },
        onClear = { filterCalls += "clear" },
    )

    private fun employeeState(
        days: List<DailyAttendance> = listOf(workedDay),
        change: (EmployeeAttendanceUiState) -> EmployeeAttendanceUiState = { it },
    ) = change(
        EmployeeAttendanceUiState(
            list = PagedList(items = days, endReached = true),
            showsWorkforceTabs = true,
            zone = kuwait,
        ),
    )

    private fun showEmployees(state: EmployeeAttendanceUiState) = compose.setContent {
        MahamTheme {
            EmployeeAttendanceContent(
                state = state,
                mediaUrl = { null },
                onBack = { back++ },
                onRefresh = {},
                onLoadMore = {},
                onRetry = { retries++ },
                onSelectWorkforce = { workforces += it },
                onOpenDay = { openedDays += it.id },
                onExport = { exports += it },
                onOpenMap = { latitude, longitude -> mapsOpened += latitude to longitude },
                filterActions = filterActions,
            )
        }
    }

    private fun sheet(draft: AttendanceFilter = AttendanceFilter(), canClear: Boolean = false, showsSite: Boolean = true) =
        AttendanceFilterSheet(
            draft = draft,
            sites = listOf(SiteOption(id = "site-1", name = "North Gate"), SiteOption(id = "site-2", name = "South Gate")),
            employees = listOf(EmployeeOption(id = "e-1", name = "Omar"), EmployeeOption(id = "e-2", name = "Sara")),
            showsSite = showsSite,
            earliestDay = LocalDate.of(2025, 1, 15),
            today = today,
            canClear = canClear,
        )

    @Test
    fun `a card shows who, where, when and the hours, and opens the day`() {
        showEmployees(employeeState())

        assertShown("Omar hassan")
        assertShown("North Gate")
        assertShown("Nov, 10, 2026")
        assertShown("07h 50m")
        assertShown("08h 00m")
        compose.onNodeWithText("Omar hassan").performClick()

        assertEquals(listOf<String?>("day-1"), openedDays)
    }

    @Test
    fun `a card marks the status, the outcome and what is still open`() {
        val day = workedDay.copy(
            status = 3,
            hasApprovalRejection = true,
            approvalRejectionActionType = 3,
            pendingManualEntryRequests = listOf(PendingManualEntryRequest(id = "m-1"), PendingManualEntryRequest(id = "m-2")),
            attendances = listOf(
                punch.copy(
                    checkInPenaltyAmount = 2.5,
                    checkInApprovalRequest = ApprovalRequest("a-1", ApprovalStatus.PENDING, ApprovalStatus.PENDING),
                    checkOutApprovalRequest = ApprovalRequest("a-2", ApprovalStatus.APPROVED, ApprovalStatus.PENDING),
                ),
            ),
        )
        showEmployees(employeeState(listOf(day)))

        assertShown(string(R.string.leave))
        assertShown(string(R.string.attendance_pending_requests, "2"))
        assertShown("PENALTY DEDUCTION (KWD 2.5)")
        assertShown(string(R.string.attendance_site_pending_count, "1"))
        assertShown(string(R.string.attendance_awaiting_company_count, "1"))
    }

    @Test
    fun `a company switches between employees and site supervisors`() {
        showEmployees(employeeState())

        compose.onNodeWithText(string(R.string.site_supervisors)).performClick()

        assertEquals(listOf(AttendanceWorkforce.SITE_SUPERVISORS), workforces)
    }

    @Test
    fun `a site supervisor's list is titled employee attendance and has no switch`() {
        showEmployees(employeeState { it.copy(showsWorkforceTabs = false, employeesOnly = true) })

        assertShown("${string(R.string.employee)} ${string(R.string.attendance)}")
        compose.onNodeWithText(string(R.string.site_supervisors)).assertDoesNotExist()
    }

    @Test
    fun `without the permission the list is closed and has no filter`() {
        showEmployees(employeeState { it.copy(canView = false) })

        assertShown(string(R.string.access_denied))
        compose.onNodeWithContentDescription(string(R.string.filter)).assertDoesNotExist()
        compose.onNodeWithContentDescription(string(R.string.download)).assertDoesNotExist()
        compose.onNodeWithText("Omar hassan").assertDoesNotExist()
        tap(string(R.string.go_back))
        assertEquals(1, back)
    }

    @Test
    fun `an empty list says so`() {
        showEmployees(employeeState(emptyList()))

        assertShown(string(R.string.no_attendance_list_found))
    }

    @Test
    fun `the selfie reminders of a card open with their times`() {
        val reminder = SelfieReminder(
            id = "r-1",
            sentAt = Instant.parse("2026-11-10T07:00:00Z"),
            source = 2,
            selfieUploadedAt = Instant.parse("2026-11-10T07:04:00Z"),
        )
        showEmployees(employeeState(listOf(workedDay.copy(selfieReminders = listOf(reminder, reminder.copy(id = "r-2", source = 1, selfieUploadedAt = null))))))

        compose.onNodeWithContentDescription(string(R.string.all_selfie_reminders_count, "2")).performClick()

        assertShown(string(R.string.reminder_number, "1"))
        assertShown("${string(R.string.manual)} • 10:00 AM - 10:04 AM")
        assertShown("${string(R.string.scheduled)} • 10:00 AM - --:--")

        compose.onNodeWithText(string(R.string.reminder_number, "1")).performClick()
        assertShown(string(R.string.reminder_sent_status))
        assertShown(string(R.string.uploaded_status))
    }

    @Test
    fun `the filter button opens the filter`() {
        showEmployees(employeeState())

        compose.onNodeWithContentDescription(string(R.string.filter)).performClick()

        assertEquals(listOf("open"), filterCalls)
    }

    @Test
    fun `the download button offers the list as Excel or PDF`() {
        showEmployees(employeeState())

        compose.onNodeWithContentDescription(string(R.string.download)).performClick()
        assertShown(string(R.string.export_format_pdf))
        compose.onNodeWithText(string(R.string.export_format_excel)).performClick()
        compose.onNodeWithText(string(R.string.export_format_pdf)).assertDoesNotExist()

        compose.onNodeWithContentDescription(string(R.string.download)).performClick()
        compose.onNodeWithText(string(R.string.export_format_pdf)).performClick()

        assertEquals(listOf(ExportFormat.EXCEL, ExportFormat.PDF), exports)
    }

    @Test
    fun `while an export is downloaded the download button waits`() {
        showEmployees(employeeState { it.copy(isExporting = true) })

        compose.onNodeWithContentDescription(string(R.string.download)).assertDoesNotExist()
        compose.onNodeWithContentDescription(string(R.string.loading)).assertIsDisplayed()
        // The filter stays at hand meanwhile.
        compose.onNodeWithContentDescription(string(R.string.filter)).assertIsDisplayed()
    }

    @Test
    fun `the filter offers site, employee, status and dates, and applies`() {
        showEmployees(employeeState { it.copy(filterSheet = sheet()) })

        assertShown("${string(R.string.attendance)} ${string(R.string.filter)}")
        assertShown(string(R.string.select_site))
        assertShown(string(R.string.select_employee))
        assertShown(string(R.string.attendance_filter_status))
        assertShown(string(R.string.all))
        assertShown(string(R.string.from_date))
        assertShown(string(R.string.to_date))
        // Nothing is applied yet, so there is nothing to clear.
        compose.onNodeWithText(string(R.string.clear_filters)).assertDoesNotExist()

        tap(string(R.string.apply))
        assertEquals(listOf("apply"), filterCalls)
    }

    @Test
    fun `an employee is picked from the list of the filter`() {
        showEmployees(employeeState { it.copy(filterSheet = sheet()) })

        compose.onNodeWithText(string(R.string.select_employee)).performClick()
        compose.onNodeWithText("Sara").performClick()

        assertEquals(listOf("employee(e-2)"), filterCalls)
        // Back on the form.
        assertShown(string(R.string.apply))
    }

    @Test
    fun `a status is picked from the five choices`() {
        showEmployees(employeeState { it.copy(filterSheet = sheet()) })

        compose.onNodeWithText(string(R.string.attendance_filter_status)).performClick()
        for (status in AttendanceStatusFilter.entries) assertShown(string(status.labelRes))
        compose.onNodeWithText(string(R.string.late_checkins)).performClick()

        assertEquals(listOf("status(LATE)"), filterCalls)
    }

    @Test
    fun `chosen values are shown and can be taken out again`() {
        val draft = AttendanceFilter(
            site = SiteOption(id = "site-2", name = "South Gate"),
            employee = EmployeeOption(id = "e-2", name = "Sara"),
            status = AttendanceStatusFilter.ABSENT,
            fromDate = LocalDate.of(2026, 11, 1),
            toDate = LocalDate.of(2026, 11, 9),
        )
        showEmployees(employeeState { it.copy(filterSheet = sheet(draft, canClear = true), isFilterApplied = true) })

        assertShown("South Gate")
        assertShown("Sara")
        assertShown(string(R.string.attendance_approval_absent))
        assertShown("01-11-2026")
        assertShown("09-11-2026")

        compose.onNodeWithContentDescription("${string(R.string.clear)}: ${string(R.string.from_date)}").performClick()
        compose.onNodeWithContentDescription("${string(R.string.clear)}: ${string(R.string.select_site)}").performClick()
        tap(string(R.string.clear_filters))

        assertEquals(listOf("from(null)", "site(null)", "clear"), filterCalls)
    }

    @Test
    fun `the filter of a site supervisor has no site`() {
        showEmployees(employeeState { it.copy(filterSheet = sheet(showsSite = false)) })

        compose.onNodeWithText(string(R.string.select_site)).assertDoesNotExist()
        assertShown(string(R.string.select_employee))
    }

    // One day

    private val linkCalls = mutableListOf<String>()
    private val deletion = mutableListOf<String>()

    private val links = AttendanceDayLinks(
        onAddManualEntry = { linkCalls += "add" },
        onEditRecords = { linkCalls += "edit($it)" },
        onReviewManualRequests = { name, accountType -> linkCalls += "review($name, $accountType)" },
        onAnswerApproval = { id, approve -> linkCalls += "answer($id, $approve)" },
    )

    private fun record(
        punch: AttendancePunch = this.punch,
        canEdit: Boolean = false,
        canDelete: Boolean = false,
        checkInApproval: ApprovalProgress? = null,
    ) = AttendanceRecordUi(
        punch = punch,
        checkInApproval = checkInApproval,
        checkOutApproval = null,
        manualCheckInBy = null,
        manualCheckOutBy = null,
        canEdit = canEdit,
        canDelete = canDelete,
    )

    private fun showDay(state: AttendanceDayUiState) = compose.setContent {
        MahamTheme {
            AttendanceDayContent(
                state = state.copy(zone = kuwait),
                mediaUrl = { path -> path?.let { "https://media.example.com/$it" } },
                links = links,
                onBack = { back++ },
                onRetry = { retries++ },
                deletion = AttendanceDeletion(
                    onAsk = { deletion += "ask($it)" },
                    onConfirm = { deletion += "confirm" },
                    onCancel = { deletion += "cancel" },
                ),
                onOpenMap = { latitude, longitude -> mapsOpened += latitude to longitude },
            )
        }
    }

    @Test
    fun `a day shows its card and its check-ins`() {
        showDay(AttendanceDayUiState(day = workedDay, records = listOf(record())))

        assertShown(string(R.string.view_attendance_info))
        assertShown("Omar hassan")
        assertShown(string(R.string.attendance_records))
        assertShown("08:00 AM")
        assertShown("04:00 PM")
        // Nothing to change: no add, edit or delete.
        compose.onNodeWithContentDescription(string(R.string.add)).assertDoesNotExist()
        compose.onNodeWithContentDescription(string(R.string.edit)).assertDoesNotExist()
        compose.onNodeWithContentDescription(string(R.string.delete)).assertDoesNotExist()
    }

    @Test
    fun `a missing check-out and an automatic one are marked`() {
        showDay(
            AttendanceDayUiState(
                day = workedDay,
                records = listOf(
                    record(punch.copy(id = "p-open", checkOut = null)),
                    record(punch.copy(id = "p-auto", autoCheckedOut = true)),
                ),
            ),
        )

        assertShownInList(string(R.string.missing))
        assertShownInList(string(R.string.auto_check_out_upper))
    }

    @Test
    fun `the ways to add and to change lead out of the screen`() {
        showDay(
            AttendanceDayUiState(
                day = workedDay,
                records = listOf(record(canEdit = true, canDelete = true)),
                canAddManualEntry = true,
            ),
        )

        compose.onNodeWithContentDescription(string(R.string.add)).performClick()
        compose.onNodeWithContentDescription(string(R.string.edit)).performClick()

        assertEquals(listOf("add", "edit(p-1)"), linkCalls)
    }

    @Test
    fun `the delete button of a check-in asks about it`() {
        showDay(AttendanceDayUiState(day = workedDay, records = listOf(record(canDelete = true))))

        compose.onNodeWithText(string(R.string.delete_desc)).assertDoesNotExist()
        compose.onNodeWithContentDescription(string(R.string.delete)).performClick()

        assertEquals(listOf("ask(p-1)"), deletion)
    }

    @Test
    fun `the question confirms or cancels the removal`() {
        showDay(AttendanceDayUiState(day = workedDay, records = listOf(record(canDelete = true)), deleteAsked = "p-1"))

        assertShown(string(R.string.delete_desc))
        compose.onNode(hasText(string(R.string.cancel)) and hasClickAction()).performClick()
        compose.onNode(hasText(string(R.string.delete)) and hasClickAction()).performClick()

        assertEquals(listOf("cancel", "confirm"), deletion)
    }

    @Test
    fun `while a check-in is being removed nothing else can be changed`() {
        showDay(
            AttendanceDayUiState(
                day = workedDay,
                records = listOf(record(canEdit = true, canDelete = true)),
                deleteAsked = "p-1",
                isDeleting = true,
            ),
        )

        // The question waits for the answer and cannot be left.
        assertShown(string(R.string.delete_desc))
        compose.onNode(hasText(string(R.string.cancel)) and hasClickAction()).assertIsNotEnabled()
        compose.onAllNodesWithContentDescription(string(R.string.edit)).onFirst().assertIsNotEnabled()
        assertEquals(emptyList<String>(), deletion)
        assertEquals(emptyList<String>(), linkCalls)
    }

    @Test
    fun `an open approval shows both steps and the answer buttons`() {
        val request = ApprovalRequest("a-1", ApprovalStatus.APPROVED, ApprovalStatus.PENDING)
        showDay(
            AttendanceDayUiState(
                day = workedDay,
                records = listOf(record(checkInApproval = ApprovalProgress(request, canAnswer = true))),
            ),
        )

        assertShownInList(string(R.string.attendance_approval_late_check_in_title))
        assertShownInList(string(R.string.attendance_approval_site_approval))
        assertShownInList(string(R.string.attendance_approval_company_approval))
        assertShownInList(string(R.string.pending))
        tapInList(string(R.string.reject))
        tapInList(string(R.string.approve))

        assertEquals(listOf("answer(a-1, false)", "answer(a-1, true)"), linkCalls)
    }

    @Test
    fun `an approval that is someone else's to answer has no buttons`() {
        val request = ApprovalRequest("a-1", ApprovalStatus.APPROVED, ApprovalStatus.PENDING)
        showDay(
            AttendanceDayUiState(
                day = workedDay,
                records = listOf(record(checkInApproval = ApprovalProgress(request, canAnswer = false))),
            ),
        )

        assertShownInList(string(R.string.attendance_approval_site_approval))
        assertShownInList("04:00 PM")
        compose.onNodeWithText(string(R.string.reject)).assertDoesNotExist()
    }

    @Test
    fun `the outcome of the day is announced with its source`() {
        showDay(
            AttendanceDayUiState(
                day = workedDay,
                records = listOf(record()),
                action = DayAction(DayOutcome.PENALTY, 2.5, DayOutcomeSource.MISSED_SELFIE),
            ),
        )

        assertShownInList(string(R.string.attendance_final_action))
        assertShownInList("DEDUCT PENALTY FROM SALARY (KWD 2.5)")
        assertShownInList(string(R.string.attendance_from_missed_selfie).uppercase())
    }

    @Test
    fun `a pending manual request leads to the requests of that person`() {
        val request = PendingManualEntryRequest(id = "m-1", actionType = 5, checkInTime = "08:05", requestedByName = "Site Lead")
        val supervisor = workedDay.guard?.copy(userType = 8)
        showDay(AttendanceDayUiState(day = workedDay.copy(guard = supervisor, pendingManualEntryRequests = listOf(request)), records = listOf(record())))

        assertShownInList(string(R.string.attendance_manual_request_pending, string(R.string.manual_entry_attendance_edited)))
        assertShownInList(string(R.string.attendance_requested_by, "Site Lead"))
        assertShownInList(string(R.string.attendance_session_times, "08:05", "--"))
        tapInList(string(R.string.review_request))

        assertEquals(listOf("review(omar hassan, 8)"), linkCalls)
    }

    @Test
    fun `a time entered by hand names who entered it`() {
        showDay(
            AttendanceDayUiState(
                day = workedDay,
                records = listOf(record(punch.copy(manualCheckIn = true)).copy(manualCheckInBy = "Aisha Rahman")),
            ),
        )

        compose.onNodeWithContentDescription(string(R.string.attendance_entered_by, "Aisha Rahman")).assertIsDisplayed()
    }

    @Test
    fun `the picture of a check-in opens and closes`() {
        showDay(
            AttendanceDayUiState(
                day = workedDay,
                records = listOf(record(punch.copy(selfieVerifications = SelfieVerification("attendance-selfie/in.jpg")))),
            ),
        )
        val description = string(R.string.attendance_view_check_in_photo)
        compose.onAllNodesWithContentDescription(description).assertCountEquals(1)

        compose.onNodeWithContentDescription(description).performClick()
        compose.onAllNodesWithContentDescription(description).assertCountEquals(2)

        compose.onNodeWithContentDescription(string(R.string.close)).performClick()
        compose.onAllNodesWithContentDescription(description).assertCountEquals(1)
    }

    @Test
    fun `a site supervisor's check-in and check-out pictures show as a guard's do`() {
        val supervisorDay = workedDay.copy(guard = PersonSummary(id = "supervisor-1", name = "sara ali", userType = 8))
        showDay(
            AttendanceDayUiState(
                day = supervisorDay,
                records = listOf(
                    record(
                        punch.copy(
                            selfieVerifications = SelfieVerification("attendance-selfie/in.jpg"),
                            checkOutSelfieVerifications = SelfieVerification("attendance-selfie/out.jpg"),
                        ),
                    ),
                ),
            ),
        )

        compose.onAllNodesWithContentDescription(string(R.string.attendance_view_check_in_photo)).assertCountEquals(1)
        compose.onAllNodesWithContentDescription(string(R.string.attendance_view_check_out_photo)).assertCountEquals(1)
    }

    @Test
    fun `a day without check-ins says so`() {
        showDay(AttendanceDayUiState(day = workedDay.copy(attendances = emptyList())))

        assertShown(string(R.string.no_attendance_records_found))
    }

    @Test
    fun `a day that could not be loaded can be retried`() {
        showDay(AttendanceDayUiState(error = ApiException.NoConnection()))

        tap(string(R.string.try_again_button_label))

        assertEquals(1, retries)
        compose.onAllNodesWithText(string(R.string.attendance_records)).assertCountEquals(0)
    }
}
