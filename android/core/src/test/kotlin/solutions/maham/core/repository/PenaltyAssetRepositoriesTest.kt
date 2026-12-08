package solutions.maham.core.repository

import java.io.File
import java.time.LocalDate
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.JsonObject
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okhttp3.HttpUrl
import okio.Buffer
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import solutions.maham.core.asset.AssetAssignBody
import solutions.maham.core.asset.AssetDraft
import solutions.maham.core.asset.AssetFilter
import solutions.maham.core.asset.AssetHandoverBody
import solutions.maham.core.asset.AssetListQuery
import solutions.maham.core.asset.AssetReturnBody
import solutions.maham.core.asset.AssetStatus
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.AssetCategory
import solutions.maham.core.model.SiteOption
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.encryptedResponse
import solutions.maham.core.network.jsonResponse
import solutions.maham.core.network.testClient
import solutions.maham.core.penalty.PenaltyCreateBody
import solutions.maham.core.penalty.PenaltyFilter
import solutions.maham.core.penalty.PenaltyListQuery
import solutions.maham.core.penalty.PenaltyPerson
import solutions.maham.core.penalty.PenaltyReviewBody
import solutions.maham.core.penalty.PenaltyRevokeBody
import solutions.maham.core.penalty.PenaltyStatus
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.task.LocalFile
import solutions.maham.core.task.TaskWorkforce

/** The requests of the penalties, the penalty options, the assets and their categories, against a scripted server. */
class PenaltyAssetRepositoriesTest {

    @get:Rule
    val folder = TemporaryFolder()

    private val server = MockWebServer()
    private lateinit var penalties: PenaltyRepository
    private lateinit var assets: AssetRepository

