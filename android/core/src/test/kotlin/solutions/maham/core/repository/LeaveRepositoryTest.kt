package solutions.maham.core.repository

import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okhttp3.HttpUrl
import okio.Buffer
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.leave.LeaveCategory
import solutions.maham.core.leave.LeaveDateBody
import solutions.maham.core.leave.LeaveDecision
import solutions.maham.core.leave.LeaveListFilter
import solutions.maham.core.leave.LeaveListQuery
import solutions.maham.core.leave.LeaveListScope
import solutions.maham.core.leave.LeaveRequestBody
import solutions.maham.core.leave.LeaveStatus
import solutions.maham.core.leave.LeaveStepStatus
import solutions.maham.core.leave.LeaveWorkforce
import solutions.maham.core.leave.companyStep
import solutions.maham.core.leave.siteStep
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.jsonResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.task.UploadedDocument

/** The requests of the leave screens, against a scripted server. */
class LeaveRepositoryTest {

    private val server = MockWebServer()
    private lateinit var leaves: LeaveRepository

    @Before
    fun setUp() {
        server.start()
        leaves = DefaultLeaveRepository(testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1"))))
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun ok(data: String, total: Int? = null) = encryptedResponse(
        """{"message":"ok","data":$data${if (total == null) "" else ""","meta":{"total":$total}"""}}""",
    )

    private fun HttpUrl.parameters(): Map<String, String?> = queryParameterNames.associateWith(::queryParameter)

    private val filter = LeaveListFilter(
        status = LeaveStatus.CANCELLED,
        category = LeaveCategory.COMP_OFF,
        fromDate = LocalDate.of(2026, 12, 1),
        toDate = LocalDate.of(2026, 12, 31),
    )

    @Test
    fun theCompanyList_sendsTheTabTheSiteAndTheOverallState() = runBlocking {
        server.enqueue(ok("[]", total = 0))

        leaves.leaves(2, 10, LeaveListQuery(LeaveListScope.COMPANY, LeaveWorkforce.SITE_SUPERVISORS, "omar", filter, siteId = "site-1"))

        val request = server.takeRequest()
        assertEquals("/api/leave/leave-list", request.url.encodedPath)
        assertEquals(
            mapOf(
                "page" to "2", "limit" to "10", "search" to "omar", "status" to "4", "leaveType" to "3",
                "startDate" to "2026-12-01", "endDate" to "2026-12-31", "siteId" to "site-1", "assigneeUserType" to "8",
            ),
            request.url.parameters(),
        )
    }

    @Test
    fun theSupervisorsList_isTheSiteListOfEmployees() = runBlocking {
        server.enqueue(ok("[]"))

        leaves.leaves(1, 10, LeaveListQuery(LeaveListScope.SITE, filter = LeaveListFilter(status = LeaveStatus.PENDING)))

        val request = server.takeRequest()
        assertEquals("/api/leave/get-site-leave-list", request.url.encodedPath)
        assertEquals(mapOf("page" to "1", "limit" to "10", "status" to "1", "assigneeUserType" to "5"), request.url.parameters())
    }

    @Test
    fun theOwnList_sendsOnlyTheState() = runBlocking {
        server.enqueue(ok("[]"))
        server.enqueue(ok("[]"))

        leaves.leaves(1, 10, LeaveListQuery(LeaveListScope.OWN, filter = LeaveListFilter(status = LeaveStatus.PENDING)))
        leaves.leaves(3, 10, LeaveListQuery(LeaveListScope.OWN))

        assertEquals(mapOf("page" to "1", "limit" to "10", "status" to "1"), server.takeRequest().url.parameters())
        val history = server.takeRequest()
        assertEquals("/api/leave/leave-list", history.url.encodedPath)
        assertEquals(mapOf("page" to "3", "limit" to "10"), history.url.parameters())
    }

    @Test
    fun theExport_isNarrowedAsTheListAndReturnsTheBytes() = runBlocking {
        server.enqueue(MockResponse.Builder().code(200).body(Buffer().write(byteArrayOf(4, 5))).build())

        val bytes = leaves.exportLeaves(LeaveListQuery(LeaveListScope.COMPANY, LeaveWorkforce.EMPLOYEES, filter = filter), ExportFormat.EXCEL)

        val request = server.takeRequest()
        assertEquals("/api/leave/export", request.url.encodedPath)
        assertEquals(
            mapOf(
                "status" to "4", "leaveType" to "3", "startDate" to "2026-12-01", "endDate" to "2026-12-31",
                "assigneeUserType" to "5", "exportType" to "1",
            ),
            request.url.parameters(),
        )
        assertArrayEquals(byteArrayOf(4, 5), bytes)
    }

    @Test
    fun aLeave_readsItsStepsPeopleAndFiles() = runBlocking {
        server.enqueue(
            ok(
                """{"_id":"l-1","leaveType":1,"totalDays":"1.5","status":1,"siteStatus":4,"companyStatus":"1","appliedByType":5,
                    "userId":{"_id":"g-1","name":"Omar","email":"omar@example.com","userType":5},
                    "leaveDate":[{"date":"2026-12-09T21:00:00.000Z","durationType":3},{"date":"2026-12-10T21:00:00.000Z","durationType":1}],
                    "approvedBy":{},"appliedBy":{"_id":"g-1","name":"Omar"},"companyLeaveTypeId":"type-1","leaveName":"Sick","leaveCode":"SL",
                    "isSalaryReleased":false,"isPolicyChanged":"true","createdAt":"2026-12-01T08:00:00.000Z",
                    "document":[{"_id":"doc-1","name":"note.pdf","fileUrl":"document/note.pdf","fileSize":"20"}],"siteName":"North"}""",
            ),
        )

        val leave = leaves.leave("l-1")

        assertEquals("/api/leave/leave-details/l-1", server.takeRequest().url.encodedPath)
        assertEquals(LeaveStepStatus.ESCALATED, leave.siteStep)
        assertEquals(LeaveStepStatus.PENDING, leave.companyStep)
        assertEquals(1.5, leave.totalDays)
        assertEquals(5, leave.userId?.userType)
        assertFalse(leave.approvedBy!!.isSomebody)
        assertTrue(leave.appliedBy!!.isSomebody)
        assertEquals(true, leave.isPolicyChanged)
        assertEquals(listOf(3, 1), leave.leaveDate.map { it.durationType })
        assertEquals(Instant.parse("2026-12-09T21:00:00Z"), leave.leaveDate.first().date)
        assertEquals("note.pdf", leave.attachments.single().name)
        assertEquals("North", leave.siteName)
    }

    @Test
    fun theListsSendTheFilesAsDocuments() = runBlocking {
        server.enqueue(ok("""[{"_id":"l-1","documents":[{"_id":"d-1","fileUrl":"document/a.jpg"}],"approvedBy":{}}]""", total = 1))

        val page = leaves.leaves(1, 10, LeaveListQuery(LeaveListScope.COMPANY))

        assertEquals(1, page.total)
        assertEquals("document/a.jpg", page.items.single().attachments.single().fileUrl)
    }

    @Test
    fun answersAndTheCancel_postTheirBodies() = runBlocking {
        repeat(3) { server.enqueue(ok("{}")) }

        leaves.decide("l-1", LeaveDecision.APPROVE, reason = "ignored")
        leaves.decide("l-1", LeaveDecision.REJECT, reason = "  Short staffed ")
        leaves.cancel("l-1")

        server.takeRequest().run {
            assertCall("POST", "/api/leave/update-leave-status")
            assertBody("""{"leaveId":"l-1","status":2}""")
        }
        server.takeRequest().assertBody("""{"leaveId":"l-1","status":3,"rejectionReason":"Short staffed"}""")
        server.takeRequest().assertCall("PUT", "/api/leave/l-1/cancel")
    }

    @Test
    fun decideAll_postsEveryLeaveWithARejectionsTrimmedReasonOnly() = runBlocking {
        server.enqueue(ok("{}"))

        leaves.decideAll(
            listOf(
                LeaveBulkDecision("l-1", LeaveDecision.APPROVE, reason = "ignored"),
                LeaveBulkDecision("l-2", LeaveDecision.REJECT, reason = "  Short staffed "),
            ),
        )

        server.takeRequest().run {
            assertCall("POST", "/api/leave/bulk-update-leave-status")
            assertBody("""{"leaves":[{"leaveId":"l-1","status":2},{"leaveId":"l-2","status":3,"rejectionReason":"Short staffed"}]}""")
        }
    }

    @Test
    fun save_postsTheRequestWithoutEmptyMembers() = runBlocking {
        server.enqueue(ok("{}"))
        server.enqueue(ok("{}"))

        leaves.save(
            LeaveRequestBody(
                leaveType = 1,
                companyLeaveTypeId = "type-1",
                leaveDate = listOf(LeaveDateBody("2026-12-10", 3), LeaveDateBody("2026-12-11", 2)),
                reason = "Family event",
                attachments = listOf(UploadedDocument("document/a.pdf", "a.pdf", 12, "document")),
            ),
        )
        leaves.save(
            LeaveRequestBody(
                id = "l-1",
                assigneeId = "g-1",
                leaveType = 2,
                companyLeaveTypeId = "type-2",
                leaveDate = listOf(LeaveDateBody("2026-12-10", 3)),
                reason = "Family event",
                removeAttachments = listOf("doc-1"),
            ),
        )

        server.takeRequest().run {
            assertCall("POST", "/api/leave/apply-leave")
            assertBody(
                """{"leaveType":1,"companyLeaveTypeId":"type-1","reason":"Family event",
                    "leaveDate":[{"date":"2026-12-10","durationType":3},{"date":"2026-12-11","durationType":2}],
                    "attachments":[{"path":"document/a.pdf","name":"a.pdf","size":12,"type":"document"}]}""",
            )
        }
        server.takeRequest().assertBody(
            """{"_id":"l-1","assigneeId":"g-1","leaveType":2,"companyLeaveTypeId":"type-2","reason":"Family event",
                "leaveDate":[{"date":"2026-12-10","durationType":3}],"attachments":[],"removeAttachments":["doc-1"]}""",
        )
    }

    @Test
    fun aRefusal_carriesTheServersWords() {
        server.enqueue(jsonResponse(400, """{"error":"Leave already applied for this date range"}"""))

        val failure = failureOf<ApiException.Http> { leaves.save(LeaveRequestBody(leaveType = 1, leaveDate = emptyList(), reason = "x")) }

        assertEquals("Leave already applied for this date range", failure.serverMessage)
    }

    @Test
    fun balances_readThePolicyAndTheDaysLeft() = runBlocking {
        server.enqueue(
            ok(
                """{"assignment":{"_id":"a-1","policyId":"p-1","policyName":"Standard"},
                    "leaveBalances":[{"companyLeaveTypeId":"type-1","leaveName":"Sick","leaveCode":"SL","leaveType":1,
                                      "allocatedDays":10,"takenDays":"2.5","remainingDays":7.5},
                                     {"companyLeaveTypeId":"type-2","leaveName":"Casual","allocatedDays":4,"takenDays":1}]}""",
            ),
        )
        server.enqueue(ok("""{"assignment":null,"leaveBalances":[]}"""))

        val balances = leaves.balances("g-1")
        val none = leaves.balances("g-2")

        assertEquals("/api/gaurd/g-1/leave-balances", server.takeRequest().url.encodedPath)
        assertEquals("p-1", balances.assignment?.policyId)
        assertTrue(balances.hasPolicy)
        assertEquals(7.5, balances.balanceOf("type-1")!!.left, 0.0)
        assertEquals(3.0, balances.balanceOf("type-2")!!.left, 0.0)
        assertEquals(2.5, balances.balanceOf("type-1")!!.used)
        assertFalse(none.hasPolicy)
        assertNull(none.balanceOf("type-1"))
    }

    @Test
    fun theLookUpsOfTheForm() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"type-1","leaveName":"Sick","leaveCode":"SL","leaveType":1,"numberOfDaysPerYear":12,
                     "medicalDocumentRequired":true,"advanceNoticeRequired":true,
                     "advanceNoticeDays":[{"leaveDays":0.5,"applyBeforeDays":1},{"leaveDays":5,"applyBeforeDays":"7"}]}]""",
            ),
        )
        server.enqueue(ok("""[{"_id":"h-1","title":"National Day","date":"2027-02-24T21:00:00.000Z"}]"""))
        server.enqueue(ok("""{"_id":"g-1","name":"Omar","guard":{"joinDate":"2026-01-04T00:00:00.000Z","weekOffDays":[5,"6"],"guardNumber":"E-7"}}"""))
        server.enqueue(ok("""[{"_id":"ss-1","name":"Sara","email":"sara@example.com","isActive":1}]"""))
        server.enqueue(ok("""{"_id":"ss-1","name":"Sara","supervisor":{"joinDate":"2025-06-01T00:00:00.000Z","weekOffDays":[0],"leavePolicyId":"p-2"}}"""))
        server.enqueue(ok("""[{"_id":"s-1","fromDate":"2026-12-01T00:00:00.000Z","toDate":"2026-12-31T00:00:00.000Z"}]"""))

        val types = leaves.leaveTypes("p-1", assigneeId = "g-1")
        val holidays = leaves.holidays()
        val employee = leaves.employee("g-1")
        val supervisors = leaves.siteSupervisors()
        val supervisor = leaves.siteSupervisor("ss-1")
        val schedules = leaves.employeeSchedules("g-1")

        assertEquals(mapOf("policyId" to "p-1", "assigneeId" to "g-1", "isPermission" to "true"), server.takeRequest().url.parameters())
        assertEquals(listOf(0.5, 5.0), types.single().advanceNoticeDays.map { it.leaveDays })
        assertEquals(7, types.single().advanceNoticeDays.last().applyBeforeDays)
        assertEquals(mapOf("page" to "1", "limit" to "500", "isPermission" to "true"), server.takeRequest().url.parameters())
        assertEquals("National Day", holidays.single().title)
        server.takeRequest().run {
            assertEquals("/api/gaurd/get-guard", url.encodedPath)
            assertEquals(mapOf("isPermission" to "true", "guardId" to "g-1"), url.parameters())
        }
        assertEquals(listOf(5, 6), employee.guard?.weekOffDays)
        assertEquals("E-7", employee.guard?.guardNumber)
        assertEquals(mapOf("isActive" to "1", "isPermission" to "true"), server.takeRequest().url.parameters())
        assertEquals("Sara", supervisors.single().name)
        assertEquals(mapOf("isPermission" to "true", "siteSupervisorId" to "ss-1"), server.takeRequest().url.parameters())
        assertEquals("p-2", supervisor.supervisor?.leavePolicyId)
        assertEquals(listOf(0), supervisor.supervisor?.weekOffDays)
        server.takeRequest().run {
            assertEquals("/api/scheduling/assigned-schedules", url.encodedPath)
            assertEquals(
                mapOf("page" to "1", "limit" to "500", "isCancel" to "1", "assigneeId" to "g-1", "assigneeUserType" to "5"),
                url.parameters(),
            )
        }
        assertEquals("s-1", schedules.single().id)
    }
}
