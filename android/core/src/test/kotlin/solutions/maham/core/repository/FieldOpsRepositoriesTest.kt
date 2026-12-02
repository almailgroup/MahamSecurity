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
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.SiteOption
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.jsonResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.peer.PeerAssignBody
import solutions.maham.core.peer.PeerReassignBody
import solutions.maham.core.peer.PeerSubmitBody
import solutions.maham.core.peer.PeerVerificationFilter
import solutions.maham.core.peer.PeerVerificationQuery
import solutions.maham.core.peer.PeerVerificationStatus
import solutions.maham.core.selfie.RevokeAttendanceAction
import solutions.maham.core.selfie.SelfieListType
import solutions.maham.core.selfie.SelfieReminderFilter
import solutions.maham.core.selfie.SelfieReminderQuery
import solutions.maham.core.selfie.SelfieReviewAction
import solutions.maham.core.selfie.SelfieReviewBody
import solutions.maham.core.selfie.SelfieSendBody
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.sos.SosAlertBody
import solutions.maham.core.sos.SosHistoryFilter

/** The requests of the SOS, peer verification and selfie request screens, against a scripted server. */
class FieldOpsRepositoriesTest {

    private val server = MockWebServer()
    private lateinit var sos: SosRepository
    private lateinit var peers: PeerVerificationRepository
    private lateinit var selfies: SelfieReminderRepository