    @Before
    fun setUp() {
        server.start()
        val client = testClient(server, InMemoryTokenStore(AuthTokens("access-1", "refresh-1")))
        penalties = DefaultPenaltyRepository(client)
        assets = DefaultAssetRepository(client)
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

    // Penalties

    @Test
    fun theList_sendsTheTabSearchAndFilter_andTheExportTheSame() = runBlocking {
        server.enqueue(ok("""[{"_id":"p-1","status":1},{"status":2}]""", total = 21))
        server.enqueue(bytes(7, 1))
        val query = PenaltyListQuery(
            workforce = TaskWorkforce.EMPLOYEES,
            search = " ali ",
            filter = PenaltyFilter(
                status = PenaltyStatus.APPROVED,
                fromDate = LocalDate.of(2026, 11, 1),
                toDate = LocalDate.of(2026, 11, 30),
                site = SiteOption(id = "s-1"),
                siteSupervisor = PenaltyPerson("sv-1", "Sam"),
            ),
        )

        val page = penalties.penalties(2, 10, query)
        val file = penalties.exportPenalties(query, ExportFormat.PDF)

        val filters = mapOf(
            "status" to "2", "search" to "ali", "fromDate" to "2026-11-01", "toDate" to "2026-11-30",
            "siteId" to "s-1", "siteSupervisorId" to "sv-1", "assigneeUserType" to "5",
        )
        server.takeRequest().run {
            assertEquals("/api/penalties", url.encodedPath)
            assertEquals(mapOf("page" to "2", "limit" to "10") + filters, url.parameters())
        }
        assertEquals("a row without an id is left out", listOf("p-1"), page.items.map { it.id })
        assertEquals(21, page.total)
        server.takeRequest().run {
            assertEquals("/api/penalties/export", url.encodedPath)
            assertEquals(mapOf("page" to "1", "limit" to "10", "exportType" to "2") + filters, url.parameters())
        }
        assertArrayEquals(byteArrayOf(7, 1), file)
    }

    @Test
    fun aGuardsListNamesNoTab_andTheBadgeCountsReadTheTotal() = runBlocking {
        server.enqueue(ok("[]"))
        server.enqueue(ok("""[{"_id":"p-1"}]""", total = 4))

        penalties.penalties(1, 10, PenaltyListQuery())
        val count = penalties.pendingCount(TaskWorkforce.SITE_SUPERVISORS)

        assertEquals(mapOf("page" to "1", "limit" to "10"), server.takeRequest().url.parameters())
        server.takeRequest().run {
            assertEquals("/api/penalties", url.encodedPath)
            assertEquals(mapOf("page" to "1", "limit" to "1", "status" to "PENDING", "source" to "standard", "assigneeUserType" to "8"), url.parameters())
        }
        assertEquals(4, count)
    }

    @Test
    fun theDecisionsUseTheirPathsAndBodies() = runBlocking {
        repeat(4) { server.enqueue(ok("{}")) }
        server.enqueue(ok("""{"_id":"p-1","guardId":{"_id":"g-1","name":"Ali"},"status":2}"""))

        penalties.create(PenaltyCreateBody(guardId = "g-1", comments = "Late", penaltyAmount = 5.0, penaltyOptionId = "o-1", date = "2026-12-02", assigneeUserType = 5))
        penalties.review("p-1", PenaltyReviewBody.approve(4.5))
        penalties.review("p-1", PenaltyReviewBody.reject("No"))
        penalties.revoke("p-1", PenaltyRevokeBody("Mistake", "keep_previous"))
        val penalty = penalties.penalty("p-1")

        server.takeRequest().run {
            assertCall("POST", "/api/penalties")
            assertBody("""{"guardId":"g-1","comments":"Late","penaltyAmount":5.0,"penaltyOptionId":"o-1","date":"2026-12-02","assigneeUserType":5}""")
        }
        server.takeRequest().run {
            assertCall("PATCH", "/api/penalties/p-1/review")
            assertBody("""{"status":2,"companyPenaltyAmount":4.5}""")
        }
        server.takeRequest().run {
            assertCall("PATCH", "/api/penalties/p-1/review")
            assertBody("""{"status":3,"rejectReason":"No"}""")
        }
        server.takeRequest().run {
            assertCall("PATCH", "/api/penalties/p-1/revoke")
            assertBody("""{"revokeReason":"Mistake","attendanceAction":"keep_previous"}""")
        }
        server.takeRequest().assertCall("GET", "/api/penalties/p-1")
        assertEquals("Ali", penalty.personName)
    }

    @Test
    fun aRefusal_carriesTheServersWords() {
        server.enqueue(jsonResponse(400, """{"error":"Amount exceeds the salary limit"}"""))

        val failure = failureOf<ApiException.Http> {
            penalties.create(PenaltyCreateBody(guardId = "g-1", comments = "Late", penaltyAmount = 5.0, penaltyOptionId = "o-1"))
        }

        assertEquals("Amount exceeds the salary limit", failure.serverMessage)
    }

    @Test
    fun theOptions_areListedSavedAndSwitched() = runBlocking {
        server.enqueue(ok("""[{"_id":"o-1","title":{"en":"Late"},"amount":15,"isActive":1}]""", total = 1))
        server.enqueue(ok("""[{"_id":"o-2","title":{"en":"Absent"}},{"title":{"en":"no id"}}]"""))
        repeat(3) { server.enqueue(ok("{}")) }

        val page = penalties.options(1, 10, " late ", 1)
        val active = penalties.activeOptions()
        penalties.saveOption(null, mapOf("en" to "Late", "ar" to "تأخير", "hi" to "देर", "ur" to "تاخیر"), 15.0)
        penalties.saveOption("o-1", mapOf("en" to "Late", "ar" to "تأخير", "hi" to "देर", "ur" to "تاخیر"), null)
        penalties.toggleOption("o-1")

        server.takeRequest().run {
            assertEquals("/api/penalty-options", url.encodedPath)
            assertEquals(mapOf("page" to "1", "limit" to "10", "search" to "late", "isActive" to "1"), url.parameters())
        }
        assertEquals(15.0, page.items.single().amount!!, 0.0)
        server.takeRequest().assertCall("GET", "/api/penalty-options/active?isPermission=true")
        assertEquals(listOf("o-2"), active.map { it.id })
        server.takeRequest().run {
            assertCall("POST", "/api/penalty-options")
            assertBody("""{"title":{"en":"Late","ar":"تأخير","hi":"देर","ur":"تاخیر"},"amount":15.0}""")
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/penalty-options")
            assertBody("""{"_id":"o-1","title":{"en":"Late","ar":"تأخير","hi":"देर","ur":"تاخیر"}}""")
        }
        server.takeRequest().assertCall("PATCH", "/api/penalty-options/status?optionId=o-1")
    }

    @Test
    fun thePickers_askForActiveSitesAndPeople_theSupervisorsForANewPenaltyWithPermission() = runBlocking {
        server.enqueue(ok("""[{"_id":"s-1","name":"Tower"},{"name":"no id"}]"""))
        server.enqueue(ok("""[{"_id":"g-1","name":" Ali ","email":"ali@example.com"}]"""))
        server.enqueue(ok("""[{"_id":"sv-1","name":"Sam"}]"""))
        server.enqueue(ok("""[{"_id":"sv-2","name":"Sara"}]"""))

        val sites = penalties.sites()
        val employees = penalties.people(TaskWorkforce.EMPLOYEES, "s-1", forNewPenalty = true)
        val forForm = penalties.people(TaskWorkforce.SITE_SUPERVISORS, "s-1", forNewPenalty = true)
        val forFilter = penalties.people(TaskWorkforce.SITE_SUPERVISORS, null, forNewPenalty = false)

        server.takeRequest().assertCall("GET", "/api/site/site-list?isPermission=true&isActive=1")
        assertEquals(listOf("s-1"), sites.map { it.id })
        server.takeRequest().run {
            assertEquals("/api/gaurd/guard-list", url.encodedPath)
            assertEquals(mapOf("isPermission" to "true", "isActive" to "1", "siteId" to "s-1"), url.parameters())
        }
        assertEquals(listOf(PenaltyPerson("g-1", "Ali", "ali@example.com")), employees)
        server.takeRequest().run {
            assertEquals("/api/site-supervisor/list", url.encodedPath)
            assertEquals(mapOf("isActive" to "1", "siteId" to "s-1", "isPermission" to "true"), url.parameters())
        }
        assertEquals("sv-1", forForm.single().id)
        assertEquals(mapOf("isActive" to "1"), server.takeRequest().url.parameters())
        assertEquals("sv-2", forFilter.single().id)
    }

    @Test
    fun theAddFormPickers_sendTheTrimmedSearch_andLeaveABlankOneOut() = runBlocking {
        server.enqueue(ok("""[{"_id":"s-1","name":"Tower"}]"""))
        server.enqueue(ok("""[{"_id":"g-1","name":"Ali"}]"""))
        server.enqueue(ok("""[{"_id":"sv-1","name":"Sam"}]"""))

        penalties.sites(search = " Tow ")
        penalties.people(TaskWorkforce.EMPLOYEES, "s-1", forNewPenalty = true, search = " Ali ")
        penalties.people(TaskWorkforce.SITE_SUPERVISORS, "s-1", forNewPenalty = true, search = "  ")

        server.takeRequest().assertCall("GET", "/api/site/site-list?isPermission=true&isActive=1&search=Tow")
        server.takeRequest().run {
            assertEquals("/api/gaurd/guard-list", url.encodedPath)
            assertEquals(mapOf("isPermission" to "true", "isActive" to "1", "siteId" to "s-1", "search" to "Ali"), url.parameters())
        }
        assertEquals(mapOf("isActive" to "1", "siteId" to "s-1", "isPermission" to "true"), server.takeRequest().url.parameters())
    }

    // Assets

    @Test
    fun theAssetLists_sendTheFilter_andAGuardReadsTheirOwn() = runBlocking {
        server.enqueue(ok("""[{"_id":"a-1"},{"name":"no id"}]""", total = 3))
        server.enqueue(ok("""[{"_id":"a-2","canReturn":true}]"""))
        server.enqueue(ok("""[{"_id":"a-3"}]"""))

        val page = assets.assets(
            1,
            10,
            AssetListQuery(
                search = " radio ",
                filter = AssetFilter(
                    status = AssetStatus.WITH_SITE,
                    category = AssetCategory(id = "c-1"),
                    condition = solutions.maham.core.asset.AssetCondition.FAIR,
                    site = SiteOption(id = "s-1"),
                ),
            ),
        )
        val mine = assets.myAssets(2, 10, "sn")
        val assignable = assets.assignableAssets(AssetStatus.AVAILABLE)

        server.takeRequest().run {
            assertEquals("/api/assets", url.encodedPath)
            assertEquals(
                mapOf("page" to "1", "limit" to "10", "search" to "radio", "status" to "3", "category" to "c-1", "condition" to "2", "siteId" to "s-1"),
                url.parameters(),
            )
        }
        assertEquals(listOf("a-1"), page.items.map { it.id })
        server.takeRequest().run {
            assertEquals("/api/gaurd/assets", url.encodedPath)
            assertEquals(mapOf("page" to "2", "limit" to "10", "search" to "sn"), url.parameters())
        }
        assertEquals(true, mine.items.single().serverCanReturn)
        server.takeRequest().run {
            assertEquals("/api/assets", url.encodedPath)
            assertEquals(mapOf("page" to "1", "limit" to "200", "status" to "1", "isActive" to "1"), url.parameters())
        }
        assertEquals("a-3", assignable.single().id)
    }

    @Test
    fun anAssetIsSavedWithAClearedDescription_andItsStepsUseTheirPaths() = runBlocking {
        repeat(8) { server.enqueue(ok("{}")) }
        server.enqueue(ok("""[{"_id":"g-2","name":"Sara"},{"name":"no id"}]"""))
        val body: JsonObject = AssetDraft.add().copy(name = "Radio", serialNumber = "SN-1", categoryId = "c-1").body(emptyList())

        assets.save(null, body)
        assets.save("a-1", body)
        assets.setActive("a-1", 2)
        assets.delete("a-1")
        assets.assign(AssetAssignBody(level = 1, toSiteId = "s-1", toUserId = "sv-1", assetIds = listOf("a-1")))
        assets.returnAsset("a-1", AssetReturnBody(returnTo = "site"))
        assets.handOver("a-1", AssetHandoverBody(fromGuardId = "g-1", toGuardId = "g-2", notes = "Shift end"))
        assets.saveCategory("c-1", "Radios")
        val colleagues = assets.handoverColleagues()

        val saved = """{"name":"Radio","serialNumber":"SN-1","category":"c-1","condition":1,"description":null,"photos":[]}"""
        server.takeRequest().run {
            assertCall("POST", "/api/assets")
            assertBody(saved)
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/assets/a-1")
            assertBody(saved)
        }
        server.takeRequest().run {
            assertCall("PATCH", "/api/assets/a-1/status")
            assertBody("""{"isActive":2}""")
        }
        server.takeRequest().assertCall("DELETE", "/api/assets/a-1")
        server.takeRequest().run {
            assertCall("POST", "/api/assets/assignments")
            assertBody("""{"level":1,"toSiteId":"s-1","toUserId":"sv-1","assetIds":["a-1"]}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/assets/a-1/return")
            assertBody("""{"returnTo":"site"}""")
        }
        server.takeRequest().run {
            assertCall("POST", "/api/assets/a-1/reassign-guard")
            assertBody("""{"fromGuardId":"g-1","toGuardId":"g-2","notes":"Shift end"}""")
        }
        server.takeRequest().run {
            assertCall("PUT", "/api/assets/categories")
            assertBody("""{"_id":"c-1","title":"Radios"}""")
        }
        server.takeRequest().assertCall("GET", "/api/assets/handover-guards")
        assertEquals(listOf("g-2"), colleagues.map { it.id })
    }

    @Test
    fun theAssignPickers_labelSupervisorsByNumberAndEmployeesBySite() = runBlocking {
        server.enqueue(ok("""[{"_id":"sv-1","name":"Sam","supervisorNumber":"SS-7"},{"_id":"sv-2","name":"Lee"}]"""))
        server.enqueue(ok("""[{"_id":"g-1","name":"Ali","siteDetails":{"_id":"s-1","name":"Tower"}},{"_id":"g-2","siteDetails":"s-1"}]"""))

        val supervisors = assets.siteSupervisors("s-1")
        val employees = assets.employees(null)

        server.takeRequest().run {
            assertEquals("/api/site-supervisor/list", url.encodedPath)
            assertEquals(mapOf("page" to "1", "limit" to "500", "isActive" to "1", "siteId" to "s-1", "isPermission" to "true"), url.parameters())
        }
        assertEquals(listOf("Sam (SS-7)", "Lee"), supervisors.map { it.label })
        server.takeRequest().run {
            assertEquals("/api/gaurd/guard-list", url.encodedPath)
            assertEquals(mapOf("isPermission" to "true", "isActive" to "1"), url.parameters())
        }
        assertEquals(listOf("Ali (Tower)", "-"), employees.map { it.label })
    }

    @Test
    fun everyActiveCategoryIsRead_pageByPage() = runBlocking {
        val full = (1..200).joinToString(",", "[", "]") { """{"_id":"c-$it","title":"C$it","isActive":1}""" }
        server.enqueue(ok(full))
        server.enqueue(ok("""[{"_id":"c-200"},{"_id":"c-201","title":"Last"}]"""))

        val categories = assets.activeCategories()

        assertEquals(mapOf("page" to "1", "limit" to "200", "isActive" to "1"), server.takeRequest().url.parameters())
        assertEquals(mapOf("page" to "2", "limit" to "200", "isActive" to "1"), server.takeRequest().url.parameters())
        assertEquals("a repeated category is kept once", 201, categories.size)
        assertEquals("c-201", categories.last().id)
    }

    @Test
    fun newImagesArePutInTheirFolders() = runBlocking {
        val uploads = object : UploadRepository {
            val folders = mutableListOf<String>()

            override suspend fun uploadImage(file: File, contentType: String, folder: String): String = error("not used")

            override suspend fun uploadWithThumbnail(file: File, contentType: String, folder: String): StoredFile {
                folders += folder
                return StoredFile("$folder/${file.name}", "$folder/thumbnail/${file.name}")
            }

            override suspend fun delete(keys: List<String>) = error("not used")

            override suspend fun uploadFile(file: File, contentType: String, folder: String): String {
                folders += folder
                return "$folder/${file.name}"
            }
        }
        val picked = LocalFile(folder.newFile("a.jpg").path, "a.jpg", "image/jpeg", 4)

        val penaltyImages = uploads.uploadPenaltyImages(listOf(picked))
        val assetPhotos = uploads.uploadAssetPhotos(listOf(picked))

        assertEquals(listOf("image", "asset"), uploads.folders)
        assertEquals("image/a.jpg", penaltyImages.single().path)
        assertEquals("image/a.jpg", penaltyImages.single().fileUrl)
        assertEquals("asset/a.jpg", assetPhotos.single().fileUrl)
        assertEquals(4L, assetPhotos.single().fileSize)
        // An asset photo carries its thumbnail, which the lists show.
        assertEquals("asset/thumbnail/a.jpg", assetPhotos.single().thumbnail)
    }
}
