package solutions.maham.core.visitor

import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteOption
import solutions.maham.core.model.Visitor
import solutions.maham.core.model.VisitorFile
import solutions.maham.core.model.VisitorFiles
import solutions.maham.core.model.VisitorJson
import solutions.maham.core.session.Access

class VisitorRulesTest {

    private fun rights(type: AccountType, vararg permissions: Permission, oneSite: Boolean = false) =
        VisitorRights.of(Access(type, permissions.map { it.key }.toSet()), opensForOneSite = oneSite)

    // Reading

    @Test
    fun aListRow_readsTheJoinedPagesAndKeepsOnlyRealVehiclePhotos() {
        val visitor = VisitorJson.visitor(
            Json.parseToJsonElement(
                """{"_id":"v-1","name":"Sara","mobile":"+965 55512345","checkIn":"2026-12-02T07:30:00.000Z","purpose":"6","reason":"Audit",
                   "guard":{"_id":"g-1","name":"Omar","email":"omar@example.com"},"site":{"_id":"s-1","name":"North Gate"},
                   "civilIdImages":[{"fileId":"65a1b2c3d4e5f60718293a4b"}],
                   "civilIdImagesData":[{"_id":"65a1b2c3d4e5f60718293a4b","fileUrl":"document/civil-1.jpg","fileSize":2048}],
                   "passportImagesData":[],"passportImages":[{"fileId":{"_id":"d-2","fileUrl":"document/pass-1.png","fileType":"image/png"}}],
                   "vehicles":[{"vehicleNo":"KA53J2497","vehicleImage":"65a1b2c3d4e5f60718293a4c"},{"vehicleNo":"AB12","vehicleImage":{"_id":"d-3","fileUrl":"document/car.jpg"}}],
                   "visitorPassId":"VS-261202-1A2B3C"}""",
            ),
        )!!

        assertEquals("v-1", visitor.id)
        assertEquals(Instant.parse("2026-12-02T07:30:00Z"), visitor.checkIn)
        assertTrue(visitor.isCheckedIn)
        assertEquals(6, visitor.purpose)
        assertEquals("Omar", visitor.guard?.name)
        assertEquals("North Gate", visitor.site?.name)
        assertEquals(listOf(VisitorFile(fileUrl = "document/civil-1.jpg", fileSize = 2048)), visitor.civilIdImages)
        assertEquals(listOf(VisitorFile(fileUrl = "document/pass-1.png", fileType = "image/png")), visitor.passportImages)
        assertNull(visitor.vehicles[0].imagePath)
        assertEquals("65a1b2c3d4e5f60718293a4c", visitor.vehicles[0].imageId)
        assertEquals("document/car.jpg", visitor.vehicles[1].imagePath)
        assertEquals("d-3", visitor.vehicles[1].imageId)
    }

    @Test
    fun theScanAnswer_dropsTheBareGuardAndSiteIds_andReadsTheScansNewestFirst() {
        val history = VisitorJson.history(
            Json.parseToJsonElement(
                """{"scanHistory":{"_id":"h-2"},"visitor":{"_id":"v-1","guard":"g-1","site":"s-1","checkOut":"2026-12-02T10:00:00Z",
                   "documentImage":[{"fileUrl":"document/old.jpg"},"65a1b2c3d4e5f60718293a4b"]},
                   "movementHistory":[{"_id":"h-2","location":"Lobby","createdAt":"2026-12-02T09:00:00Z","scannedBy":{"_id":"g-2","name":"Ali","userType":5}},
                                      {"_id":"h-1","location":"Gate","createdAt":"2026-12-02T08:00:00Z"}]}""",
            ),
        )

        val visitor = history.visitor!!
        assertNull(visitor.guard)
        assertNull(visitor.site)
        assertFalse(visitor.isCheckedIn)
        assertEquals(listOf("document/old.jpg", "65a1b2c3d4e5f60718293a4b"), visitor.legacyDocuments)
        assertEquals(listOf("Lobby", "Gate"), history.scans.map { it.location })
        assertEquals("Ali", history.scans.first().scannedByName)
        assertEquals(Instant.parse("2026-12-02T09:00:00Z"), history.scans.first().scannedAt)
    }

    @Test
    fun aRecordWithoutAnId_isSkipped() {
        assertEquals(emptyList<Visitor>(), VisitorJson.visitors(listOf(Json.parseToJsonElement("""{"name":"Nobody"}"""))))
    }

    @Test
    fun filesKeptWithoutTheirFolder_areLookedUpUnderDocument() {
        assertEquals("document/a.jpg", VisitorFiles.storageKey("/a.jpg"))
        assertEquals("document/a.jpg", VisitorFiles.storageKey("document/a.jpg"))
        assertEquals("https://example.com/a.jpg", VisitorFiles.storageKey("https://example.com/a.jpg"))
        assertTrue(VisitorFiles.isRecordId("65a1b2c3d4e5f60718293a4b"))
        assertFalse(VisitorFiles.isStoredPath("65a1b2c3d4e5f60718293a4b"))
        assertTrue(VisitorFiles.isStoredPath("document/a.jpg"))
    }

    // Rights

