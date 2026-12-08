package solutions.maham.core.repository

import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockWebServer
import okhttp3.HttpUrl
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import solutions.maham.core.attendance.ApprovalRejectBody
import solutions.maham.core.attendance.ApprovalRequestBody
import solutions.maham.core.attendance.AttendanceApprovalFilter
import solutions.maham.core.attendance.AttendanceApprovalQuery
import solutions.maham.core.attendance.AttendanceApprovalType
import solutions.maham.core.attendance.AttendanceRejectionAction
import solutions.maham.core.attendance.ManualApproveBody
import solutions.maham.core.attendance.ManualCreateBody
import solutions.maham.core.attendance.ManualEntryAction
import solutions.maham.core.attendance.ManualEntryFilter
import solutions.maham.core.attendance.ManualEntryQuery
import solutions.maham.core.attendance.ManualEntryStatus
import solutions.maham.core.attendance.ManualRejectBody
import solutions.maham.core.attendance.ManualTimesBody
import solutions.maham.core.attendance.ManualUpdateBody
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.selfie.ApprovalStep
import solutions.maham.core.selfie.RevokeAttendanceAction
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore

/** The requests of the attendance approval and manual entry screens, against a scripted server. */
class AttendanceApprovalRepositoryTest {

    private val server = MockWebServer()
    private lateinit var repository: AttendanceApprovalRepository

