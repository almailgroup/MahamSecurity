package solutions.maham.core.repository

import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okhttp3.HttpUrl
import okio.Buffer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import solutions.maham.core.attendance.AttendanceFilter
import solutions.maham.core.attendance.AttendanceStatusFilter
import solutions.maham.core.attendance.AttendanceWorkforce
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.ApprovalStatus
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.SiteOption
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.jsonResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore

class AttendanceDayRepositoriesTest {

    private val server = MockWebServer()
    private lateinit var attendance: AttendanceRepository
    private lateinit var lookups: LookupRepository

    @Before
    fun setUp() {
        server.start()
        val client = testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1")))
        attendance = DefaultAttendanceRepository(client)
        lookups = DefaultLookupRepository(client)
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun ok(data: String, total: Int? = null) = encryptedResponse(
        """{"message":"ok","data":$data${if (total == null) "" else ""","meta":{"total":$total}"""}}""",
    )

    private fun HttpUrl.parameters(): Map<String, String?> = queryParameterNames.associateWith(::queryParameter)

    @Test
    fun days_withoutAFilterAsksForThePageAndTheWorkforceOnly() = runBlocking {
        server.enqueue(ok("[]", total = 0))

        val page = attendance.days(1, 10, AttendanceFilter(), AttendanceWorkforce.EMPLOYEES)

        val request = server.takeRequest()
        assertEquals("GET", request.method)
        assertEquals("/api/attendance/daily-attendance/list", request.url.encodedPath)
        assertEquals(mapOf("page" to "1", "limit" to "10", "assigneeUserType" to "5"), request.url.parameters())
        assertEquals("Bearer access-1", request.headers["Authorization"])
        assertTrue(page.items.isEmpty())
        assertEquals(0, page.total)
    }

    @Test
    fun days_sendsEveryChoiceOfTheFilter() = runBlocking {
        server.enqueue(ok("[]", total = 0))
        val filter = AttendanceFilter(
            site = SiteOption(id = "site-1"),
            employee = EmployeeOption(id = "guard-1"),
            status = AttendanceStatusFilter.ABSENT,
            fromDate = LocalDate.of(2026, 11, 1),
            toDate = LocalDate.of(2026, 11, 9),
        )

        attendance.days(3, 10, filter, AttendanceWorkforce.SITE_SUPERVISORS)

        assertEquals(
            mapOf(
                "page" to "3",
                "limit" to "10",
                "siteId" to "site-1",
                "fromDate" to "2026-11-01",
                "toDate" to "2026-11-09",
                "guardId" to "guard-1",
                "status" to "2",
                "assigneeUserType" to "8",
            ),
            server.takeRequest().url.parameters(),
        )
    }

    @Test
    fun days_sendsOnTimeAndLateAsTheTimingOfTheCheckIn() = runBlocking {
        server.enqueue(ok("[]"))
        server.enqueue(ok("[]"))
        server.enqueue(ok("[]"))

        attendance.days(1, 10, AttendanceFilter(status = AttendanceStatusFilter.ON_TIME), AttendanceWorkforce.EMPLOYEES)
        attendance.days(1, 10, AttendanceFilter(status = AttendanceStatusFilter.LATE), AttendanceWorkforce.EMPLOYEES)
        attendance.days(1, 10, AttendanceFilter(status = AttendanceStatusFilter.LEAVE), AttendanceWorkforce.EMPLOYEES)

        val onTime = server.takeRequest().url
        assertEquals("onTime", onTime.queryParameter("checkInTiming"))
        assertNull(onTime.queryParameter("status"))
        assertEquals("late", server.takeRequest().url.queryParameter("checkInTiming"))
        val leave = server.takeRequest().url
        assertEquals("3", leave.queryParameter("status"))
        assertNull(leave.queryParameter("checkInTiming"))
    }

    @Test
    fun days_readsADayWithItsCheckInsApprovalsPicturesAndPlaces() = runBlocking {
        server.enqueue(
            ok(
                """
                [{"_id":"day-1","date":"2026-11-09T21:00:00.000Z","status":1,"autoAttendanceStatus":1,"type":1,
                  "effectiveMinutes":470,"grossMinutes":"480",
                  "guard":{"_id":"guard-1","name":"omar hassan","email":"omar@example.com","profileImage":"profile/omar.jpg","userType":5},
                  "schedule":{"_id":"schedule-1","fromDate":"2026-11-01T00:00:00.000Z","siteManagementId":"site-1"},
                  "site":{"_id":"site-1","name":"North Gate","address":{"fullAddress":"Block 2, Sharq"}},
                  "shifting":{"_id":"shift-1","shiftName":"Morning","startTime":"08:00","endTime":"16:00"},
                  "holiday":null,
                  "hasApprovalRejection":true,"approvalRejectionActionType":3,
                  "dayFinalActionSource":1,"dayFinalActionType":3,"dayFinalActionPenaltyAmount":2.5,"dayFinalActionApprovalType":2,
                  "hasManualEntryAction":false,"manualEntrySource":2,"manualEntryAppliedByName":"Aisha Rahman",
                  "pendingManualEntryRequests":[{"_id":"m-1","actionType":5,"checkInTime":"08:05","checkOutTime":null,"requestedByName":"Site Lead"}],
                  "selfieReminders":[{"_id":"r-1","sentAt":"2026-11-10T07:00:00.000Z","source":1,"status":2,
                                      "selfieImageUrl":"selfie/r-1.jpg","selfieUploadedAt":"2026-11-10T07:04:00.000Z"}],
                  "attendances":[
                    {"_id":"p-1","checkIn":"2026-11-10T05:10:00.000Z","checkOut":"2026-11-10T13:00:00.000Z",
                     "autoCheckedOut":true,"manualCheckIn":true,"manualCheckInByName":"Site Lead",
                     "checkInLocation":{"address":{"fullAddress":"Gate 1, Sharq"},"location":{"type":"Point","coordinates":[47.9774,29.3759]}},
                     "checkOutLocation":null,
                     "checkInApprovalStatus":1,"checkOutApprovalStatus":9,
                     "checkInApprovalRequest":{"_id":"a-1","type":1,"siteStatus":2,"companyStatus":1,"penaltyAmount":null},
                     "selfieVerifications":{"imageUrl":"attendance-selfie/in.jpg","status":1},
                     "checkOutSelfieVerifications":{"imageUrl":"https://cdn.example.com/out.jpg"},
                     "checkInPenaltyAmount":"2.5"}
                  ]}]
                """,
                total = 31,
            ),
        )

        val page = attendance.days(1, 10, AttendanceFilter(), AttendanceWorkforce.EMPLOYEES)

        assertEquals(31, page.total)
        val day = page.items.single()
        assertEquals("day-1", day.id)
        assertEquals(Instant.parse("2026-11-09T21:00:00Z"), day.date)
        assertEquals(1, day.status)
        assertEquals(470, day.effectiveMinutes)
        assertEquals(480, day.grossMinutes)
        assertEquals("omar hassan", day.guard?.name)
        assertEquals("profile/omar.jpg", day.guard?.profileImage)
        assertEquals("schedule-1", day.schedule?.id)
        assertEquals("North Gate", day.site?.name)
        assertEquals("Morning", day.shifting?.shiftName)
        assertEquals(true, day.hasApprovalRejection)
        assertEquals(3, day.approvalRejectionActionType)
        assertEquals(2.5, day.dayFinalActionPenaltyAmount)
        assertEquals(2, day.dayFinalActionApprovalType)
        assertEquals(false, day.hasManualEntryAction)
        assertEquals(2, day.manualEntrySource)
        assertEquals("Aisha Rahman", day.manualEntryAppliedByName)

        val request = day.pendingManualEntryRequests.single()
        assertEquals(5, request.actionType)
        assertEquals("08:05", request.checkInTime)
        assertNull(request.checkOutTime)
        assertEquals("Site Lead", request.requestedByName)

        val reminder = day.selfieReminders.single()
        assertEquals(1, reminder.source)
        assertEquals("selfie/r-1.jpg", reminder.selfieImageUrl)
        assertEquals(Instant.parse("2026-11-10T07:04:00Z"), reminder.selfieUploadedAt)

        val punch = day.attendances.single()
        assertEquals(Instant.parse("2026-11-10T05:10:00Z"), punch.checkIn)
        assertEquals(true, punch.autoCheckedOut)
        assertEquals(true, punch.manualCheckIn)
        assertNull(punch.manualCheckOut)
        assertEquals("Site Lead", punch.manualCheckInByName)
        assertEquals("Gate 1, Sharq", punch.checkInLocation?.address?.fullAddress)
        assertEquals(29.3759, punch.checkInLocation?.location?.latitude)
        assertEquals(47.9774, punch.checkInLocation?.location?.longitude)
        assertTrue(punch.checkInLocation?.hasPoint == true)
        assertNull(punch.checkOutLocation)
        assertEquals(ApprovalStatus.PENDING, punch.checkInApprovalStatus)
        // A status this version does not know is no status.
        assertNull(punch.checkOutApprovalStatus)
        assertEquals("a-1", punch.checkInApprovalRequest?.id)
        assertEquals(ApprovalStatus.APPROVED, punch.checkInApprovalRequest?.siteStatus)
        assertEquals(ApprovalStatus.PENDING, punch.checkInApprovalRequest?.companyStatus)
        assertNull(punch.checkOutApprovalRequest)
        assertEquals("attendance-selfie/in.jpg", punch.selfieVerifications?.imageUrl)
        assertEquals("https://cdn.example.com/out.jpg", punch.checkOutSelfieVerifications?.imageUrl)
        assertEquals(2.5, punch.checkInPenaltyAmount)
    }

    @Test
    fun days_readsABareDay() = runBlocking {
        server.enqueue(ok("""[{"_id":"day-2","date":"2026-11-08T21:00:00.000Z","status":6,"autoAttendanceStatus":5}]"""))

        val day = attendance.days(1, 10, AttendanceFilter(), AttendanceWorkforce.EMPLOYEES).items.single()

        assertEquals(5, day.autoAttendanceStatus)
        assertTrue(day.attendances.isEmpty())
        assertTrue(day.pendingManualEntryRequests.isEmpty())
        assertTrue(day.selfieReminders.isEmpty())
        assertNull(day.guard)
        assertNull(day.schedule)
    }

    @Test
    fun days_passesOnTheRefusalOfARoleWithoutThePermission() {
        server.enqueue(jsonResponse(406, """{"message":"You do not have permission to perform this action"}"""))

        val failure = failureOf<ApiException.Http> {
            attendance.days(1, 10, AttendanceFilter(), AttendanceWorkforce.EMPLOYEES)
        }

        assertEquals(406, failure.status)
        assertEquals("You do not have permission to perform this action", failure.serverMessage)
    }

    @Test
    fun day_asksForOneDayByItsId() = runBlocking {
        server.enqueue(ok("""{"_id":"day-1","effectiveMinutes":60,"attendances":[{"_id":"p-1"}]}"""))

        val day = attendance.day("day-1")

        val request = server.takeRequest()
        assertEquals("GET", request.method)
        assertEquals("/api/attendance/daily-attendance/get-one", request.url.encodedPath)
        assertEquals(mapOf("attendanceId" to "day-1"), request.url.parameters())
        assertEquals("day-1", day.id)
        assertEquals(60, day.effectiveMinutes)
        assertEquals("p-1", day.attendances.single().id)
    }

    @Test
    fun export_asksForTheFilteredListAsAFileWithoutPaging() = runBlocking {
        val bytes = byteArrayOf(0x50, 0x4B, 0x03, 0x04, 0x00, 0x7F)
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .setHeader("Content-Type", ExportFormat.EXCEL.mimeType)
                .setHeader("Content-Disposition", "attachment; filename=\"attendance-list-20261112.xlsx\"")
                .body(Buffer().write(bytes))
                .build(),
        )
        val filter = AttendanceFilter(
            site = SiteOption(id = "site-1"),
            employee = EmployeeOption(id = "guard-1"),
            status = AttendanceStatusFilter.LATE,
            fromDate = LocalDate.of(2026, 11, 1),
            toDate = LocalDate.of(2026, 11, 9),
        )

        val file = attendance.export(filter, AttendanceWorkforce.EMPLOYEES, ExportFormat.EXCEL)

        val request = server.takeRequest()
        assertEquals("GET", request.method)
        assertEquals("/api/attendance/daily-attendance/export-list", request.url.encodedPath)
        assertEquals(
            mapOf(
                "siteId" to "site-1",
                "fromDate" to "2026-11-01",
                "toDate" to "2026-11-09",
                "guardId" to "guard-1",
                "checkInTiming" to "late",
                "assigneeUserType" to "5",
                "exportType" to "1",
            ),
            request.url.parameters(),
        )
        assertEquals("Bearer access-1", request.headers["Authorization"])
        assertTrue(bytes.contentEquals(file))
    }

