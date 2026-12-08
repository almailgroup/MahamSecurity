package solutions.maham.feature.attendance.records

import java.io.IOException
import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.toList
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.attendance.AttendanceChanges
import solutions.maham.core.attendance.AttendanceFilter
import solutions.maham.core.attendance.AttendanceStatusFilter
import solutions.maham.core.attendance.AttendanceWorkforce
import solutions.maham.core.attendance.DayAction
import solutions.maham.core.attendance.DayOutcome
import solutions.maham.core.attendance.DayOutcomeSource
import solutions.maham.core.attendance.OpenedAttendanceDay
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.export.exportFileName
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.ApprovalRequest
import solutions.maham.core.model.ApprovalStatus
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.AttendanceSchedule
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.Permission
import solutions.maham.core.model.PersonSummary
import solutions.maham.core.model.SiteOption
import solutions.maham.core.network.ApiException
import solutions.maham.core.paging.PagingPhase
import solutions.maham.core.time.at
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.navigation.AttendanceDayRoute
import solutions.maham.navigation.AttendanceInfoRoute
import solutions.maham.navigation.AttendanceRoute
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.ScriptedAttendanceRepository
import solutions.maham.testing.ScriptedHomeRepository
import solutions.maham.testing.ScriptedLookupRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

// 15:00 on the 12th of November in Kuwait.
private val NOW = Instant.parse("2026-11-12T12:00:00Z")

private fun employeeDay(id: String, name: String = "Omar Hassan") = DailyAttendance(
    id = id,
    date = Instant.parse("2026-11-09T21:00:00Z"),
    guard = PersonSummary(id = "guard-1", name = name, profileImage = "profile/omar.jpg"),
    attendances = listOf(
        AttendancePunch(
            id = "p-1",
            checkIn = Instant.parse("2026-11-10T05:00:00Z"),
            checkOut = Instant.parse("2026-11-10T13:00:00Z"),
        ),
    ),
    schedule = AttendanceSchedule(id = "schedule-1"),
)

