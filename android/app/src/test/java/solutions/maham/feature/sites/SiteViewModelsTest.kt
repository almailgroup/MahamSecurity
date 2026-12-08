package solutions.maham.feature.sites

import androidx.compose.runtime.snapshots.Snapshot
import java.io.IOException
import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.employee.EmployeeChanges
import solutions.maham.core.employee.EmployeeChoice
import solutions.maham.core.employee.EmployeeFieldError
import solutions.maham.core.employee.PlaceOption
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.location.FoundPlace
import solutions.maham.core.location.PlaceAddress
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.core.model.Address
import solutions.maham.core.model.GeoPoint
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.profile.Nationality
import solutions.maham.core.site.RegeneratedSiteQr
import solutions.maham.core.site.Site
import solutions.maham.core.site.SiteAction
import solutions.maham.core.site.SiteFormField
import solutions.maham.core.site.SiteLocationRules
import solutions.maham.core.site.SiteModule
import solutions.maham.core.site.SitePlace
import solutions.maham.core.site.SiteQuery
import solutions.maham.designsystem.component.SEARCH_DELAY
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.feature.employees.PasswordGate
import solutions.maham.feature.employees.PasswordTarget
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.navigation.SiteEmployeeListRoute
import solutions.maham.navigation.SiteShiftingListRoute
import solutions.maham.navigation.TaskListRoute
import solutions.maham.testing.FakeDeviceLocator
import solutions.maham.testing.FakePictureFileStore
import solutions.maham.testing.FakePlaceFinder
import solutions.maham.testing.FakePlaceNamer
import solutions.maham.testing.ScriptedAccountRepository
import solutions.maham.testing.ScriptedEmployeeRepository
import solutions.maham.testing.ScriptedProfileRepository
import solutions.maham.testing.ScriptedSiteRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

private val company: User = testUser(AccountType.COMPANY).copy(attendanceTimezone = "Asia/Kuwait")
private val role: User = company.copy(accountType = AccountType.COMPANY_ROLE)

private val gate = Site(
    id = "s-1",
    name = "North Gate",
    email = "gate@example.com",
    mobile = "+965 55512345",
    isActive = 1,
    address = Address(fullAddress = "Block 1", displayAddress = "Gate 3, Salmiya", country = "Kuwait"),
    location = GeoPoint("Point", listOf(48.08, 29.33)),
    allowedRadius = 0.5,
    countryId = "c-1",
    qrKey = "s-1.secret",
    qrGeneratedAt = Instant.parse("2026-12-01T13:05:00Z"),
)
private val harbour = Site(id = "s-2", name = "Harbour", isActive = 2)

