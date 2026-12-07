package solutions.maham.core.repository

import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockWebServer
import okhttp3.HttpUrl
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.jsonResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.profile.Gender
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.site.SiteDraft
import solutions.maham.core.site.SiteQuery
import solutions.maham.core.sitesupervisor.SiteSupervisorDraft
import solutions.maham.core.sitesupervisor.SiteSupervisorQuery

/** The requests of the sites and the site supervisors, against a scripted server. */
class SiteRepositoriesTest {

    private val server = MockWebServer()
    private lateinit var sites: SiteRepository
    private lateinit var supervisors: SiteSupervisorRepository

    @Before
    fun setUp() {
        server.start()
        val client = testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1")))
        sites = DefaultSiteRepository(client)
        supervisors = DefaultSiteSupervisorRepository(client)
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun ok(data: String, total: Int? = null) = encryptedResponse(
        """{"message":"ok","data":$data${if (total == null) "" else ""","meta":{"total":$total}"""}}""",
    )

    private fun HttpUrl.parameters(): Map<String, String?> = queryParameterNames.associateWith(::queryParameter)

    // Sites

    @Test
    fun theSiteList_sendsThePageAndFilters_andDropsRowsWithoutAnId() = runBlocking {
        server.enqueue(ok("""[{"_id":"s-1","name":"Gate","isActive":1,"createdAt":"2026-03-01T08:00:00.000Z"},{"name":"Nobody"}]""", total = 7))
        server.enqueue(ok("[]"))

        val page = sites.sites(2, 10, SiteQuery(search = " gate ", isActive = 2))
        sites.sites(1, 10, SiteQuery(search = "  "))

        server.takeRequest().run {
            assertEquals("/api/site/site-list", url.encodedPath)
            assertEquals(mapOf("isPermission" to "true", "page" to "2", "limit" to "10", "search" to "gate", "isActive" to "2"), url.parameters())
        }
        assertEquals(listOf("s-1"), page.items.map { it.id })
        assertTrue(page.items.single().isActiveSite)
        assertEquals(Instant.parse("2026-03-01T08:00:00Z"), page.items.single().createdAt)
        assertEquals(7, page.total)
        assertEquals(mapOf("isPermission" to "true", "page" to "1", "limit" to "10"), server.takeRequest().url.parameters())
    }

    @Test
    fun oneSite_isReadWithoutTheViewKey_withItsPointAddressAndCode() = runBlocking {
        server.enqueue(
            ok(
                """{"_id":"s-1","name":"Gate","location":{"type":"Point","coordinates":[48.08,29.33]},"allowedRadius":"0.5",
                |"address":{"fullAddress":"Block 1","displayAddress":"Gate 3","country":"Kuwait"},"countryId":"c-1",
                |"qrKey":"s-1.secret","qrGeneratedAt":"2026-12-01T08:00:00.000Z"}
                """.trimMargin(),
            ),
        )

        val site = sites.site("s-1")

        server.takeRequest().run {
            assertCall("GET", "/api/site/get-site?isPermission=true&siteId=s-1")
        }
        assertEquals(29.33, site.position?.latitude)
        assertEquals(48.08, site.position?.longitude)
        assertEquals(0.5, site.allowedRadius)
        assertEquals("Gate 3", site.address?.displayAddress)
        assertEquals("s-1.secret", site.qrKey)
        assertEquals(Instant.parse("2026-12-01T08:00:00Z"), site.qrGeneratedAt)
    }

    @Test
    fun aNewSite_andAChange_postAndPutTheirBodies() = runBlocking {
        repeat(2) { server.enqueue(ok("{}")) }
        val draft = SiteDraft(
            name = "Gate",
            email = "gate@example.com",
            mobile = "+965 55512345",
            password = "Secret#12",
            address = "Block 1",
            country = "Kuwait",
            countryId = "c-1",
            state = "",
            city = "",
            stateId = null,
            cityId = null,
            latitude = 29.33,
            longitude = 48.08,
            displayAddress = "Gate 3",
            allowedRadius = 0.5,
        )

        sites.create(draft)
        sites.update("s-1", draft.copy(password = null))

        val shared = """
            "name":"Gate","email":"gate@example.com","mobile":"+965 55512345","address":"Block 1","country":"Kuwait",
            "countryId":"c-1","state":"","city":"","latitude":29.33,"longitude":48.08,"displayAddress":"Gate 3","allowedRadius":0.5
        """.trimIndent()
        server.takeRequest().run {
            assertCall("POST", "/api/site/add-site")
            assertBody("""{$shared,"password":"Secret#12"}""")
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/site/update-site")
            assertBody("""{$shared,"siteId":"s-1"}""")
        }
    }

    @Test
    fun theStepsOfASite_useTheirPaths() = runBlocking {
        repeat(2) { server.enqueue(ok("{}")) }
        server.enqueue(ok("""{"qrKey":"s-1.new","siteId":"s-1","generatedAt":"2026-12-07T10:00:00.000Z"}"""))

        sites.delete("s-1")
        sites.toggleStatus("s-1")
        val code = sites.regenerateQr("s-1")

        server.takeRequest().run {
            assertEquals("DELETE", method)
            assertEquals("/api/site/delete-site", url.encodedPath)
            assertEquals(mapOf("siteId" to "s-1"), url.parameters())
        }
        server.takeRequest().run {
            assertEquals("PATCH", method)
            assertEquals("/api/site/site-status", url.encodedPath)
            assertEquals(mapOf("siteId" to "s-1"), url.parameters())
        }
        server.takeRequest().run {
            assertCall("POST", "/api/site/regenerate-qr")
            assertBody("""{"siteId":"s-1"}""")
        }
        assertEquals("s-1.new", code.qrKey)
        assertEquals(Instant.parse("2026-12-07T10:00:00Z"), code.generatedAt)
    }

    @Test
    fun aRefusal_carriesTheServersText() {
        server.enqueue(jsonResponse(400, """{"error":"Site has active employees"}"""))

        val failure = failureOf<ApiException.Http> { sites.delete("s-1") }

        assertEquals(400, failure.status)
        assertEquals("Site has active employees", failure.serverMessage)
    }

    // Site supervisors

    @Test
    fun theSupervisorList_sendsThePageAndFilters_andReadsTheSitesByName() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"sv-1","name":"Sara","isActive":"1","supervisorNumber":"SV-7","sites":[{"_id":"s-1","name":"Gate"}]},{"name":"Nobody"}]""",
                total = 3,
            ),
        )

        val page = supervisors.supervisors(1, 10, SiteSupervisorQuery(search = " sara ", isActive = 1))

        server.takeRequest().run {
            assertEquals("/api/site-supervisor/list", url.encodedPath)
            assertEquals(mapOf("page" to "1", "limit" to "10", "search" to "sara", "isActive" to "1"), url.parameters())
        }
        val supervisor = page.items.single()
        assertEquals("sv-1", supervisor.id)
        assertTrue(supervisor.isActiveSupervisor)
        assertEquals("SV-7", supervisor.number)
        assertEquals(listOf("Gate"), supervisor.siteNames)
        assertTrue("the list does not say whether a site is on", supervisor.sites.single().isActiveSite)
        assertEquals(3, page.total)
    }

    @Test
    fun oneSupervisor_isReadWithTheirProfilePolicyAndFiles() = runBlocking {
        server.enqueue(
            ok(
                """{"_id":"sv-1","name":"Sara","sites":[{"_id":"s-1","name":"Gate","isActive":2}],
                |"supervisor":{"supervisorNumber":"SV-7","gender":"female","experience":"4","weekOffDays":[5,6],"leavePolicyId":"lp-1",
                |"presentAddress":{"fullAddress":"Tower 2"},"isPresentSameAsPermanent":false},
                |"leavePolicy":{"_id":"lp-1","policyName":"Standard"},
                |"documents":[{"_id":"d-1","fileUrl":"document/a.pdf","name":"a.pdf"}]}
                """.trimMargin(),
            ),
        )

        val supervisor = supervisors.supervisor("sv-1")

        server.takeRequest().run {
            assertEquals("GET", method)
            assertEquals("/api/site-supervisor/get", url.encodedPath)
            assertEquals(mapOf("siteSupervisorId" to "sv-1"), url.parameters())
        }
        assertFalse(supervisor.sites.single().isActiveSite)
        assertEquals("SV-7", supervisor.number)
        assertEquals(4, supervisor.profile?.experience)
        assertEquals(listOf(5, 6), supervisor.profile?.weekOffDays)
        assertEquals("lp-1", supervisor.leavePolicyId)
        assertEquals("Standard", supervisor.leavePolicy?.policyName)
        assertEquals("Tower 2", supervisor.presentAddress?.fullAddress)
        assertEquals(false, supervisor.profile?.isPresentSameAsPermanent)
        assertEquals(listOf("document/a.pdf"), supervisor.documents.map { it.fileUrl })
    }

    @Test
    fun aNewSupervisor_andAChange_postAndPutTheirBodies() = runBlocking {
        repeat(2) { server.enqueue(ok("{}")) }
        val draft = SiteSupervisorDraft(
            name = "Sara",
            email = "sara@example.com",
            mobile = "+965 55512345",
            password = "Secret#12",
            gender = Gender.FEMALE,
            dateOfBirth = LocalDate.of(1990, 5, 1),
            joinDate = LocalDate.of(2026, 1, 4),
            address = "Block 1",
            country = "Kuwait",
            countryId = "c-1",
            nationalityId = "c-1",
            civilId = "123456789012",
            civilIdExpiry = LocalDate.of(2030, 1, 1),
            sameAsPermanent = true,
            siteIds = listOf("s-1"),
            leavePolicyId = "lp-1",
            weekOffDays = listOf(5),
        )

        supervisors.create(draft)
        supervisors.update("sv-1", draft.copy(password = null, supervisorNumber = "SV-7", removedDocumentIds = listOf("d-1")))

        val shared = """
            "name":"Sara","email":"sara@example.com","mobile":"+965 55512345","gender":"female","dateOfBirth":"1990-05-01",
            "joinDate":"2026-01-04","address":"Block 1","city":"","state":"","country":"Kuwait","countryId":"c-1","stateId":"",
            "cityId":"","nationality":"c-1","civilId":"123456789012","civilIdExpiryDate":"2030-01-01","passportNumber":null,
            "passportExpiryDate":null,"drivingLicence":null,"drivingLicenceExpiryDate":null,
            "presentAddress":{"fullAddress":"","country":"","state":"","city":""},"presentAddressCountryId":null,
            "presentAddressStateId":null,"presentAddressCityId":null,"isPresentSameAsPermanent":true,"qualification":null,
            "experience":null,"siteManagementIds":["s-1"],"leavePolicyId":"lp-1","weekOffDays":[5],"siteSupervisorDocument":[]
        """.trimIndent()
        server.takeRequest().run {
            assertCall("POST", "/api/site-supervisor/add")
            assertBody("""{$shared,"password":"Secret#12"}""")
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/site-supervisor/update")
            assertBody("""{$shared,"siteSupervisorId":"sv-1","supervisorNumber":"SV-7","removeDocument":["d-1"]}""")
        }
    }

    @Test
    fun theStepsOfASupervisor_andTheSitePolicies_useTheirPaths() = runBlocking {
        repeat(2) { server.enqueue(ok("{}")) }
        server.enqueue(ok("""[{"_id":"lp-1","policyName":"Standard"},{"policyName":"No id"}]"""))

        supervisors.delete("sv-1")
        supervisors.toggleStatus("sv-1")
        val policies = supervisors.leavePolicies()

        server.takeRequest().run {
            assertEquals("DELETE", method)
            assertEquals("/api/site-supervisor/delete", url.encodedPath)
            assertEquals(mapOf("siteSupervisorId" to "sv-1"), url.parameters())
        }
        server.takeRequest().run {
            assertEquals("PATCH", method)
            assertEquals("/api/site-supervisor/status", url.encodedPath)
            assertEquals(mapOf("siteSupervisorId" to "sv-1"), url.parameters())
        }
        server.takeRequest().run {
            assertEquals("/api/company-leave-policy/company-get-leave-policies", url.encodedPath)
            assertEquals(mapOf("page" to "1", "limit" to "500", "usableFor" to "2", "isPermission" to "true"), url.parameters())
        }
        assertEquals(listOf("lp-1"), policies.map { it.id })
        assertNull(policies.firstOrNull { it.id == null })
    }
}
