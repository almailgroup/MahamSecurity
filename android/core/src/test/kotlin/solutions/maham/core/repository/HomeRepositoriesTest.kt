package solutions.maham.core.repository

import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import solutions.maham.core.model.NotificationType
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.jsonResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore

class HomeRepositoriesTest {

    private val server = MockWebServer()
    private lateinit var home: HomeRepository
    private lateinit var notifications: NotificationRepository

    @Before
    fun setUp() {
        server.start()
        val client = testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1")))
        home = DefaultHomeRepository(client)
        notifications = DefaultNotificationRepository(client)
    }

    @After
    fun tearDown() {
        server.close()
    }

    @Test
    fun dashboard_readsTheCountsOfACompany() = runBlocking {
        server.enqueue(
            encryptedResponse(
                """
                {"message":"ok","data":{"sites":{"totalSites":12,"todaySites":"1","totalSiteSupervisors":4},
                  "guard":{"totalGuards":80,"todayGuards":2,"activeGuards":75},"isCeoAssigned":false}}
                """,
            ),
        )

        val dashboard = home.dashboard()

        val request = server.takeRequest()
        request.assertCall("GET", "/api/dashboard/get-dashboard")
        assertEquals("Bearer access-1", request.headers["Authorization"])
        assertEquals(12, dashboard.sites?.totalSites)
        assertEquals(1, dashboard.sites?.todaySites)
        assertEquals(80, dashboard.guard?.totalGuards)
        assertEquals(2, dashboard.guard?.todayGuards)
        assertEquals(false, dashboard.isCeoAssigned)
    }

    @Test
    fun dashboard_ofASiteSupervisor_hasNoSitesAndNoCeoFlag() = runBlocking {
        server.enqueue(
            encryptedResponse(
                """{"data":{"guard":{"totalGuards":9,"todayGuards":0},"visitor":{"totalVisitors":3},"task":{"totalTasks":1}}}""",
            ),
        )

        val dashboard = home.dashboard()

        assertNull(dashboard.sites)
        assertNull(dashboard.isCeoAssigned)
        assertEquals(9, dashboard.guard?.totalGuards)
    }

    @Test
    fun runningSchedule_readsTheScheduleAndItsSite() = runBlocking {
        server.enqueue(
            encryptedResponse(
                """
                {"message":"ok","data":{"_id":"sch-1","fromDate":"2026-03-01T21:00:00.000Z","toDate":"2026-03-31T20:59:59.999Z",
                  "site":{"_id":"site-1","name":"Marina Mall","address":{"fullAddress":"Salmiya, Kuwait"},"allowedRadius":150},
                  "shift":{"_id":"shift-1","shiftName":"Night","startTime":"21:00","endTime":"05:00"}}}
                """,
            ),
        )

        val running = home.runningSchedule()

        server.takeRequest().assertCall("GET", "/api/scheduling/running-schedule")
        assertTrue(running.isRunning)
        assertEquals("sch-1", running.id)
        assertEquals("Marina Mall", running.site?.name)
        assertEquals("Salmiya, Kuwait", running.site?.address?.fullAddress)
        assertEquals(Instant.parse("2026-03-01T21:00:00Z"), running.fromDate)
    }

    @Test
    fun runningSchedule_withNoneRunning_isARecordWithoutAnId() = runBlocking {
        // schedulingController.getRunningScheduleDetails answers `data: null` with a message.
        server.enqueue(encryptedResponse("""{"success":true,"message":"No running schedule found.","data":null}"""))

        val running = home.runningSchedule()

        assertFalse(running.isRunning)
        assertNull(running.site)
    }

    @Test
    fun assignedShifts_askForTheFirstPageOfTheDays() = runBlocking {
        server.enqueue(
            encryptedResponse(
                """
                {"data":[{"_id":"sch-1","siteManagementId":"site-1","fromDate":"2026-03-01T21:00:00.000Z",
                   "site":{"_id":"site-1","name":"Marina Mall","address":{"fullAddress":"Salmiya"}},
                   "shift":{"_id":"shift-1","shiftName":"Night","startTime":"21:00","endTime":"05:00"}},
                  {"_id":"sch-2","site":"site-2","shift":null}],
                 "meta":{"total":2}}
                """,
            ),
        )

        val shifts = home.assignedShifts(fromDate = "2026-03-10", toDate = "2026-03-10")

        server.takeRequest().assertCall(
            "GET",
            "/api/scheduling/assigned-schedules?page=1&limit=10&fromDate=2026-03-10&toDate=2026-03-10",
        )
        assertEquals(listOf("sch-1", "sch-2"), shifts.map { it.id })
        assertEquals("Night", shifts[0].shift?.shiftName)
        assertEquals("21:00", shifts[0].shift?.startTime)
        assertEquals("site-1", shifts[0].site?.id)
        // A site that was not joined in, and a missing shift, do not lose the schedule.
        assertNull(shifts[1].site)
        assertNull(shifts[1].shift)
    }

    @Test
    fun attendance_asksForTheDaysAndReadsTheCheckIns() = runBlocking {
        server.enqueue(
            encryptedResponse(
                """
                {"data":[{"_id":"day-2","date":"2026-03-09T21:00:00.000Z","attendances":[
                    {"_id":"a-1","checkIn":"2026-03-10T05:00:00.000Z","checkOut":"2026-03-10T09:00:00.000Z"},
                    {"_id":"a-2","checkIn":"2026-03-10T10:00:00","checkOut":null}]},
                  {"_id":"day-1","date":"2026-03-08T21:00:00.000Z"}]}
                """,
            ),
        )

        val days = home.attendance(fromDate = "2026-03-09", toDate = "2026-03-10")

        server.takeRequest().assertCall(
            "GET",
            "/api/attendance/daily-attendance/user-list?fromDate=2026-03-09&toDate=2026-03-10",
        )
        assertEquals(listOf("day-2", "day-1"), days.map { it.id })
        assertEquals(Instant.parse("2026-03-10T09:00:00Z"), days[0].attendances[0].checkOut)
        // A time without a zone is UTC.
        assertEquals(Instant.parse("2026-03-10T10:00:00Z"), days[0].attendances[1].checkIn)
        assertNull(days[0].attendances[1].checkOut)
        assertTrue(days[1].attendances.isEmpty())
    }