    @Test
    fun export_ofThePlainListOfSiteSupervisorsAsAPdf() = runBlocking {
        server.enqueue(MockResponse.Builder().code(200).setHeader("Content-Type", ExportFormat.PDF.mimeType).body("%PDF").build())

        val file = attendance.export(AttendanceFilter(), AttendanceWorkforce.SITE_SUPERVISORS, ExportFormat.PDF)

        assertEquals(mapOf("assigneeUserType" to "8", "exportType" to "2"), server.takeRequest().url.parameters())
        assertEquals("%PDF", file.decodeToString())
    }

    @Test
    fun export_passesOnTheServersRefusal() {
        server.enqueue(jsonResponse(406, """{"message":"You do not have permission to perform this action"}"""))

        val failure = failureOf<ApiException.Http> {
            attendance.export(AttendanceFilter(), AttendanceWorkforce.EMPLOYEES, ExportFormat.EXCEL)
        }

        assertEquals(406, failure.status)
        assertEquals("You do not have permission to perform this action", failure.serverMessage)
    }

    @Test
    fun deleteRecord_removesTheCheckInByItsId() = runBlocking {
        server.enqueue(ok("{}"))

        attendance.deleteRecord("p-1")

        val request = server.takeRequest()
        assertEquals("DELETE", request.method)
        assertEquals("/api/attendance/delete_attendance", request.url.encodedPath)
        assertEquals(mapOf("_id" to "p-1"), request.url.parameters())
        assertEquals("Bearer access-1", request.headers["Authorization"])
    }