@OptIn(ExperimentalCoroutinesApi::class)
class SiteListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedSiteRepository().apply {
        rows = { query -> listOf(gate, harbour).filter { query.isActive == null || it.isActive == query.isActive } }
    }
    private val accounts = ScriptedAccountRepository()
    private val changes = EmployeeChanges()
    private val messenger = AppMessenger()

    private suspend fun viewModel(user: User = company, vararg permissions: Permission) =
        SiteListViewModel(server, accounts, changes, signedInSession(user, *permissions), messenger)

    @Test
    fun `the company lists, searches and filters the sites, with every action`() = runTest {
        val viewModel = viewModel()

        val state = viewModel.state.value
        assertEquals(listOf(gate, harbour), state.list.items)
        assertTrue(state.canView && state.canAdd && state.canViewDetails)
        assertEquals(SiteAction.entries, state.actions)

        viewModel.search.type(" NORTH ")
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
        assertEquals(SiteQuery(search = "north"), server.queries.last())

        viewModel.openStatusFilter()
        viewModel.chooseStatus(ActiveStatusFilter.INACTIVE)
        viewModel.applyStatusFilter()
        assertEquals(SiteQuery(search = "north", isActive = 2), server.queries.last())
        assertTrue(viewModel.state.value.isFilterApplied)
        assertEquals(listOf(harbour), viewModel.state.value.list.items)

        viewModel.clearStatusFilter()
        assertEquals(SiteQuery(search = "north"), server.queries.last())
    }

    @Test
    fun `the status is kept for the session, and Clear takes out the status and the search and loads the list once`() = runTest {
        val session = signedInSession(company)
        val first = SiteListViewModel(server, accounts, changes, session, messenger)
        first.openStatusFilter()
        first.chooseStatus(ActiveStatusFilter.INACTIVE)
        first.applyStatusFilter()

        val reopened = SiteListViewModel(server, accounts, changes, session, messenger)
        assertEquals(ActiveStatusFilter.INACTIVE, reopened.state.value.status)
        assertEquals(SiteQuery(isActive = 2), server.queries.last())
        assertEquals("another session starts on every site", ActiveStatusFilter.ALL, viewModel().state.value.status)

        reopened.search.type("nobody")
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
        val asked = server.queries.size
        reopened.clearFilterAndSearch()
        Snapshot.sendApplyNotifications()
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()

        assertEquals(asked + 1, server.queries.size)
        assertEquals(SiteQuery(), server.queries.last())
        assertEquals("", reopened.search.text.toString())
        assertFalse(reopened.state.value.isFilterApplied)
        assertEquals(ActiveStatusFilter.ALL, SiteListViewModel(server, accounts, changes, session, messenger).state.value.status)
    }

    @Test
    fun `a role sees what its keys allow, and nothing is read without the list`() = runTest {
        val lister = viewModel(role, Permission.SITE_LIST)
        assertTrue(lister.state.value.canView)
        assertFalse(lister.state.value.canAdd || lister.state.value.canViewDetails)
        assertTrue(lister.state.value.actions.isEmpty())
        lister.open(gate)
        lister.add()

        val updater = viewModel(role, Permission.SITE_LIST, Permission.SITE_VIEW, Permission.SITE_UPDATE)
        assertEquals(listOf(SiteAction.TOGGLE_STATUS, SiteAction.EDIT), updater.state.value.actions)
        updater.open(gate)
        assertEquals(SiteListEvent.OpenDetails("s-1", "North Gate"), updater.events.first())
        updater.act(gate, SiteAction.DELETE)
        assertNull("a button the role lacks does nothing", updater.state.value.question)

        server.calls.clear()
        val outsider = viewModel(role, Permission.SITE_VIEW)
        assertFalse(outsider.state.value.canView)
        assertTrue(server.calls.isEmpty())
    }

    @Test
    fun `switching and deleting ask first, then change the row`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.act(gate, SiteAction.TOGGLE_STATUS)
        assertEquals(SiteQuestion(SiteAction.TOGGLE_STATUS, gate), viewModel.state.value.question)
        viewModel.dismissQuestion()
        assertNull(viewModel.state.value.question)
        assertFalse("toggleStatus(s-1)" in server.calls)

        viewModel.act(gate, SiteAction.TOGGLE_STATUS)
        viewModel.confirmQuestion()
        assertTrue("toggleStatus(s-1)" in server.calls)
        assertEquals(2, viewModel.state.value.list.items.first().isActive)
        assertNull(viewModel.state.value.question)

        viewModel.act(harbour, SiteAction.DELETE)
        viewModel.confirmQuestion()
        assertEquals(listOf("s-1"), viewModel.state.value.list.items.map { it.id })
        assertEquals(listOf(AppMessage(uiText(R.string.site_deleted_successfully), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `a refusal keeps the row as it was`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)
        server.changeFailure = httpFailure(400, "Site has active employees")

        viewModel.act(gate, SiteAction.DELETE)
        viewModel.confirmQuestion()

        assertEquals(listOf(gate, harbour), viewModel.state.value.list.items)
        assertEquals(MessageKind.ERROR, shown.single().kind)
        assertNull(viewModel.state.value.busySiteId)
    }

    @Test
    fun `editing opens the form, and a site saved elsewhere reads the list again`() = runTest {
        val viewModel = viewModel()

        viewModel.add()
        assertEquals(SiteListEvent.OpenForm(null), viewModel.events.first())
        viewModel.act(gate, SiteAction.EDIT)
        assertEquals(SiteListEvent.OpenForm("s-1"), viewModel.events.first())

        val reads = server.calls.count { it == "sites(1)" }
        changes.markChanged()
        assertEquals(reads + 1, server.calls.count { it == "sites(1)" })
    }

    @Test
    fun `a site's new password needs two-factor on, then a code`() = runTest {
        val withoutTwoFactor = viewModel()
        withoutTwoFactor.act(gate, SiteAction.CHANGE_PASSWORD)
        assertEquals(PasswordGate(PasswordTarget("s-1", "North Gate"), needsTwoFactor = true), withoutTwoFactor.state.value.password.gate)
        withoutTwoFactor.openTwoFactorSetup()
        assertEquals(SiteListEvent.OpenTwoFactorSetup, withoutTwoFactor.events.first())

        accounts.verifyAnswer = {}
        val viewModel = viewModel(testUser(AccountType.COMPANY, twoFactor = true))
        viewModel.act(gate, SiteAction.CHANGE_PASSWORD)
        viewModel.passwordCode.type("123456")
        viewModel.verifyCode()
        assertEquals(SiteListEvent.OpenPasswordReset(PasswordTarget("s-1", "North Gate")), viewModel.events.first())
        assertNull(viewModel.state.value.password.gate)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class SiteDetailsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedSiteRepository().apply { details = { gate } }
    private val pictures = FakePictureFileStore()
    private val changes = EmployeeChanges()
    private val messenger = AppMessenger()
    private val time = TestTime(Instant.parse("2026-12-07T08:00:00Z"))

    private suspend fun viewModel(user: User = company, vararg permissions: Permission, name: String? = "Gate") =
        SiteDetailsViewModel("s-1", name, server, pictures, changes, signedInSession(user, *permissions), messenger, time)

    @Test
    fun `the details show the site and its code, made at a time in the company's zone`() = runTest {
        val viewModel = viewModel()

        val state = viewModel.state.value
        assertEquals(gate, state.site)
        assertEquals("North Gate", state.title)
        assertTrue(state.showsQrCode)
        assertEquals("s-1.secret", state.qrKey)
        assertEquals("01 Dec 2026, 04:05 PM", state.generatedAtText)
        assertTrue(state.canDownload && state.canRegenerate)
        assertEquals(listOf("site(s-1)"), server.calls)
    }

    @Test
    fun `a role without the QR key sees no code, and one without the view key nothing`() = runTest {
        val viewer = viewModel(role, Permission.SITE_LIST, Permission.SITE_VIEW)
        assertTrue(viewer.state.value.canView)
        assertFalse(viewer.state.value.showsQrCode)
        viewer.askToRegenerate()
        assertFalse(viewer.state.value.isConfirmingRegenerate)

        server.calls.clear()
        val outsider = viewModel(role, Permission.SITE_LIST, name = null)
        assertFalse(outsider.state.value.canView)
        assertTrue(server.calls.isEmpty())
    }

    @Test
    fun `a code a scanner would not take is not drawn`() = runTest {
        server.details = { gate.copy(qrKey = "broken") }
        val viewModel = viewModel()

        assertNull(viewModel.state.value.qrKey)
        assertFalse(viewModel.state.value.canDownload)
        viewModel.saveQrCode(byteArrayOf(1))
        assertTrue(pictures.saved.isEmpty())
    }

    @Test
    fun `a new code is asked for first, kept over a reload, and dated now when the server does not say`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.askToRegenerate()
        assertTrue(viewModel.state.value.isConfirmingRegenerate)
        viewModel.dismissRegenerate()
        assertFalse("regenerateQr(s-1)" in server.calls)

        viewModel.askToRegenerate()
        viewModel.regenerate()
        assertEquals("s-1.new", viewModel.state.value.qrKey)
        assertEquals(time.now, viewModel.state.value.generatedAt)
        assertFalse(viewModel.state.value.isConfirmingRegenerate)
        assertEquals(listOf(AppMessage(uiText(R.string.qr_regenerated_success), MessageKind.SUCCESS)), shown)

        changes.markChanged()
        assertEquals("the site's old code is not shown again", "s-1.new", viewModel.state.value.qrKey)

        server.regenerated = { RegeneratedSiteQr(qrKey = "nonsense") }
        viewModel.regenerate()
        assertEquals("s-1.new", viewModel.state.value.qrKey)
        assertEquals(AppMessage(uiText(R.string.no_data_found), MessageKind.ERROR), shown.last())
    }

    @Test
    fun `the code is saved as a PNG named after the site, and a failure says so`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.saveQrCode(byteArrayOf(1, 2, 3))
        assertEquals(listOf("QR_North_Gate_${time.now.toEpochMilliseconds()}.png" to 3), pictures.saved)
        assertEquals(listOf(AppMessage(uiText(R.string.file_downloaded_successfully), MessageKind.SUCCESS)), shown)

        pictures.opens = false
        viewModel.saveQrCode(byteArrayOf(1))
        assertEquals(AppMessage(uiText(R.string.export_open_unavailable), MessageKind.ERROR), shown.last())

        pictures.failure = IOException("disk full")
        viewModel.saveQrCode(byteArrayOf(1))
        assertEquals(AppMessage(uiText(R.string.download_failed), MessageKind.ERROR), shown.last())
        assertFalse(viewModel.state.value.isSavingQr)

        viewModel.saveQrCode(null)
        assertEquals(AppMessage(uiText(R.string.no_data_found), MessageKind.ERROR), shown.last())
    }

    @Test
    fun `the grid opens the site's lists, and the routes of a later batch stay declared`() = runTest {
        val viewModel = viewModel()

        viewModel.open(SiteModule.EMPLOYEES)
        assertEquals(SiteDetailsEvent.OpenModule(SiteModule.EMPLOYEES, "s-1", "North Gate"), viewModel.events.first())
        assertEquals(SiteEmployeeListRoute("s-1", "North Gate"), SiteModule.EMPLOYEES.route("s-1", "North Gate"))
        assertEquals(SiteShiftingListRoute("s-1", "North Gate"), SiteModule.SHIFTING.route("s-1", "North Gate"))
        assertEquals(TaskListRoute("s-1"), SiteModule.TASKS.route("s-1", "North Gate"))
    }

    @Test
    fun `a site that cannot be read shows the failure, keeps the route's name, and retries`() = runTest {
        var fails = true
        server.details = { if (fails) throw httpFailure(500, "Server error") else gate }
        val viewModel = viewModel()

        assertNotNull(viewModel.state.value.error)
        assertEquals("Gate", viewModel.state.value.title)
        fails = false
        viewModel.load()
        assertEquals(gate, viewModel.state.value.site)
        assertNull(viewModel.state.value.error)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class SiteFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedSiteRepository().apply { details = { gate } }
    private val employees = ScriptedEmployeeRepository()
    private val profiles = ScriptedProfileRepository().apply { nationalities = listOf(Nationality("c-1", "Kuwait", "Kuwaiti")) }
    private val changes = EmployeeChanges()
    private val messenger = AppMessenger()

    private suspend fun viewModel(siteId: String? = null, user: User = company, vararg permissions: Permission) =
        SiteFormViewModel(siteId, server, employees, profiles, changes, signedInSession(user, *permissions), messenger).also {
            Snapshot.sendApplyNotifications()
        }

    private fun SiteFormViewModel.fillNewSite() {
        input(SiteFormField.NAME).type("North Gate")
        input(SiteFormField.EMAIL).type("gate@example.com")
        input(SiteFormField.MOBILE).type("55512345")
        input(SiteFormField.PASSWORD).type("Secret#12")
        input(SiteFormField.ADDRESS).type("Block 1")
        chooseCountry(Nationality("c-1", "Kuwait", "Kuwaiti"))
        setPlace(SitePlace(29.33, 48.08, "Gate 3, Salmiya"))
        input(SiteFormField.RADIUS).type("0.5")
    }

    @Test
    fun `a new site starts in Kuwait with an empty radius, and a list without Kuwait presets nothing`() = runTest {
        val viewModel = viewModel()
        assertEquals("c-1", viewModel.state.value.values.address.countryId)
        assertEquals("", viewModel.input(SiteFormField.RADIUS).text.toString())

        profiles.nationalities = listOf(Nationality("c-2", "Oman", "Omani"))
        assertNull(viewModel().state.value.values.address.countryId)
    }

    @Test
    fun `the map point fills an empty address and country, and leaves what was given`() = runTest {
        profiles.nationalities = listOf(Nationality("c-2", "Oman", "Omani"), Nationality("c-3", "United Arab Emirates", "Emirati"))
        val viewModel = viewModel()
        assertNull(viewModel.state.value.values.address.countryId)

        viewModel.setPlace(SitePlace(29.33, 48.08, SiteLocationRules.coordinatesText(DevicePosition(29.33, 48.08)), country = "Kuwait"))
        assertEquals("a point named by its coordinates fills nothing", "", viewModel.input(SiteFormField.ADDRESS).text.toString())
        assertNull("a country the list lacks is not chosen", viewModel.state.value.values.address.countryId)

        viewModel.setPlace(SitePlace(25.08, 55.14, "Dubai Marina, Dubai", country = "United Arab Emirates"))
        assertEquals("Dubai Marina, Dubai", viewModel.input(SiteFormField.ADDRESS).text.toString())
        assertEquals("c-3", viewModel.state.value.values.address.countryId)

        viewModel.setPlace(SitePlace(23.6, 58.4, "Muttrah, Muscat", country = "Oman"))
        assertEquals("Dubai Marina, Dubai", viewModel.input(SiteFormField.ADDRESS).text.toString())
        assertEquals("c-3", viewModel.state.value.values.address.countryId)
        assertEquals("Muttrah, Muscat", viewModel.state.value.values.place?.address)
    }

    @Test
    fun `a tap on the unfinished form shows every field's message, the state and the map point`() = runTest {
        employees.states = { listOf(PlaceOption("st-1", "Hawalli")) }
        val viewModel = viewModel()
        assertTrue(viewModel.state.value.canAskForMissing)

        viewModel.showAllErrors()

        val state = viewModel.state.value
        assertEquals(EmployeeFieldError.Required, state.errors[SiteFormField.NAME])
        assertTrue(SiteFormField.PASSWORD in state.errors && SiteFormField.RADIUS in state.errors)
        assertEquals("Kuwait is preset, so its state is asked for", EmployeeChoice.STATE, state.missingPlace)
        assertTrue(state.locationMissing)
        viewModel.setPlace(SitePlace(29.33, 48.08, "Gate 3, Salmiya"))
        assertFalse(viewModel.state.value.locationMissing)
        viewModel.save()
        assertTrue(server.created.isEmpty())
    }

    @Test
    fun `a new site is saved once every rule passes, and Save stays off until then`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        assertTrue(viewModel.state.value.isLoaded)
        assertFalse(viewModel.state.value.canSave)
        assertTrue("nothing shows before typing", viewModel.state.value.errors.isEmpty())

        viewModel.fillNewSite()
        assertTrue(viewModel.state.value.canSave)
        viewModel.setPlace(SitePlace(29.33, 48.08, ""))
        viewModel.input(SiteFormField.RADIUS).type("100.5")
        assertFalse(viewModel.state.value.canSave)
        assertEquals(EmployeeFieldError.InvalidInput, viewModel.state.value.errors[SiteFormField.RADIUS])
        viewModel.input(SiteFormField.RADIUS).type("0.5")
        viewModel.setPlace(SitePlace(29.33, 48.08, "Gate 3, Salmiya"))

        viewModel.save()

        val draft = server.created.single()
        assertEquals("North Gate", draft.name)
        assertEquals("Secret#12", draft.password)
        assertEquals("c-1", draft.countryId)
        assertEquals(29.33, draft.latitude, 0.0)
        assertEquals("Gate 3, Salmiya", draft.displayAddress)
        assertEquals(0.5, draft.allowedRadius, 0.0)
        assertEquals(SiteFormEvent.Saved, viewModel.events.first())
        assertEquals(listOf(AppMessage(uiText(R.string.site_created_successfully), MessageKind.SUCCESS)), shown)
        assertEquals(1, changes.version.value)
    }

    @Test
    fun `a field shows its message once the user changed it`() = runTest {
        val viewModel = viewModel()

        viewModel.input(SiteFormField.NAME).type("Gate #1")
        viewModel.input(SiteFormField.EMAIL).type("gate@")
        viewModel.input(SiteFormField.RADIUS).type("0")

        val errors = viewModel.state.value.errors
        assertEquals(EmployeeFieldError.InvalidInput, errors[SiteFormField.NAME])
        assertTrue(errors[SiteFormField.EMAIL] is EmployeeFieldError.Profile)
        assertEquals(EmployeeFieldError.InvalidInput, errors[SiteFormField.RADIUS])
        assertFalse(SiteFormField.MOBILE in errors)
    }

    @Test
    fun `a change reads the site again, asks no password, and sends its id`() = runTest {
        val viewModel = viewModel("s-1")
        val shown = record(messenger)

        assertEquals(listOf("site(s-1)"), server.calls)
        assertEquals("North Gate", viewModel.input(SiteFormField.NAME).text.toString())
        assertEquals("55512345", viewModel.input(SiteFormField.MOBILE).text.toString())
        assertEquals("0.5", viewModel.input(SiteFormField.RADIUS).text.toString())
        assertTrue(viewModel.state.value.errors.isEmpty())
        assertTrue(viewModel.state.value.canSave)

        viewModel.pickLocation()
        assertEquals(SiteFormEvent.PickLocation(SitePlace(29.33, 48.08, "Gate 3, Salmiya")), viewModel.events.first())
        viewModel.setPlace(SitePlace(29.4, 48.1, "Tower 2"))
        viewModel.save()

        val (id, draft) = server.updated.single()
        assertEquals("s-1", id)
        assertNull(draft.password)
        assertEquals("Tower 2", draft.displayAddress)
        assertEquals(listOf(AppMessage(uiText(R.string.site_edited_successfully), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `a role needs the add key to add and the update key to change`() = runTest {
        assertTrue(viewModel(null, role, Permission.SITE_ADD).state.value.canUse)
        server.calls.clear()
        val edit = viewModel("s-1", role, Permission.SITE_ADD)
        assertFalse(edit.state.value.canUse)
        assertTrue(server.calls.isEmpty())
        assertTrue(viewModel("s-1", role, Permission.SITE_UPDATE).state.value.canUse)
    }

    @Test
    fun `a refused save keeps the form open, and a site that cannot be read retries`() = runTest {
        var fails = true
        server.details = { if (fails) throw httpFailure(500) else gate }
        val viewModel = viewModel("s-1")
        assertNotNull(viewModel.state.value.loadError)
        fails = false
        viewModel.load()
        // The fields are refilled after the state began collecting; on a phone Compose sends this notice.
        Snapshot.sendApplyNotifications()
        assertTrue(viewModel.state.value.isLoaded)
        assertTrue(viewModel.state.value.canSave)

        val shown = record(messenger)
        server.changeFailure = httpFailure(409, "Email already exists")
        viewModel.save()
        assertEquals(MessageKind.ERROR, shown.single().kind)
        assertFalse(viewModel.state.value.isSaving)
        assertEquals(0, changes.version.value)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class SiteLocationPickerViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val salmiya = DevicePosition(29.33, 48.08)
    private val finder = FakePlaceFinder()
    private val namer = FakePlaceNamer("Salmiya, Kuwait")
    private val locator = FakeDeviceLocator()
    private val messenger = AppMessenger()

    private fun viewModel(initial: SitePlace? = null) = SiteLocationPickerViewModel(initial, finder, namer, locator, messenger)

    private fun found(address: String, position: DevicePosition) =
        FoundPlace(position, PlaceAddress(fullAddress = address, street = "", city = "", state = "", country = "", postalCode = ""))

    @Test
    fun `the picker opens on the site's point, naming it only when it has no address`() = runTest {
        val named = viewModel(SitePlace(29.33, 48.08, "Gate 3"))
        assertEquals(salmiya, named.state.value.position)
        assertEquals("Gate 3", named.state.value.address)
        assertTrue(namer.asked.isEmpty())
        assertTrue(named.state.value.canSave)

        namer.address = null
        val unnamed = viewModel(SitePlace(29.33, 48.08, ""))
        assertEquals("a point the phone cannot name shows its coordinates", "29.33000, 48.08000", unnamed.state.value.address)
        assertEquals(listOf(salmiya), namer.asked)
    }

    @Test
    fun `Save without a point says a location is needed, and a found point clears it`() = runTest {
        locator.permission = false
        val viewModel = viewModel()
        viewModel.onLocationPermission(false)
        assertTrue(viewModel.state.value.canAskForPoint)
        assertFalse(viewModel.state.value.pointMissing)

        viewModel.showMissing()
        assertTrue(viewModel.state.value.pointMissing)

        viewModel.placeAt(salmiya)
        assertFalse(viewModel.state.value.pointMissing)
    }

    @Test
    fun `without a point it goes to the phone's position, or asks for the permission`() = runTest {
        locator.position = salmiya
        val located = viewModel()
        assertEquals(salmiya, located.state.value.position)
        assertEquals("Salmiya, Kuwait", located.state.value.address)

        locator.permission = false
        val asking = viewModel()
        assertEquals(SiteLocationEvent.AskLocationPermission, asking.events.first())
        asking.onLocationPermission(false)
        assertTrue(asking.state.value.locationDenied)
        assertNull(asking.state.value.position)
        assertFalse(asking.state.value.canSave)

        locator.permission = true
        asking.onLocationPermission(true)
        assertFalse(asking.state.value.locationDenied)
        assertEquals(salmiya, asking.state.value.position)
    }

    @Test
    fun `a phone that cannot tell its position says so`() = runTest {
        locator.serviceOn = false
        val shown = record(messenger)
        val viewModel = viewModel()

        assertNull(viewModel.state.value.position)
        assertEquals(
            listOf(AppMessage(uiText(R.string.please_enable_location_services_or_grant_permission_in_app_settings), MessageKind.ERROR)),
            shown,
        )
        assertFalse(viewModel.state.value.isLocating)
    }

    @Test
    fun `a search offers five places, and a chosen one moves the point`() = runTest {
        val tower = DevicePosition(29.37, 47.98)
        finder.places = { query -> List(7) { index -> found("$query $index", tower) } }
        val viewModel = viewModel(SitePlace(29.33, 48.08, "Gate 3"))

        viewModel.search.type("Tower")
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
        assertEquals(listOf("Tower" to 5), finder.asked)
        assertEquals(5, viewModel.state.value.results.size)

        namer.address = null
        viewModel.choose(viewModel.state.value.results.first())
        assertEquals(tower, viewModel.state.value.position)
        assertEquals("the result's own address names it when the phone cannot", "Tower 0", viewModel.state.value.address)
        assertTrue(viewModel.state.value.results.isEmpty())
        assertEquals("", viewModel.search.text.toString())

        finder.places = { emptyList() }
        viewModel.search.type("Nowhere")
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
        assertTrue(viewModel.state.value.searchedNothing)
    }

    @Test
    fun `a tap on the map moves the point and names it, and leaves the map where the user put it`() = runTest {
        val viewModel = viewModel(SitePlace(29.33, 48.08, "Gate 3"))
        assertEquals("the map opens on the site's point", MapFocus(salmiya, 0), viewModel.state.value.mapFocus)

        val tower = DevicePosition(29.37, 47.98)
        viewModel.placeAt(tower)
        assertEquals(tower, viewModel.state.value.position)
        assertEquals("Salmiya, Kuwait", viewModel.state.value.address)
        assertEquals(listOf(tower), namer.asked)
        assertEquals(MapFocus(salmiya, 0), viewModel.state.value.mapFocus)
        assertTrue(viewModel.state.value.canSave)

        namer.address = null
        val sea = DevicePosition(29.4, 48.1)
        viewModel.placeAt(sea)
        assertEquals("a point the phone cannot name shows its coordinates", "29.40000, 48.10000", viewModel.state.value.address)
    }

    @Test
    fun `the map follows a search result and the phone's position, each time it is asked`() = runTest {
        val tower = DevicePosition(29.37, 47.98)
        finder.places = { query -> listOf(found(query, tower)) }
        locator.position = salmiya
        val viewModel = viewModel(SitePlace(29.30, 48.00, "Gate 3"))

        viewModel.search.type("Tower")
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
        viewModel.choose(viewModel.state.value.results.single())
        assertEquals(MapFocus(tower, 1), viewModel.state.value.mapFocus)

        viewModel.useMyLocation()
        assertEquals(MapFocus(salmiya, 2), viewModel.state.value.mapFocus)
        viewModel.placeAt(tower)
        viewModel.useMyLocation()
        assertEquals("the same place again still moves the map", MapFocus(salmiya, 3), viewModel.state.value.mapFocus)
    }

    @Test
    fun `the map shows the phone only once the app may read its position`() = runTest {
        locator.permission = false
        val viewModel = viewModel(SitePlace(29.33, 48.08, "Gate 3"))
        assertFalse(viewModel.state.value.showsPhone)

        locator.permission = true
        viewModel.onLocationPermission(true)
        assertTrue(viewModel.state.value.showsPhone)
        assertTrue(viewModel(SitePlace(29.33, 48.08, "Gate 3")).state.value.showsPhone)
    }

    @Test
    fun `the point's country goes back in English with the point`() = runTest {
        namer.countryCode = "KW"
        val viewModel = viewModel(SitePlace(29.33, 48.08, ""))

        viewModel.save()

        assertEquals(SiteLocationEvent.Chosen(SitePlace(29.33, 48.08, "Salmiya, Kuwait", country = "Kuwait")), viewModel.events.first())
    }

    @Test
    fun `saving hands back the point with the details before its address`() = runTest {
        val viewModel = viewModel(SitePlace(29.33, 48.08, "Salmiya, Kuwait"))

        viewModel.details.type(" Gate 3 ")
        viewModel.save()

        assertEquals(SiteLocationEvent.Chosen(SitePlace(29.33, 48.08, "Gate 3, Salmiya, Kuwait")), viewModel.events.first())
        viewModel.showOnMap()
        assertEquals(SiteLocationEvent.ShowOnMap(salmiya), viewModel.events.first())
    }
}