    @Test
    fun employeeAvailability_asksForFreePeopleOfAWorkforce() = runBlocking {
        server.enqueue(
            encryptedResponse(
                """
                {"data":[{"guardId":"g-1","guardName":"Omar","status":"Free","daysLeft":null},
                  {"guardId":"g-2","guardName":"Sara","status":"scheduled","daysLeft":"3","gapFreeDays":2}]}
                """,
            ),
        )
        server.enqueue(encryptedResponse("""{"data":[]}"""))

        val people = home.employeeAvailability(daysLeft = "free", workforce = Workforce.EMPLOYEES, limit = 5)
        home.employeeAvailability(daysLeft = "7", workforce = Workforce.SITE_SUPERVISORS, limit = 5)

        server.takeRequest().assertCall(
            "GET",
            "/api/scheduling/employee-availability?page=1&limit=5&daysLeft=free&exactMatch=false&assigneeUserType=5",
        )
        server.takeRequest().assertCall(
            "GET",
            "/api/scheduling/employee-availability?page=1&limit=5&daysLeft=7&exactMatch=false&assigneeUserType=8",
        )
        assertTrue(people[0].isFree)
        assertFalse(people[1].isFree)
        assertEquals(3, people[1].daysLeft)
        assertEquals(2, people[1].gapFreeDays)
    }

    @Test
    fun homeRequests_passTheServersRefusalOn() {
        server.enqueue(jsonResponse(406, """{"error":"You do not have the required permissions to access this module."}"""))

        val refused = failureOf<ApiException.Http> {
            home.employeeAvailability(daysLeft = "free", workforce = Workforce.EMPLOYEES, limit = 5)
        }

        assertEquals(406, refused.status)
    }

    @Test
    fun notifications_areReadPageByPage() = runBlocking {
        server.enqueue(
            encryptedResponse(
                """
                {"data":[
                  {"_id":"n-1","notificationType":4,"isRead":false,"createdAt":"2026-03-10T08:30:00.000Z","senderType":5,
                   "sender":{"_id":"u-9","name":"omar","profileImage":"profile/omar.jpg"},
                   "leaves":{"_id":"leave-1","userId":"u-9","totalDays":2.5,"guard":{"_id":"u-9","name":"Omar"}}},
                  {"_id":"n-2","notificationType":48,"isRead":true,
                   "contents":{"en":{"title":"Holiday","description":"Office closed"},"ar":"broken"},
                   "deliveryId":{"_id":"del-1"},"attendanceApproval":{"type":2},"profileUpdateRequest":"req-1"},
                  "not a notification"],
                 "meta":{"total":14}}
                """,
            ),
        )

        val page = notifications.list(page = 2, pageSize = 10)

        server.takeRequest().assertCall("GET", "/api/notification/list?page=2&limit=10")
        assertEquals(listOf("n-1", "n-2"), page.map { it.id })
        val leave = page[0]
        assertEquals(NotificationType.LEAVE_APPLIED, leave.type)
        assertTrue(leave.isUnread)
        assertEquals(Instant.parse("2026-03-10T08:30:00Z"), leave.createdAt)
        assertEquals("omar", leave.sender?.name)
        assertEquals(2.5, leave.leaves?.totalDays)
        assertEquals("leave-1", leave.leaves?.id)
        val written = page[1]
        assertFalse(written.isUnread)
        assertEquals("Holiday", written.contents["en"]?.title)
        assertEquals("Office closed", written.contents["en"]?.description)
        assertNull(written.contents["ar"])
        assertEquals("del-1", written.deliveryId)
        assertEquals(2, written.attendanceApprovalType)
        assertEquals("req-1", written.profileRequestId)
    }

    @Test
    fun notificationActions_nameTheNotificationInTheQuery() = runBlocking {
        repeat(4) { server.enqueue(encryptedResponse("""{"message":"done"}""")) }

        notifications.markRead("n-1")
        notifications.markAllRead()
        notifications.delete("n-2")
        notifications.deleteAll()

        server.takeRequest().assertCall("PUT", "/api/notification/read?notificationId=n-1")
        server.takeRequest().assertCall("PUT", "/api/notification/read-all")
        server.takeRequest().assertCall("DELETE", "/api/notification/delete?notificationId=n-2")
        server.takeRequest().assertCall("DELETE", "/api/notification/delete-all")
    }

    @Test
    fun registerPushToken_postsTheTokenAndTheDevice() = runBlocking {
        server.enqueue(encryptedResponse("""{"message":"Push token added successfully."}"""))

        notifications.registerPushToken(pushToken = "push-token-2", deviceId = "device-1")

        val request = server.takeRequest()
        request.assertCall("POST", "/api/notification/push-token")
        assertEquals("Bearer access-1", request.headers["Authorization"])
        request.assertBody("""{"pushToken":"push-token-2","deviceId":"device-1"}""")
    }

    @Test
    fun notificationActions_reportAFailure() {
        server.enqueue(jsonResponse(404, """{"error":"Notification not found."}"""))

        val failure = failureOf<ApiException.Http> { notifications.delete("gone") }

        assertEquals(404, failure.status)
        assertEquals("Notification not found.", failure.serverMessage)
    }
}