@OptIn(ExperimentalCoroutinesApi::class)
class OwnAttendanceViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val home = ScriptedHomeRepository()

    private suspend fun viewModel(type: AccountType = AccountType.GUARD): OwnAttendanceViewModel {
        val session = signedInSession(testUser(type, name = "Sara Ali").copy(attendanceTimezone = "Asia/Kuwait"))
        return OwnAttendanceViewModel(home, session, TestTime(NOW))
    }

    @Test
    fun `it opens on the last thirty days of the company's clock`() = runTest {
        home.attendanceAnswer = { listOf(DailyAttendance(id = "day-1")) }

        val state = viewModel().state.value

        assertEquals(listOf("attendance(2026-10-13..2026-11-12)"), home.calls)
        assertEquals(7, state.periods.size)
        assertEquals(0, state.selected)
        assertEquals(OwnAttendanceContent.Days(listOf(DailyAttendance(id = "day-1"))), state.content)
        assertEquals("Asia/Kuwait", state.zone.id)
        assertEquals("Sara Ali", state.userName)
    }

    @Test
    fun `the day is the company's, not the phone's`() = runTest {
        // 22:30 UTC is already the next day in Kuwait.
        val session = signedInSession(testUser(AccountType.GUARD).copy(attendanceTimezone = "Asia/Kuwait"))
        OwnAttendanceViewModel(home, session, TestTime(Instant.parse("2026-11-12T22:30:00Z")))

        assertEquals(listOf("attendance(2026-10-14..2026-11-13)"), home.calls)
    }

    @Test
    fun `choosing a month loads that month`() = runTest {
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR)

        viewModel.select(1)
        viewModel.select(3)

        assertEquals(
            listOf(
                "attendance(2026-10-13..2026-11-12)",
                "attendance(2026-10-01..2026-10-31)",
                "attendance(2026-08-01..2026-08-31)",
            ),
            home.calls,
        )
        assertEquals(3, viewModel.state.value.selected)
        assertEquals(OwnAttendanceContent.Days(emptyList()), viewModel.state.value.content)
    }

    @Test
    fun `a period that is not offered is ignored`() = runTest {
        val viewModel = viewModel()

        viewModel.select(7)
        viewModel.select(-1)

        assertEquals(1, home.calls.size)
        assertEquals(0, viewModel.state.value.selected)
    }

    @Test
    fun `a failure is shown in place of the list and retry loads the same period`() = runTest {
        val viewModel = viewModel()
        home.attendanceAnswer = { throw ApiException.NoConnection() }

        viewModel.select(2)
        assertTrue(viewModel.state.value.content is OwnAttendanceContent.Failed)

        home.attendanceAnswer = { listOf(DailyAttendance(id = "day-9")) }
        viewModel.retry()

        assertEquals("attendance(2026-09-01..2026-09-30)", home.calls.last())
        assertEquals(2, viewModel.state.value.selected)
        assertEquals(OwnAttendanceContent.Days(listOf(DailyAttendance(id = "day-9"))), viewModel.state.value.content)
    }

    @Test
    fun `a period chosen later wins over one that is still loading`() = runTest {
        val viewModel = viewModel()
        val slow = CompletableDeferred<List<DailyAttendance>>()
        home.attendanceAnswer = { slow.await() }
        viewModel.select(1)
        assertEquals(OwnAttendanceContent.Loading, viewModel.state.value.content)

        home.attendanceAnswer = { listOf(DailyAttendance(id = "september")) }
        viewModel.select(2)
        slow.complete(listOf(DailyAttendance(id = "october")))

        assertEquals(OwnAttendanceContent.Days(listOf(DailyAttendance(id = "september"))), viewModel.state.value.content)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class EmployeeAttendanceViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedAttendanceRepository()
    private val north = SiteOption(id = "site-north", name = "North Gate")
    private val south = SiteOption(id = "site-south", name = "South Gate")
    private val omar = EmployeeOption(id = "e-1", name = "Omar", assignedSiteId = "site-north")
    private val sara = EmployeeOption(id = "e-2", name = "Sara", assignedSiteId = "site-south")
    private val lookups = ScriptedLookupRepository(sites = listOf(north, south), employees = listOf(omar, sara))
    private val opened = OpenedAttendanceDay()
    private val messenger = AppMessenger()
    private val files = FakeExportFileStore()
    private val changes = AttendanceChanges()

    private suspend fun viewModel(
        type: AccountType = AccountType.COMPANY,
        vararg permissions: Permission,
        route: AttendanceRoute = AttendanceRoute(),
    ): EmployeeAttendanceViewModel {
        val user = testUser(type).copy(
            attendanceTimezone = "Asia/Kuwait",
            createdAt = Instant.parse("2025-01-15T08:00:00Z"),
        )
        val session = signedInSession(user, *permissions)
        return EmployeeAttendanceViewModel(
            route, server, lookups, session, opened, TestTime(NOW), testMediaUrls, messenger, files, changes,
        )
    }

    // The file is named on the phone's own clock, as in the Flutter app.
    private fun exportName(format: ExportFormat) =
        exportFileName("attendance-list-report", format, NOW.at(ZoneId.systemDefault()))

    private fun TestScope.eventsOf(viewModel: EmployeeAttendanceViewModel): List<EmployeeAttendanceEvent> {
        val seen = mutableListOf<EmployeeAttendanceEvent>()
        backgroundScope.launch(UnconfinedTestDispatcher(testScheduler)) { viewModel.events.toList(seen) }
        return seen
    }

    private fun lastRequest() = server.dayRequests.last()

    @Test
    fun `a company sees the employees first, with both groups on offer`() = runTest {
        server.storedDays = { (1..12).map { employeeDay("day-$it") } }

        val state = viewModel().state.value

        assertEquals(listOf("sites", "employees"), lookups.calls)
        assertEquals(
            listOf(ScriptedAttendanceRepository.DaysRequest(1, 10, AttendanceFilter(), AttendanceWorkforce.EMPLOYEES)),
            server.dayRequests,
        )
        assertTrue(state.canView)
        assertTrue(state.showsWorkforceTabs)
        assertFalse(state.employeesOnly)
        assertEquals(AttendanceWorkforce.EMPLOYEES, state.workforce)
        assertEquals(10, state.list.items.size)
        assertFalse(state.isFilterApplied)
        assertNull(state.filterSheet)
        assertEquals("Asia/Kuwait", state.zone.id)
    }

    @Test
    fun `further pages follow and pull to refresh starts over`() = runTest {
        server.storedDays = { (1..12).map { employeeDay("day-$it") } }
        val viewModel = viewModel()

        viewModel.loadMore()
        assertEquals(12, viewModel.state.value.list.items.size)
        assertTrue(viewModel.state.value.list.endReached)

        viewModel.refresh()
        assertEquals(listOf(1, 2, 1), server.dayRequests.map { it.page })
        assertEquals(10, viewModel.state.value.list.items.size)
    }

    @Test
    fun `a failed first page is shown and retried`() = runTest {
        server.daysFailure = httpFailure(500, "Something went wrong")
        val viewModel = viewModel()
        assertNotNull(viewModel.state.value.list.error)

        server.daysFailure = null
        server.storedDays = { listOf(employeeDay("day-1")) }
        viewModel.retry()

        assertNull(viewModel.state.value.list.error)
        assertEquals(listOf("day-1"), viewModel.state.value.list.items.map { it.id })
    }

    @Test
    fun `a site supervisor sees employees only and is not asked for sites`() = runTest {
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR)
        val state = viewModel.state.value

        assertEquals(listOf("employees"), lookups.calls)
        assertFalse(state.showsWorkforceTabs)
        assertTrue(state.employeesOnly)
        assertEquals(AttendanceWorkforce.EMPLOYEES, lastRequest().workforce)

        viewModel.selectWorkforce(AttendanceWorkforce.SITE_SUPERVISORS)
        assertEquals(1, server.dayRequests.size)

        viewModel.openFilter()
        val sheet = viewModel.state.value.filterSheet!!
        assertFalse(sheet.showsSite)
        assertTrue(sheet.sites.isEmpty())
        // Without sites on offer the employee's site is not chosen along.
        viewModel.chooseEmployee(sara)
        assertNull(viewModel.state.value.filterSheet?.draft?.site)
    }

    @Test
    fun `a company role without the permission sees nothing and asks for nothing`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY_ROLE)

        assertFalse(viewModel.state.value.canView)
        assertTrue(server.dayRequests.isEmpty())
        assertTrue(lookups.calls.isEmpty())

        viewModel.refresh()
        assertTrue(server.dayRequests.isEmpty())
    }

    @Test
    fun `a company role with the permission sees the list`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY_ROLE, Permission.ATTENDANCE_LIST)

        assertTrue(viewModel.state.value.canView)
        assertTrue(viewModel.state.value.showsWorkforceTabs)
        assertEquals(1, server.dayRequests.size)
        assertEquals(listOf("sites", "employees"), lookups.calls)
    }

    @Test
    fun `switching to site supervisors reloads and drops the chosen employee`() = runTest {
        val viewModel = viewModel()
        viewModel.openFilter()
        viewModel.chooseEmployee(omar)
        viewModel.applyFilter()

        viewModel.selectWorkforce(AttendanceWorkforce.SITE_SUPERVISORS)

        assertEquals(AttendanceWorkforce.SITE_SUPERVISORS, viewModel.state.value.workforce)
        assertEquals(
            ScriptedAttendanceRepository.DaysRequest(1, 10, AttendanceFilter(site = north), AttendanceWorkforce.SITE_SUPERVISORS),
            lastRequest(),
        )

        // Choosing the group that is on screen does nothing.
        viewModel.selectWorkforce(AttendanceWorkforce.SITE_SUPERVISORS)
        assertEquals(3, server.dayRequests.size)
    }

    @Test
    fun `the filter sheet opens on what is applied and offers the days since the account was created`() = runTest {
        val viewModel = viewModel()

        viewModel.openFilter()

        val sheet = viewModel.state.value.filterSheet!!
        assertEquals(AttendanceFilter(), sheet.draft)
        assertTrue(sheet.showsSite)
        assertEquals(listOf(north, south), sheet.sites)
        assertEquals(listOf(omar, sara), sheet.employees)
        assertEquals(LocalDate.of(2025, 1, 15), sheet.earliestDay)
        assertEquals(LocalDate.of(2026, 11, 12), sheet.today)
        assertEquals(LocalDate.of(2026, 11, 12), sheet.latestFromDay)
        assertEquals(LocalDate.of(2025, 1, 15), sheet.earliestToDay)
        assertFalse(sheet.canClear)
    }

    @Test
    fun `nothing is asked of the server before apply`() = runTest {
        val viewModel = viewModel()
        viewModel.openFilter()

        viewModel.chooseSite(south)
        viewModel.chooseStatus(AttendanceStatusFilter.LATE)
        viewModel.chooseFromDate(LocalDate.of(2026, 11, 1))
        viewModel.chooseToDate(LocalDate.of(2026, 11, 9))

        val sheet = viewModel.state.value.filterSheet!!
        assertEquals(listOf(sara), sheet.employees)
        assertEquals(LocalDate.of(2026, 11, 9), sheet.latestFromDay)
        assertEquals(LocalDate.of(2026, 11, 1), sheet.earliestToDay)
        assertEquals(1, server.dayRequests.size)
        assertFalse(viewModel.state.value.isFilterApplied)

        viewModel.dismissFilter()
        assertNull(viewModel.state.value.filterSheet)
        assertEquals(1, server.dayRequests.size)

        // What was chosen and not applied is forgotten.
        viewModel.openFilter()
        assertEquals(AttendanceFilter(), viewModel.state.value.filterSheet?.draft)
    }

    @Test
    fun `apply closes the sheet and loads the list with the choices`() = runTest {
        val viewModel = viewModel()
        viewModel.openFilter()
        viewModel.chooseEmployee(sara)
        viewModel.chooseStatus(AttendanceStatusFilter.ABSENT)
        viewModel.chooseFromDate(LocalDate.of(2026, 11, 1))

        viewModel.applyFilter()

        val applied = AttendanceFilter(
            site = south,
            employee = sara,
            status = AttendanceStatusFilter.ABSENT,
            fromDate = LocalDate.of(2026, 11, 1),
        )
        assertEquals(ScriptedAttendanceRepository.DaysRequest(1, 10, applied, AttendanceWorkforce.EMPLOYEES), lastRequest())
        assertNull(viewModel.state.value.filterSheet)
        assertTrue(viewModel.state.value.isFilterApplied)

        viewModel.openFilter()
        assertEquals(applied, viewModel.state.value.filterSheet?.draft)
        assertTrue(viewModel.state.value.filterSheet!!.canClear)
    }

    @Test
    fun `apply without a change loads the list again`() = runTest {
        val viewModel = viewModel()
        viewModel.openFilter()

        viewModel.applyFilter()

        assertEquals(2, server.dayRequests.size)
        assertFalse(viewModel.state.value.isFilterApplied)
    }

    @Test
    fun `clear goes back to the whole list`() = runTest {
        val viewModel = viewModel()
        viewModel.openFilter()
        viewModel.chooseSite(north)
        viewModel.applyFilter()
        viewModel.openFilter()

        viewModel.clearFilter()

        assertEquals(AttendanceFilter(), lastRequest().filter)
        assertFalse(viewModel.state.value.isFilterApplied)
        assertNull(viewModel.state.value.filterSheet)
    }

    @Test
    fun `a list opened for one site stays on it`() = runTest {
        val viewModel = viewModel(route = AttendanceRoute(siteId = "site-south"))
        val fixed = SiteOption(id = "site-south")

        assertEquals(AttendanceFilter(site = fixed), lastRequest().filter)
        assertFalse(viewModel.state.value.isFilterApplied)

        viewModel.openFilter()
        val sheet = viewModel.state.value.filterSheet!!
        assertFalse(sheet.showsSite)
        assertEquals(listOf(sara), sheet.employees)

        viewModel.chooseStatus(AttendanceStatusFilter.LEAVE)
        viewModel.applyFilter()
        assertTrue(viewModel.state.value.isFilterApplied)

        viewModel.clearFilter()
        assertEquals(AttendanceFilter(site = fixed), lastRequest().filter)
        assertFalse(viewModel.state.value.isFilterApplied)
    }

    @Test
    fun `a list opened from a figure of Home's Today card starts on today and that status`() = runTest {
        val today = LocalDate.of(2026, 11, 12)
        val viewModel = viewModel(route = AttendanceRoute(todayStatus = "LATE"))

        assertEquals(
            AttendanceFilter(status = AttendanceStatusFilter.LATE, fromDate = today, toDate = today),
            lastRequest().filter,
        )
        assertEquals(AttendanceStatusFilter.LATE, viewModel.state.value.appliedStatus)

        viewModel.clearFilter()
        assertEquals(AttendanceFilter(), lastRequest().filter)
        assertNull(viewModel.state.value.appliedStatus)
    }

    @Test
    fun `the date pickers reach five years back for an account without a creation day`() = runTest {
        val session = signedInSession(testUser(AccountType.COMPANY).copy(attendanceTimezone = "Asia/Kuwait"))
        val viewModel = EmployeeAttendanceViewModel(
            AttendanceRoute(), server, lookups, session, opened, TestTime(NOW), testMediaUrls, messenger, files, changes,
        )

        viewModel.openFilter()

        assertEquals(LocalDate.of(2021, 11, 12), viewModel.state.value.filterSheet?.earliestDay)
    }

    @Test
    fun `a failed list of the filter is reported and the attendance still loads`() = runTest {
        val shown = record(messenger)
        lookups.failure = ApiException.NoConnection()
        server.storedDays = { listOf(employeeDay("day-1")) }

        val viewModel = viewModel()

        assertEquals(listOf(MessageKind.ERROR, MessageKind.ERROR), shown.map { it.kind })
        assertEquals(1, viewModel.state.value.list.items.size)
        viewModel.openFilter()
        assertTrue(viewModel.state.value.filterSheet!!.employees.isEmpty())
    }

    @Test
    fun `opening a day hands it to the next screen`() = runTest {
        val day = employeeDay("day-7")
        server.storedDays = { listOf(day) }
        val viewModel = viewModel()
        val events = eventsOf(viewModel)

        viewModel.open(day)
        viewModel.open(day.copy(id = null))

        assertEquals(listOf<EmployeeAttendanceEvent>(EmployeeAttendanceEvent.OpenDay("day-7")), events)
        assertSame(day, opened.find("day-7"))
    }

    @Test
    fun `pictures are addressed in the bucket unless the record holds a whole address`() = runTest {
        val viewModel = viewModel()

        assertEquals(testMediaUrls.url("profile/omar.jpg"), viewModel.mediaUrl("profile/omar.jpg"))
        assertEquals("https://cdn.example.com/a.jpg", viewModel.mediaUrl("https://cdn.example.com/a.jpg"))
        assertNull(viewModel.mediaUrl(null))
        assertNull(viewModel.mediaUrl(""))
    }

    @Test
    fun `the list is idle after loading`() = runTest {
        assertEquals(PagingPhase.IDLE, viewModel().state.value.list.phase)
    }

    @Test
    fun `an export downloads the list as it is narrowed, saves it and offers to open it`() = runTest {
        server.storedDays = { listOf(employeeDay("day-1")) }
        val viewModel = viewModel()
        viewModel.selectWorkforce(AttendanceWorkforce.SITE_SUPERVISORS)
        viewModel.openFilter()
        viewModel.chooseSite(north)
        viewModel.chooseStatus(AttendanceStatusFilter.LATE)
        viewModel.applyFilter()
        val shown = record(messenger)
        val requestsBefore = server.dayRequests.size

        viewModel.export(ExportFormat.PDF)

        assertEquals(
            listOf(
                ScriptedAttendanceRepository.ExportRequest(
                    AttendanceFilter(site = north, status = AttendanceStatusFilter.LATE),
                    AttendanceWorkforce.SITE_SUPERVISORS,
                    ExportFormat.PDF,
                ),
            ),
            server.exports,
        )
        // The export is one file of the whole list; the list itself is not asked again.
        assertEquals(requestsBefore, server.dayRequests.size)
        val saved = files.saved.single()
        assertEquals("file", saved.bytes.decodeToString())
        assertEquals(exportName(ExportFormat.PDF), saved.file.name)
        assertEquals(ExportFormat.PDF, saved.file.format)
        assertFalse(viewModel.state.value.isExporting)

        val message = shown.single()
        assertEquals(uiText(R.string.file_downloaded_successfully), message.text)
        assertEquals(MessageKind.SUCCESS, message.kind)
        assertEquals(uiText(R.string.open), message.action?.label)
        message.action?.perform?.invoke()
        assertEquals(listOf(saved.file), files.opened)
    }

    @Test
    fun `a file that no app can open says so`() = runTest {
        files.canOpen = false
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.export(ExportFormat.EXCEL)
        shown.single().action?.perform?.invoke()

        assertEquals(exportName(ExportFormat.EXCEL), files.opened.single().name)
        assertEquals(AppMessage(uiText(R.string.export_open_unavailable), MessageKind.ERROR), shown.last())
    }

    @Test
    fun `an export waits for the one that is running`() = runTest {
        val answer = CompletableDeferred<ByteArray>()
        server.exportAnswer = { answer.await() }
        val viewModel = viewModel()

        viewModel.export(ExportFormat.EXCEL)
        assertTrue(viewModel.state.value.isExporting)
        viewModel.export(ExportFormat.PDF)
        assertEquals(listOf(ExportFormat.EXCEL), server.exports.map { it.format })

        answer.complete("xlsx".encodeToByteArray())
        assertFalse(viewModel.state.value.isExporting)
        assertEquals(1, files.saved.size)
    }

    @Test
    fun `a refused export shows the server's text and saves nothing`() = runTest {
        server.exportAnswer = { throw httpFailure(406, "You do not have permission to perform this action") }
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.export(ExportFormat.EXCEL)

        assertEquals(
            listOf(AppMessage(uiText("You do not have permission to perform this action"), MessageKind.ERROR)),
            shown,
        )
        assertTrue(files.saved.isEmpty())
        assertFalse(viewModel.state.value.isExporting)
    }

    @Test
    fun `a file that cannot be written reads as a failed download`() = runTest {
        files.saveFailure = IOException("No space left on device")
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.export(ExportFormat.PDF)

        assertEquals(listOf(AppMessage(uiText(R.string.download_failed), MessageKind.ERROR)), shown)
        assertFalse(viewModel.state.value.isExporting)
    }

    @Test
    fun `a role without the permission cannot export`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY_ROLE)

        viewModel.export(ExportFormat.EXCEL)

        assertTrue(server.exports.isEmpty())
    }

    @Test
    fun `a day changed on its own screen reloads the list from the first page`() = runTest {
        server.storedDays = { (1..12).map { employeeDay("day-$it") } }
        val viewModel = viewModel()
        viewModel.loadMore()

        changes.recordChange()

        assertEquals(listOf(1, 2, 1), server.dayRequests.map { it.page })
        assertEquals(10, viewModel.state.value.list.items.size)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class AttendanceDayViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedAttendanceRepository()
    private val opened = OpenedAttendanceDay()
    private val messenger = AppMessenger()
    private val changes = AttendanceChanges()

    private suspend fun viewModel(
        type: AccountType = AccountType.COMPANY,
        vararg permissions: Permission,
    ): AttendanceDayViewModel {
        val session = signedInSession(testUser(type).copy(attendanceTimezone = "Asia/Kuwait"), *permissions)
        return AttendanceDayViewModel(
            AttendanceDayRoute("day-1"), server, session, opened, TestTime(NOW), testMediaUrls, messenger, changes,
        )
    }

    @Test
    fun `the day tapped in the list is shown at once and replaced by the fresh record`() = runTest {
        opened.remember(employeeDay("day-1").copy(effectiveMinutes = 60))
        val fresh = CompletableDeferred<DailyAttendance>()
        server.dayAnswer = { fresh.await() }

        val viewModel = viewModel()

        assertEquals(listOf("day-1"), server.dayLookups)
        assertEquals(60, viewModel.state.value.day?.effectiveMinutes)
        assertTrue(viewModel.state.value.isRefreshing)
        assertFalse(viewModel.state.value.isLoading)

        fresh.complete(employeeDay("day-1").copy(effectiveMinutes = 480))

        assertEquals(480, viewModel.state.value.day?.effectiveMinutes)
        assertFalse(viewModel.state.value.isRefreshing)
    }

    @Test
    fun `when the fresh record cannot be loaded the list's copy stays, without an error`() = runTest {
        opened.remember(employeeDay("day-1"))
        server.dayAnswer = { throw ApiException.NoConnection() }

        val state = viewModel().state.value

        assertEquals("day-1", state.day?.id)
        assertNull(state.error)
        assertFalse(state.isRefreshing)
    }

    @Test
    fun `without a copy from the list the day is loaded, and a failure can be retried`() = runTest {
        server.dayAnswer = { throw httpFailure(500, "Something went wrong") }
        val viewModel = viewModel()

        assertNull(viewModel.state.value.day)
        assertNotNull(viewModel.state.value.error)
        assertFalse(viewModel.state.value.isLoading)

        server.dayAnswer = { employeeDay("day-1") }
        viewModel.refresh()

        assertEquals("day-1", viewModel.state.value.day?.id)
        assertNull(viewModel.state.value.error)
        assertEquals(listOf("day-1", "day-1"), server.dayLookups)
    }

    @Test
    fun `a day of another id in the list's hand-over is not shown`() = runTest {
        opened.remember(employeeDay("day-2"))
        val pending = CompletableDeferred<DailyAttendance>()
        server.dayAnswer = { pending.await() }

        val state = viewModel().state.value

        assertNull(state.day)
        assertTrue(state.isLoading)
    }

    @Test
    fun `an answer without a day leaves nothing to show`() = runTest {
        server.dayAnswer = { DailyAttendance() }

        val state = viewModel().state.value

        assertNull(state.day)
        assertNull(state.error)
        assertFalse(state.isLoading)
    }

    @Test
    fun `the records come in order with what the signed-in user may do`() = runTest {
        val late = AttendancePunch(
            id = "p-late",
            checkIn = Instant.parse("2026-11-10T11:00:00Z"),
            manualCheckOut = true,
            manualCheckOutByName = "Site Lead",
        )
        val early = AttendancePunch(
            id = "p-early",
            checkIn = Instant.parse("2026-11-10T05:00:00Z"),
            manualCheckIn = true,
        )
        server.dayAnswer = {
            employeeDay("day-1").copy(attendances = listOf(late, early), manualEntryAppliedByName = "Aisha Rahman")
        }

        val state = viewModel().state.value

        assertEquals(listOf("p-early", "p-late"), state.records.map { it.punch.id })
        // A manual time without its own name was entered through the day's manual entry.
        assertEquals("Aisha Rahman", state.records[0].manualCheckInBy)
        assertNull(state.records[0].manualCheckOutBy)
        assertEquals("Site Lead", state.records[1].manualCheckOutBy)
        assertTrue(state.records.all { it.canEdit && it.canDelete })
        assertTrue(state.canAddManualEntry)
        assertNull(state.action)
    }

    @Test
    fun `a guard's session and a role without the permissions get no way to change the day`() = runTest {
        server.dayAnswer = { employeeDay("day-1") }

        val role = viewModel(AccountType.COMPANY_ROLE, Permission.ATTENDANCE_LIST).state.value
        assertFalse(role.canAddManualEntry)
        assertFalse(role.records.single().canEdit)
        assertFalse(role.records.single().canDelete)

        val remover = viewModel(AccountType.COMPANY_ROLE, Permission.ATTENDANCE_DELETE).state.value
        assertFalse(remover.records.single().canEdit)
        assertTrue(remover.records.single().canDelete)
    }

    @Test
    fun `an open approval is shown with the answer buttons for whoever has to answer`() = runTest {
        val request = ApprovalRequest(id = "a-1", siteStatus = ApprovalStatus.APPROVED, companyStatus = ApprovalStatus.PENDING)
        val decided = ApprovalRequest(id = "a-2", siteStatus = ApprovalStatus.APPROVED, companyStatus = ApprovalStatus.APPROVED)
        server.dayAnswer = {
            employeeDay("day-1").copy(
                attendances = listOf(
                    AttendancePunch(id = "p-1", checkInApprovalRequest = request, checkOutApprovalRequest = decided),
                ),
            )
        }

        val company = viewModel().state.value.records.single()
        assertEquals(ApprovalProgress(request, canAnswer = true), company.checkInApproval)
        assertNull(company.checkOutApproval)
        // Nothing of the day can be changed while an approval is open.
        assertFalse(company.canEdit)
        assertFalse(company.canDelete)

        val supervisor = viewModel(AccountType.SITE_SUPERVISOR).state.value.records.single()
        assertEquals(ApprovalProgress(request, canAnswer = false), supervisor.checkInApproval)

        val role = viewModel(AccountType.COMPANY_ROLE).state.value.records.single()
        assertEquals(ApprovalProgress(request, canAnswer = false), role.checkInApproval)
        val approver = viewModel(AccountType.COMPANY_ROLE, Permission.ATTENDANCE_APPROVAL_ADD).state.value.records.single()
        assertEquals(ApprovalProgress(request, canAnswer = true), approver.checkInApproval)
    }

    @Test
    fun `the outcome of the day is announced`() = runTest {
        server.dayAnswer = {
            employeeDay("day-1").copy(dayFinalActionType = 3, dayFinalActionPenaltyAmount = 2.5, dayFinalActionSource = 2)
        }

        assertEquals(
            DayAction(DayOutcome.PENALTY, 2.5, DayOutcomeSource.MISSED_SELFIE),
            viewModel().state.value.action,
        )
    }

    @Test
    fun `removing a check-in is asked about first and can be called off`() = runTest {
        server.dayAnswer = { employeeDay("day-1") }
        val viewModel = viewModel()

        viewModel.askToDelete("p-1")
        assertEquals("p-1", viewModel.state.value.deleteAsked)

        viewModel.cancelDelete()
        assertNull(viewModel.state.value.deleteAsked)
        viewModel.confirmDelete()
        assertTrue(server.deletedRecords.isEmpty())
    }

    @Test
    fun `a check-in is removed, the day loaded again and its list told`() = runTest {
        server.dayAnswer = { employeeDay("day-1") }
        val viewModel = viewModel()
        val shown = record(messenger)
        server.dayAnswer = { employeeDay("day-1").copy(attendances = emptyList()) }

        viewModel.askToDelete("p-1")
        viewModel.confirmDelete()

        assertEquals(listOf("p-1"), server.deletedRecords)
        assertEquals(listOf("day-1", "day-1"), server.dayLookups)
        assertTrue(viewModel.state.value.records.isEmpty())
        assertFalse(viewModel.state.value.isDeleting)
        assertNull(viewModel.state.value.deleteAsked)
        assertEquals(1, changes.revision.value)
        assertEquals(listOf(AppMessage(uiText(R.string.attendance_deleted_successfully), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `a refused removal shows the server's text and changes nothing`() = runTest {
        server.dayAnswer = { employeeDay("day-1") }
        server.deleteAnswer = { throw httpFailure(409, "This entry was already deleted. Refresh and try again.") }
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.askToDelete("p-1")
        viewModel.confirmDelete()

        assertEquals(
            listOf(AppMessage(uiText("This entry was already deleted. Refresh and try again."), MessageKind.ERROR)),
            shown,
        )
        assertEquals(listOf("day-1"), server.dayLookups)
        assertEquals("p-1", viewModel.state.value.records.single().punch.id)
        assertFalse(viewModel.state.value.isDeleting)
        assertNull(viewModel.state.value.deleteAsked)
        assertEquals(0, changes.revision.value)
    }

    @Test
    fun `a removal that went through is reported to the list even when the day cannot be loaded again`() = runTest {
        server.dayAnswer = { employeeDay("day-1") }
        val viewModel = viewModel()
        val shown = record(messenger)
        server.dayAnswer = { throw ApiException.NoConnection() }

        viewModel.askToDelete("p-1")
        viewModel.confirmDelete()

        // As in the Flutter app: the failure of the reload is what the user is told.
        assertEquals(listOf(AppMessage(uiText(R.string.internet_error_description), MessageKind.ERROR)), shown)
        assertEquals(1, changes.revision.value)
        assertEquals("day-1", viewModel.state.value.day?.id)
        assertFalse(viewModel.state.value.isDeleting)
    }

    @Test
    fun `only a check-in the user may remove is asked about`() = runTest {
        server.dayAnswer = { employeeDay("day-1") }
        val role = viewModel(AccountType.COMPANY_ROLE, Permission.ATTENDANCE_LIST)

        role.askToDelete("p-1")
        role.confirmDelete()
        viewModel().askToDelete("p-unknown")

        assertNull(role.state.value.deleteAsked)
        assertTrue(server.deletedRecords.isEmpty())
    }

    @Test
    fun `while the removal runs the question stays and nothing else is sent`() = runTest {
        server.dayAnswer = { employeeDay("day-1") }
        val answer = CompletableDeferred<Unit>()
        server.deleteAnswer = { answer.await() }
        val viewModel = viewModel()

        viewModel.askToDelete("p-1")
        viewModel.confirmDelete()
        assertTrue(viewModel.state.value.isDeleting)
        viewModel.cancelDelete()
        viewModel.confirmDelete()

        assertEquals("p-1", viewModel.state.value.deleteAsked)
        assertEquals(listOf("p-1"), server.deletedRecords)
        answer.complete(Unit)
        assertFalse(viewModel.state.value.isDeleting)
        assertNull(viewModel.state.value.deleteAsked)
    }

    @Test
    fun `a manual entry or an answer taken on another screen loads the day again, and the form opens on it`() = runTest {
        server.dayAnswer = { employeeDay("day-1") }
        val viewModel = viewModel()
        assertEquals("day-1", opened.find("day-1")?.id)
        server.dayAnswer = { employeeDay("day-1").copy(effectiveMinutes = 300) }

        changes.recordChange()

        assertEquals(listOf("day-1", "day-1"), server.dayLookups)
        assertEquals(300, viewModel.state.value.day?.effectiveMinutes)
        assertEquals(300, opened.find("day-1")?.effectiveMinutes)
    }

    @Test
    fun `its own removal does not load the day a second time`() = runTest {
        server.dayAnswer = { employeeDay("day-1") }
        val viewModel = viewModel()

        viewModel.askToDelete("p-1")
        viewModel.confirmDelete()

        assertEquals(1, changes.revision.value)
        assertEquals(listOf("day-1", "day-1"), server.dayLookups)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class OwnAttendanceDayViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedAttendanceRepository()

    private suspend fun viewModel(attendanceId: String? = "day-1"): OwnAttendanceDayViewModel {
        val session = signedInSession(testUser(AccountType.GUARD).copy(attendanceTimezone = "Asia/Kuwait"))
        return OwnAttendanceDayViewModel(AttendanceInfoRoute(attendanceId = attendanceId), server, session)
    }

    @Test
    fun `the day Home names is loaded`() = runTest {
        server.dayAnswer = { employeeDay(it) }

        val state = viewModel().state.value

        assertEquals(listOf("day-1"), server.dayLookups)
        assertEquals(OwnAttendanceDayContent.Day(employeeDay("day-1")), state.content)
        assertEquals("Asia/Kuwait", state.zone.id)
    }

    @Test
    fun `without a day to name there is nothing to ask for`() = runTest {
        assertEquals(OwnAttendanceDayContent.Empty, viewModel(attendanceId = null).state.value.content)
        assertEquals(OwnAttendanceDayContent.Empty, viewModel(attendanceId = "").state.value.content)
        assertTrue(server.dayLookups.isEmpty())
    }

    @Test
    fun `a day without check-ins has nothing to show`() = runTest {
        server.dayAnswer = { DailyAttendance(id = it) }

        assertEquals(OwnAttendanceDayContent.Empty, viewModel().state.value.content)
    }

    @Test
    fun `a failure is shown and can be retried`() = runTest {
        server.dayAnswer = { throw ApiException.NoConnection() }
        val viewModel = viewModel()
        assertTrue(viewModel.state.value.content is OwnAttendanceDayContent.Failed)

        server.dayAnswer = { employeeDay(it) }
        viewModel.retry()

        assertEquals(OwnAttendanceDayContent.Day(employeeDay("day-1")), viewModel.state.value.content)
        assertEquals(listOf("day-1", "day-1"), server.dayLookups)
    }
}