    @Before
    fun setUp() {
        server.start()
        val client = testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1")))
        sos = DefaultSosRepository(client)
        peers = DefaultPeerVerificationRepository(client)
        selfies = DefaultSelfieReminderRepository(client)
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

    // SOS

    @Test
    fun anAlert_isPostedWithTheLatitudeFirst() = runBlocking {
        server.enqueue(ok("{}"))

        sos.sendAlert(SosAlertBody(address = "Gate 2, Kuwait", country = "Kuwait", coordinates = listOf(29.37, 47.98)))

        server.takeRequest().run {
            assertCall("POST", "/api/sos/send-alert")
            assertBody("""{"address":"Gate 2, Kuwait","country":"Kuwait","coordinates":[29.37,47.98]}""")
        }
    }

    @Test
    fun theHistory_sendsThePageAndTheDays_andReadsTheAlerts() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"sos-1","message":"Fire","alertTime":"2026-12-02T08:00:00.000Z",
                     "address":{"fullAddress":"Gate 2"},"location":{"type":"Point","coordinates":[29.37,47.98]},
                     "sender":{"_id":"g-1","name":"Omar","userType":5,"guardTypeTitle":"Patrol"},
                     "responses":[{"_id":"r-1","message":"On our way","user":{"_id":"c-1","name":"Acme","userType":3}}]}]""",
                total = 11,
            ),
        )

        val page = sos.history(2, 10, SosHistoryFilter(LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 2)))

        val request = server.takeRequest()
        assertEquals("/api/sos/history", request.url.encodedPath)
        assertEquals(mapOf("page" to "2", "limit" to "10", "startDate" to "2026-12-01", "endDate" to "2026-12-02"), request.url.parameters())
        assertEquals(11, page.total)
        val alert = page.items.single()
        assertEquals(Instant.parse("2026-12-02T08:00:00Z"), alert.raisedAt)
        assertEquals(29.37, alert.latitude!!, 0.0)
        assertEquals("Patrol", alert.sender?.guardTypeTitle)
        assertEquals("Acme", alert.responses.single().user?.name)
    }

    @Test
    fun theExport_theDetailsAndAReply() = runBlocking {
        server.enqueue(bytes(1, 2))
        server.enqueue(ok("""{"_id":"sos-1","responses":[]}"""))
        server.enqueue(ok("{}"))

        val file = sos.exportHistory(SosHistoryFilter(toDate = LocalDate.of(2026, 12, 2)), ExportFormat.PDF)
        val alert = sos.alert(" sos-1 ")
        sos.reply("sos-1", "  On our way ")

        server.takeRequest().run {
            assertEquals("/api/sos/export", url.encodedPath)
            assertEquals(mapOf("endDate" to "2026-12-02", "exportType" to "2"), url.parameters())
        }
        assertArrayEquals(byteArrayOf(1, 2), file)
        server.takeRequest().assertCall("GET", "/api/sos/details/sos-1")
        assertEquals("sos-1", alert.id)
        server.takeRequest().run {
            assertCall("POST", "/api/sos/response")
            assertBody("""{"sosId":"sos-1","message":"On our way"}""")
        }
    }

    @Test
    fun aRefusedReply_carriesTheServersWords() {
        server.enqueue(jsonResponse(403, """{"error":"You cannot reply to your own alert"}"""))

        val failure = failureOf<ApiException.Http> { sos.reply("sos-1", "On our way") }

        assertEquals("You cannot reply to your own alert", failure.serverMessage)
    }

    // Peer verification

    @Test
    fun theReviewersList_sendsTheSearchAndTheFilter_andDropsRowsWithoutAnId() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"pv-1","status":2,"failureReason":2,"guard":{"_id":"g-1","name":"Omar"},
                     "assignedColleagues":[{"_id":"c-1","name":"Bilal"},{}],"assignedBy":{"_id":"u-1","name":"Aisha","userType":8},
                     "deadlineAt":"2026-12-02T10:30:00.000Z"},{"status":0}]""",
                total = 2,
            ),
        )
        val filter = PeerVerificationFilter(
            status = PeerVerificationStatus.PENDING,
            site = SiteOption(id = "s-1"),
            fromDate = LocalDate.of(2026, 11, 1),
            toDate = LocalDate.of(2026, 12, 2),
        )

        val page = peers.verifications(1, 10, PeerVerificationQuery("Omar", filter))

        assertEquals(
            mapOf(
                "page" to "1", "limit" to "10", "search" to "Omar", "siteId" to "s-1", "status" to "0",
                "fromDate" to "2026-11-01", "toDate" to "2026-12-02",
            ),
            server.takeRequest().url.parameters(),
        )
        val row = page.items.single()
        assertEquals("pv-1", row.id)
        assertEquals(8, row.assignedBy?.userType)
        assertEquals("Bilal", row.colleagueNames)
    }

    @Test
    fun theFormsLookUps() = runBlocking {
        server.enqueue(ok("""[{"_id":"s-1","name":"North"}]"""))
        server.enqueue(ok("""[{"_id":"s-1","name":"North"},{}]"""))
        server.enqueue(ok("""[{"_id":"g-1","name":"Omar"}]"""))
        server.enqueue(ok("""{"siteId":"s-1","colleagues":[{"_id":"c-1","name":"Bilal"},{}]}"""))

        peers.filterSites()
        val sites = peers.sites()
        peers.checkedInGuards("s-1")
        val colleagues = peers.colleagues("g-1", peerVerificationId = "pv-1", siteId = null)

        server.takeRequest().run {
            assertEquals("/api/site/site-list", url.encodedPath)
            assertEquals(mapOf("isPermission" to "true", "isActive" to "1"), url.parameters())
        }
        server.takeRequest().assertCall("GET", "/api/peer-verifications/sites")
        assertEquals(listOf("s-1"), sites.map { it.id })
        server.takeRequest().assertCall("GET", "/api/peer-verifications/checked-in-guards?siteId=s-1")
        server.takeRequest().assertCall("GET", "/api/peer-verifications/colleagues?guardId=g-1&peerVerificationId=pv-1")
        assertEquals("s-1", colleagues.siteId)
        assertEquals(listOf("c-1"), colleagues.colleagues.map { it.id })
    }

    @Test
    fun assignReassignCloseAndSubmit_postTheirBodies() = runBlocking {
        repeat(5) { server.enqueue(ok("{}")) }

        peers.assign(PeerAssignBody("s-1", "g-1", listOf("c-1", "c-2"), 30))
        peers.reassign("pv-1", PeerReassignBody(listOf("c-3"), 45))
        peers.close("pv-1", "  ")
        peers.close("pv-1", " Guard was found ")
        peers.submit(PeerSubmitBody("pv-1", photo = "peer-verification/pv-1/1.jpg", coordinates = listOf(47.98, 29.37)))

        server.takeRequest().run {
            assertCall("POST", "/api/peer-verifications")
            assertBody("""{"siteId":"s-1","guardId":"g-1","colleagueIds":["c-1","c-2"],"deadlineMinutes":30}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/peer-verifications/pv-1/reassign")
            assertBody("""{"colleagueIds":["c-3"],"deadlineMinutes":45}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/peer-verifications/pv-1/close")
            // An empty object goes as it is, not encrypted.
            assertEquals("{}", requireNotNull(body).utf8())
        }
        server.takeRequest().assertBody("""{"reviewNote":"Guard was found"}""")
        server.takeRequest().run {
            assertCall("POST", "/api/peer-verifications/submit")
            assertBody("""{"peerVerificationId":"pv-1","photo":"peer-verification/pv-1/1.jpg","coordinates":[47.98,29.37]}""")
        }
    }

    @Test
    fun aGuardsChecks() = runBlocking {
        server.enqueue(ok("""[{"_id":"pv-1","status":0,"site":{"_id":"s-1","name":"North"}}]"""))

        val assigned = peers.assigned()

        server.takeRequest().assertCall("GET", "/api/peer-verifications/assigned")
        assertEquals("North", assigned.single().site?.name)
    }

    // Selfie requests

    @Test
    fun theSelfieRequests_sendTheTabTheSearchAndBothPairsOfDates() = runBlocking {
        server.enqueue(
            ok(
                """[{"_id":"r-1","status":4,"siteStatus":2,"companyStatus":1,"sentAt":"2026-12-02T08:00:00.000Z",
                     "guard":{"_id":"g-1","name":"Omar"},"site":{"_id":"s-1","name":"North"},
                     "shift":{"shiftName":"Night","startTime":"21:00","endTime":"06:00"},
                     "requestedByUser":{"name":"Aisha","userType":3},"penalty":{"companyPenaltyAmount":5},
                     "siteReviewedBy":{"_id":"u-8"},"isDayFinalAttendanceAction":true,"hasPreviousDayFinalAction":false}]""",
                total = 1,
            ),
        )
        val query = SelfieReminderQuery(
            listType = SelfieListType.RESOLVED,
            search = " Omar ",
            filter = SelfieReminderFilter(site = SiteOption(id = "s-1"), fromDate = LocalDate.of(2026, 12, 1), toDate = LocalDate.of(2026, 12, 2)),
        )

        val page = selfies.reminders(1, 10, query)

        val request = server.takeRequest()
        assertEquals("/api/selfie-reminders/missed", request.url.encodedPath)
        assertEquals(
            mapOf(
                "page" to "1", "limit" to "10", "search" to "omar", "siteId" to "s-1",
                "startDate" to "2026-12-01", "endDate" to "2026-12-02", "fromDate" to "2026-12-01", "toDate" to "2026-12-02",
                "listType" to "resolved",
            ),
            request.url.parameters(),
        )
        val row = page.items.single()
        assertEquals("u-8", row.siteReviewedBy)
        assertEquals("Night", row.shift?.shiftName)
        assertEquals(5.0, row.penalty?.companyPenaltyAmount!!, 0.0)
        assertEquals(true, row.isDayFinalAttendanceAction)
    }

    @Test
    fun theSelfieExport_isNarrowedAsTheTab() = runBlocking {
        server.enqueue(bytes(9))

        selfies.exportReminders(SelfieReminderQuery(), ExportFormat.EXCEL)

        val request = server.takeRequest()
        assertEquals("/api/selfie-reminders/missed/export", request.url.encodedPath)
        assertEquals(mapOf("exportType" to "1", "listType" to "missed"), request.url.parameters())
    }

    @Test
    fun theActions_readTheHistoryAndTheDecisionsOfTheShift_byTheirNumber() = runBlocking {
        server.enqueue(
            ok(
                """{"history":[{"_id":"h-1","eventType":2,"newReviewAction":3,"newPenaltyAmount":5,"performedByName":"Aisha"}],
                    "shiftContext":{"warningMessageKey":"attendance.Shift_action_warning_multiple",
                      "displayableExistingActions":[{"requestNumber":2,"type":3},{"requestNumber":1,"type":1,"status":2}]}}""",
            ),
        )

        val actions = selfies.actions("r-1")

        server.takeRequest().assertCall("GET", "/api/selfie-reminders/r-1/action-history")
        assertEquals(listOf(1, 2), actions.existingActions.map { it.requestNumber })
        assertEquals("attendance.Shift_action_warning_multiple", actions.warningMessageKey)
        assertEquals(3, actions.history.single().newReviewAction)
    }

    @Test
    fun reviewRevokeAndSend_postTheirBodies() = runBlocking {
        repeat(4) { server.enqueue(ok("{}")) }

        selfies.review("r-1", SelfieReviewBody.approve("Was on patrol"))
        selfies.review("r-1", SelfieReviewBody.reject("Not on site", SelfieReviewAction.PENALTY, "o-1", 7.5))
        selfies.revoke("r-1", " Wrong guard ", RevokeAttendanceAction.KEEP_PREVIOUS)
        selfies.send(SelfieSendBody(targetType = 4, siteIds = listOf("s-1", "s-2")))

        server.takeRequest().run {
            assertCall("POST", "/api/selfie-reminders/r-1/review")
            assertBody("""{"decision":1,"reviewNotes":"Was on patrol"}""")
        }
        server.takeRequest().assertBody("""{"decision":2,"reviewAction":3,"reviewNotes":"Not on site","penaltyOptionId":"o-1","penaltyAmount":7.5}""")
        server.takeRequest().run {
            assertCall("POST", "/api/selfie-reminders/r-1/revoke")
            assertBody("""{"revokeReason":"Wrong guard","attendanceAction":"keep_previous"}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/selfie-reminders/send")
            assertBody("""{"targetType":4,"siteIds":["s-1","s-2"]}""")
        }
    }

    @Test
    fun theCheckedInGuards_withoutTheOnesThatHaveNoId() = runBlocking {
        server.enqueue(ok("""[{"_id":"g-1","name":"Omar"},{"name":"Nobody"}]"""))

        val guards = selfies.checkedInGuards()

        server.takeRequest().assertCall("GET", "/api/selfie-reminders/checked-in-guards")
        assertEquals(listOf("g-1"), guards.map { it.id })
        assertNull(guards.single().name?.takeIf { it.isBlank() })
    }
}
