package solutions.maham.feature.visitors

import java.time.LocalDate
import java.time.LocalTime
import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AttendancePunch
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.Permission
import solutions.maham.core.model.RunningSchedule
import solutions.maham.core.model.ScheduleSite
import solutions.maham.core.model.SiteOption
import solutions.maham.core.model.User
import solutions.maham.core.model.Visitor
import solutions.maham.core.model.VisitorFile
import solutions.maham.core.model.VisitorHistory
import solutions.maham.core.model.VisitorScan
import solutions.maham.core.model.VisitorVehicle
import solutions.maham.core.network.ApiConfig
import solutions.maham.core.network.ApiJson
import solutions.maham.core.task.LocalFile
import solutions.maham.core.visitor.VisitorFormMode
import solutions.maham.core.visitor.VisitorPurpose
import solutions.maham.core.visitor.VisitorRecords
import solutions.maham.core.visitor.VisitorRequest
import solutions.maham.core.visitor.VisitorTextError
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.attendance.CameraAccess
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.navigation.VisitorLogRoute
import solutions.maham.testing.FakeCameraPermission
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.FakePlateTextReader
import solutions.maham.testing.ScriptedHomeRepository
import solutions.maham.testing.ScriptedLookupRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.ScriptedVisitorRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val NOW = Instant.parse("2026-12-02T10:00:00Z")

private fun visitorUser(type: AccountType): User = testUser(type).copy(attendanceTimezone = "Asia/Kuwait")

private val checkedIn = listOf(DailyAttendance(id = "a-1", attendances = listOf(AttendancePunch(id = "p-1", checkIn = Instant.parse("2026-12-02T05:00:00Z")))))

