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
import org.junit.Before
import org.junit.Test
import solutions.maham.core.complaint.ComplaintAssignmentBody
import solutions.maham.core.complaint.ComplaintBody
import solutions.maham.core.complaint.ComplaintListQuery
import solutions.maham.core.complaint.ComplaintReplyBody
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.incident.IncidentAssignmentBody
import solutions.maham.core.incident.IncidentListQuery
import solutions.maham.core.incident.IncidentReportBody
import solutions.maham.core.incident.IncidentResponseBody
import solutions.maham.core.incident.occurredAt
import solutions.maham.core.model.ComplaintAssigneeOption
import solutions.maham.core.model.ComplaintStatus
import solutions.maham.core.model.FileBody
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.jsonResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore

/** The requests of complaints and incident reports, against a scripted server. */
class ComplaintIncidentRepositoriesTest {

    private val server = MockWebServer()
    private lateinit var complaints: ComplaintRepository
    private lateinit var incidents: IncidentReportRepository

    @Before
    fun setUp() {
        server.start()
        val client = testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1")))
        complaints = DefaultComplaintRepository(client)
        incidents = DefaultIncidentReportRepository(client)
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun ok(data: String, total: Int? = null) = encryptedResponse(
        """{"message":"ok","data":$data${if (total == null) "" else ""","meta":{"total":$total}"""}}""",
    )

    private fun bytes(vararg values: Byte) = MockResponse.Builder().code(200).body(Buffer().write(values)).build()

    private fun HttpUrl.parameters(): Map<String, String?> = queryParameterNames.associateWith(::queryParameter)

    private val file = FileBody.uploaded("document/a.pdf", "a.pdf", 3, "document")

    // Complaints

    @Test
    fun `the complaint list sends its query, skips unreadable rows, and the export sends the same`() = runBlocking {
        server.enqueue(ok("""[{"_id":"c-1","subject":"Leak","status":0},{"subject":"no id"},"odd"]""", total = 12))
        server.enqueue(bytes(1, 2))
        val query = ComplaintListQuery(
            search = "leak",
            status = ComplaintStatus.RESOLVED,
            siteId = "s-1",
            complainType = 2,
            creatorUserType = 6,
            fromDate = LocalDate.of(2026, 12, 1),
            toDate = LocalDate.of(2026, 12, 2),
        )

        val page = complaints.complaints(1, 10, query)
        val file = complaints.exportComplaints(query.copy(listScope = "own"), ExportFormat.PDF)

        server.takeRequest().run {
            assertEquals("/api/complain/get-complain", url.encodedPath)
            assertEquals(
                mapOf(
                    "page" to "1", "limit" to "10", "search" to "leak", "status" to "2", "siteId" to "s-1",
                    "complainType" to "2", "creatorUserType" to "6", "fromDate" to "2026-12-01", "toDate" to "2026-12-02",
                ),
                url.parameters(),
            )
        }
        assertEquals(listOf("c-1"), page.items.map { it.id })
        assertEquals(12, page.total)
        server.takeRequest().run {
            assertEquals("/api/complain/export-complain", url.encodedPath)
            assertEquals("own", url.queryParameter("listScope"))
            assertEquals("2", url.queryParameter("exportType"))
            assertEquals(null, url.queryParameter("page"))
        }
        assertArrayEquals(byteArrayOf(1, 2), file)
    }

    @Test
    fun `complaint changes use their paths and bodies`() = runBlocking {
        repeat(6) { server.enqueue(ok("{}")) }
        server.enqueue(ok("""{"_id":"c-1","history":[{"action":"APPROVED"}]}"""))

        complaints.add(ComplaintBody(subject = "Leak", description = "Water leak", complainDocument = listOf(file), assignToRoleId = "r-1", priority = 2))
        complaints.update(ComplaintBody("c-1", "Leak", "Water leak", emptyList(), listOf("d-1"), "r-1", 3))
        complaints.delete("c-1")
        complaints.reply(ComplaintReplyBody("c-1", 1, "On it", emptyList(), emptyList()))
        complaints.approve(ComplaintAssignmentBody("c-1", 4, "r-1", "soon", listOf("u-1")))
        complaints.reassign(ComplaintAssignmentBody("c-1", 6))
        val details = complaints.complaint("c-1")

        server.takeRequest().run {
            assertCall("POST", "/api/complain/add-complain")
            assertBody(
                """{"subject":"Leak","description":"Water leak","assignToRoleId":"r-1","priority":2,
                   "complainDocument":[{"path":"document/a.pdf","fileUrl":"document/a.pdf","name":"a.pdf","size":3,"type":"document"}]}""",
            )
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/complain/update-complain")
            assertBody(
                """{"complainId":"c-1","subject":"Leak","description":"Water leak","complainDocument":[],
                   "removecomplainDocument":["d-1"],"assignToRoleId":"r-1","priority":3}""",
            )
        }
        server.takeRequest().assertCall("DELETE", "/api/complain/delete-complain?complainId=c-1")
        server.takeRequest().run {
            assertCall("PUT", "/api/complain/update-complain-status")
            assertBody("""{"complainId":"c-1","status":1,"reply":"On it","replyDocument":[],"removereplyDocument":[]}""")
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/complain/approve-complain")
            assertBody("""{"complainId":"c-1","assignType":4,"assignTo":"r-1","assignmentNotes":"soon","assignToUserIds":["u-1"]}""")
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/complain/reassign-complain")
            assertBody("""{"complainId":"c-1","assignType":6}""")
        }
        server.takeRequest().assertCall("GET", "/api/complain/get-complain-one-details?complainId=c-1")
        assertEquals("APPROVED", details.history.single().action)
    }

    @Test
    fun `the complaint roles, members and default sites are read for the complain module`() = runBlocking {
        server.enqueue(ok("""[{"_id":"r-1","roleName":"Ops","hasComplainPermission":false}]"""))
        server.enqueue(ok("""[{"_id":"u-1","name":"Sara","email":"sara@example.com"}]"""))
        server.enqueue(ok("""{"_id":"s-1","name":"North","supervisors":[{"_id":"ss-1","name":"Ali"},{"name":"no id"}]}"""))
        server.enqueue(ok("""{"_id":"s-1","name":"North","sites":[{"_id":"s-2","name":"South"}]}"""))

        val roles = complaints.roles()
        val members = complaints.members("r-1")
        val employeeSite = complaints.defaultSites("c-1")
        val supervisorSites = complaints.defaultSites("c-2")

        server.takeRequest().assertCall("GET", "/api/common/roles-list?module=complain")
        server.takeRequest().assertCall("GET", "/api/common/role-users?roleId=r-1&module=complain")
        server.takeRequest().assertCall("GET", "/api/common/guard-default-site?complainId=c-1")
        server.takeRequest()
        assertEquals(false, roles.single().canHandleComplaints)
        assertEquals("Sara", members.single().name)
        assertEquals(listOf(ComplaintAssigneeOption("s-1", "North")), employeeSite.sites)
        assertEquals(listOf(ComplaintAssigneeOption("ss-1", "Ali")), employeeSite.supervisors)
        assertEquals(listOf(ComplaintAssigneeOption("s-2", "South")), supervisorSites.sites)
    }

    @Test
    fun `a refused complaint carries the server's words`() {
        server.enqueue(jsonResponse(400, """{"error":"Complaint cannot be deleted"}"""))
        val failure = failureOf<ApiException.Http> { complaints.delete("c-1") }
        assertEquals("Complaint cannot be deleted", failure.serverMessage)
    }

    // Incident reports

    @Test
    fun `the report list sends its query and the export sends the same`() = runBlocking {
        server.enqueue(ok("""[{"_id":"i-1","subject":"Fire","incidentTypeId":"t-1"},{"subject":"no id"}]""", total = 1))
        server.enqueue(bytes(9))
        val query = IncidentListQuery(
            reportType = 5,
            search = "fire",
            status = "close",
            guardId = "g-1",
            fromDate = LocalDate.of(2026, 11, 1),
        )

        val page = incidents.reports(2, 10, query)
        val file = incidents.exportReports(query, ExportFormat.EXCEL)

        server.takeRequest().run {
            assertEquals("/api/incident-report/list-incident-reports", url.encodedPath)
            assertEquals(
                mapOf(
                    "page" to "2", "limit" to "10", "reportType" to "5", "search" to "fire", "status" to "close",
                    "guardId" to "g-1", "fromDate" to "2026-11-01",
                ),
                url.parameters(),
            )
        }
        assertEquals(listOf("i-1"), page.items.map { it.id })
        server.takeRequest().run {
            assertEquals("/api/incident-report/export-incident-reports", url.encodedPath)
            assertEquals(
                mapOf("reportType" to "5", "search" to "fire", "status" to "close", "guardId" to "g-1", "fromDate" to "2026-11-01", "exportType" to "1"),
                url.parameters(),
            )
        }
        assertArrayEquals(byteArrayOf(9), file)
    }

    @Test
    fun `the list and the details read the moment of a report, and fall back to when it was written`() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"i-1","subject":"Fire","incidentDate":"2026-12-01T06:30:00.000Z","createdAt":"2026-12-02T09:00:00.000Z"},
                   {"_id":"i-2","subject":"Smoke","incidentDate":null,"createdAt":"2026-12-02T09:05:00.000Z"}]""",
                total = 2,
            ),
        )
        server.enqueue(ok("""{"_id":"i-1","subject":"Fire","incidentDate":"2026-12-01T06:30:00.000Z","createdAt":"2026-12-02T09:00:00.000Z"}"""))
        server.enqueue(ok("""{"_id":"i-2","subject":"Smoke","createdAt":"2026-12-02T09:05:00.000Z"}"""))

        val rows = incidents.reports(1, 10, IncidentListQuery(reportType = 5)).items
        val details = incidents.report("i-1")
        val older = incidents.report("i-2")

        assertEquals(listOf(Instant.parse("2026-12-01T06:30:00Z"), null), rows.map { it.incidentDate })
        assertEquals(listOf(Instant.parse("2026-12-01T06:30:00Z"), Instant.parse("2026-12-02T09:05:00Z")), rows.map { it.occurredAt })
        assertEquals(Instant.parse("2026-12-01T06:30:00Z"), details.occurredAt)
        assertNull(older.incidentDate)
        assertEquals(Instant.parse("2026-12-02T09:05:00Z"), older.occurredAt)
    }

    @Test
    fun `report changes, answers and assignment use their paths and bodies`() = runBlocking {
        repeat(6) { server.enqueue(ok("{}")) }
        server.enqueue(ok("""{"_id":"i-1","subject":"Fire"}"""))
        server.enqueue(ok("""[{"action":"ASSIGNED","assignedBy":{"user":"u-0","name":"Owner"},"assignedTo":[{"user":"u-1","name":"Sara"}]}]"""))

        incidents.add(
            IncidentReportBody(
                subject = "Fire",
                description = "Smoke in the lobby",
                incidentTypeId = "t-1",
                incidentDate = "2026-12-02T10:00:00.000Z",
                document = listOf(file),
                siteId = "s-1",
            ),
        )
        incidents.update(
            IncidentReportBody(
                incidentReportId = "i-1",
                subject = "Fire",
                description = "Smoke in the lobby",
                incidentTypeId = "t-1",
                incidentDate = "2026-12-02T10:00:00.000Z",
                document = emptyList(),
                removeDocument = listOf("d-1"),
            ),
        )
        incidents.delete("i-1")
        incidents.respond(IncidentResponseBody("i-1", "close", "Done"), asSite = false)
        incidents.respond(IncidentResponseBody("i-1", "underInvestigation", "Looking", listOf(file)), asSite = true)
        incidents.assign(IncidentAssignmentBody(incidentReportId = "i-1", assignType = 6, assignToSiteManagementId = "s-1"))
        val report = incidents.report("i-1")
        val history = incidents.assignmentHistory("i-1")

        server.takeRequest().run {
            assertCall("POST", "/api/incident-report/add-incident-report")
            assertBody(
                """{"subject":"Fire","description":"Smoke in the lobby","incidentTypeId":"t-1","incidentDate":"2026-12-02T10:00:00.000Z",
                   "document":[{"path":"document/a.pdf","fileUrl":"document/a.pdf","name":"a.pdf","size":3,"type":"document"}],
                   "siteId":"s-1","siteResponse":{},"companyResponse":{}}""",
            )
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/incident-report/update-incident-report")
            assertBody(
                """{"incidentReportId":"i-1","subject":"Fire","description":"Smoke in the lobby","incidentTypeId":"t-1",
                   "incidentDate":"2026-12-02T10:00:00.000Z","document":[],"removeDocument":["d-1"],"siteResponse":{},"companyResponse":{}}""",
            )
        }
        server.takeRequest().assertCall("DELETE", "/api/incident-report/delete-incident-report?incidentReportId=i-1")
        server.takeRequest().run {
            assertCall("POST", "/api/incident-report/add-company-incident-response")
            assertBody("""{"incidentReportId":"i-1","action":"close","response":"Done"}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/incident-report/add-site-incident-response")
            assertBody(
                """{"incidentReportId":"i-1","action":"underInvestigation","response":"Looking",
                   "document":[{"path":"document/a.pdf","fileUrl":"document/a.pdf","name":"a.pdf","size":3,"type":"document"}]}""",
            )
        }
        server.takeRequest().run {
            assertCall("POST", "/api/incident-report/assign-incident-report")
            assertBody("""{"incidentReportId":"i-1","assignType":6,"assignToSiteManagementId":"s-1"}""")
        }
        server.takeRequest().assertCall("GET", "/api/incident-report/get-incident-report-details?incidentReportId=i-1")
        server.takeRequest().assertCall("GET", "/api/incident-report/incident-assignment-history?incidentReportId=i-1")
        assertEquals("Fire", report.subject)
        assertEquals("Owner", history.single().assignedBy?.name)
        assertEquals(listOf("Sara"), history.single().assignedTo.map { it.name })
    }

    @Test
    fun `incident types, active sites, roles and members are read for the incident module`() = runBlocking {
        server.enqueue(ok("""[{"_id":"t-1","title":{"en":"Fire"}},{"title":"no id"}]"""))
        server.enqueue(ok("""[{"_id":"s-1","name":"North"}]"""))
        server.enqueue(ok("""[{"_id":"r-1","roleName":"Ops","hasIncidentReportPermission":false}]"""))
        server.enqueue(ok("""[{"_id":"u-1","name":"Sara"}]"""))

        val types = incidents.incidentTypes()
        val sites = incidents.activeSites()
        val roles = incidents.roles()
        val members = incidents.members("r-1")

        server.takeRequest().assertCall("GET", "/api/incident-types/active")
        server.takeRequest().assertCall("GET", "/api/site/site-list?isPermission=true&isActive=1")
        server.takeRequest().assertCall("GET", "/api/common/roles-list?module=incident-reports")
        server.takeRequest().assertCall("GET", "/api/common/role-users?roleId=r-1&module=incident-reports")
        assertEquals(listOf("Fire"), types.map { it.name("en") })
        assertEquals("North", sites.single().name)
        assertEquals(false, roles.single().canHandleIncidents)
        assertEquals("Sara", members.single().name)
    }
}
