package solutions.maham.core.repository

import java.time.LocalDate
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockWebServer
import okhttp3.HttpUrl
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import solutions.maham.core.leavepolicy.CompanyLeavePolicyDraft
import solutions.maham.core.leavepolicy.CompanyLeaveType
import solutions.maham.core.leavepolicy.LeaveNoticeRule
import solutions.maham.core.leavepolicy.LeavePolicyAudience
import solutions.maham.core.leavepolicy.LeavePolicyQuery
import solutions.maham.core.leavepolicy.LeaveYearType
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore

/** The requests of the company's leave policies, against a scripted server. */
class CompanyLeavePolicyRepositoryTest {

    private val server = MockWebServer()
    private lateinit var repository: CompanyLeavePolicyRepository

    @Before
    fun setUp() {
        server.start()
        repository = DefaultCompanyLeavePolicyRepository(testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1"))))
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun ok(data: String, total: Int? = null) =
        encryptedResponse("""{"message":"ok","data":$data${total?.let { ""","meta":{"total":$it}""" }.orEmpty()}}""")

    private fun HttpUrl.parameters(): Map<String, String?> = queryParameterNames.associateWith(::queryParameter)

    @Test
    fun policies_areSearchedAndFiltered_andReadWithTheirYearAudienceAndStart() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"p-1","policyName":"Staff","leaveYearType":"2","applicableFor":3,"financialYearStart":"2026-04-01T00:00:00.000Z",
                |"leaveTypes":[{"_id":"t-1","numberOfDaysPerYear":10},{"_id":"t-2","numberOfDaysPerYear":"5"}]},
                |{"_id":"p-2","policyName":"Old","leaveYearType":"Calendar year","totalLeaves":30},{"policyName":"No id"}]
                """.trimMargin(),
                total = 2,
            ),
        )

        val page = repository.policies(1, 20, LeavePolicyQuery(search = "  Sta ", yearType = LeaveYearType.FINANCIAL))

        assertEquals(listOf("p-1", "p-2"), page.items.map { it.id })
        assertEquals(2, page.total)
        val staff = page.items[0]
        assertEquals(LeaveYearType.FINANCIAL, staff.yearType)
        assertEquals(LeavePolicyAudience.BOTH, staff.audience)
        assertEquals(LocalDate.of(2026, 4, 1), staff.startDay)
        assertEquals(15, staff.totalDays)
        assertEquals(LeaveYearType.CALENDAR, page.items[1].yearType)
        assertEquals(LeavePolicyAudience.EMPLOYEE, page.items[1].audience)
        assertEquals(30, page.items[1].totalDays)
        server.takeRequest().run {
            assertEquals("/api/company-leave-policy/company-get-leave-policies", url.encodedPath)
            assertEquals(mapOf("page" to "1", "limit" to "20", "search" to "Sta", "leaveYearType" to "2"), url.parameters())
        }
    }

    @Test
    fun leaveTypes_areReadWithTheirStatusPayAndRules() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"t-1","leaveName":"Sick","leaveCode":"SL","leaveType":1,"status":1,"numberOfDaysPerYear":12,"carryForwardDays":2,
                |"eligibleAfterDays":"30","advanceNoticeRequired":true,"advanceNoticeDays":[{"leaveDays":3,"applyBeforeDays":2}]},
                |{"_id":"t-2","leaveName":"Unpaid","leaveType":0,"status":2},{"leaveName":"No id"}]
                """.trimMargin(),
            ),
        )

        val types = repository.leaveTypes("p-1")

        assertEquals(
            CompanyLeaveType(
                id = "t-1", name = "Sick", code = "SL", isActive = true, isPaid = true, eligibleAfterDays = 30, daysPerYear = 12,
                carryForwardDays = 2, advanceNoticeRequired = true, noticeRules = listOf(LeaveNoticeRule(3.0, 2)),
            ),
            types[0],
        )
        assertFalse(types[1].isActive)
        assertFalse(types[1].isPaid)
        assertEquals(2, types.size)
        server.takeRequest().assertCall("GET", "/api/company-leave-policy/company-get-leave-types?policyId=p-1")
    }

    @Test
    fun theYearCheck_readsTheAnswer_andCountsARefusedQuestionAsYes() = runBlocking {
        server.enqueue(ok("""{"exists":true}"""))
        server.enqueue(ok("""{"exists":false}"""))
        server.enqueue(encryptedResponse("""{"message":"Bad request"}""", code = 400))
        server.enqueue(encryptedResponse("""{"message":"Down"}""", code = 500))

        assertFalse(repository.canAddPolicy(LeaveYearType.CALENDAR, LeavePolicyAudience.SITE))
        assertTrue(repository.canAddPolicy(LeaveYearType.CALENDAR, LeavePolicyAudience.SITE))
        assertTrue(repository.canAddPolicy(LeaveYearType.ANNIVERSARY, LeavePolicyAudience.EMPLOYEE))
        assertFalse(repository.canAddPolicy(LeaveYearType.ANNIVERSARY, LeavePolicyAudience.EMPLOYEE))
        server.takeRequest().run {
            assertEquals("/api/company-leave-policy/company-check-leave-year-type", url.encodedPath)
            assertEquals(mapOf("leaveYearType" to "1", "applicableFor" to "2"), url.parameters())
        }
    }

    @Test
    fun aPolicyAndItsTypes_areSentAsTheFlutterRequests() = runBlocking {
        repeat(4) { server.enqueue(ok("{}")) }
        val sick = CompanyLeaveType(
            id = "local-1", name = "Sick", code = "SL", daysPerYear = 12, advanceNoticeRequired = true,
            noticeRules = listOf(LeaveNoticeRule(3.0, 2), LeaveNoticeRule(1.5, 1)),
        )

        repository.addPolicy(
            CompanyLeavePolicyDraft(
                policyName = "Staff",
                yearType = LeaveYearType.FINANCIAL,
                audience = LeavePolicyAudience.BOTH,
                financialYearStart = LocalDate.of(2026, 4, 1),
                leaveTypes = listOf(sick.draft()),
            ),
        )
        repository.addLeaveType(sick.copy(noticeRules = emptyList(), advanceNoticeRequired = false, isPaid = false).draft(), "p-1")
        repository.updateLeaveType(sick.copy(id = "t-1", noticeRules = emptyList()).draft(storedId = "t-1"), "t-1")
        repository.toggleLeaveTypeStatus("t-1")

        val sickBody = """{"leaveName":"Sick","leaveCode":"SL","leaveType":1,"eligibleAfterDays":0,"numberOfDaysPerYear":12,"carryForwardDays":0,
            |"medicalDocumentRequired":false,"advanceNoticeRequired":true,"advanceNoticeDays":[{"leaveDays":3,"applyBeforeDays":2},{"leaveDays":1.5,"applyBeforeDays":1}]}
        """.trimMargin()
        server.takeRequest().run {
            assertCall("POST", "/api/company-leave-policy/company-add-leave-policy")
            assertBody("""{"policyName":"Staff","leaveYearType":2,"applicableFor":3,"financialYearStart":"2026-04-01T00:00:00.000","leaveTypes":[$sickBody]}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/company-leave-policy/company-add-leave-type?policyId=p-1")
            assertBody(
                """{"leaveName":"Sick","leaveCode":"SL","leaveType":0,"eligibleAfterDays":0,"numberOfDaysPerYear":12,"carryForwardDays":0,
                |"medicalDocumentRequired":false,"advanceNoticeRequired":false,"advanceNoticeDays":[]}
                """.trimMargin(),
            )
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/company-leave-policy/company-update-leave-type?leaveTypeId=t-1")
            assertBody(
                """{"_id":"t-1","leaveName":"Sick","leaveCode":"SL","leaveType":1,"eligibleAfterDays":0,"numberOfDaysPerYear":12,"carryForwardDays":0,
                |"medicalDocumentRequired":false,"advanceNoticeRequired":true,"advanceNoticeDays":[]}
                """.trimMargin(),
            )
        }
        server.takeRequest().assertCall("PATCH", "/api/company-leave-policy/company-update-leave-type-status?leaveTypeId=t-1")
    }
}