    @Before
    fun setUp() {
        server.start()
        repository = DefaultAttendanceApprovalRepository(testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1"))))
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun ok(data: String, total: Int? = null) = encryptedResponse(
        """{"message":"ok","data":$data${if (total == null) "" else ""","meta":{"total":$total}"""}}""",
    )

    private fun HttpUrl.parameters(): Map<String, String?> = queryParameterNames.associateWith(::queryParameter)

    // Approval requests

    @Test
    fun theCompanysList_sendsItsStepAsStatus_andTheSitesAsSiteStatus() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"a1","type":"2","siteStatus":2,"companyStatus":1,"minutesDeviation":35,
                "guard":{"_id":"g1","name":"Omar","email":"omar@example.com","userType":5},
                "attendance":{"checkIn":"2026-12-01T05:00:00.000Z"},"isRepeatCheckOut":true},
                {"type":1},"broken"]""",
                total = 7,
            ),
        )

        val page = repository.approvals(
            2,
            10,
            AttendanceApprovalQuery(
                workforce = Workforce.SITE_SUPERVISORS,
                search = " omar ",
                filter = AttendanceApprovalFilter(
                    type = AttendanceApprovalType.EARLY_CHECK_OUT,
                    siteStatus = ApprovalStep.ESCALATED,
                    companyStatus = ApprovalStep.PENDING,
                    fromDate = LocalDate.of(2026, 11, 1),
                    toDate = LocalDate.of(2026, 11, 30),
                ),
            ),
        )

        assertEquals(listOf("a1"), page.items.map { it.id })
        assertEquals(7, page.total)
        val row = page.items.single()
        assertEquals(2, row.type)
        assertEquals("omar@example.com", row.person?.email)
        assertEquals(Instant.parse("2026-12-01T05:00:00Z"), row.attendance?.checkIn)
        assertEquals(true, row.isRepeatCheckOut)
        val request = server.takeRequest()
        assertEquals("/api/attendance/approval/list", request.url.encodedPath)
        assertEquals(
            mapOf(
                "page" to "2",
                "limit" to "10",
                "assigneeUserType" to "8",
                "search" to "omar",
                "type" to "2",
                "status" to "1",
                "siteStatus" to "4",
                "fromDate" to "2026-11-01",
                "toDate" to "2026-11-30",
            ),
            request.url.parameters(),
        )
    }

    @Test
    fun aSiteSupervisorsList_sendsTheSitesStepAsStatus() = runBlocking {
        server.enqueue(ok("[]"))

        repository.approvals(
            1,
            10,
            AttendanceApprovalQuery(
                workforce = Workforce.EMPLOYEES,
                filter = AttendanceApprovalFilter(siteStatus = ApprovalStep.PENDING, companyStatus = ApprovalStep.REJECTED),
                isSiteSide = true,
            ),
        )

        val parameters = server.takeRequest().url.parameters()
        assertEquals("1", parameters["status"])
        assertEquals("3", parameters["companyStatus"])
        assertEquals("5", parameters["assigneeUserType"])
        assertNull(parameters["siteStatus"])
    }

    @Test
    fun theDetails_readTheRequestTheShiftAndItsHistoryFromOneObject() = runBlocking {
        server.enqueue(
            ok(
                """{"_id":"a1","type":1,"companyStatus":3,"rejectionActionType":3,"penaltyAmount":"2.5",
                "shiftContext":{"guardName":"Omar","shiftName":"Morning","shiftDate":"2026-12-01T00:00:00.000Z",
                  "displayableExistingActions":[{"requestNumber":2,"type":2},{"requestNumber":1,"type":1}],
                  "warningMessageKey":"attendance.Shift_action_warning_multiple"},
                "requestActionHistory":[{"_id":"h1","eventType":2,"newRejectionActionType":3,"newPenaltyAmount":2.5}],
                "shiftActionHistoryByRequest":[
                  {"approvalRequestId":"a1","requestNumber":1,"requestType":1,"status":3,"entries":[{"_id":"h1"}]},
                  {"manualEntryRequestId":"m1","requestNumber":2,"actionType":1,"status":2,"displayStatus":5,"supersededByRequestNumber":3,"entries":[]}
                ]}""",
            ),
        )

        val detail = repository.approvalDetail("a1")

        server.takeRequest().assertCall("GET", "/api/attendance/approval/detail?approvalRequestId=a1")
        assertEquals("a1", detail.approval.id)
        assertEquals(2.5, detail.approval.penaltyAmount)
        assertEquals("Morning", detail.shiftContext?.shiftName)
        assertEquals(listOf(1, 2), detail.shiftContext?.existingActions?.map { it.requestNumber })
        assertEquals(listOf("h1"), detail.requestHistory.map { it.id })
        val (approvalGroup, manualGroup) = detail.historyGroups
        assertEquals("a1", approvalGroup.requestId)
        assertEquals(false, approvalGroup.isManualEntry)
        assertEquals("m1", manualGroup.requestId)
        assertEquals(true, manualGroup.isManualEntry)
        assertEquals(5, manualGroup.shownStatus)
        assertEquals(3, manualGroup.supersededByRequestNumber)
    }

    @Test
    fun detailsWithoutAnId_areAnInvalidAnswer() {
        server.enqueue(ok("""{"type":1}"""))

        failureOf<ApiException.InvalidResponse> { repository.approvalDetail("a1") }
    }

    @Test
    fun anApproval_aRejectionAndARevoke_sendTheServersNames() = runBlocking {
        repeat(4) { server.enqueue(ok("{}")) }

        repository.approve(ApprovalRequestBody("a1"))
        repository.reject(ApprovalRejectBody.of("a1", AttendanceRejectionAction.PENALTY, "  Came late twice ", "p1", 2.5))
        repository.reject(ApprovalRejectBody.of("a2", AttendanceRejectionAction.HALF_DAY_LEAVE, "No reason given", "p1", 2.5))
        repository.revokeApproval("a1", " Wrong guard ", RevokeAttendanceAction.KEEP_PREVIOUS)

        server.takeRequest().run {
            assertCall("POST", "/api/attendance/approval/approve")
            assertBody("""{"approvalRequestId":"a1"}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/attendance/approval/reject")
            assertBody("""{"approvalRequestId":"a1","rejectionReason":"Came late twice","rejectionActionType":3,"penaltyOptionId":"p1","penaltyAmount":2.5}""")
        }
        server.takeRequest().assertBody("""{"approvalRequestId":"a2","rejectionReason":"No reason given","rejectionActionType":2}""")
        server.takeRequest().run {
            assertCall("POST", "/api/attendance/approval/revoke-penalty")
            assertBody("""{"approvalRequestId":"a1","revokeReason":"Wrong guard","attendanceAction":"keep_previous"}""")
        }
    }

    // Manual entries

    @Test
    fun theManualList_sendsTheTabTheSearchTheStatusAndTheDays() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"m1","actionType":4,"status":1,"date":"2026-12-01T00:00:00.000Z","site":{"name":"North Gate"},
                "shift":{"shiftName":"Night","startTime":"21:00","endTime":"06:00"},
                "targetAttendance":{"checkIn":"2026-12-01T18:00:00.000Z"},"isDayFinalAttendanceAction":"true"},{}]""",
                total = 1,
            ),
        )

        val page = repository.manualEntries(
            1,
            10,
            ManualEntryQuery(
                workforce = Workforce.EMPLOYEES,
                search = "Omar",
                filter = ManualEntryFilter(status = ManualEntryStatus.PENDING, fromDate = LocalDate.of(2026, 12, 1)),
            ),
        )

        val row = page.items.single()
        assertEquals("North Gate", row.site?.name)
        assertEquals("21:00", row.shift?.startTime)
        assertEquals(Instant.parse("2026-12-01T18:00:00Z"), row.targetAttendance?.checkIn)
        assertEquals(true, row.isDayFinalAttendanceAction)
        assertEquals(
            mapOf("page" to "1", "limit" to "10", "assigneeUserType" to "5", "search" to "Omar", "status" to "1", "fromDate" to "2026-12-01"),
            server.takeRequest().url.parameters(),
        )
    }

    @Test
    fun theManualDetails_keepTheDayRequestsInTheirOrder() = runBlocking {
        server.enqueue(
            ok(
                """{"_id":"m1","actionType":1,"penaltyAmount":3,"status":2,"appliedActionType":2,
                "shiftContext":{"guardName":"Omar","dayRequests":[
                  {"requestId":"m0","requestNumber":1,"actionType":3,"status":2,"displayStatus":5,"performedByName":"Sara","performedByUserType":8},
                  {"requestId":"m1","requestNumber":2,"actionType":1,"status":2}]},
                "requestActionHistory":[],"shiftActionHistoryByRequest":"not a list"}""",
            ),
        )

        val detail = repository.manualEntryDetail("m1")

        server.takeRequest().assertCall("GET", "/api/attendance/manual/detail?id=m1")
        assertEquals(2, detail.request.appliedActionType)
        assertEquals(listOf("m0", "m1"), detail.shiftContext?.dayRequests?.map { it.requestId })
        assertEquals(5, detail.shiftContext?.dayRequests?.first()?.shownStatus)
        assertTrue(detail.historyGroups.isEmpty())
    }

    @Test
    fun theManualAnswers_sendTheServersNames() = runBlocking {
        repeat(5) { server.enqueue(ok("{}")) }

        repository.approveManualEntry(ManualApproveBody.of("m1", null, null, null, null))
        repository.approveManualEntry(ManualApproveBody.of("m2", null, "08:00", "16:30", 4.0))
        repository.rejectManualEntry(ManualRejectBody("m3", "  Not on shift "))
        repository.cancelManualEntry("m4")
        repository.revokeManualEntry("m5", "Wrong day", RevokeAttendanceAction.APPROVE)

        server.takeRequest().run {
            assertCall("POST", "/api/attendance/manual/approve")
            assertBody("""{"requestId":"m1"}""")
        }
        server.takeRequest().assertBody("""{"requestId":"m2","appliedCheckInTime":"08:00","appliedCheckOutTime":"16:30"}""")
        server.takeRequest().run {
            assertCall("POST", "/api/attendance/manual/reject")
            assertBody("""{"requestId":"m3","rejectionReason":"Not on shift"}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/attendance/manual/cancel")
            assertBody("""{"requestId":"m4"}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/attendance/manual/revoke-penalty")
            assertBody("""{"requestId":"m5","revokeReason":"Wrong day","attendanceAction":"approve"}""")
        }
    }

    @Test
    fun theDaysEntries_goToTheirOwnPaths() = runBlocking {
        server.enqueue(ok("""{"shiftContext":{"dayRequests":[{"requestId":"m1","actionType":3}]}}"""))
        repeat(3) { server.enqueue(ok("{}")) }
        server.enqueue(ok("""[{"_id":"p1","name":"Late","amount":2},{"name":"No id"}]"""))

        val context = repository.manualShiftContext("g1", "s1", "2026-12-01")
        repository.createManualEntry(
            ManualCreateBody(
                guardId = "g1",
                schedulingId = "s1",
                date = "2026-12-01",
                actionType = ManualEntryAction.ABSENT.value,
                reason = "Sick",
            ),
        )
        repository.addManualVisit(ManualTimesBody("g1", "s1", "2026-12-01", "22:00", "06:00"))
        repository.changeManualTime(ManualUpdateBody("v1", ManualUpdateBody.CHECK_OUT, "2026-12-01", "17:15"))
        val options = repository.activePenaltyOptions()

        assertEquals(listOf("m1"), context?.dayRequests?.map { it.requestId })
        server.takeRequest().assertCall("GET", "/api/attendance/manual/shift-context?guardId=g1&schedulingId=s1&date=2026-12-01")
        server.takeRequest().run {
            assertCall("POST", "/api/attendance/manual/create")
            assertBody("""{"guardId":"g1","schedulingId":"s1","date":"2026-12-01","actionType":3,"reason":"Sick"}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/attendance/manual/times")
            assertBody("""{"guardId":"g1","schedulingId":"s1","date":"2026-12-01","checkInTime":"22:00","checkOutTime":"06:00"}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/attendance/manual/update")
            assertBody("""{"attendanceId":"v1","type":2,"date":"2026-12-01","time":"17:15"}""")
        }
        server.takeRequest().assertCall("GET", "/api/penalty-options/active")
        assertEquals(listOf("p1"), options.map { it.id })
    }
}
