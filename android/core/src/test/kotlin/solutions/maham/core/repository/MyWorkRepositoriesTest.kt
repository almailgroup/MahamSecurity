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
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import solutions.maham.core.model.Address
import solutions.maham.core.model.LocalizedText
import solutions.maham.core.model.PolicyDocument
import solutions.maham.core.model.PolicyTemplateRef
import solutions.maham.core.model.ScheduleAssignee
import solutions.maham.core.model.ScheduleInstruction
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.jsonResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.policy.PolicyAudience
import solutions.maham.core.policy.PolicyFilter
import solutions.maham.core.policy.PolicyListQuery
import solutions.maham.core.policy.PolicyListType
import solutions.maham.core.policy.PolicyStatusFilter
import solutions.maham.core.schedule.MyScheduleQuery
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore

/** The requests behind "Shift", the payslips and the policies, against a scripted server. */
class MyWorkRepositoriesTest {

    private val server = MockWebServer()
    private lateinit var schedules: ScheduleRepository
    private lateinit var payslips: PayslipRepository
    private lateinit var policies: PolicyRepository

    @Before
    fun setUp() {
        server.start()
        val client = testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1")))
        schedules = DefaultScheduleRepository(client)
        payslips = DefaultPayslipRepository(client)
        policies = DefaultPolicyRepository(client)
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun ok(data: String, total: Int? = null) = encryptedResponse(
        """{"message":"ok","data":$data${if (total == null) "" else ""","meta":{"total":$total}"""}}""",
    )

    private fun HttpUrl.parameters(): Map<String, String?> = queryParameterNames.associateWith(::queryParameter)

    // Schedules

    @Test
    fun mySchedules_sendsThePageTheSearchTheDaysAndTheAssigneeType() = runBlocking {
        server.enqueue(ok("[]", total = 0))

        schedules.mySchedules(
            2,
            10,
            MyScheduleQuery(search = "north", fromDate = LocalDate.of(2026, 11, 1), toDate = LocalDate.of(2026, 11, 30), assigneeUserType = 8),
        )

        val request = server.takeRequest()
        assertEquals("GET", request.method)
        assertEquals("/api/scheduling/assigned-schedules", request.url.encodedPath)
        assertEquals(
            mapOf("page" to "2", "limit" to "10", "search" to "north", "fromDate" to "2026-11-01", "toDate" to "2026-11-30", "assigneeUserType" to "8"),
            request.url.parameters(),
        )
    }

    @Test
    fun mySchedules_readsTheScheduleWithItsPeopleAndInstructions() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"s-1","fromDate":"2026-11-01T00:00:00.000Z","toDate":"2026-11-30T00:00:00.000Z","isCancel":1,
                   "site":{"_id":"site-1","name":"North Gate","email":"gate@example.com","mobile":"+96550000000",
                           "address":{"fullAddress":"Sharq, Kuwait City"}},
                   "guard":{"_id":"g-1","name":"omar hassan","email":"omar@example.com","mobile":"+96551111111"},
                   "shift":{"_id":"sh-1","shiftName":"morning","startTime":"08:00","endTime":"16:00"},
                   "instructions":[{"_id":"i-1","title":"Keys","description":"<p>Collect the <strong>keys</strong></p>"}]}]""",
                total = 11,
            ),
        )

        val page = schedules.mySchedules(1, 10, MyScheduleQuery())

        assertEquals(mapOf("page" to "1", "limit" to "10"), server.takeRequest().url.parameters())
        assertEquals(11, page.total)
        val schedule = page.items.single()
        assertEquals("s-1", schedule.id)
        assertEquals(Instant.parse("2026-11-01T00:00:00Z"), schedule.fromDate)
        assertEquals("gate@example.com", schedule.site?.email)
        assertEquals("+96550000000", schedule.site?.mobile)
        assertEquals(Address(fullAddress = "Sharq, Kuwait City"), schedule.site?.address)
        assertEquals(ScheduleAssignee(id = "g-1", name = "omar hassan", email = "omar@example.com", mobile = "+96551111111"), schedule.guard)
        assertEquals("16:00", schedule.shift?.endTime)
        assertEquals(listOf(ScheduleInstruction(id = "i-1", title = "Keys", description = "<p>Collect the <strong>keys</strong></p>")), schedule.instructions)
    }

    @Test
    fun allMySchedules_asksForTheWholeListWithoutPaging() = runBlocking {
        server.enqueue(ok("""[{"_id":"s-1"},{"_id":"s-2"}]"""))
        server.enqueue(ok("[]"))

        assertEquals(listOf("s-1", "s-2"), schedules.allMySchedules(8).map { it.id })
        schedules.allMySchedules(null)

        assertEquals(mapOf("assigneeUserType" to "8"), server.takeRequest().url.parameters())
        assertTrue(server.takeRequest().url.parameters().isEmpty())
    }

    // Payslips

    @Test
    fun payslip_asksForTheMonthAndReadsTheRecord() = runBlocking {
        server.enqueue(
            ok(
                """{"_id":"pay-1","assigneeId":{"_id":"g-1","name":"Omar","email":"omar@example.com"},"month":10,"year":2026,
                   "basicWage":300,"grossWage":"350.5","netWage":320.25,"totalWorkingDays":26,"totalAttendanceDays":24,
                   "totalHolidays":4,"presentDaysWage":280,"overtimeAmount":12.5,"leaveDeductions":10,"penaltyDeductions":5,
                   "leaves":{"paid":1,"unpaid":2},"bankDetails":{"bankName":"NBK","swiftCode":"KW81CBKU","accountNumber":"1234567890"},
                   "bonus":20,"bonusNote":"Eid","finalSalary":317.75,"status":2}""",
            ),
        )

        val payslip = payslips.payslip(month = 10, year = 2026)

        val request = server.takeRequest()
        assertEquals("/api/payroll", request.url.encodedPath)
        assertEquals(mapOf("month" to "10", "year" to "2026"), request.url.parameters())
        checkNotNull(payslip)
        assertEquals("omar@example.com", payslip.assignee?.email)
        assertEquals(350.5, payslip.grossWage)
        assertEquals(24, payslip.actualPayableDays)
        assertEquals(2, payslip.lossOfPayDays)
        assertEquals("KW81CBKU", payslip.bankDetails?.swiftCode)
        assertEquals(317.75, payslip.finalSalary)
        assertEquals("Eid", payslip.bonusNote)
    }

    @Test
    fun payslip_isNullForAMonthWithoutARecord() = runBlocking {
        server.enqueue(ok("{}"))

        assertNull(payslips.payslip(month = 1, year = 2026))
    }

    @Test
    fun downloadPayslip_sendsWhoseAndWhichMonthAndReturnsThePdf() = runBlocking {
        val pdf = "%PDF-1.7 payslip".encodeToByteArray()
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .setHeader("Content-Type", "application/pdf")
                .body(Buffer().write(pdf))
                .build(),
        )

        val bytes = payslips.downloadPayslip("g-1", month = 10, year = 2026)

        val request = server.takeRequest()
        assertEquals("/api/payroll/download-salary-slip", request.url.encodedPath)
        assertEquals(mapOf("guardId" to "g-1", "month" to "10", "year" to "2026"), request.url.parameters())
        assertEquals("Bearer access-1", request.headers["Authorization"])
        assertArrayEquals(pdf, bytes)
    }

    @Test
    fun downloadPayslip_refusedForASiteSupervisorIsAnHttpFailure() {
        server.enqueue(jsonResponse(406, """{"error":"You do not have the required permissions to access this module."}"""))

        val failure = failureOf<ApiException.Http> { payslips.downloadPayslip("s-1", 10, 2026) }

        assertEquals(406, failure.status)
    }

    // Policies

    @Test
    fun policies_sendsTheTypeTheStatusAndTheAudience() = runBlocking {
        server.enqueue(ok("[]", total = 0))
        server.enqueue(ok("[]", total = 0))

        policies.policies(1, 10, PolicyListQuery(PolicyListType.ASSIGNED, search = "uniform"))
        policies.policies(
            3,
            10,
            PolicyListQuery(PolicyListType.CREATED, filter = PolicyFilter(PolicyAudience.EMPLOYEE, PolicyStatusFilter.INACTIVE)),
        )

        val assigned = server.takeRequest()
        assertEquals("/api/policies/get-policies", assigned.url.encodedPath)
        assertEquals(
            mapOf("page" to "1", "limit" to "10", "status" to "all", "type" to "assigned", "userType" to "all", "search" to "uniform"),
            assigned.url.parameters(),
        )
        assertEquals(
            mapOf("page" to "3", "limit" to "10", "status" to "2", "type" to "created", "userType" to "5", "visibleTo" to "5"),
            server.takeRequest().url.parameters(),
        )
    }

    @Test
    fun policies_readsLanguagesTemplateRolesAndDocuments() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"p-1","title":{"en":"Uniform","hi":"","ar":"الزي","ur":""},"description":{"en":"<p>Wear it</p>"},
                    "targetType":3,"roleCodes":["Human Resources","all"],"status":2,
                    "policyTemplate":{"_id":"tpl-1","title":{"en":"Dress code","ar":"قواعد اللباس"}},
                    "document":[{"_id":"d-1","name":"rules.pdf","fileUrl":"policy/rules.pdf","fileType":"application/pdf"}],
                    "createdAt":"2026-11-10T09:30:00.000Z"},
                   {"_id":"p-2","title":"Old title","targetType":"5","policyTemplate":"tpl-2","roleCodes":null}]""",
                total = 2,
            ),
        )

        val page = policies.policies(1, 10, PolicyListQuery(PolicyListType.CREATED))

        val first = page.items[0]
        assertEquals("الزي", first.title.resolve("ar"))
        assertEquals("Uniform", first.title.resolve("ur"))
        assertEquals("<p>Wear it</p>", first.description.resolve("hi"))
        assertEquals(listOf("Human Resources", "all"), first.roleCodes)
        assertEquals(false, first.isActive)
        assertEquals(PolicyTemplateRef(id = "tpl-1", title = LocalizedText(mapOf("en" to "Dress code", "ar" to "قواعد اللباس"))), first.policyTemplate)
        assertEquals(listOf(PolicyDocument(id = "d-1", name = "rules.pdf", fileUrl = "policy/rules.pdf", fileType = "application/pdf")), first.documents)
        assertEquals(Instant.parse("2026-11-10T09:30:00Z"), first.createdAt)

        val second = page.items[1]
        assertEquals("Old title", second.title.resolve("ar"))
        assertEquals(5, second.targetType)
        assertEquals("tpl-2", second.policyTemplate?.id)
        assertTrue(second.roleCodes.isEmpty())
    }

    @Test
    fun templatesAndRoles_readWhatTheFormOffers() = runBlocking {
        server.enqueue(ok("""[{"_id":"tpl-1","title":{"en":"Dress code","ar":"قواعد"},"policyCode":"DRESS"}]"""))
        server.enqueue(ok("""[{"_id":"r-1","roleCode":"HR","defaultName":"Human Resources"}]"""))

        val templates = policies.templates()
        val roles = policies.roles()

        assertEquals(
            mapOf("page" to "1", "limit" to "50", "status" to "all", "type" to "template", "userType" to "all"),
            server.takeRequest().url.parameters(),
        )
        assertEquals("/api/role/role-templates", server.takeRequest().url.encodedPath)
        assertEquals("قواعد", templates.single().title.resolve("ar"))
        assertEquals("Human Resources", roles.single().name)
        assertEquals("HR", roles.single().roleCode)
    }

    @Test
    fun save_postsTheEncryptedBody() = runBlocking {
        server.enqueue(ok("null"))

        policies.save(
            PolicyRequest(
                id = "p-1",
                title = mapOf("en" to "Uniform", "hi" to "वर्दी", "ar" to "الزي", "ur" to "یونیفارم"),
                description = mapOf("en" to "<p>a</p>", "hi" to "<p>b</p>", "ar" to "<p>c</p>", "ur" to "<p>d</p>"),
                targetType = 3,
                roleCodes = listOf("HR"),
                policyTemplate = "",
            ),
        )

        val request = server.takeRequest()
        request.assertCall("POST", "/api/policies/add-update-policy")
        request.assertBody(
            """{"_id":"p-1","title":{"en":"Uniform","hi":"वर्दी","ar":"الزي","ur":"یونیفارم"},
               "description":{"en":"<p>a</p>","hi":"<p>b</p>","ar":"<p>c</p>","ur":"<p>d</p>"},
               "targetType":3,"roleCodes":["HR"],"policyTemplate":""}""",
        )
    }

    @Test
    fun deleteAndToggleStatus_nameThePolicyInTheQuery() = runBlocking {
        server.enqueue(ok("null"))
        server.enqueue(ok("null"))

        policies.delete("p-1")
        policies.toggleStatus("p-2")

        server.takeRequest().assertCall("DELETE", "/api/policies/delete-policy?policyId=p-1")
        server.takeRequest().assertCall("PATCH", "/api/policies/policy-status?policyId=p-2")
    }

    @Test
    fun save_refusedWithTheServersFieldMessage() {
        server.enqueue(jsonResponse(400, """{"error":"This policy is already assigned."}"""))

        val failure = failureOf<ApiException.Http> {
            policies.save(PolicyRequest("", emptyMap(), emptyMap(), 5, emptyList(), "tpl-1"))
        }

        assertEquals(400, failure.status)
        assertEquals("This policy is already assigned.", failure.serverMessage)
    }
}
