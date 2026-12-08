package solutions.maham.core.repository

import kotlinx.coroutines.runBlocking
import mockwebserver3.MockWebServer
import okhttp3.HttpUrl
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.jsonResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.payroll.IncompleteTaskDecision
import solutions.maham.core.payroll.MonthlyPayrollQuery
import solutions.maham.core.payroll.PayrollBankUpdate
import solutions.maham.core.payroll.PayrollBonusUpdate
import solutions.maham.core.payroll.PayrollReleaseFailure
import solutions.maham.core.payroll.PayrollReleaseOutcome
import solutions.maham.core.payroll.PayrollSettingUpdate
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.task.TaskWorkforce

/** The requests of the company payroll screens, against a scripted server. */
class PayrollRepositoryTest {

    private val server = MockWebServer()
    private lateinit var payroll: PayrollRepository

    @Before
    fun setUp() {
        server.start()
        payroll = DefaultPayrollRepository(testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1"))))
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
    fun theSettings_sendTheWorkforceAndTrimmedSearch_andDropRowsWithoutAnId() = runBlocking {
        server.enqueue(ok("""[{"_id":"s-1","guard":"g-1","basicWage":1200},{"guard":"g-2"}]""", total = 2))

        val page = payroll.settings(2, 10, TaskWorkforce.SITE_SUPERVISORS, "  ali ")

        assertEquals(listOf("s-1"), page.items.map { it.id })
        assertEquals(2, page.total)
        server.takeRequest().run {
            assertEquals("/api/payroll/payroll-setting/list", url.encodedPath)
            assertEquals(mapOf("page" to "2", "limit" to "10", "assigneeUserType" to "8", "search" to "ali"), url.parameters())
        }
    }

    @Test
    fun aSettingUpdate_sendsWholeWagesAsIntegers_andFractionsAsDecimals() = runBlocking {
        server.enqueue(ok("{}"))

        payroll.updateSetting(
            PayrollSettingUpdate(
                settingId = "s-1",
                personId = "g-1",
                basicWage = 1200.0,
                grossWage = 1350.5,
                netWage = 1100.25,
                effectiveMonth = "2026-12",
                accountNumber = " 1234567890123456 ",
                accountHolderName = " Ali ",
                bankName = " Gulf Bank ",
                swiftCode = " GULFKWKW ",
            ),
        )

        server.takeRequest().run {
            assertCall("PUT", "/api/payroll/payroll-setting/update")
            assertBody(
                """{"payrollSettingId":"s-1","guardId":"g-1","basicWage":1200,"grossWage":1350.5,"netWage":1100.25,
                   "effectedDate":"2026-12","accountNumber":"1234567890123456","accountHolderName":"Ali",
                   "bankName":"Gulf Bank","swiftCode":"GULFKWKW"}""",
            )
        }
    }

    @Test
    fun theMonthStrip_keepsRealMonths_andTheDashboardAsksForTheMonth() = runBlocking {
        server.enqueue(ok("""[{"month":0,"year":2026},{"month":3,"year":2026,"status":"COMPLETED"},{"month":13}]"""))
        server.enqueue(ok("""{"totalGuards":12,"guardToBePaid":4}"""))

        val statuses = payroll.monthStatuses(2026, TaskWorkforce.EMPLOYEES)
        val summary = payroll.dashboardSummary(3, 2026, TaskWorkforce.EMPLOYEES)

        assertEquals(listOf(3), statuses.map { it.month })
        assertEquals(12, summary.totalPeople)
        assertEquals(4, summary.peopleToBePaid)
        assertEquals(mapOf("year" to "2026", "assigneeUserType" to "5"), server.takeRequest().url.parameters())
        assertEquals(mapOf("month" to "3", "year" to "2026", "assigneeUserType" to "5"), server.takeRequest().url.parameters())
    }

    @Test
    fun theMonthsSummaries_sendTheTypeAndSearch_andDropSummariesWithoutTheirPerson() = runBlocking {
        server.enqueue(ok("""[{"guard":{"_id":"g-1","name":"Ali"},"isSalaryGiven":true},{"guard":{}}]""", total = 7))

        val page = payroll.monthlySummaries(1, 10, MonthlyPayrollQuery(11, 2026, TaskWorkforce.EMPLOYEES, search = " ali ", employeeTypeId = "t-1"))

        assertEquals(listOf("g-1"), page.items.map { it.id })
        assertTrue(page.items.single().isReleased)
        assertEquals(
            mapOf("month" to "11", "year" to "2026", "page" to "1", "limit" to "10", "assigneeUserType" to "5", "guardTypeId" to "t-1", "search" to "ali"),
            server.takeRequest().url.parameters(),
        )
    }

    @Test
    fun aMonthWithoutARecord_comesAsAnEmptyObject_andReadsAsNone() = runBlocking {
        server.enqueue(ok("{}"))
        server.enqueue(ok("""{"guard":{"_id":"g-1"},"isSalaryGiven":false}"""))

        assertNull(payroll.monthlySummary("g-1", 1, 2026))
        assertEquals("g-1", payroll.monthlySummary("g-1", 2, 2026)?.id)
        assertEquals(mapOf("guardId" to "g-1", "month" to "1", "year" to "2026"), server.takeRequest().url.parameters())
    }

    @Test
    fun theCalculation_namesThePeopleWithoutANetWage() = runBlocking {
        server.enqueue(ok("""[{"name":" Ali ","code":"NET_WAGE_NOT_SET"},{"name":"Sara","code":"OK"},{"name":" ","code":"NET_WAGE_NOT_SET"}]"""))

        val missing = payroll.calculateSalaries(12, 2026, TaskWorkforce.EMPLOYEES)

        assertEquals(listOf("Ali"), missing)
        server.takeRequest().run {
            assertCall("POST", "/api/payroll/calculate-salary")
            assertBody("""{"month":12,"year":2026,"assigneeUserType":5}""")
        }
    }

    @Test
    fun theIncompleteTasks_areAskedForThePeople_andTheDecisionsSendAPenaltyOnlyWhenApplied() = runBlocking {
        server.enqueue(ok("""[{"_id":"d-1","guardName":"Ali"},{"guardName":"no id"}]"""))
        server.enqueue(ok("{}"))

        val tasks = payroll.incompleteTaskPenalties(12, 2026, listOf("g-1", "g-2"))
        payroll.decideIncompleteTaskPenalties(
            12,
            2026,
            listOf(
                IncompleteTaskDecision("d-1", appliesPenalty = true, penaltyAmount = 5.0, comments = "Left early"),
                IncompleteTaskDecision("d-2", appliesPenalty = false, penaltyAmount = 9.0, comments = "ignored"),
            ),
        )

        assertEquals(listOf("d-1"), tasks.map { it.id })
        assertEquals(mapOf("month" to "12", "year" to "2026", "guardIds" to "g-1,g-2"), server.takeRequest().url.parameters())
        server.takeRequest().assertBody(
            """{"month":12,"year":2026,"decisions":[
               {"scheduledTaskId":"d-1","applyPenalty":true,"penaltyAmount":5,"comments":"Left early"},
               {"scheduledTaskId":"d-2","applyPenalty":false}]}""",
        )
    }

    @Test
    fun aRelease_isComplete_partial_orAsksForARecalculation() = runBlocking {
        server.enqueue(ok("""[{"name":"Ali"}]"""))
        server.enqueue(ok("""[{"name":" Sara ","error":"No bank details"},{"name":"Ali","error":" "}]"""))
        server.enqueue(jsonResponse(400, """{"error":"recalculation_required"}"""))
        server.enqueue(jsonResponse(400, """{"message":"Please recalculate","code":"recalculation_required"}"""))
        server.enqueue(jsonResponse(400, """{"message":"Please recalculate","data":{"error":"recalculation_required"}}"""))
        server.enqueue(jsonResponse(400, """{"error":"Month is locked"}"""))

        assertEquals(PayrollReleaseOutcome.Released, payroll.release(11, 2026, listOf("g-1"), TaskWorkforce.EMPLOYEES))
        assertEquals(
            PayrollReleaseOutcome.PartiallyReleased(listOf(PayrollReleaseFailure("Sara", "No bank details"))),
            payroll.release(11, 2026, listOf("g-1", "g-2"), TaskWorkforce.EMPLOYEES),
        )
        repeat(3) { assertEquals(PayrollReleaseOutcome.RecalculationRequired, payroll.release(11, 2026, listOf("g-1"), TaskWorkforce.EMPLOYEES)) }
        val refusal = failureOf<ApiException.Http> { payroll.release(11, 2026, listOf("g-1"), TaskWorkforce.EMPLOYEES) }

        assertEquals("Month is locked", refusal.serverMessage)
        server.takeRequest().run {
            assertCall("POST", "/api/payroll/release-bulk")
            assertBody("""{"year":2026,"month":11,"guardIds":["g-1"],"assigneeUserType":5}""")
        }
    }

    @Test
    fun theEmail_sendsTheSameBatch() = runBlocking {
        server.enqueue(ok("{}"))

        payroll.emailPayslips(10, 2026, listOf("g-1", "g-2"), TaskWorkforce.SITE_SUPERVISORS)

        server.takeRequest().run {
            assertCall("POST", "/api/payroll/send-payslip-email")
            assertBody("""{"year":2026,"month":10,"guardIds":["g-1","g-2"],"assigneeUserType":8}""")
        }
    }

    @Test
    fun theEditors_listThePeople_andSaveBankDetailsAndBonuses() = runBlocking {
        server.enqueue(ok("""[{"_id":"g-1","payslipReleased":true},{"name":"no id"}]""", total = 1))
        server.enqueue(ok("{}"))
        server.enqueue(ok("{}"))

        val page = payroll.people(1, 10, 11, 2026, TaskWorkforce.EMPLOYEES, " sara ")
        payroll.updateBankDetails(11, 2026, listOf(PayrollBankUpdate("g-1", "1234567890123456", "Ali", "Gulf", "GULFKWKW")))
        payroll.updateBonuses(11, 2026, listOf(PayrollBonusUpdate("g-1", bonus = 25.5, bonusNote = "Extra shift", penaltyDeductions = 10.0)))

        assertTrue(page.items.single().isPayslipReleased)
        assertEquals(
            mapOf("month" to "11", "year" to "2026", "page" to "1", "limit" to "10", "assigneeUserType" to "5", "search" to "sara"),
            server.takeRequest().url.parameters(),
        )
        server.takeRequest().run {
            assertCall("PUT", "/api/payroll/payroll-setting/update-multiple-bank-details")
            assertBody(
                """{"month":11,"year":2026,"guards":[{"guardId":"g-1","accountNumber":"1234567890123456",
                   "accountHolderName":"Ali","bankName":"Gulf","swiftCode":"GULFKWKW"}]}""",
            )
        }
        server.takeRequest().run {
            assertCall("POST", "/api/payroll/update-overtime-bonus")
            assertBody("""{"month":11,"year":2026,"guards":[{"id":"g-1","bonus":25.5,"bonusNote":"Extra shift","penaltyDeductions":10}]}""")
        }
    }

    @Test
    fun aPersonsRecord_isReadFromTheirOwnList() = runBlocking {
        server.enqueue(ok("""{"guard":{"joinDate":"2025-06-10T00:00:00.000Z"}}"""))
        server.enqueue(ok("""{"supervisor":{"joinDate":"2025-01-01T00:00:00.000Z"}}"""))

        payroll.profile("g-1", TaskWorkforce.EMPLOYEES)
        payroll.profile("sv-1", TaskWorkforce.SITE_SUPERVISORS)

        server.takeRequest().run {
            assertEquals("/api/gaurd/get-guard", url.encodedPath)
            assertEquals(mapOf("guardId" to "g-1", "isPermission" to "true"), url.parameters())
        }
        server.takeRequest().run {
            assertEquals("/api/site-supervisor/get", url.encodedPath)
            assertEquals(mapOf("siteSupervisorId" to "sv-1"), url.parameters())
        }
    }
}
