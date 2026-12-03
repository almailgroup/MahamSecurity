package solutions.maham.core.repository

import kotlinx.coroutines.runBlocking
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okhttp3.HttpUrl
import okio.Buffer
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.ComplaintAssigneeOption
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.jsonResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.support.CreateSupportTicketBody
import solutions.maham.core.support.SupportAssignmentBody
import solutions.maham.core.support.SupportListArgs
import solutions.maham.core.support.SupportMessageBody

/** The requests of support tickets, against a scripted server. */
class SupportTicketRepositoryTest {

    private val server = MockWebServer()
    private lateinit var tickets: SupportTicketRepository

    @Before
    fun setUp() {
        server.start()
        tickets = DefaultSupportTicketRepository(testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1"))))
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
    fun `the list sends whose tickets and the filter, skips rows without an id, and the export sends the same`() = runBlocking {
        server.enqueue(
            ok(
                """[{"ticketId":"t-1","subject":"Gate","status":"1","reviewStatus":0,"userData":{"name":"Omar","userType":5}},
                    {"subject":"no id"},"odd"]""",
                total = 11,
            ),
        )
        server.enqueue(MockResponse.Builder().code(200).body(Buffer().write(byteArrayOf(4, 2))).build())
        val query = SupportTicketQuery(args = SupportListArgs(adminTickets = true), search = " gate ", status = 1, reviewStatus = 2)

        val page = tickets.tickets(2, 10, query)
        val file = tickets.export(query.copy(args = SupportListArgs(listScope = SupportListArgs.SCOPE_OWN)), ExportFormat.EXCEL)

        server.takeRequest().run {
            assertEquals("/api/support/list-ticket", url.encodedPath)
            assertEquals(
                mapOf("page" to "2", "limit" to "10", "userType" to "3,4", "search" to "gate", "status" to "1", "reviewStatus" to "2"),
                url.parameters(),
            )
        }
        assertEquals(listOf("t-1"), page.items.map { it.ticketId })
        assertEquals(1, page.items.single().status)
        assertEquals("Omar", page.items.single().userData?.name)
        assertEquals(11, page.total)
        server.takeRequest().run {
            assertEquals("/api/support/export-ticket", url.encodedPath)
            assertEquals(
                mapOf("search" to "gate", "status" to "1", "reviewStatus" to "2", "listScope" to "own", "exportType" to ExportFormat.EXCEL.value.toString()),
                url.parameters(),
            )
        }
        assertArrayEquals(byteArrayOf(4, 2), file)
    }

    @Test
    fun `one ticket, its messages and its history are read`() = runBlocking {
        server.enqueue(ok("""{"ticketId":"t-1","assignToUserIds":["u-1"],"canApprove":"true","assignToRoleData":{"_id":"r-1","roleName":"Ops"}}"""))
        server.enqueue(ok("""[{"_id":"m-1","message":"Hello","mediaMessage":["support/a.jpg"],"msgType":2,"userData":{"userType":5}}]""", total = 51))
        server.enqueue(ok("""[{"action":"APPROVED","notes":"ok","actionBy":{"name":"Sara"}},"odd"]"""))

        val ticket = tickets.ticket("t-1")
        val messages = tickets.messages("t-1", 2, 50)
        val history = tickets.history("t-1")

        server.takeRequest().assertCall("GET", "/api/support/ticket-details?id=t-1")
        server.takeRequest().run {
            assertEquals("/api/support/chat-list", url.encodedPath)
            assertEquals(mapOf("ticketId" to "t-1", "page" to "2", "limit" to "50"), url.parameters())
        }
        server.takeRequest().assertCall("GET", "/api/support/escalation-history?ticketId=t-1")
        assertEquals(listOf("u-1"), ticket.assignToUserIds)
        assertEquals(true, ticket.canApprove)
        assertEquals("Ops", ticket.assignToRoleData?.roleName)
        assertEquals(listOf("support/a.jpg"), messages.items.single().mediaMessage)
        assertEquals(51, messages.total)
        assertEquals("Sara", history.single().actionBy?.name)
    }

    @Test
    fun `writing, closing and handing on a ticket use their paths and bodies`() = runBlocking {
        repeat(5) { server.enqueue(ok("{}")) }

        tickets.create(CreateSupportTicketBody("Gate", 2, "The gate is broken", listOf("support/a.jpg"), "r-1"))
        tickets.send(SupportMessageBody("t-1", 2, "See photo", listOf("support/b.jpg")))
        tickets.close("t-1")
        tickets.approve(SupportAssignmentBody("t-1", 4, "Please check", "r-1", listOf("u-1")))
        tickets.assign(SupportAssignmentBody("t-1", 6, ""))

        server.takeRequest().run {
            assertCall("POST", "/api/support/create-ticket")
            assertBody("""{"subject":"Gate","msgType":2,"message":"The gate is broken","mediaMessage":["support/a.jpg"],"assignToRoleId":"r-1"}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/support/send-message")
            assertBody("""{"ticketId":"t-1","msgType":2,"message":"See photo","mediaMessage":["support/b.jpg"]}""")
        }
        server.takeRequest().assertCall("DELETE", "/api/support/close-ticket?ticketId=t-1")
        server.takeRequest().run {
            assertCall("POST", "/api/support/approve-ticket")
            assertBody("""{"ticketId":"t-1","assignType":4,"assignmentNotes":"Please check","assignTo":"r-1","assignToUserIds":["u-1"]}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/support/assign-ticket")
            assertBody("""{"ticketId":"t-1","assignType":6,"assignmentNotes":""}""")
        }
    }

    @Test
    fun `the roles, members and default sites are read for the support module`() = runBlocking {
        server.enqueue(ok("""[{"_id":"r-1","roleName":"Ops","hasSupportPermission":false}]"""))
        server.enqueue(ok("""[{"_id":"u-1","name":"Sara"}]"""))
        server.enqueue(ok("""{"_id":"s-1","name":"North","supervisors":[{"_id":"ss-1","name":"Ali"}]}"""))

        val roles = tickets.roles()
        val members = tickets.members("r-1")
        val sites = tickets.defaultSites("t-1")

        server.takeRequest().assertCall("GET", "/api/common/roles-list?module=support")
        server.takeRequest().assertCall("GET", "/api/common/role-users?roleId=r-1&module=support")
        server.takeRequest().assertCall("GET", "/api/common/guard-default-site?ticketId=t-1")
        assertEquals(false, roles.single().canHandleSupportTickets)
        assertEquals("Sara", members.single().name)
        assertEquals(listOf(ComplaintAssigneeOption("s-1", "North")), sites.sites)
        assertEquals(listOf(ComplaintAssigneeOption("ss-1", "Ali")), sites.supervisors)
    }

    @Test
    fun `a refused message carries the server's words`() {
        server.enqueue(jsonResponse(400, """{"error":"Ticket is closed"}"""))

        val failure = failureOf<ApiException.Http> { tickets.send(SupportMessageBody("t-1", 1, "Hello")) }

        assertEquals("Ticket is closed", failure.serverMessage)
    }
}