@OptIn(ExperimentalCoroutinesApi::class)
class VisitorListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedVisitorRepository()
    private val lookups = ScriptedLookupRepository()
    private val home = ScriptedHomeRepository()
    private val records = VisitorRecords()
    private val messenger = AppMessenger()
    private val files = FakeExportFileStore()

    private suspend fun viewModel(type: AccountType, vararg permissions: Permission, route: VisitorLogRoute = VisitorLogRoute()) =
        VisitorListViewModel(route, server, lookups, home, records, signedInSession(visitorUser(type), *permissions), TestTime(NOW), messenger, files)

    @Test
    fun `a company role needs visitor_list before anything is loaded`() = runTest {
        val blind = viewModel(AccountType.COMPANY_ROLE, Permission.VISITOR_DELETE)
        assertFalse(blind.state.value.rights.canView)
        assertTrue(server.queries.isEmpty())

        viewModel(AccountType.COMPANY_ROLE, Permission.VISITOR_LIST)
        assertEquals(1, server.queries.size)
    }

    @Test
    fun `a guard adds a visitor at the site of the running schedule while checked in`() = runTest {
        home.runningScheduleAnswer = { RunningSchedule(id = "sch-1", site = ScheduleSite(id = "s-1")) }
        home.attendanceAnswer = { checkedIn }
        val viewModel = viewModel(AccountType.GUARD)

        viewModel.add()

        assertEquals(VisitorListEvent.OpenForm(siteId = "s-1"), viewModel.events.first())
        assertFalse(viewModel.state.value.preparingAdd)
    }

    @Test
    fun `without a check-in or a schedule the guard is told why`() = runTest {
        val shown = record(messenger)
        home.runningScheduleAnswer = { RunningSchedule(id = "sch-1", site = ScheduleSite(id = "s-1")) }
        val viewModel = viewModel(AccountType.GUARD)

        viewModel.add()
        home.attendanceAnswer = { checkedIn }
        home.runningScheduleAnswer = { RunningSchedule() }
        viewModel.add()

        assertEquals(
            listOf(
                uiText(R.string.you_must_check_in_first_before_you_can_add_a),
                uiText(R.string.please_schedule_your_assignment_before_adding_a_visitor),
            ),
            shown.map { it.text },
        )
        assertTrue(shown.all { it.kind == MessageKind.ERROR })
    }

    @Test
    fun `the company filters by site and employee, and the export follows the filter`() = runTest {
        val north = SiteOption(id = "s-1", name = "North")
        lookups.sites = listOf(north)
        lookups.employees = listOf(EmployeeOption(id = "e-1", name = "Omar", assignedSiteId = "s-1"))
        val viewModel = viewModel(AccountType.COMPANY)

        viewModel.openFilter()
        val sheet = viewModel.state.value.filterSheet!!
        assertTrue(sheet.showsSite && sheet.showsEmployee)
        viewModel.chooseEmployee(sheet.employees.single())
        assertEquals(north, viewModel.state.value.filterSheet!!.draft.site)
        viewModel.applyFilter()
        viewModel.export(ExportFormat.PDF)

        assertEquals("e-1", server.queries.last().filter.employee?.id)
        assertEquals("s-1", server.queries.last().siteId)
        assertTrue("export(PDF)" in server.calls)
        assertEquals(1, files.saved.size)
    }

    @Test
    fun `a guard's own log filters by days only and has no export`() = runTest {
        val viewModel = viewModel(AccountType.GUARD)
        viewModel.openFilter()
        val sheet = viewModel.state.value.filterSheet!!
        assertFalse(sheet.showsSite || sheet.showsEmployee)
        assertTrue(lookups.calls.isEmpty())
        viewModel.export(ExportFormat.EXCEL)
        assertFalse(server.calls.any { it.startsWith("export") })
    }

    @Test
    fun `a log opened for one site keeps the site`() = runTest {
        viewModel(AccountType.COMPANY, route = VisitorLogRoute(siteId = "s-9"))
        assertEquals("s-9", server.queries.single().siteId)
    }

    @Test
    fun `a deleted visitor leaves the list, and a site supervisor cannot delete`() = runTest {
        server.rows = listOf(Visitor(id = "v-1", name = "Sara"), Visitor(id = "v-2", name = "Ali"))
        val viewModel = viewModel(AccountType.COMPANY)

        viewModel.askToDelete(viewModel.state.value.list.items.first())
        viewModel.confirmDelete()

        assertTrue("delete(v-1)" in server.calls)
        assertEquals(listOf("v-2"), viewModel.state.value.list.items.map { it.id })
        assertNull(viewModel.state.value.deleting)

        val supervisor = viewModel(AccountType.SITE_SUPERVISOR)
        supervisor.askToDelete(Visitor(id = "v-2"))
        assertNull(supervisor.state.value.deleting)
    }

    @Test
    fun `the search goes once the user stops, and a change elsewhere loads the list again`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY)
        viewModel.search.type(" Sara ")
        advanceTimeBy(600)
        runCurrent()
        assertEquals("Sara", server.queries.last().search)

        val loads = server.queries.size
        records.markChanged()
        assertEquals(loads + 1, server.queries.size)
    }

    @Test
    fun `a guard checks a visitor out in one tap, sending the check-out with the stored civil ID and its pages`() = runTest {
        val shown = record(messenger)
        val page = VisitorFile(fileUrl = "document/civil.jpg", fileType = "image/png", fileSize = 1234, name = "civil.png")
        // The row of the log has no pages; the visitor read again has them.
        server.rows = listOf(
            Visitor(id = "v-1", name = "Sara", civilId = "123456789012", vehicleNo = "A", notes = "At gate", purpose = 2, checkIn = Instant.parse("2026-12-02T06:00:00Z")),
        )
        server.history = {
            VisitorHistory(
                visitor = server.rows.single().copy(civilIdImages = listOf(page), vehicles = listOf(VisitorVehicle("AB12", "document/car.jpg", "img-1"))),
                scans = emptyList(),
            )
        }
        val viewModel = viewModel(AccountType.GUARD)
        val loads = server.queries.size

        viewModel.checkOut(viewModel.state.value.list.items.single())

        val body = ApiJson.encodeToJsonElement(VisitorRequest.serializer(), server.updated.single())
        assertEquals(
            Json.parseToJsonElement(
                """{"visitorId":"v-1","checkOut":"2026-12-02T13:00:00.000","civilId":"123456789012",
                   "civilIdImages":[{"fileUrl":"document/civil.jpg","fileType":"image/png","fileSize":1234,"name":"civil.png"}]}""",
            ),
            body,
        )
        assertTrue(body.jsonObject["civilIdImages"]!!.jsonArray.all { it is JsonObject && "fileUrl" in it.jsonObject })
        assertEquals(listOf("history(v-1)", "update"), server.calls.filterNot { it.startsWith("visitors") })
        assertEquals(uiText(R.string.visitor_updated_successfully), shown.single().text)
        assertEquals(loads + 1, server.queries.size)
        assertNull(viewModel.state.value.checkingOut)
    }

    @Test
    fun `a passport-only visitor checks out with the passport and its pages`() = runTest {
        val page = VisitorFile(fileUrl = "document/passport.jpg")
        val inside = Visitor(id = "v-1", name = "Sara", email = "sara@example.com", passportNumber = "A1234567", checkIn = Instant.parse("2026-12-02T06:00:00Z"))
        server.rows = listOf(inside)
        server.history = { VisitorHistory(visitor = inside.copy(passportImages = listOf(page)), scans = emptyList()) }
        val viewModel = viewModel(AccountType.GUARD)

        viewModel.checkOut(inside)

        assertEquals(
            Json.parseToJsonElement(
                """{"visitorId":"v-1","checkOut":"2026-12-02T13:00:00.000","passportNumber":"A1234567",
                   "passportImages":[{"fileUrl":"document/passport.jpg","fileType":"image/jpeg","fileSize":0}]}""",
            ),
            ApiJson.encodeToJsonElement(VisitorRequest.serializer(), server.updated.single()),
        )
    }

    @Test
    fun `without a civil ID or passport the server takes, nothing is sent and the form opens to check out`() = runTest {
        val shown = record(messenger)
        val row = Visitor(id = "v-1", name = "Sara", civilId = "12345", checkIn = Instant.parse("2026-12-02T06:00:00Z"))
        val stored = row.copy(civilIdImages = listOf(VisitorFile(fileUrl = "document/civil.jpg")), notes = "At gate")
        server.rows = listOf(row)
        server.history = { VisitorHistory(visitor = stored, scans = emptyList()) }
        val viewModel = viewModel(AccountType.GUARD)
        val loads = server.queries.size

        viewModel.checkOut(row)

        assertTrue(server.updated.isEmpty())
        assertTrue("update" !in server.calls)
        assertEquals(VisitorListEvent.OpenForm(visitorId = "v-1", checkOutNow = true), viewModel.events.first())
        // The form fills in from the visitor as read again, with its pages.
        assertEquals(stored, records.visitor("v-1"))
        assertEquals(listOf(uiText(R.string.visitor_check_out_needs_identity)), shown.map { it.text })
        assertEquals(MessageKind.INFO, shown.single().kind)
        assertEquals(loads, server.queries.size)
        assertNull(viewModel.state.value.checkingOut)
    }

    @Test
    fun `only a guard checks out, only a visitor still inside, and nothing is sent when the visitor is gone`() = runTest {
        val shown = record(messenger)
        val inside = Visitor(id = "v-1", name = "Sara")
        viewModel(AccountType.COMPANY).checkOut(inside)
        val guard = viewModel(AccountType.GUARD)
        guard.checkOut(inside.copy(checkOut = NOW))
        assertTrue(server.calls.none { it.startsWith("history") })

        guard.checkOut(inside)

        assertTrue(server.updated.isEmpty())
        assertEquals(uiText(R.string.no_data_found), shown.single().text)
        assertEquals(MessageKind.ERROR, shown.single().kind)
    }

    @Test
    fun `opening a visitor hands the row on`() = runTest {
        server.rows = listOf(Visitor(id = "v-1", name = "Sara"))
        val viewModel = viewModel(AccountType.GUARD)

        viewModel.edit(viewModel.state.value.list.items.single())

        assertEquals(VisitorListEvent.OpenForm(visitorId = "v-1"), viewModel.events.first())
        assertEquals("Sara", records.visitor("v-1")?.name)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class VisitorDetailsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedVisitorRepository()
    private val records = VisitorRecords()
    private val config = ApiConfig("https://maham.solutions/api", "key", "iv", "key", "iv")
    private val messenger = AppMessenger()

    private suspend fun details(visitorId: String, type: AccountType) = VisitorDetailsViewModel(
        visitorId, server, records, signedInSession(visitorUser(type)), testMediaUrls, config, TestTime(NOW), messenger,
    )

    @Test
    fun `the row shows at once, the files read again fill it in, and the pass leads to the server's site`() = runTest {
        val page = VisitorFile(fileUrl = "document/civil.jpg")
        records.remember(Visitor(id = "v-1", name = "Sara", civilIdImages = listOf(page), visitorPassId = "VS-1"))
        server.history = {
            VisitorHistory(
                visitor = Visitor(id = "v-1", name = "Sara", visitorPassId = "VS-1", vehicles = listOf(VisitorVehicle("AB12", "document/car.jpg"))),
                scans = listOf(VisitorScan(id = "h-1", location = "Lobby")),
            )
        }

        val viewModel = details("v-1", AccountType.GUARD)

        val state = viewModel.state.value
        assertEquals(listOf(page), state.visitor?.civilIdImages)
        assertEquals("AB12", state.visitor?.vehicles?.single()?.vehicleNo)
        assertEquals(listOf("Lobby"), state.scans.map { it.location })
        assertEquals("https://maham.solutions/en/visitor-pass/VS-1", state.passAddress)
        assertTrue(state.canEdit)
        assertEquals(
            "https://example-bucket.s3.me-south-1.amazonaws.com/document/civil.jpg",
            viewModel.fileUrl("civil.jpg"),
        )
    }

    @Test
    fun `a visitor that cannot be read shows the failure, and only a guard edits`() = runTest {
        server.history = { throw httpFailure(404, "Visitor not found") }
        val viewModel = details("v-9", AccountType.COMPANY)

        assertNull(viewModel.state.value.visitor)
        assertFalse(viewModel.state.value.isLoading)
        assertTrue(viewModel.state.value.error != null)
        assertFalse(viewModel.state.value.canEdit)
        assertFalse(viewModel.state.value.canCheckOut)
    }

    @Test
    fun `Check-out sends the check-out now with the stored civil ID and its pages, and reads it again`() = runTest {
        val shown = record(messenger)
        val inside = Visitor(
            id = "v-1",
            name = "Sara",
            checkIn = Instant.parse("2026-12-02T06:00:00Z"),
            notes = "At gate",
            civilId = "123456789012",
            civilIdImages = listOf(VisitorFile(fileUrl = "document/civil.jpg")),
            vehicles = listOf(VisitorVehicle("AB12", "document/car.jpg", "img-1")),
        )
        var stored = inside
        server.history = { VisitorHistory(visitor = stored, scans = emptyList()) }
        val viewModel = details("v-1", AccountType.GUARD)
        assertTrue(viewModel.state.value.canCheckOut)
        val versions = records.version.value

        stored = inside.copy(checkOut = NOW)
        viewModel.checkOut()

        assertEquals(
            Json.parseToJsonElement(
                """{"visitorId":"v-1","checkOut":"2026-12-02T13:00:00.000","civilId":"123456789012",
                   "civilIdImages":[{"fileUrl":"document/civil.jpg","fileType":"image/jpeg","fileSize":0}]}""",
            ),
            ApiJson.encodeToJsonElement(VisitorRequest.serializer(), server.updated.single()),
        )
        assertEquals(listOf("history(v-1)", "history(v-1)", "update", "history(v-1)"), server.calls)
        assertEquals(uiText(R.string.visitor_updated_successfully), shown.single().text)
        assertTrue(records.version.value > versions)
        assertFalse(viewModel.state.value.canCheckOut)
        assertFalse(viewModel.state.value.isCheckingOut)
    }

    @Test
    fun `a visitor who has left has no Check-out, and a refused check-out says why`() = runTest {
        val shown = record(messenger)
        server.history = { VisitorHistory(visitor = Visitor(id = "v-1", checkOut = NOW), scans = emptyList()) }
        assertFalse(details("v-1", AccountType.GUARD).state.value.canCheckOut)

        // A visitor the check-out can be sent for, with a passport and its page.
        val ali = Visitor(id = "v-2", name = "Ali", passportNumber = "A1234567", passportImages = listOf(VisitorFile(fileUrl = "document/p.jpg")))
        server.history = { VisitorHistory(visitor = ali, scans = emptyList()) }
        server.changeFailure = httpFailure(422, "Check in first")
        val viewModel = details("v-2", AccountType.GUARD)
        viewModel.checkOut()

        assertTrue("update" in server.calls)
        assertEquals(MessageKind.ERROR, shown.single().kind)
        assertTrue(viewModel.state.value.canCheckOut)
    }

    @Test
    fun `without a civil ID or passport the server takes, Check-out sends nothing and opens the form to check out`() = runTest {
        val shown = record(messenger)
        val stored = Visitor(id = "v-1", name = "Sara", checkIn = Instant.parse("2026-12-02T06:00:00Z"), passportNumber = "A1234567")
        server.history = { VisitorHistory(visitor = stored, scans = emptyList()) }
        val viewModel = details("v-1", AccountType.GUARD)
        val versions = records.version.value

        viewModel.checkOut()

        assertTrue(server.updated.isEmpty())
        assertEquals(listOf("history(v-1)", "history(v-1)"), server.calls)
        assertEquals(VisitorDetailsEvent.OpenFormToCheckOut("v-1"), viewModel.events.first())
        assertEquals(stored, records.visitor("v-1"))
        assertEquals(listOf(uiText(R.string.visitor_check_out_needs_identity)), shown.map { it.text })
        assertEquals(MessageKind.INFO, shown.single().kind)
        assertEquals(versions, records.version.value)
        assertFalse(viewModel.state.value.isCheckingOut)
        assertTrue(viewModel.state.value.canCheckOut)
    }

    @Test
    fun `a visitor gone from the server is not checked out`() = runTest {
        val shown = record(messenger)
        var stored: Visitor? = Visitor(id = "v-1", name = "Sara", civilId = "123456789012", civilIdImages = listOf(VisitorFile(fileUrl = "document/civil.jpg")))
        server.history = { VisitorHistory(visitor = stored, scans = emptyList()) }
        val viewModel = details("v-1", AccountType.GUARD)
        assertTrue(viewModel.state.value.canCheckOut)

        stored = null
        viewModel.checkOut()

        assertTrue(server.updated.isEmpty())
        assertTrue("update" !in server.calls)
        assertEquals(uiText(R.string.no_data_found), shown.single().text)
        assertEquals(MessageKind.ERROR, shown.single().kind)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class VisitorFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedVisitorRepository()
    private val uploads = ScriptedUploadRepository().apply { answer = { "document/stored.jpg" } }
    private val records = VisitorRecords()
    private val plates = FakePlateTextReader()
    private val messenger = AppMessenger()
    private val photo = LocalFile(path = "/cache/picked/car.jpg", name = "car.jpg", mimeType = "image/jpeg", size = 12)

    private suspend fun viewModel(route: VisitorFormRoute, type: AccountType = AccountType.GUARD) = VisitorFormViewModel(
        route, server, uploads, records, plates, signedInSession(visitorUser(type)), TestTime(NOW), testMediaUrls, messenger,
    )

    @Test
    fun `only a guard opens the form`() = runTest {
        assertFalse(viewModel(VisitorFormRoute(siteId = "s-1"), AccountType.COMPANY).state.value.canOpen)
    }

    @Test
    fun `a new visitor is enabled once complete, uploads its files and is sent with the site`() = runTest {
        val viewModel = viewModel(VisitorFormRoute(siteId = "s-1"))
        assertFalse(viewModel.state.value.canSave)
        assertFalse(viewModel.state.value.draft.hasMobileOrEmail)

        viewModel.name.type("Sara Ali")
        viewModel.mobile.type("55512345")
        viewModel.openPurposes()
        viewModel.selectPurpose(VisitorPurpose.OTHER)
        assertFalse(viewModel.state.value.canConfirmPurpose(viewModel.reason.text.toString()))
        viewModel.reason.type("Audit")
        viewModel.confirmPurpose()
        viewModel.civilId.type("123456789012")
        assertFalse(viewModel.state.value.canSave)
        viewModel.addFile(VisitorFileTarget.CivilId)
        viewModel.closeFileSource()
        viewModel.onFilesPicked(listOf(photo))
        // The server needs notes on a new visitor, two characters at least.
        assertFalse(viewModel.state.value.canSave)
        viewModel.notes.type("a")
        assertEquals(VisitorTextError.NOTES_TOO_SHORT, viewModel.state.value.draft.notesError)
        assertTrue(viewModel.state.value.draft.notesTouched)
        assertFalse(viewModel.state.value.canSave)
        viewModel.notes.type("At gate")
        assertTrue(viewModel.state.value.canSave)

        viewModel.save()

        val request = server.added.single()
        assertEquals("At gate", request.notes)
        assertEquals("s-1", request.site)
        assertEquals("+965 55512345", request.mobile)
        assertEquals(VisitorPurpose.OTHER.value, request.purpose)
        assertEquals("Audit", request.reason)
        assertEquals(listOf("document/stored.jpg"), request.civilIdImages?.map { it.fileUrl })
        assertEquals(listOf("document"), uploads.uploads.map { it.folder })
        assertEquals(1, records.version.value)
        assertEquals(VisitorFormEvent.Saved, viewModel.events.first())
    }

    @Test
    fun `a tap on Create asks for the name, the purpose and the notes, and sends nothing`() = runTest {
        val viewModel = viewModel(VisitorFormRoute(siteId = "s-1"))
        assertFalse(viewModel.state.value.purposeMissing)

        viewModel.showAllErrors()

        val state = viewModel.state.value
        assertTrue(state.showsAllErrors)
        assertTrue(state.purposeMissing)
        assertEquals(VisitorTextError.REQUIRED, state.draft.nameError)
        assertEquals(VisitorTextError.NOTES_REQUIRED, state.draft.notesError)
        viewModel.save()
        assertTrue(server.added.isEmpty())
    }

    @Test
    fun `Continue in the purpose list before a choice or the reason of Other asks for them`() = runTest {
        val viewModel = viewModel(VisitorFormRoute(siteId = "s-1"))
        viewModel.openPurposes()
        assertFalse(viewModel.state.value.purposeSheet?.showsErrors == true)

        viewModel.showPurposeErrors()
        viewModel.selectPurpose(VisitorPurpose.OTHER)

        // A new choice keeps the messages, so the reason of "Other" says it is needed.
        assertEquals(VisitorPurposeSheet(selected = VisitorPurpose.OTHER, showsErrors = true), viewModel.state.value.purposeSheet)
        viewModel.confirmPurpose()
        assertNull(viewModel.state.value.draft.purpose)
    }

    @Test
    fun `a vehicle photo is read for its number`() = runTest {
        val shown = record(messenger)
        plates.answer = "KA53J2497"
        val viewModel = viewModel(VisitorFormRoute(siteId = "s-1"))
        viewModel.setHasVehicle(true)
        val key = viewModel.state.value.draft.vehicles.single().key

        viewModel.addFile(VisitorFileTarget.Vehicle(key))
        viewModel.onFilesPicked(listOf(photo))

        assertEquals(listOf(photo.path), plates.read)
        assertEquals("KA53J2497", viewModel.state.value.draft.vehicles.single().vehicleNo)
        assertEquals(uiText(R.string.vehicle_number_detected, "KA53J2497"), shown.last().text)

        plates.answer = null
        viewModel.onFilesPicked(listOf(photo))
        assertEquals(listOf(photo.path), plates.read)
        viewModel.addFile(VisitorFileTarget.Vehicle(key))
        viewModel.onFilesPicked(listOf(photo))
        assertEquals(uiText(R.string.vehicle_number_not_detected), shown.last().text)
    }

    @Test
    fun `adding a vehicle waits until every row is complete`() = runTest {
        val viewModel = viewModel(VisitorFormRoute(siteId = "s-1"))
        viewModel.setHasVehicle(true)
        viewModel.addVehicle()
        assertTrue(viewModel.state.value.showVehicleErrors)
        assertEquals(1, viewModel.state.value.draft.vehicles.size)

        val key = viewModel.state.value.draft.vehicles.single().key
        viewModel.changeVehicleNo(key, "AB12")
        viewModel.addFile(VisitorFileTarget.Vehicle(key))
        viewModel.onFilesPicked(listOf(photo))
        viewModel.addVehicle()
        assertFalse(viewModel.state.value.showVehicleErrors)
        assertEquals(2, viewModel.state.value.draft.vehicles.size)
    }

    @Test
    fun `a third page of the civil id is refused`() = runTest {
        val shown = record(messenger)
        val viewModel = viewModel(VisitorFormRoute(siteId = "s-1"))
        viewModel.civilId.type("123456789012")
        viewModel.addFile(VisitorFileTarget.CivilId)
        viewModel.closeFileSource()
        viewModel.onFilesPicked(listOf(photo, photo.copy(path = "/b.jpg", name = "b.jpg"), photo.copy(path = "/c.jpg", name = "c.jpg")))
        assertEquals(2, viewModel.state.value.draft.civilIdFileCount)
        viewModel.addFile(VisitorFileTarget.CivilId)

        assertNull(viewModel.state.value.choosingSourceFor)
        assertEquals(uiText(R.string.max_civil_id_images_limit), shown.last().text)
    }

    @Test
    fun `a visitor being changed is filled in from the row and its files are read again`() = runTest {
        records.remember(
            Visitor(
                id = "v-1",
                name = "Sara",
                mobile = "+965 55512345",
                checkIn = Instant.parse("2026-12-02T06:00:00Z"),
                purpose = 2,
                civilId = "123456789012",
                vehicles = listOf(VisitorVehicle("AB12", null, "img-1")),
            ),
        )
        server.history = {
            VisitorHistory(
                Visitor(
                    id = "v-1",
                    civilIdImages = listOf(VisitorFile(fileUrl = "document/civil.jpg")),
                    vehicles = listOf(VisitorVehicle("AB12", "document/car.jpg", "img-1")),
                ),
                emptyList(),
            )
        }

        val viewModel = viewModel(VisitorFormRoute(visitorId = "v-1"))

        val draft = viewModel.state.value.draft
        assertEquals(VisitorFormMode.EDIT, draft.mode)
        assertEquals("Sara", viewModel.name.text.toString())
        assertEquals("55512345", viewModel.mobile.text.toString())
        assertFalse(draft.nameTouched)
        assertEquals(listOf("document/civil.jpg"), draft.civilIdFiles.map { it.fileUrl })
        assertEquals("document/car.jpg", draft.vehicles.single().storedPhoto?.fileUrl)
        assertTrue(viewModel.state.value.canSave)

        viewModel.save()

        val request = server.updated.single()
        assertEquals("v-1", request.visitorId)
        assertEquals("2026-12-02T09:00:00.000", request.checkIn)
        assertEquals(listOf("document/car.jpg"), request.vehicles?.map { it.vehicleImage?.fileUrl })
        assertTrue(uploads.uploads.isEmpty())
    }

    @Test
    fun `an older record with a one-character vehicle number can be saved, and the number is not sent`() = runTest {
        records.remember(
            Visitor(
                id = "v-1",
                name = "Sara",
                mobile = "+965 55512345",
                checkIn = Instant.parse("2026-12-02T06:00:00Z"),
                purpose = 2,
                civilId = "123456789012",
                civilIdImages = listOf(VisitorFile(fileUrl = "document/civil.jpg")),
                vehicleNo = "A",
            ),
        )
        val viewModel = viewModel(VisitorFormRoute(visitorId = "v-1"))
        assertEquals("A", viewModel.state.value.draft.legacyVehicleNo)
        assertTrue(viewModel.state.value.canSave)

        viewModel.save()

        val body = ApiJson.encodeToJsonElement(VisitorRequest.serializer(), server.updated.single()).jsonObject
        assertEquals("v-1", body["visitorId"]?.jsonPrimitive?.content)
        assertFalse(body.containsKey("vehicleNo"))
        assertEquals(VisitorFormEvent.Saved, viewModel.events.first())
    }

    @Test
    fun `opened to check out, the check-out is now and the form says what is missing until it is complete`() = runTest {
        // A civil ID without its pages: the one-tap check-out could not send it.
        records.remember(
            Visitor(
                id = "v-1",
                name = "Sara",
                mobile = "+965 55512345",
                checkIn = Instant.parse("2026-12-02T06:00:00Z"),
                purpose = 2,
                civilId = "123456789012",
            ),
        )
        val viewModel = viewModel(VisitorFormRoute(visitorId = "v-1", checkOutNow = true))

        val state = viewModel.state.value
        assertEquals(LocalDate.of(2026, 12, 2), state.draft.checkOutDate)
        assertEquals(LocalTime.of(13, 0), state.draft.checkOutTime)
        assertTrue(state.showsAllErrors)
        assertFalse(state.canSave)

        viewModel.addFile(VisitorFileTarget.CivilId)
        viewModel.closeFileSource()
        viewModel.onFilesPicked(listOf(photo))
        assertTrue(viewModel.state.value.canSave)
        viewModel.save()

        val request = server.updated.single()
        assertEquals("v-1", request.visitorId)
        assertEquals("2026-12-02T13:00:00.000", request.checkOut)
        assertEquals(listOf("document/stored.jpg"), request.civilIdImages?.map { it.fileUrl })
        assertEquals(VisitorFormEvent.Saved, viewModel.events.first())
    }

    @Test
    fun `opened to check out a visitor read from the server, the check-out is now too, and a plain change leaves it empty`() = runTest {
        server.history = {
            VisitorHistory(
                Visitor(id = "v-1", name = "Sara", email = "sara@example.com", checkIn = Instant.parse("2026-12-02T06:00:00Z"), purpose = 1, passportNumber = "A12"),
                emptyList(),
            )
        }

        val checkingOut = viewModel(VisitorFormRoute(visitorId = "v-1", checkOutNow = true)).state.value
        assertEquals(LocalDate.of(2026, 12, 2), checkingOut.draft.checkOutDate)
        assertEquals(LocalTime.of(13, 0), checkingOut.draft.checkOutTime)
        // The short passport says why, at once.
        assertEquals(VisitorTextError.PASSPORT_TOO_SHORT, checkingOut.draft.passportError)
        assertTrue(checkingOut.showsAllErrors)

        val changing = viewModel(VisitorFormRoute(visitorId = "v-1")).state.value
        assertNull(changing.draft.checkOutDate)
        assertNull(changing.draft.checkOutTime)
        assertFalse(changing.showsAllErrors)
    }

    @Test
    fun `the check-out needs the check-in day first`() = runTest {
        val shown = record(messenger)
        val viewModel = viewModel(VisitorFormRoute(siteId = "s-1"))
        viewModel.pick(VisitorFormPick.CHECK_OUT_TIME)
        assertNull(viewModel.state.value.picking)
        assertEquals(uiText(R.string.please_first_select_check_out_date), shown.last().text)
    }

    @Test
    fun `a refused save keeps the form`() = runTest {
        server.changeFailure = httpFailure(400, "Schedule not found")
        records.remember(Visitor(id = "v-1", name = "Sara", email = "sara@example.com", checkIn = NOW, purpose = 1, passportNumber = "A1234567",
            passportImages = listOf(VisitorFile(fileUrl = "document/p.jpg"))))
        val viewModel = viewModel(VisitorFormRoute(visitorId = "v-1"))

        viewModel.save()

        assertFalse(viewModel.state.value.isSaving)
        assertEquals(0, records.version.value)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class VisitorScanViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedVisitorRepository()
    private val records = VisitorRecords()
    private val messenger = AppMessenger()

    @Test
    fun `without the camera permission it is asked for, and a refusal shows the settings`() = runTest {
        val camera = FakeCameraPermission(granted = false)
        val viewModel = VisitorScanViewModel(server, records, camera, messenger)
        assertEquals(VisitorScanEvent.RequestCameraPermission, viewModel.events.first())
        viewModel.onCameraPermissionAnswered()
        assertEquals(CameraAccess.DENIED, viewModel.state.value.camera)
        camera.granted = true
        viewModel.onResume()
        assertEquals(CameraAccess.GRANTED, viewModel.state.value.camera)
    }

    @Test
    fun `a wrong code is told once, a pass asks where the visitor is`() = runTest {
        val shown = record(messenger)
        val viewModel = VisitorScanViewModel(server, records, FakeCameraPermission(), messenger)

        viewModel.onCodeScanned("site-key")
        viewModel.onCodeScanned("site-key")
        assertEquals(listOf(uiText(R.string.qr_scan_error)), shown.map { it.text })

        viewModel.onCodeScanned("https://maham.solutions/en/visitor-pass/VS-261202-1A2B3C")
        assertEquals("VS-261202-1A2B3C", viewModel.state.value.code)
        assertFalse(viewModel.state.value.isScanning)
    }

    @Test
    fun `the scan needs a location, then opens the visitor`() = runTest {
        server.scanAnswer = { VisitorHistory(Visitor(id = "v-1"), emptyList()) }
        val viewModel = VisitorScanViewModel(server, records, FakeCameraPermission(), messenger)
        viewModel.onCodeScanned("VS-1")

        viewModel.submit()
        assertTrue(viewModel.state.value.locationMissing)
        assertTrue(server.scans.isEmpty())

        viewModel.location.type(" Lobby ")
        viewModel.submit()

        assertEquals(listOf("VS-1" to "Lobby"), server.scans)
        assertEquals(VisitorScanEvent.Scanned("v-1"), viewModel.events.first())
        assertEquals(1, records.version.value)
        assertEquals("v-1", records.visitor("v-1")?.id)
    }
}
