package solutions.maham.core.repository

import kotlinx.coroutines.runBlocking
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test
import solutions.maham.core.model.LegalDocumentType
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.jsonResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore

class MenuRepositoriesTest {

    private val server = MockWebServer()
    private val tokenStore = InMemoryTokenStore(AuthTokens("access-1", "refresh-1"))
    private lateinit var dashboard: DashboardRepository
    private lateinit var legal: LegalRepository

    @Before
    fun setUp() {
        server.start()
        val client = testClient(server, tokenStore)
        dashboard = DefaultDashboardRepository(client)
        legal = DefaultLegalRepository(client)
    }

    @After
    fun tearDown() {
        server.close()
    }

    @Test
    fun summary_readsTheCounts() = runBlocking {
        server.enqueue(
            encryptedResponse(
                """
                {"message":"ok","data":{"onTime":14,"notIn":2,"late":1,"onLeave":0,"onDuty":15,
                  "pendingApprovals":3,"pendingApprovalsSiteSupervisors":1,"pendingLeaveRequests":2,
                  "pendingManualEntries":4,"pendingProfileRequests":5,"pendingEmployeeComplaints":6,
                  "pendingSiteManagementComplaints":7,"pendingSiteSupervisorComplaints":8,
                  "pendingEmployeeSupportTickets":9,"pendingMissedSelfieActions":10,
                  "pendingAccountDeleteRequests":11,"pendingSiteTasks":12,"pendingEmployeeTasks":13}}
                """,
            ),
        )

        val summary = dashboard.summary()

        val request = server.takeRequest()
        request.assertCall("GET", "/api/dashboard/today-attendance-summary")
        assertEquals("Bearer access-1", request.headers["Authorization"])
        assertEquals(14, summary.onTime)
        assertEquals(3 + 1, summary.pendingApprovalsCount)
        assertEquals(3 + 1 + 4, summary.pendingAttendanceMenuCount)
        assertEquals(6 + 7 + 8, summary.pendingComplaintsMenuCount)
        assertEquals(12 + 13, summary.pendingTasksMenuCount)
        assertEquals(11, summary.pendingAccountDeleteRequestsMenuCount(includeCompanyRole = true))
    }

    @Test
    fun document_asksForTheTypeAndTheLanguage() = runBlocking {
        server.enqueue(encryptedResponse("""{"message":"ok","data":{"description":"<p>Our <b>privacy</b> policy</p>"}}"""))

        val document = legal.document(LegalDocumentType.TERMS_AND_CONDITIONS, "ur")

        val request = server.takeRequest()
        request.assertCall("GET", "/api/cms/get-cms?type=2&lang=ur")
        assertEquals("Bearer access-1", request.headers["Authorization"])
        assertEquals("<p>Our <b>privacy</b> policy</p>", document.description)
    }

    @Test
    fun document_thatWasNeverWritten_isEmpty() = runBlocking {
        // cmsController.getcms answers `data: {}` when the company has no page of that type.
        server.enqueue(encryptedResponse("""{"message":"ok","data":{}}"""))
        server.enqueue(encryptedResponse("""{"message":"ok","data":{"description":""}}"""))

        assertNull(legal.document(LegalDocumentType.PRIVACY_POLICY, "en").description)
        assertEquals("", legal.document(LegalDocumentType.END_USER_LICENSE, "en").description)
        assertEquals("/api/cms/get-cms?type=1&lang=en", server.takeRequest().target)
        assertEquals("/api/cms/get-cms?type=3&lang=en", server.takeRequest().target)
    }

    @Test
    fun document_refusedForARoleWithoutThePermission() {
        server.enqueue(
            jsonResponse(406, """{"error":"You do not have the required permissions to access this module."}"""),
        )

        val refused = failureOf<ApiException.Http> { legal.document(LegalDocumentType.PRIVACY_POLICY, "en") }

        assertEquals(406, refused.status)
    }

    @Test
    fun translations_readEveryLanguageOfThePage() = runBlocking {
        // cmsController.getcms without `lang` answers the whole page, one member per language.
        server.enqueue(
            encryptedResponse(
                """{"message":"ok","data":{"_id":"cms-1","type":2,"companyId":"c-1",
                   "en":{"description":"<p>Terms</p>"},"ar":{"description":"<p>الشروط</p>"},
                   "hi":{"description":""},"createdAt":"2026-01-01T00:00:00.000Z"}}""",
            ),
        )

        val translations = legal.translations(LegalDocumentType.TERMS_AND_CONDITIONS)

        server.takeRequest().assertCall("GET", "/api/cms/get-cms?type=2")
        assertEquals("<p>Terms</p>", translations.description("en"))
        assertEquals("<p>الشروط</p>", translations.description("ar"))
        assertEquals("", translations.description("hi"))
        assertEquals("a language never written reads as empty", "", translations.description("ur"))
    }

    @Test
    fun translations_ofAPageNeverWritten_areEmpty() = runBlocking {
        server.enqueue(encryptedResponse("""{"message":"ok","data":{}}"""))

        val translations = legal.translations(LegalDocumentType.PRIVACY_POLICY)

        assertEquals(listOf("", "", "", ""), listOf("en", "ar", "hi", "ur").map(translations::description))
    }

    @Test
    fun save_sendsTheFourLanguagesTogether() = runBlocking {
        server.enqueue(encryptedResponse("""{"message":"CMS added successfully","data":{}}"""))

        legal.save(
            LegalDocumentType.END_USER_LICENSE,
            mapOf("en" to "<p>Licence</p>", "ar" to "<p>ترخيص</p>", "hi" to "<p>लाइसेंस</p>", "ur" to "<p>لائسنس</p>"),
        )

        val request = server.takeRequest()
        request.assertCall("POST", "/api/cms/add-cms")
        request.assertBody(
            """{"type":3,"descriptions":{"en":"<p>Licence</p>","ar":"<p>ترخيص</p>","hi":"<p>लाइसेंस</p>","ur":"<p>لائسنس</p>"}}""",
        )
    }

    @Test
    fun save_refusedByTheServer_carriesItsText() {
        server.enqueue(jsonResponse(422, """{"error":"Description is required"}"""))

        val refused = failureOf<ApiException.Http> { legal.save(LegalDocumentType.PRIVACY_POLICY, mapOf("en" to "")) }

        assertEquals(422, refused.status)
        assertEquals("Description is required", refused.serverMessage)
    }

    @Test
    fun legalDocumentTypes_haveTheServerValues() {
        assertEquals(listOf(1, 2, 3), LegalDocumentType.entries.map { it.value })
        assertEquals(LegalDocumentType.END_USER_LICENSE, LegalDocumentType.fromValue(3))
        assertEquals(LegalDocumentType.PRIVACY_POLICY, LegalDocumentType.fromValue(7))
        assertEquals(LegalDocumentType.PRIVACY_POLICY, LegalDocumentType.fromValue(null))
    }
}