    @Test
    fun deleteRecord_passesOnTheServersRefusal() {
        server.enqueue(jsonResponse(409, """{"message":"This entry was already deleted. Refresh and try again."}"""))

        val failure = failureOf<ApiException.Http> { attendance.deleteRecord("p-1") }

        assertEquals(409, failure.status)
        assertEquals("This entry was already deleted. Refresh and try again.", failure.serverMessage)
    }

    @Test
    fun sites_asksForTheWholeListAsAPicker() = runBlocking {
        server.enqueue(ok("""[{"_id":"site-1","name":"North Gate","email":"north@example.com","isActive":1}]"""))

        val sites = lookups.sites()

        val request = server.takeRequest()
        assertEquals("/api/site/site-list", request.url.encodedPath)
        // No page and no limit: the server then answers every site.
        assertEquals(mapOf("isPermission" to "true"), request.url.parameters())
        assertEquals(listOf(SiteOption(id = "site-1", name = "North Gate", email = "north@example.com")), sites)
    }

    @Test
    fun employees_asksForTheWholeListAndReadsTheSiteOfEach() = runBlocking {
        server.enqueue(
            ok(
                """
                [{"_id":"e-1","name":"Omar","email":"omar@example.com","siteId":"site-1"},
                 {"_id":"e-2","name":"Sara","guard":{"siteId":"site-2","gender":1}},
                 {"_id":"e-3","name":"Noor","siteDetails":{"_id":"site-3","name":"South Gate"}},
                 {"_id":"e-4","name":"Hadi","guard":null}]
                """,
            ),
        )

        val employees = lookups.employees()

        val request = server.takeRequest()
        assertEquals("/api/gaurd/guard-list", request.url.encodedPath)
        assertEquals(mapOf("isPermission" to "true"), request.url.parameters())
        assertEquals(listOf("site-1", "site-2", "site-3", null), employees.map { it.siteId })
        assertEquals("Omar (omar@example.com)", employees.first().label)
    }
}
