package solutions.maham.feature.penalties

import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.location.DevicePlace
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.LocalizedText
import solutions.maham.core.model.Penalty
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteOption
import solutions.maham.core.model.User
import solutions.maham.core.penalty.ApproveAmountError
import solutions.maham.core.penalty.PenaltyPerson
import solutions.maham.core.penalty.PenaltyRecords
import solutions.maham.core.penalty.PenaltyReviewBody
import solutions.maham.core.penalty.PenaltyRevokeBody
import solutions.maham.core.penalty.PenaltyStatus
import solutions.maham.core.penalty.PenaltyTabCounts
import solutions.maham.core.selfie.RevokeAttendanceAction
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.task.LocalFile
import solutions.maham.core.task.RevokeReasonError
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.feature.tasks.LocationPhase
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.FakeDeviceLocator
import solutions.maham.testing.FakeExportFileStore
import solutions.maham.testing.FakePlaceNamer
import solutions.maham.testing.ScriptedDashboardRepository
import solutions.maham.testing.ScriptedPenaltyRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.pendingCountsOf
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val NOW = Instant.parse("2026-12-02T10:00:00Z")

private fun penaltyUser(type: AccountType): User = testUser(type).copy(attendanceTimezone = "Asia/Kuwait")

private val pending = Penalty(id = "p-1", guardName = "Ali", sitePenaltyAmount = 15.0, status = 1)
private val approved = Penalty(id = "p-2", guardName = "Sara", sitePenaltyAmount = 10.0, companyPenaltyAmount = 10.0, status = 2)