    @Test
    fun aGuardAddsScansAndChanges_theOthersReadAndExport() {
        val guard = rights(AccountType.GUARD)
        assertTrue(guard.canView && guard.canAdd && guard.canScan && guard.canEdit && guard.canDelete)
        assertFalse(guard.canExport || guard.showsEmployeeFilter || guard.showsSiteFilter)

        val company = rights(AccountType.COMPANY)
        assertTrue(company.canView && company.canDelete && company.canExport && company.showsSiteFilter && company.showsEmployeeFilter)
        assertFalse(company.canAdd || company.canScan || company.canEdit)

        val supervisor = rights(AccountType.SITE_SUPERVISOR)
        assertTrue(supervisor.canView && supervisor.showsEmployeeFilter)
        assertFalse(supervisor.canDelete || supervisor.showsSiteFilter)
    }

    @Test
    fun aCompanyRole_needsVisitorList_andVisitorDeleteToDelete() {
        assertFalse(rights(AccountType.COMPANY_ROLE, Permission.VISITOR_DELETE).canView)
        val reader = rights(AccountType.COMPANY_ROLE, Permission.VISITOR_LIST)
        assertTrue(reader.canView && reader.canExport)
        assertFalse(reader.canDelete)
        assertTrue(rights(AccountType.COMPANY_ROLE, Permission.VISITOR_LIST, Permission.VISITOR_DELETE).canDelete)
    }

    @Test
    fun aLogOpenedForOneSite_hidesTheSiteFilter_andKeepsTheSiteInTheQuery() {
        assertFalse(rights(AccountType.COMPANY, oneSite = true).showsSiteFilter)
        val query = VisitorListQuery(filter = VisitorFilter(site = SiteOption(id = "s-2")), fixedSiteId = "s-1")
        assertEquals("s-1", query.siteId)
        assertEquals("s-2", VisitorListQuery(filter = VisitorFilter(site = SiteOption(id = "s-2"))).siteId)
    }

    // Filter

    @Test
    fun theEmployeeFollowsTheSite_andTheSiteFollowsTheEmployee() {
        val north = SiteOption(id = "s-1", name = "North")
        val south = SiteOption(id = "s-2", name = "South")
        val omar = EmployeeOption(id = "e-1", name = "Omar", assignedSiteId = "s-1")
        val ali = EmployeeOption(id = "e-2", name = "Ali", assignedSiteId = "s-2")

        val picked = VisitorFilter().withEmployee(ali, sites = listOf(north, south))
        assertEquals(south, picked.site)
        assertEquals(listOf(ali), picked.employeesOf(listOf(omar, ali)))
        assertNull(picked.withSite(north).employee)
        assertEquals(ali, picked.withSite(south).employee)
        assertEquals(south, VisitorFilter(site = south).withEmployee(omar, sites = emptyList()).site)
    }

    @Test
    fun theDaysCannotCross() {
        val filter = VisitorFilter().withFromDate(LocalDate.of(2026, 12, 2)).withToDate(LocalDate.of(2026, 12, 5))
        assertTrue(filter.isApplied)
        assertNull(filter.withFromDate(LocalDate.of(2026, 12, 6)).toDate)
        assertNull(filter.withToDate(LocalDate.of(2026, 12, 1)).fromDate)
    }

    // Pass

    @Test
    fun thePassLeadsToTheSiteOfTheBuildsServer_withThePassCodeOrTheRecordId() {
        val withCode = Visitor(id = "65a1b2c3d4e5f60718293a4b", visitorPassId = "VS-261202-1A2B3C")
        assertEquals("https://maham.solutions/en/visitor-pass/VS-261202-1A2B3C", VisitorPass.address("https://maham.solutions/api", withCode))
        assertEquals(
            "https://maham.elaunchinfotech.in/en/visitor-pass/65a1b2c3d4e5f60718293a4b",
            VisitorPass.address("https://maham.elaunchinfotech.in/api/", withCode.copy(visitorPassId = " ")),
        )
        assertEquals("http://localhost:3000/en/visitor-pass/v", VisitorPass.address("http://localhost:3000/api", Visitor(id = "v")))
    }

    @Test
    fun aScannedCode_isReadFromTheCodeAnAddressOrJson() {
        assertEquals("VS-261202-1A2B3C", VisitorPass.codeIn(" VS-261202-1A2B3C "))
        assertEquals("65a1b2c3d4e5f60718293a4b", VisitorPass.codeIn("65a1b2c3d4e5f60718293a4b"))
        assertEquals("VS-261202-1A2B3C", VisitorPass.codeIn("https://maham.solutions/en/visitor-pass/VS-261202-1A2B3C"))
        assertEquals("VS-1", VisitorPass.codeIn("https://maham.solutions/pass?passCode=VS-1"))
        assertEquals("65a1b2c3d4e5f60718293a4b", VisitorPass.codeIn("https://example.com/a/65a1b2c3d4e5f60718293a4b"))
        assertEquals("VS-9", VisitorPass.codeIn("""{"visitorPass":"VS-9"}"""))
        assertNull(VisitorPass.codeIn("https://example.com/hello"))
        assertNull(VisitorPass.codeIn("site-qr-key 12"))
        assertNull(VisitorPass.codeIn("""{"visitorId":"nope"}"""))
    }

    // Records

    @Test
    fun theRecordsHandRowsOn_andAreClearedWithTheSession() = runBlocking {
        val records = VisitorRecords()
        records.remember(Visitor(id = "v-1", name = "Sara"))
        assertEquals("Sara", records.visitor("v-1")?.name)
        records.markChanged()
        assertEquals(1, records.version.value)
        records.onSessionEnded()
        assertNull(records.visitor("v-1"))
    }
}
