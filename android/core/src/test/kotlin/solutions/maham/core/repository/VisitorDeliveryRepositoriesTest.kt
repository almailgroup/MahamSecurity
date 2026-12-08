package solutions.maham.core.repository

import java.io.File
import java.time.LocalDate
import java.time.ZoneId
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okhttp3.HttpUrl
import okio.Buffer
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import solutions.maham.core.delivery.DeliveryFilter
import solutions.maham.core.delivery.DeliveryListQuery
import solutions.maham.core.delivery.DeliveryStatus
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.DeliveryDocument
import solutions.maham.core.model.DeliveryType
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.SiteOption
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.jsonResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.task.LocalFile
import solutions.maham.core.visitor.VisitorFilter
import solutions.maham.core.visitor.VisitorListQuery
import solutions.maham.core.visitor.VisitorRequest

/** The requests of the visitor log and the deliveries, against a scripted server. */
class VisitorDeliveryRepositoriesTest {

    private val server = MockWebServer()
    private lateinit var visitors: VisitorRepository
    private lateinit var deliveries: DeliveryRepository

    @Before
    fun setUp() {
        server.start()
        val client = testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1")))
        visitors = DefaultVisitorRepository(client)
        deliveries = DefaultDeliveryRepository(client)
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

    // Visitors

    @Test
    fun theLog_sendsThePageSearchAndFilter_andTheExportTheSame() = runBlocking {
        server.enqueue(ok("""[{"_id":"v-1","name":"Sara"},{"name":"no id"}]""", total = 11))
        server.enqueue(bytes(4, 2))
        val query = VisitorListQuery(
            search = " sara ",
            filter = VisitorFilter(
                employee = EmployeeOption(id = "e-1"),
                fromDate = LocalDate.of(2026, 12, 1),
                toDate = LocalDate.of(2026, 12, 2),
            ),
            fixedSiteId = "s-1",
        )

        val page = visitors.visitors(2, 10, query)
        val file = visitors.exportVisitors(query, ExportFormat.EXCEL)

        server.takeRequest().run {
            assertEquals("/api/visitor/get-visitors", url.encodedPath)
            assertEquals(
                mapOf(
                    "page" to "2", "limit" to "10", "search" to "sara", "guardId" to "e-1", "siteId" to "s-1",
                    "fromDate" to "2026-12-01", "toDate" to "2026-12-02",
                ),
                url.parameters(),
            )
        }
        assertEquals(listOf("v-1"), page.items.map { it.id })
        assertEquals(11, page.total)
        server.takeRequest().run {
            assertEquals("/api/visitor/export", url.encodedPath)
            assertEquals(
                mapOf("search" to "sara", "guardId" to "e-1", "siteId" to "s-1", "fromDate" to "2026-12-01", "toDate" to "2026-12-02", "exportType" to "1"),
                url.parameters(),
            )
        }
        assertArrayEquals(byteArrayOf(4, 2), file)
    }

    @Test
    fun addUpdateDeleteScanAndHistory_useTheirPaths() = runBlocking {
        server.enqueue(ok("{}"))
        server.enqueue(ok("""{"visitor":{"_id":"v-1"}}"""))
        server.enqueue(ok("{}"))
        server.enqueue(ok("""{"visitor":{"_id":"v-1","guard":"g-1"},"movementHistory":[{"_id":"h-1","location":"Lobby"}]}"""))
        server.enqueue(ok("""{"visitor":{"_id":"v-1"},"movementHistory":[]}"""))

        visitors.add(VisitorRequest(site = "s-1", name = "Sara", purpose = 1, notes = "", hasVehicle = false))
        visitors.update(VisitorRequest(visitorId = "v-1", name = "Sara", civilId = "", civilIdImages = emptyList()))
        visitors.delete("v-1")
        val scanned = visitors.scan(" VS-1 ", " Lobby ")
        val history = visitors.history("VS-1")

        server.takeRequest().run {
            assertCall("POST", "/api/visitor/add-visitor")
            assertBody("""{"site":"s-1","name":"Sara","purpose":1,"notes":"","hasVehicle":false}""")
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/visitor/update-visitor")
            assertBody("""{"visitorId":"v-1","name":"Sara","civilId":"","civilIdImages":[]}""")
        }
        server.takeRequest().assertCall("DELETE", "/api/visitor/delete-visitor/v-1")
        server.takeRequest().run {
            assertCall("POST", "/api/visitor/scan")
            assertBody("""{"visitorId":"VS-1","location":"Lobby"}""")
        }
        assertEquals("Lobby", scanned.scans.single().location)
        assertEquals("v-1", scanned.visitor?.id)
        server.takeRequest().assertCall("GET", "/api/visitor/scan-history/VS-1")
        assertEquals("v-1", history.visitor?.id)
    }

    @Test
    fun checkOut_readsTheVisitorAgain_thenPutsTheCheckOutWithTheStoredCivilIdAndItsPages() = runBlocking {
        // A short legacy vehicle number, notes and vehicles stay as stored: none of them is sent.
        server.enqueue(
            ok(
                """{"visitor":{"_id":"v-1","name":"Sara","civilId":"123456789012","vehicleNo":"A","notes":"x","purpose":2,
                   "civilIdImages":[{"fileId":{"_id":"65a1b2c3d4e5f60718293a4b","fileUrl":"document/civil.png","fileType":"image/png","fileSize":1234,"name":"civil.png"}}],
                   "vehicles":[{"vehicleNo":"AB12","vehicleImage":"document/car.jpg","_id":"img-1"}]},"movementHistory":[]}""",
            ),
        )
        server.enqueue(ok("{}"))

        val result = visitors.checkOut("v-1", Instant.parse("2026-12-02T09:40:31Z"), ZoneId.of("Asia/Kuwait"))

        assertEquals(VisitorCheckOut.Saved, result)
        server.takeRequest().assertCall("GET", "/api/visitor/scan-history/v-1")
        server.takeRequest().run {
            assertCall("PUT", "/api/visitor/update-visitor")
            // The page goes as the file object the edit form sends, not as the record id, which the server would delete.
            assertBody(
                """{"visitorId":"v-1","checkOut":"2026-12-02T12:40:00.000","civilId":"123456789012",
                   "civilIdImages":[{"fileUrl":"document/civil.png","fileType":"image/png","fileSize":1234,"name":"civil.png"}]}""",
            )
        }
        assertEquals(2, server.requestCount)
    }

    @Test
    fun checkOut_ofAPassportOnlyVisitor_putsThePassportAndItsPages() = runBlocking {
        server.enqueue(
            ok(
                """{"visitor":{"_id":"v-1","name":"Sara","passportNumber":"A1234567",
                   "passportImages":[{"fileId":{"_id":"65a1b2c3d4e5f60718293a4c","fileUrl":"document/passport.jpg","fileType":"image/jpeg","fileSize":99}}]},
                   "movementHistory":[]}""",
            ),
        )
        server.enqueue(ok("{}"))

        assertEquals(VisitorCheckOut.Saved, visitors.checkOut("v-1", Instant.parse("2026-12-02T09:40:31Z"), ZoneId.of("Asia/Kuwait")))

        server.takeRequest().assertCall("GET", "/api/visitor/scan-history/v-1")
        server.takeRequest().run {
            assertCall("PUT", "/api/visitor/update-visitor")
            assertBody(
                """{"visitorId":"v-1","checkOut":"2026-12-02T12:40:00.000","passportNumber":"A1234567",
                   "passportImages":[{"fileUrl":"document/passport.jpg","fileType":"image/jpeg","fileSize":99}]}""",
            )
        }
    }

    @Test
    fun checkOut_ofAnOlderRecord_putsItsSingleDocumentAsTheCivilIdPage() = runBlocking {
        server.enqueue(ok("""{"visitor":{"_id":"v-1","civilId":"123456789012","documentImage":"document/old.jpg"},"movementHistory":[]}"""))
        server.enqueue(ok("{}"))

        assertEquals(VisitorCheckOut.Saved, visitors.checkOut("v-1", Instant.parse("2026-12-02T09:40:31Z"), ZoneId.of("Asia/Kuwait")))

        server.takeRequest()
        server.takeRequest().assertBody(
            """{"visitorId":"v-1","checkOut":"2026-12-02T12:40:00.000","civilId":"123456789012",
               "civilIdImages":[{"fileUrl":"document/old.jpg","fileType":"image/jpeg","fileSize":0}]}""",
        )
    }

    @Test
    fun checkOut_sendsNothing_forAGoneVisitor_orOneWithoutAUsableCivilIdOrPassport() = runBlocking {
        server.enqueue(ok("""{"movementHistory":[]}"""))
        server.enqueue(
            ok("""{"visitor":{"_id":"v-2","name":"Ali","civilId":"12345","civilIdImages":[{"fileId":{"fileUrl":"document/civil.jpg"}}]},"movementHistory":[]}"""),
        )

        val gone = visitors.checkOut("v-1", Instant.parse("2026-12-02T09:40:31Z"), ZoneId.of("Asia/Kuwait"))
        val incomplete = visitors.checkOut("v-2", Instant.parse("2026-12-02T09:40:31Z"), ZoneId.of("Asia/Kuwait"))

        assertEquals(VisitorCheckOut.Gone, gone)
        assertTrue(incomplete is VisitorCheckOut.Incomplete)
        assertEquals("v-2", (incomplete as VisitorCheckOut.Incomplete).visitor.id)
        assertEquals("12345", incomplete.visitor.civilId)
        server.takeRequest().assertCall("GET", "/api/visitor/scan-history/v-1")
        server.takeRequest().assertCall("GET", "/api/visitor/scan-history/v-2")
        assertEquals(2, server.requestCount)
    }

    @Test
    fun aRefusedScan_carriesTheServersWords() {
        server.enqueue(jsonResponse(400, """{"error":"Visitor already checked out"}"""))

        val failure = failureOf<ApiException.Http> { visitors.scan("VS-1", "Gate") }

        assertEquals("Visitor already checked out", failure.serverMessage)
    }

    // Deliveries

    @Test
    fun theList_sendsTheFilter_andTheDetailsAskById() = runBlocking {
        server.enqueue(ok("""[{"_id":"d-1","status":1},{"status":2}]""", total = 1))
        server.enqueue(ok("""{"_id":"d-1","status":2}"""))
        val query = DeliveryListQuery(
            search = "box",
            filter = DeliveryFilter(
                status = DeliveryStatus.EXPECTED,
                type = DeliveryType(id = "t-1"),
                site = SiteOption(id = "s-1"),
                fromDate = LocalDate.of(2026, 12, 1),
            ),
        )

        val page = deliveries.deliveries(1, 10, query)
        val delivery = deliveries.delivery("d-1")

        server.takeRequest().run {
            assertEquals("/api/delivery/list", url.encodedPath)
            assertEquals(
                mapOf("page" to "1", "limit" to "10", "search" to "box", "status" to "2", "deliveryType" to "t-1", "siteManagementId" to "s-1", "fromDate" to "2026-12-01"),
                url.parameters(),
            )
        }
        assertEquals(listOf("d-1"), page.items.map { it.id })
        server.takeRequest().assertCall("GET", "/api/delivery/details?deliveryId=d-1")
        assertEquals(DeliveryStatus.EXPECTED.value, delivery.status)
    }

    @Test
    fun theSteps_postTheBodiesTheFlutterAppPosts() = runBlocking {
        repeat(6) { server.enqueue(ok("""{"_id":"d-1","status":3}""")) }
        val document = DeliveryDocument(name = "a.jpg", type = "image/jpeg", fileUrl = "document/a.jpg", size = 10)

        deliveries.create("t-1", "Box", Instant.parse("2026-12-02T10:30:00Z"), listOf(document))
        deliveries.accept("d-1", "")
        deliveries.markReceived("d-1", "At gate", listOf(document))
        deliveries.approve("d-1", "Room 49")
        deliveries.complete("d-1", " ")
        deliveries.assign("d-1", "g-2", " Over to you ")

        server.takeRequest().run {
            assertCall("POST", "/api/delivery/create")
            assertBody(
                """{"deliveryType":"t-1","comment":"Box","expectedAt":"2026-12-02T10:30:00Z",
                   "documents":[{"name":"a.jpg","description":"","type":"image/jpeg","fileUrl":"document/a.jpg","size":10}]}""",
            )
        }
        server.takeRequest().run {
            assertCall("POST", "/api/delivery/accept")
            assertBody("""{"deliveryId":"d-1","comment":""}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/delivery/received")
            assertBody(
                """{"deliveryId":"d-1","comment":"At gate",
                   "documents":[{"name":"a.jpg","description":"","type":"image/jpeg","fileUrl":"document/a.jpg","size":10}]}""",
            )
        }
        server.takeRequest().run {
            assertCall("POST", "/api/delivery/review")
            assertBody("""{"deliveryId":"d-1","action":"approve","comment":"Room 49"}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/delivery/close")
            assertBody("""{"deliveryId":"d-1"}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/delivery/assign")
            assertBody("""{"deliveryId":"d-1","toGuardId":"g-2","comment":"Over to you"}""")
        }
    }

    @Test
    fun anExpectedParcelWithoutATime_sendsNoTime() = runBlocking {
        server.enqueue(ok("""{"_id":"d-1"}"""))

        deliveries.create("t-1", "Box", null, emptyList())

        server.takeRequest().assertBody("""{"deliveryType":"t-1","comment":"Box","documents":[]}""")
    }

    @Test
    fun theGuardsAndTheTypes() = runBlocking {
        server.enqueue(ok("""[{"_id":"g-2","name":"Ali"},{"name":"no id"}]"""))
        server.enqueue(ok("""[{"_id":"t-1","title":{"en":"Food"},"isActive":1}]""", total = 1))
        server.enqueue(ok("{}"))
        server.enqueue(ok("{}"))
        server.enqueue(ok("{}"))

        val guards = deliveries.assignableGuards("d-1")
        val types = deliveries.types(1, 10, " foo ", isActive = 2)
        deliveries.saveType(null, mapOf("en" to "Food"))
        deliveries.saveType("t-1", mapOf("en" to "Meals"))
        deliveries.toggleType("t-1")

        server.takeRequest().assertCall("GET", "/api/delivery/assignable-guards?deliveryId=d-1")
        assertEquals(listOf("g-2"), guards.map { it.id })
        server.takeRequest().run {
            assertEquals("/api/delivery/types", url.encodedPath)
            assertEquals(mapOf("page" to "1", "limit" to "10", "isActive" to "2", "search" to "foo"), url.parameters())
        }
        assertEquals("Food", types.items.single().titleFor("en"))
        server.takeRequest().run {
            assertCall("POST", "/api/delivery/types")
            assertBody("""{"title":{"en":"Food"}}""")
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/delivery/types")
            assertBody("""{"_id":"t-1","title":{"en":"Meals"}}""")
        }
        server.takeRequest().assertCall("PATCH", "/api/delivery/types/status?typeId=t-1")
    }

    @Test
    fun theActiveTypes_areReadPageByPage() = runBlocking {
        val full = (1..200).joinToString(",", "[", "]") { """{"_id":"t-$it","title":{"en":"T$it"},"isActive":1}""" }
        server.enqueue(ok(full))
        server.enqueue(ok("""[{"_id":"t-201","title":{"en":"Last"},"isActive":1}]"""))

        val types = deliveries.activeTypes()

        assertEquals(201, types.size)
        assertEquals(mapOf("page" to "1", "limit" to "200", "isActive" to "1"), server.takeRequest().url.parameters())
        assertEquals("2", server.takeRequest().url.queryParameter("page"))
    }

    @Test
    fun deliveryFiles_areUploadedUnderDocument_withTheirKeysCleaned() = runBlocking {
        val uploads = object : UploadRepository {
            val seen = mutableListOf<Triple<String, String, String>>()

            override suspend fun uploadImage(file: File, contentType: String, folder: String): String = error("not used")

            override suspend fun uploadWithThumbnail(file: File, contentType: String, folder: String): StoredFile = error("not used")

            override suspend fun delete(keys: List<String>) = error("not used")

            override suspend fun uploadFile(file: File, contentType: String, folder: String): String {
                seen += Triple(file.name, contentType, folder)
                return "/document\\a.pdf"
            }
        }

        val documents = uploads.uploadDeliveryFiles(listOf(LocalFile("/cache/a.pdf", "a.pdf", "application/pdf", 99)))

        assertEquals(listOf(Triple("a.pdf", "application/pdf", "document")), uploads.seen)
        assertEquals(listOf(DeliveryDocument(name = "a.pdf", type = "application/pdf", fileUrl = "document/a.pdf", size = 99)), documents)
    }
}