@OptIn(ExperimentalCoroutinesApi::class)
class PenaltiesViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedPenaltyRepository()
    private val records = PenaltyRecords()
    private val dashboard = ScriptedDashboardRepository()
    private val files = FakeExportFileStore()
    private val messenger = AppMessenger()

    private suspend fun viewModel(type: AccountType, vararg permissions: Permission): PenaltiesViewModel {
        val session = signedInSession(penaltyUser(type), *permissions)
        return PenaltiesViewModel(server, records, session, pendingCountsOf(session, dashboard), files, TestTime(NOW), testMediaUrls, messenger)
    }

    @Test
    fun `the company counts both tabs on the list and lists the employees first`() = runTest {
        server.counts = mapOf(TaskWorkforce.EMPLOYEES to 3, TaskWorkforce.SITE_SUPERVISORS to 1)
        server.rows = listOf(pending)
        val viewModel = viewModel(AccountType.COMPANY)

        assertEquals(PenaltyTabCounts(3, 1), viewModel.state.value.counts)
        assertEquals(TaskWorkforce.EMPLOYEES, server.queries.last().workforce)
        assertTrue(viewModel.state.value.canAdd)
        assertTrue(viewModel.state.value.canExport)

        viewModel.selectWorkforce(TaskWorkforce.SITE_SUPERVISORS)
        assertEquals(TaskWorkforce.SITE_SUPERVISORS, server.queries.last().workforce)
    }

    @Test
    fun `a site supervisor reads the tab badges from the dashboard and adds on the employees tab only`() = runTest {
        dashboard.answer = { DashboardSummary(pendingPenalties = 4, pendingPenaltiesSiteSupervisors = 2) }
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR)

        assertEquals(PenaltyTabCounts(4, 2), viewModel.state.value.counts)
        assertTrue(server.countCalls.isEmpty())
        viewModel.add()
        assertEquals(PenaltiesEvent.Add(TaskWorkforce.EMPLOYEES), viewModel.events.first())

        viewModel.selectWorkforce(TaskWorkforce.SITE_SUPERVISORS)
        assertFalse(viewModel.state.value.canAdd)
    }

    @Test
    fun `a guard's list names no tab, and the guard neither adds nor exports`() = runTest {
        server.rows = listOf(pending)
        val viewModel = viewModel(AccountType.GUARD)

        assertNull(server.queries.single().workforce)
        assertFalse(viewModel.state.value.canAdd)
        assertFalse(viewModel.state.value.canExport)
        assertFalse(viewModel.state.value.rights.canDecide(pending))
        viewModel.open(pending)
        assertEquals(PenaltiesEvent.OpenDetails("p-1"), viewModel.events.first())
        assertEquals(pending, records.penalty("p-1"))
    }

    @Test
    fun `a company role needs penalty_list to read and penalty_view to open`() = runTest {
        assertFalse(viewModel(AccountType.COMPANY_ROLE).state.value.rights.canView)
        assertTrue(server.queries.isEmpty())

        server.rows = listOf(pending)
        val reader = viewModel(AccountType.COMPANY_ROLE, Permission.PENALTY_LIST)
        reader.open(pending)
        assertNull(records.penalty("p-1"))
        assertFalse(reader.state.value.canAdd)
    }

    @Test
    fun `an approval starts on the raised amount, checks it and shows the penalty as the server has it now`() = runTest {
        val shown = record(messenger)
        server.rows = listOf(pending)
        server.details = mapOf("p-1" to pending.copy(status = 2, companyPenaltyAmount = 12.5))
        val viewModel = viewModel(AccountType.COMPANY)

        viewModel.approve(pending)
        assertEquals("15", viewModel.review.amount.text.toString())
        viewModel.review.amount.type("0")
        viewModel.review.confirm()
        assertEquals(ApproveAmountError.OUT_OF_RANGE, viewModel.review.dialog.value?.amountError)

        viewModel.review.amount.type("12.5")
        viewModel.review.confirm()
        assertEquals("p-1" to PenaltyReviewBody.approve(12.5), server.reviews.single())
        assertNull(viewModel.review.dialog.value)
        assertEquals(2, viewModel.state.value.list.items.single().status)
        assertEquals(uiText(R.string.penalty_approved_successfully), shown.last().text)
    }

    @Test
    fun `a rejected penalty leaves a list filtered to pending ones`() = runTest {
        server.rows = listOf(pending)
        server.details = mapOf("p-1" to pending.copy(status = 3))
        val viewModel = viewModel(AccountType.COMPANY)
        viewModel.openFilter()
        viewModel.chooseStatus(PenaltyStatus.PENDING)
        viewModel.applyFilter()

        viewModel.reject(pending)
        viewModel.review.confirm()
        assertTrue(viewModel.review.dialog.value!!.reasonMissing)
        viewModel.review.reason.type(" Wrong person ")
        viewModel.review.confirm()

        assertEquals("p-1" to PenaltyReviewBody.reject("Wrong person"), server.reviews.single())
        assertTrue(viewModel.state.value.list.items.isEmpty())
    }

    @Test
    fun `revoking a penalty that decides its day asks what the day becomes`() = runTest {
        val dayFinal = approved.copy(isDayFinalAttendanceAction = true, hasPreviousDayFinalAction = true, previousDayFinalActionLabel = "Half Day")
        server.rows = listOf(dayFinal)
        server.details = mapOf("p-2" to dayFinal.copy(status = 4))
        val viewModel = viewModel(AccountType.COMPANY)

        viewModel.revoke(dayFinal)
        val dialog = viewModel.review.dialog.value!!
        assertEquals(RevokeAttendanceAction.entries, dialog.choices?.choices)
        assertNull(dialog.chosen)

        viewModel.review.reason.type("خطأ")
        viewModel.review.confirm()
        assertEquals(RevokeReasonError.NO_LATIN_LETTER, viewModel.review.dialog.value?.revokeReasonError)
        assertTrue(viewModel.review.dialog.value!!.attendanceMissing)

        viewModel.review.choose(RevokeAttendanceAction.KEEP_PREVIOUS)
        viewModel.review.reason.type("Entered by mistake")
        viewModel.review.confirm()
        assertEquals("p-2" to PenaltyRevokeBody("Entered by mistake", "keep_previous"), server.revokes.single())
    }

    @Test
    fun `an ordinary revoke sends no attendance choice`() = runTest {
        server.rows = listOf(approved)
        server.details = mapOf("p-2" to approved.copy(status = 4))
        val viewModel = viewModel(AccountType.COMPANY)

        viewModel.revoke(approved)
        assertNull(viewModel.review.dialog.value?.choices)
        viewModel.review.reason.type("Mistake")
        viewModel.review.confirm()

        assertEquals("p-2" to PenaltyRevokeBody("Mistake"), server.revokes.single())
    }

    @Test
    fun `the site filters go with the employees tab, and another site drops the supervisor`() = runTest {
        server.sites = listOf(SiteOption(id = "s-1", name = "Tower"), SiteOption(id = "s-2", name = "Mall"))
        server.people = listOf(PenaltyPerson("sv-1", "Sam"))
        val viewModel = viewModel(AccountType.COMPANY)

        viewModel.openFilter()
        val sheet = viewModel.state.value.filterSheet!!
        assertTrue(sheet.showsSite && sheet.showsSupervisor)
        viewModel.showFilterPage(PenaltyFilterPage.SITE)
        viewModel.chooseSite(server.sites.first())
        viewModel.showFilterPage(PenaltyFilterPage.SUPERVISOR)
        assertEquals(Triple(TaskWorkforce.SITE_SUPERVISORS, "s-1", false), server.peopleCalls.single())
        viewModel.chooseSupervisor(server.people.single())
        viewModel.chooseFromDate(LocalDate.of(2026, 11, 1))
        viewModel.applyFilter()

        val filter = server.queries.last().filter
        assertEquals("s-1", filter.site?.id)
        assertEquals("sv-1", filter.siteSupervisor?.id)
        assertEquals(LocalDate.of(2026, 11, 1), filter.fromDate)

        viewModel.openFilter()
        viewModel.chooseSite(server.sites.last())
        assertNull(viewModel.state.value.filterSheet?.draft?.siteSupervisor)
        viewModel.dismissFilter()

        viewModel.selectWorkforce(TaskWorkforce.SITE_SUPERVISORS)
        assertNull("the supervisor filter belongs to the employees tab", server.queries.last().filter.siteSupervisor)
        viewModel.openFilter()
        assertFalse(viewModel.state.value.filterSheet!!.showsSupervisor)
    }

    @Test
    fun `the export carries the tab and the filter`() = runTest {
        server.rows = listOf(pending)
        val viewModel = viewModel(AccountType.COMPANY)

        viewModel.export(ExportFormat.EXCEL)

        assertEquals(TaskWorkforce.EMPLOYEES to ExportFormat.EXCEL, server.exports.single().first.workforce to server.exports.single().second)
        assertTrue(files.saved.single().file.name.startsWith("penalties-list-"))
    }

    @Test
    fun `a penalty decided on its details screen replaces its row, and the list is not loaded again`() = runTest {
        server.rows = listOf(pending, approved)
        val viewModel = viewModel(AccountType.COMPANY)
        val loads = server.queries.size

        records.markChanged(pending.copy(status = 2, companyPenaltyAmount = 12.0))

        assertEquals(loads, server.queries.size)
        assertEquals(listOf("p-1", "p-2"), viewModel.state.value.list.items.map { it.id })
        assertEquals(12.0, viewModel.state.value.list.items.first().companyPenaltyAmount!!, 0.0)

        // In a list of pending penalties, a decided one leaves.
        server.rows = listOf(pending)
        viewModel.openFilter()
        viewModel.chooseStatus(PenaltyStatus.PENDING)
        viewModel.applyFilter()
        assertEquals(listOf("p-1"), viewModel.state.value.list.items.map { it.id })
        val filtered = server.queries.size
        records.markChanged(pending.copy(status = 3))
        assertEquals(filtered, server.queries.size)
        assertTrue(viewModel.state.value.list.items.isEmpty())
    }

    @Test
    fun `a penalty added elsewhere loads the list again`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY)
        val before = server.queries.size

        records.markChanged()

        assertEquals(before + 1, server.queries.size)
        assertTrue(viewModel.state.value.rights.canView)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class PenaltyDetailsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedPenaltyRepository()
    private val records = PenaltyRecords()
    private val places = FakePlaceNamer(address = "Salmiya, Kuwait")
    private val messenger = AppMessenger()

    private suspend fun viewModel(type: AccountType, id: String, vararg permissions: Permission): PenaltyDetailsViewModel {
        val session = signedInSession(penaltyUser(type), *permissions)
        return PenaltyDetailsViewModel(id, server, records, session, pendingCountsOf(session), places, testMediaUrls, messenger)
    }

    @Test
    fun `the list's row shows at once, then the server's, with the place named`() = runTest {
        records.remember(pending)
        server.details = mapOf("p-1" to pending.copy(comments = "Late again", latitude = 29.33, longitude = 48.06))
        val viewModel = viewModel(AccountType.COMPANY, "p-1")

        val state = viewModel.state.value
        assertEquals("Late again", state.penalty?.comments)
        assertEquals("Salmiya, Kuwait", state.address)
        assertEquals(29.33, places.asked.single().latitude, 0.0)
        assertTrue(state.rights.canDecide(state.penalty!!))
    }

    @Test
    fun `a decision here hands the decided penalty to the list`() = runTest {
        records.remember(pending)
        server.details = mapOf("p-1" to pending)
        val viewModel = viewModel(AccountType.COMPANY, "p-1")
        server.details = mapOf("p-1" to pending.copy(status = 3))

        viewModel.reject()
        viewModel.review.reason.type("Not on shift")
        viewModel.review.confirm()

        assertEquals(3, viewModel.state.value.penalty?.status)
        assertEquals(1, records.version.value)
        assertEquals(listOf(3), records.changesAfter(0)?.map { it.status })
    }

    @Test
    fun `a site supervisor and a guard only read`() = runTest {
        server.details = mapOf("p-1" to pending)
        val supervisor = viewModel(AccountType.SITE_SUPERVISOR, "p-1")
        supervisor.approve()
        assertNull(supervisor.review.dialog.value)

        val bare = viewModel(AccountType.COMPANY_ROLE, "p-1", Permission.PENALTY_LIST)
        assertFalse(bare.state.value.rights.canOpen)
    }

    @Test
    fun `a penalty that cannot be read says why`() = runTest {
        server.failure = IllegalStateException("offline")
        val viewModel = viewModel(AccountType.COMPANY, "p-9")

        assertTrue(viewModel.state.value.error is IllegalStateException)
        assertNull(viewModel.state.value.penalty)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class PenaltyFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedPenaltyRepository().apply {
        sites = listOf(SiteOption(id = "s-1", name = "Tower"))
        people = listOf(PenaltyPerson("g-1", "Ali"))
        options = listOf(PenaltyOption(id = "o-1", title = LocalizedText(mapOf("en" to "Late")), amount = 15.0))
    }
    private val uploads = ScriptedUploadRepository().apply { answer = { "image/proof.jpg" } }
    private val records = PenaltyRecords()
    private val messenger = AppMessenger()

    private suspend fun viewModel(type: AccountType, workforce: TaskWorkforce, locator: FakeDeviceLocator, vararg permissions: Permission): PenaltyFormViewModel {
        val session = signedInSession(penaltyUser(type), *permissions)
        return PenaltyFormViewModel(workforce, server, uploads, records, pendingCountsOf(session), locator, session, TestTime(NOW), messenger)
    }

    private fun PenaltyFormViewModel.fill() {
        openPicker(PenaltyFormPicker.SITE)
        chooseSite(server.sites.single())
        openPicker(PenaltyFormPicker.PERSON)
        choosePerson(server.people.single())
        openPicker(PenaltyFormPicker.OPTION)
        chooseOption(server.options.single())
        comments.type(" Late for the shift ")
    }

    @Test
    fun `the company is not asked where it is and starts on the tab it came from`() = runTest {
        val locator = FakeDeviceLocator()
        val viewModel = viewModel(AccountType.COMPANY, TaskWorkforce.SITE_SUPERVISORS, locator)

        assertEquals(LocationPhase.NOT_NEEDED, viewModel.state.value.location)
        assertEquals(0, locator.lookups)
        assertEquals(TaskWorkforce.SITE_SUPERVISORS, viewModel.state.value.draft.workforce)

        viewModel.fill()
        assertEquals(Triple(TaskWorkforce.SITE_SUPERVISORS, "s-1", true), server.peopleCalls.single())
        assertEquals("15.00", viewModel.amount.text.toString())
        viewModel.submit()

        val body = server.created.single()
        assertEquals(8, body.assigneeUserType)
        assertNull(body.latitude)
        assertEquals(15.0, body.penaltyAmount, 0.0)
        assertEquals("Late for the shift", body.comments)
        assertEquals("2026-12-02", body.date)
        assertNull(body.attachments)
        assertEquals(1, records.version.value)
    }

    @Test
    fun `the person is picked from a site, and another site picks again`() = runTest {
        val shown = record(messenger)
        val viewModel = viewModel(AccountType.COMPANY, TaskWorkforce.EMPLOYEES, FakeDeviceLocator())

        viewModel.openPicker(PenaltyFormPicker.PERSON)
        assertNull(viewModel.state.value.picker)
        assertEquals(uiText(R.string.please_select_site_first), shown.last().text)

        viewModel.fill()
        viewModel.chooseSite(SiteOption(id = "s-2"))
        assertNull(viewModel.state.value.draft.person)
        viewModel.chooseWorkforce(TaskWorkforce.SITE_SUPERVISORS)
        assertNull(viewModel.state.value.draft.site)
    }

    @Test
    fun `a site supervisor sends where they are, and is stopped without it`() = runTest {
        val shown = record(messenger)
        val locator = FakeDeviceLocator(permission = false, place = DevicePlace(29.37, 47.97, null))
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR, TaskWorkforce.SITE_SUPERVISORS, locator)

        assertEquals(PenaltyFormEvent.AskLocationPermission, viewModel.events.first())
        assertEquals("a site supervisor penalizes employees", TaskWorkforce.EMPLOYEES, viewModel.state.value.draft.workforce)
        viewModel.onLocationPermission(false)
        assertEquals(LocationPhase.DENIED, viewModel.state.value.location)

        viewModel.fill()
        viewModel.onFilesPicked(listOf(LocalFile("/p/proof.jpg", "proof.jpg", "image/jpeg", 100)))
        viewModel.submit()
        assertTrue(server.created.isEmpty())
        assertEquals(MessageKind.ERROR, shown.last().kind)
        assertEquals(uiText(R.string.location_required), shown.last().text)

        locator.permission = true
        viewModel.onLocationPermission(true)
        viewModel.submit()
        val body = server.created.single()
        assertEquals(29.37, body.latitude!!, 0.0)
        assertEquals(5, body.assigneeUserType)
        assertEquals("image", uploads.uploads.single().folder)
        assertEquals("image/proof.jpg", body.attachments?.single()?.path)
    }

    @Test
    fun `a site supervisor with one site has it chosen by itself, shown as fixed`() = runTest {
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR, TaskWorkforce.EMPLOYEES, FakeDeviceLocator())

        assertEquals("s-1", viewModel.state.value.draft.site?.id)
        assertTrue(viewModel.state.value.hasOnlySite)
        viewModel.openPicker(PenaltyFormPicker.PERSON)
        assertEquals("the person list opens at once", Triple(TaskWorkforce.EMPLOYEES, "s-1", true), server.peopleCalls.single())
    }

    @Test
    fun `a site supervisor with two sites picks one, and the company is not asked up front`() = runTest {
        server.sites = listOf(SiteOption(id = "s-1", name = "Tower"), SiteOption(id = "s-2", name = "Mall"))
        val supervisor = viewModel(AccountType.SITE_SUPERVISOR, TaskWorkforce.EMPLOYEES, FakeDeviceLocator())
        assertNull(supervisor.state.value.draft.site)
        assertFalse(supervisor.state.value.hasOnlySite)

        server.sites = listOf(SiteOption(id = "s-1", name = "Tower"))
        server.siteSearches.clear()
        val company = viewModel(AccountType.COMPANY, TaskWorkforce.EMPLOYEES, FakeDeviceLocator())
        assertNull(company.state.value.draft.site)
        assertTrue(server.siteSearches.isEmpty())
    }

    @Test
    fun `the site and person lists search on the server once the typing stops`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY, TaskWorkforce.EMPLOYEES, FakeDeviceLocator())

        viewModel.openPicker(PenaltyFormPicker.SITE)
        assertEquals(listOf<String?>(null), server.siteSearches)
        viewModel.pickerSearch.type(" Tow")
        viewModel.pickerSearch.type(" Tower ")
        advanceTimeBy(400)
        runCurrent()
        assertEquals("nothing is asked while the guard types", listOf<String?>(null), server.siteSearches)
        advanceTimeBy(200)
        runCurrent()
        assertEquals(listOf(null, "Tower"), server.siteSearches)
        assertFalse(viewModel.state.value.pickerSearching)
        viewModel.chooseSite(server.sites.single())

        // The person list opens with an empty search and asks for the chosen site's people.
        viewModel.openPicker(PenaltyFormPicker.PERSON)
        assertEquals("", viewModel.pickerSearch.text.toString())
        viewModel.pickerSearch.type("Ali ")
        advanceTimeBy(600)
        runCurrent()
        assertEquals(listOf(null, "Ali"), server.peopleSearches)
        assertEquals(Triple(TaskWorkforce.EMPLOYEES, "s-1", true), server.peopleCalls.last())

        // Clearing the search lists everyone again; the same text is not asked twice.
        viewModel.pickerSearch.type("")
        advanceTimeBy(600)
        runCurrent()
        assertEquals(listOf(null, "Ali", null), server.peopleSearches)
        viewModel.pickerSearch.type("  ")
        advanceTimeBy(600)
        runCurrent()
        assertEquals(3, server.peopleSearches.size)
    }

    @Test
    fun `missing fields keep the penalty from being sent`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY, TaskWorkforce.EMPLOYEES, FakeDeviceLocator())

        viewModel.submit()

        assertTrue(viewModel.state.value.draft.submitted)
        assertTrue(viewModel.state.value.draft.siteMissing)
        assertTrue(server.created.isEmpty())
    }

    @Test
    fun `a tap on the unfinished form turns on every message and sends nothing, and a filled one is complete`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY, TaskWorkforce.EMPLOYEES, FakeDeviceLocator())
        assertFalse(viewModel.state.value.draft.fieldsComplete)
        assertFalse("the form starts quiet", viewModel.state.value.draft.submitted)

        viewModel.showAllErrors()

        assertTrue(viewModel.state.value.draft.submitted)
        assertTrue(server.created.isEmpty())
        viewModel.fill()
        viewModel.amount.type("15")
        assertTrue(viewModel.state.value.draft.fieldsComplete)
    }

    @Test
    fun `a guard, and a company role without penalty_add, cannot add`() = runTest {
        assertFalse(viewModel(AccountType.GUARD, TaskWorkforce.EMPLOYEES, FakeDeviceLocator()).state.value.canAdd)
        assertFalse(viewModel(AccountType.COMPANY_ROLE, TaskWorkforce.EMPLOYEES, FakeDeviceLocator(), Permission.PENALTY_LIST).state.value.canAdd)
        assertTrue(viewModel(AccountType.COMPANY_ROLE, TaskWorkforce.EMPLOYEES, FakeDeviceLocator(), Permission.PENALTY_ADD).state.value.canAdd)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class PenaltyOptionViewModelsTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedPenaltyRepository()
    private val records = PenaltyRecords()
    private val messenger = AppMessenger()

    private val late = PenaltyOption(id = "o-1", title = LocalizedText(mapOf("en" to "Late", "ar" to "تأخير", "hi" to "देर", "ur" to "تاخیر")), amount = 15.0, isActive = 1)
    private val others = PenaltyOption(id = "o-2", title = LocalizedText(mapOf("en" to "Others")), isActive = 1)

    private suspend fun list(type: AccountType, vararg permissions: Permission) =
        PenaltyOptionsViewModel(server, records, signedInSession(penaltyUser(type), *permissions), messenger)

    private suspend fun form(type: AccountType, optionId: String?, readOnly: Boolean, vararg permissions: Permission) =
        PenaltyOptionFormViewModel(optionId, readOnly, server, records, signedInSession(penaltyUser(type), *permissions), messenger)

    @Test
    fun `a locked option opens read-only and is never switched`() = runTest {
        server.options = listOf(late, others)
        val viewModel = list(AccountType.COMPANY)

        assertTrue(viewModel.state.value.canChange(late))
        assertFalse(viewModel.state.value.canChange(others))
        viewModel.askToToggle(others)
        assertNull(viewModel.state.value.toggling)

        viewModel.edit(others)
        assertEquals(PenaltyOptionsEvent.OpenForm("o-2", readOnly = true), viewModel.events.first())

        viewModel.askToToggle(late)
        viewModel.confirmToggle()
        assertEquals(listOf("o-1"), server.toggledOptions)
        assertEquals(2, viewModel.state.value.list.items.first().isActive)
    }

    @Test
    fun `the status filter narrows the list`() = runTest {
        val viewModel = list(AccountType.COMPANY)
        viewModel.openStatusFilter()
        viewModel.chooseStatus(solutions.maham.core.model.ActiveStatusFilter.INACTIVE)
        viewModel.applyStatusFilter()

        assertEquals(null to 2, server.optionQueries.last())
    }

    @Test
    fun `a company role needs its key to read, add and edit`() = runTest {
        assertFalse(list(AccountType.COMPANY_ROLE).state.value.canView)
        val reader = list(AccountType.COMPANY_ROLE, Permission.PENALTY_OPTION_LIST)
        assertTrue(reader.state.value.canView)
        assertFalse(reader.state.value.canAdd || reader.state.value.canUpdate)

        records.remember(late)
        assertFalse(form(AccountType.COMPANY_ROLE, "o-1", false, Permission.PENALTY_OPTION_LIST).state.value.allowed)
        assertTrue(form(AccountType.COMPANY_ROLE, "o-1", true, Permission.PENALTY_OPTION_LIST).state.value.allowed)
        assertFalse(form(AccountType.COMPANY_ROLE, null, false, Permission.PENALTY_OPTION_LIST).state.value.allowed)
    }

    @Test
    fun `a new option needs every language, and opens the first one that is missing`() = runTest {
        val viewModel = form(AccountType.COMPANY, null, false)
        assertEquals(PenaltyOptionFormMode.ADD, viewModel.state.value.mode)
        viewModel.titles.getValue(AppLanguage.ENGLISH).type("Sleeping on duty")
        viewModel.titles.getValue(AppLanguage.ARABIC).type("النوم أثناء العمل")

        viewModel.save()
        assertEquals(AppLanguage.HINDI, viewModel.state.value.language)
        assertEquals(setOf(AppLanguage.HINDI, AppLanguage.URDU), viewModel.state.value.invalidLanguages)
        assertTrue(server.savedOptions.isEmpty())

        viewModel.titles.getValue(AppLanguage.HINDI).type("ड्यूटी पर सोना")
        viewModel.titles.getValue(AppLanguage.URDU).type("ڈیوٹی پر سونا")
        viewModel.amount.type("0")
        viewModel.save()
        assertTrue(viewModel.state.value.amountInvalid)

        viewModel.amount.type("25")
        viewModel.save()
        val (id, title, amount) = server.savedOptions.single()
        assertNull(id)
        assertEquals("Sleeping on duty", title["en"])
        assertEquals(25.0, amount!!, 0.0)
        assertEquals(1, records.version.value)
    }

    @Test
    fun `a tap on an unfinished option opens the first language that is missing and sends nothing`() = runTest {
        val viewModel = form(AccountType.COMPANY, null, false)
        assertFalse(viewModel.state.value.isComplete)
        viewModel.titles.getValue(AppLanguage.ENGLISH).type("Sleeping on duty")
        viewModel.titles.getValue(AppLanguage.ARABIC).type("النوم أثناء العمل")

        viewModel.showAllErrors()

        assertEquals(AppLanguage.HINDI, viewModel.state.value.language)
        assertEquals(setOf(AppLanguage.HINDI, AppLanguage.URDU), viewModel.state.value.invalidLanguages)
        assertTrue(server.savedOptions.isEmpty())
        viewModel.titles.getValue(AppLanguage.HINDI).type("ड्यूटी पर सोना")
        viewModel.titles.getValue(AppLanguage.URDU).type("ڈیوٹی پر سونا")
        assertTrue("the amount may stay empty", viewModel.state.value.isComplete)
        viewModel.amount.type("0")
        assertFalse(viewModel.state.value.isComplete)
    }

    @Test
    fun `an option is edited from what the list showed`() = runTest {
        records.remember(late)
        val viewModel = form(AccountType.COMPANY, "o-1", false)

        assertEquals(PenaltyOptionFormMode.EDIT, viewModel.state.value.mode)
        assertEquals("تأخير", viewModel.titles.getValue(AppLanguage.ARABIC).text.toString())
        assertEquals("15", viewModel.amount.text.toString())
        viewModel.amount.type("")
        viewModel.save()

        assertEquals(Triple("o-1", mapOf("en" to "Late", "ar" to "تأخير", "hi" to "देर", "ur" to "تاخیر"), null), server.savedOptions.single())
    }

    @Test
    fun `a locked option is only read, and a forgotten one cannot be edited`() = runTest {
        records.remember(others)
        val locked = form(AccountType.COMPANY, "o-2", false)
        assertEquals(PenaltyOptionFormMode.VIEW, locked.state.value.mode)
        locked.save()
        assertTrue(server.savedOptions.isEmpty())

        assertTrue(form(AccountType.COMPANY, "o-9", false).state.value.missing)
    }
}
