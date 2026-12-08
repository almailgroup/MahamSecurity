package solutions.maham.core.repository

import kotlinx.coroutines.runBlocking
import mockwebserver3.MockWebServer
import okhttp3.HttpUrl
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.payroll.PayrollMonth
import solutions.maham.core.payroll.PayrollPenaltyRules
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.task.TaskWorkforce

/** What the tabs and counts of a payroll month's penalty list ask the server for. */
class PayrollPenaltyRequestsTest {

    private val server = MockWebServer()
    private lateinit var penalties: PenaltyRepository
    private lateinit var approvals: AttendanceApprovalRepository
    private lateinit var tasks: TaskRepository
    private lateinit var selfies: SelfieReminderRepository

    private val february = PayrollMonth(2, 2026, TaskWorkforce.EMPLOYEES)

    private val month = mapOf("fromDate" to "2026-02-01", "toDate" to "2026-02-28")

    @Before
    fun setUp() {
        server.start()
        val client = testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1")))
        penalties = DefaultPenaltyRepository(client)
        approvals = DefaultAttendanceApprovalRepository(client)
        tasks = DefaultTaskRepository(client)
        selfies = DefaultSelfieReminderRepository(client)
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun ok(data: String = "[]", total: Int = 0) = encryptedResponse("""{"message":"ok","data":$data,"meta":{"total":$total}}""")

    private fun HttpUrl.parameters(): Map<String, String?> = queryParameterNames.associateWith(::queryParameter)

    @Test
    fun thePenaltyTabs_sendTheirStatusesAndSource_lockedToTheMonth() = runBlocking {
        repeat(2) { server.enqueue(ok()) }

        penalties.penalties(1, 10, PayrollPenaltyRules.penaltiesQuery(february, TaskWorkforce.EMPLOYEES, "ali"))
        penalties.penalties(1, 10, PayrollPenaltyRules.selfieQuery(february, TaskWorkforce.EMPLOYEES, null))

        assertEquals(
            mapOf("page" to "1", "limit" to "10", "status" to "PENDING,APPROVED", "search" to "ali", "assigneeUserType" to "5") + month,
            server.takeRequest().url.parameters(),
        )
        assertEquals(
            mapOf("page" to "1", "limit" to "10", "status" to "2", "source" to "selfie", "assigneeUserType" to "5") + month,
            server.takeRequest().url.parameters(),
        )
    }

    @Test
    fun theTaskTab_sendsTheAppliedDecisionAndTheChosenWorkforce() = runBlocking {
        server.enqueue(ok())

        tasks.taskPenalties(1, 10, PayrollPenaltyRules.tasksQuery(february, TaskWorkforce.SITE_SUPERVISORS, null))

        assertEquals(
            mapOf("page" to "1", "limit" to "10", "decision" to "1", "startDate" to "2026-02-01", "endDate" to "2026-02-28", "assigneeUserType" to "8"),
            server.takeRequest().url.parameters(),
        )
    }

    @Test
    fun theRequestTabs_askForTheCompanysOpenAndRevocableRows() = runBlocking {
        repeat(2) { server.enqueue(ok()) }

        approvals.approvals(1, PayrollPenaltyRules.REVIEW_LIMIT, PayrollPenaltyRules.approvalsQuery(february, TaskWorkforce.EMPLOYEES, "sara"))
        approvals.manualEntries(1, PayrollPenaltyRules.REVIEW_LIMIT, PayrollPenaltyRules.manualEntriesQuery(february, TaskWorkforce.SITE_SUPERVISORS, null))

        assertEquals(
            mapOf("page" to "1", "limit" to "500", "assigneeUserType" to "5", "search" to "sara", "status" to "1,3") + month,
            server.takeRequest().url.parameters(),
        )
        assertEquals(
            mapOf("page" to "1", "limit" to "500", "assigneeUserType" to "8", "status" to "1,2", "hasPenalty" to "true") + month,
            server.takeRequest().url.parameters(),
        )
    }

    @Test
    fun theCounts_askForOneRowOfWhatWaits_andReadTheTotal() = runBlocking {
        server.enqueue(ok(total = 3))
        server.enqueue(ok(total = 4))
        server.enqueue(ok(total = 5))
        server.enqueue(ok(total = 6))

        val pending = penalties.penalties(1, 1, PayrollPenaltyRules.pendingPenaltiesQuery(february, TaskWorkforce.EMPLOYEES)).total
        val missed = selfies.reminders(1, 1, PayrollPenaltyRules.missedSelfiesQuery(february, TaskWorkforce.EMPLOYEES)).total
        val waiting = approvals.approvals(1, 1, PayrollPenaltyRules.pendingApprovalsQuery(february, TaskWorkforce.EMPLOYEES)).total
        val manual = approvals.manualEntries(1, 1, PayrollPenaltyRules.pendingManualEntriesQuery(february, TaskWorkforce.EMPLOYEES)).total

        assertEquals(listOf(3, 4, 5, 6), listOf(pending, missed, waiting, manual))
        assertEquals(
            mapOf("page" to "1", "limit" to "1", "status" to "PENDING", "source" to "standard", "assigneeUserType" to "5") + month,
            server.takeRequest().url.parameters(),
        )
        assertEquals(
            mapOf(
                "page" to "1",
                "limit" to "1",
                "startDate" to "2026-02-01",
                "endDate" to "2026-02-28",
                "listType" to "missed",
                "assigneeUserType" to "5",
            ) + month,
            server.takeRequest().url.parameters(),
        )
        assertEquals(mapOf("page" to "1", "limit" to "1", "assigneeUserType" to "5", "status" to "1") + month, server.takeRequest().url.parameters())
        assertEquals(
            mapOf("page" to "1", "limit" to "1", "assigneeUserType" to "5", "status" to "1", "hasPenalty" to "true") + month,
            server.takeRequest().url.parameters(),
        )
    }
}
