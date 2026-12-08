package solutions.maham.feature.assets

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonArray
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.asset.AssetAction
import solutions.maham.core.asset.AssetAssignBody
import solutions.maham.core.asset.AssetAssignTarget
import solutions.maham.core.asset.AssetCondition
import solutions.maham.core.asset.AssetHandoverBody
import solutions.maham.core.asset.AssetPerson
import solutions.maham.core.asset.AssetRecords
import solutions.maham.core.asset.AssetReturnBody
import solutions.maham.core.asset.AssetReturnTarget
import solutions.maham.core.asset.AssetStatus
import solutions.maham.core.asset.AssetTextError
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.core.model.Asset
import solutions.maham.core.model.AssetAssignmentRef
import solutions.maham.core.model.AssetCategory
import solutions.maham.core.model.AssetCategoryRef
import solutions.maham.core.model.AssetPhoto
import solutions.maham.core.model.GuardDetails
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteOption
import solutions.maham.core.model.User
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedAssetRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private fun assetUser(type: AccountType, canReturn: Boolean = false): User =
    testUser(type).copy(attendanceTimezone = "Asia/Kuwait", guardDetails = GuardDetails(assetReturnEnabled = canReturn).takeIf { canReturn })

private val pool = Asset(id = "a-1", name = "Radio", serialNumber = "SN-1", status = 1, isActive = 1)
private val atSite = Asset(id = "a-2", name = "Vest", serialNumber = "SN-2", status = 3, isActive = 1, currentSiteId = "s-1", currentSupervisorId = "sv-1")
private val withEmployee = Asset(
    id = "a-3",
    name = "Torch",
    serialNumber = "SN-3",
    status = 4,
    isActive = 1,
    currentGuardId = "g-1",
    currentSiteIds = listOf("s-1"),
    activeAssignment = AssetAssignmentRef(batchId = "b-1", level = 2, batchStatus = 2),
)

@OptIn(ExperimentalCoroutinesApi::class)
class AssetListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedAssetRepository()
    private val records = AssetRecords()
    private val messenger = AppMessenger()

    private suspend fun viewModel(type: AccountType, vararg permissions: Permission, canReturn: Boolean = false) =
        AssetListViewModel(server, records, signedInSession(assetUser(type, canReturn), *permissions), messenger)

    @Test
    fun `a guard reads only their own assets, without a filter`() = runTest {
        server.mine = listOf(withEmployee.copy(serverCanReturn = true))
        val viewModel = viewModel(AccountType.GUARD)

        assertEquals(listOf("myAssets"), server.calls)
        assertFalse(viewModel.state.value.rights.canFilter)
        viewModel.openFilter()
        assertNull(viewModel.state.value.filterSheet)
        assertEquals(listOf(AssetAction.REASSIGN), viewModel.state.value.rights.listActions(server.mine.single()))
    }

    @Test
    fun `a guard hands an asset to a colleague, never to the one who holds it`() = runTest {
        val shown = record(messenger)
        server.mine = listOf(withEmployee)
        server.colleagues = listOf(AssetPerson("g-1", "Me"), AssetPerson("g-2", "Sara"))
        val viewModel = viewModel(AccountType.GUARD)

        viewModel.act(withEmployee, AssetAction.REASSIGN)
        val sheet = viewModel.steps.dialog.value!!
        assertEquals(AssetStep.HANDOVER, sheet.step)
        assertEquals(listOf("g-2"), sheet.colleagues.map { it.id })

        viewModel.steps.confirm()
        assertTrue(server.handedOver.isEmpty())
        assertEquals(uiText(R.string.asset_please_select_employee), shown.last().text)

        viewModel.steps.chooseColleague(sheet.colleagues.single())
        viewModel.steps.notes.type(" End of shift ")
        viewModel.steps.confirm()
        assertEquals("a-3" to AssetHandoverBody(fromGuardId = "g-1", toGuardId = "g-2", notes = "End of shift"), server.handedOver.single())
        assertEquals(uiText(R.string.asset_reassigned_successfully), shown.last().text)
    }

    @Test
    fun `a guard allowed to return chooses where the asset goes`() = runTest {
        val held = withEmployee.copy(serverCanReturn = true)
        server.mine = listOf(held)
        val viewModel = viewModel(AccountType.GUARD, canReturn = true)

        viewModel.act(held, AssetAction.RETURN)
        assertTrue(viewModel.steps.dialog.value!!.showsReturnTarget)
        viewModel.steps.chooseReturnTarget(AssetReturnTarget.SITE)
        viewModel.steps.confirm()

        assertEquals("a-3" to AssetReturnBody(returnTo = "site"), server.returned.single())
    }

    @Test
    fun `the company returns without saying where, and a switch shows on the row at once`() = runTest {
        server.rows = listOf(pool, withEmployee)
        val viewModel = viewModel(AccountType.COMPANY)

        viewModel.act(withEmployee, AssetAction.RETURN)
        assertFalse(viewModel.steps.dialog.value!!.showsReturnTarget)
        viewModel.steps.notes.type("x".repeat(256))
        viewModel.steps.confirm()
        assertTrue(viewModel.steps.dialog.value!!.notesTooLong)
        viewModel.steps.notes.type("")
        viewModel.steps.confirm()
        assertEquals("a-3" to AssetReturnBody(), server.returned.single())

        viewModel.act(pool, AssetAction.TOGGLE)
        viewModel.steps.confirm()
        assertEquals("a-1" to 2, server.activeChanges.single())
        assertEquals(2, viewModel.state.value.list.items.first { it.id == "a-1" }.isActive)
    }

    @Test
    fun `buttons open the details and the forms with the row remembered`() = runTest {
        server.rows = listOf(pool, atSite)
        val viewModel = viewModel(AccountType.COMPANY)

        viewModel.act(pool, AssetAction.VIEW_DETAILS)
        assertEquals(AssetListEvent.OpenDetails("a-1"), viewModel.events.first())
        assertEquals(pool, records.asset("a-1"))
        viewModel.act(atSite, AssetAction.REASSIGN)
        assertEquals(AssetListEvent.OpenAssign("a-2", reassign = true), viewModel.events.first())
        viewModel.act(atSite, AssetAction.DELETE)
        assertNull("only an available asset is deleted", viewModel.steps.dialog.value)
        viewModel.assign()
        assertEquals(AssetListEvent.OpenAssign(null, reassign = false), viewModel.events.first())
        viewModel.add()
        assertEquals(AssetListEvent.OpenForm(null), viewModel.events.first())
    }

    @Test
    fun `the filter offers the active categories, and the sites outside a site supervisor's list`() = runTest {
        server.categories = listOf(AssetCategory(id = "c-1", title = "Radios", isActive = 1), AssetCategory(id = "c-2", isActive = 2))
        server.sites = listOf(SiteOption(id = "s-1", name = "Tower"))
        val company = viewModel(AccountType.COMPANY)

        company.openFilter()
        val sheet = company.state.value.filterSheet!!
        assertEquals(listOf("c-1"), sheet.categories.map { it.id })
        assertTrue(sheet.showsSite)
        company.chooseStatus(AssetStatus.WITH_EMPLOYEE)
        company.chooseCategory(sheet.categories.single())
        company.chooseCondition(AssetCondition.LOST)
        company.chooseSite(sheet.sites.single())
        company.applyFilter()
        val filter = server.queries.last().filter
        assertEquals(AssetStatus.WITH_EMPLOYEE, filter.status)
        assertEquals("c-1", filter.category?.id)
        assertEquals(AssetCondition.LOST, filter.condition)
        assertEquals("s-1", filter.site?.id)

        val site = viewModel(AccountType.SITE_SUPERVISOR)
        site.openFilter()
        assertFalse(site.state.value.filterSheet!!.showsSite)
    }

    @Test
    fun `a company role without asset_list sees nothing`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY_ROLE)
        assertFalse(viewModel.state.value.rights.canView)
        assertTrue(server.calls.isEmpty())
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class AssetDetailsViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedAssetRepository()
    private val records = AssetRecords()
    private val messenger = AppMessenger()

    private suspend fun viewModel(type: AccountType, id: String, vararg permissions: Permission) =
        AssetDetailsViewModel(id, server, records, signedInSession(assetUser(type), *permissions), testMediaUrls, messenger)

    @Test
    fun `the asset shows once it is read, with the steps the viewer may take`() = runTest {
        server.details = mapOf("a-1" to pool)
        val viewModel = viewModel(AccountType.COMPANY, "a-1")

        assertEquals(pool, viewModel.state.value.asset)
        assertEquals(
            listOf(AssetAction.HISTORY, AssetAction.EDIT, AssetAction.ASSIGN, AssetAction.TOGGLE, AssetAction.DELETE),
            viewModel.state.value.actions,
        )
        viewModel.act(AssetAction.EDIT)
        assertEquals(AssetDetailsEvent.OpenForm("a-1"), viewModel.events.first())
    }

    @Test
    fun `a deleted asset closes the details and loads the list again`() = runTest {
        server.details = mapOf("a-1" to pool)
        val viewModel = viewModel(AccountType.COMPANY, "a-1")

        viewModel.act(AssetAction.DELETE)
        viewModel.steps.confirm()

        assertEquals(listOf("a-1"), server.deleted)
        assertEquals(AssetDetailsEvent.Close, viewModel.events.first())
        assertEquals(1, records.version.value)
    }

    @Test
    fun `the history sheet reads the asset again`() = runTest {
        server.details = mapOf("a-1" to pool)
        val viewModel = viewModel(AccountType.COMPANY, "a-1")
        val before = server.calls.count { it == "asset(a-1)" }

        viewModel.act(AssetAction.HISTORY)

        assertEquals(before + 1, server.calls.count { it == "asset(a-1)" })
        assertEquals(AssetStep.HISTORY, viewModel.steps.dialog.value?.step)
    }

    @Test
    fun `a guard and a company role without asset_view cannot open it`() = runTest {
        server.details = mapOf("a-1" to pool)
        assertFalse(viewModel(AccountType.GUARD, "a-1").state.value.rights.canOpen)
        assertFalse(viewModel(AccountType.COMPANY_ROLE, "a-1", Permission.ASSET_LIST).state.value.rights.canOpen)
        assertTrue(server.calls.isEmpty())
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class AssetFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedAssetRepository().apply {
        categories = listOf(AssetCategory(id = "c-1", title = "Radios", isActive = 1))
    }
    private val uploads = ScriptedUploadRepository().apply { answer = { "asset/new.jpg" } }
    private val records = AssetRecords()
    private val messenger = AppMessenger()

    private suspend fun viewModel(type: AccountType, id: String?, vararg permissions: Permission) =
        AssetFormViewModel(id, server, uploads, records, signedInSession(assetUser(type), *permissions), testMediaUrls, messenger)

    @Test
    fun `a new asset is checked, then sent with its photos`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY, null)

        viewModel.save()
        assertEquals(AssetTextError.REQUIRED, viewModel.state.value.draft.nameError)
        assertTrue(server.saved.isEmpty())

        viewModel.name.type("Radio")
        viewModel.serialNumber.type("SN 1")
        viewModel.save()
        assertEquals(AssetTextError.FORMAT, viewModel.state.value.draft.serialError)

        viewModel.serialNumber.type("SN-1")
        viewModel.openPicker(AssetFormPicker.CATEGORY)
        viewModel.chooseCategory(viewModel.state.value.categories.single())
        viewModel.chooseCondition(AssetCondition.FAIR)
        viewModel.onFilesPicked(listOf(LocalFile("/p/new.jpg", "new.jpg", "image/jpeg", 10)))
        viewModel.save()

        val (id, body) = server.saved.single()
        assertNull(id)
        assertEquals(JsonPrimitive("c-1"), body["category"])
        assertEquals(JsonPrimitive(2), body["condition"])
        assertEquals(JsonNull, body["description"])
        assertEquals(1, body["photos"]!!.jsonArray.size)
        assertEquals("asset", uploads.uploads.single().folder)
        assertEquals(1, records.version.value)
    }

    @Test
    fun `a tap on the unfinished asset turns on every message and sends nothing`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY, null)
        assertFalse(viewModel.state.value.draft.isValid)
        assertFalse("the form starts quiet", viewModel.state.value.draft.submitted)

        viewModel.showAllErrors()

        assertTrue(viewModel.state.value.draft.submitted)
        assertEquals(AssetTextError.REQUIRED, viewModel.state.value.draft.nameError)
        assertTrue(viewModel.state.value.draft.categoryMissing)
        assertTrue(server.saved.isEmpty())
        viewModel.name.type("Radio")
        viewModel.serialNumber.type("SN-1")
        viewModel.chooseCategory(viewModel.state.value.categories.single())
        assertTrue(viewModel.state.value.draft.isValid)
    }

    @Test
    fun `an asset is edited from what the list showed, keeping its own category`() = runTest {
        records.remember(
            Asset(
                id = "a-1",
                name = "Radio",
                serialNumber = "SN-1",
                categoryRef = AssetCategoryRef(id = "c-9"),
                categoryName = "Retired",
                photos = listOf(AssetPhoto(name = "old.jpg", fileUrl = "asset/old.jpg")),
            ),
        )
        val viewModel = viewModel(AccountType.COMPANY, "a-1")

        assertEquals(listOf("c-9", "c-1"), viewModel.state.value.categories.map { it.id })
        assertEquals("Retired", viewModel.state.value.selectedCategory?.title)
        viewModel.removePhoto(viewModel.state.value.draft.photos.single())
        viewModel.save()

        val (id, body) = server.saved.single()
        assertEquals("a-1", id)
        assertTrue(body["photos"]!!.jsonArray.isEmpty())
    }

    @Test
    fun `only those who may add or edit open the form`() = runTest {
        assertFalse(viewModel(AccountType.SITE_SUPERVISOR, null).state.value.allowed)
        assertFalse(viewModel(AccountType.COMPANY_ROLE, null, Permission.ASSET_LIST).state.value.allowed)
        assertTrue(viewModel(AccountType.COMPANY_ROLE, null, Permission.ASSET_ADD).state.value.allowed)
        assertTrue(viewModel(AccountType.COMPANY, "a-9").state.value.missing)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class AssetAssignViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedAssetRepository().apply {
        sites = listOf(SiteOption(id = "s-1", name = "Tower"))
        supervisors = listOf(AssetPerson("sv-1", "Sam (SS-7)"))
        employees = listOf(AssetPerson("g-1", "Ali (Tower)"), AssetPerson("g-2", "Sara (Tower)"))
        assignable = listOf(pool)
    }
    private val records = AssetRecords()
    private val messenger = AppMessenger()

    private suspend fun viewModel(type: AccountType, id: String?, reassign: Boolean, vararg permissions: Permission) =
        AssetAssignViewModel(id, reassign, server, records, signedInSession(assetUser(type), *permissions), messenger)

    @Test
    fun `the company picks a site, then a supervisor and pool assets`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY, null, false)
        assertEquals(listOf("sites"), server.calls)
        assertTrue("nothing is asked before a site", server.supervisorSites.isEmpty())

        viewModel.submit()
        assertTrue(viewModel.state.value.draft.submitted)
        assertTrue(server.assigned.isEmpty())

        viewModel.chooseSite(server.sites.single())
        assertEquals(listOf("s-1"), server.supervisorSites)
        assertEquals(AssetStatus.AVAILABLE, server.assignableStatuses.last())
        viewModel.choosePerson(viewModel.state.value.people.single())
        viewModel.toggleAsset(pool)
        viewModel.submit()

        assertEquals(AssetAssignBody(level = 1, toSiteId = "s-1", toUserId = "sv-1", assetIds = listOf("a-1")), server.assigned.single())
        assertEquals(1, records.version.value)
    }

    @Test
    fun `giving to an employee asks for the site's employees and every asset of the step`() = runTest {
        val viewModel = viewModel(AccountType.COMPANY, null, false)
        viewModel.chooseSite(server.sites.single())

        viewModel.chooseTarget(AssetAssignTarget.EMPLOYEE)

        assertEquals("s-1", server.employeeSites.last())
        assertNull(server.assignableStatuses.last())
        assertEquals(2, viewModel.state.value.people.size)
    }

    @Test
    fun `a site supervisor gives the assets of their sites to an employee`() = runTest {
        server.assignable = listOf(atSite)
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR, null, false)

        assertTrue(server.calls.isEmpty())
        assertEquals(listOf<String?>(null), server.employeeSites)
        assertEquals(AssetStatus.WITH_SITE, server.assignableStatuses.single())
        viewModel.choosePerson(viewModel.state.value.people.first())
        viewModel.toggleAsset(atSite)
        viewModel.submit()

        assertEquals(AssetAssignBody(level = 2, toUserId = "g-1", assetIds = listOf("a-2")), server.assigned.single())
    }

    @Test
    fun `moving an asset keeps it, and does not offer its holder`() = runTest {
        val shown = record(messenger)
        records.remember(withEmployee)
        val viewModel = viewModel(AccountType.COMPANY, "a-3", true)

        assertEquals(AssetAssignTarget.EMPLOYEE, viewModel.state.value.draft.target)
        assertEquals(listOf("g-2"), viewModel.state.value.people.map { it.id })
        assertTrue("a move asks for no assets", server.assignableStatuses.isEmpty())
        viewModel.choosePerson(viewModel.state.value.people.single())
        viewModel.submit()

        assertEquals(AssetAssignBody(level = 2, toUserId = "g-2", assetIds = listOf("a-3"), reassign = true), server.assigned.single())
        assertEquals(uiText(R.string.asset_reassigned_successfully), shown.last().text)
    }

    @Test
    fun `a site supervisor with no employees to pick is told so`() = runTest {
        val shown = record(messenger)
        server.employees = emptyList()
        server.assignable = listOf(atSite)
        val viewModel = viewModel(AccountType.SITE_SUPERVISOR, null, false)
        viewModel.toggleAsset(atSite)

        viewModel.submit()

        assertTrue(server.assigned.isEmpty())
        assertEquals(uiText(R.string.asset_please_select_employee), shown.last().text)
    }

    @Test
    fun `a guard and a company role without asset_assign cannot assign`() = runTest {
        assertFalse(viewModel(AccountType.GUARD, null, false).state.value.allowed)
        assertFalse(viewModel(AccountType.COMPANY_ROLE, null, false, Permission.ASSET_LIST).state.value.allowed)
        assertTrue(viewModel(AccountType.COMPANY, "a-9", true).state.value.missing)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class AssetCategoriesViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedAssetRepository()
    private val messenger = AppMessenger()

    private suspend fun viewModel(type: AccountType, vararg permissions: Permission) =
        AssetCategoriesViewModel(server, signedInSession(assetUser(type), *permissions), messenger)

    @Test
    fun `a category is checked, then created or renamed`() = runTest {
        val shown = record(messenger)
        val viewModel = viewModel(AccountType.COMPANY)

        viewModel.add()
        viewModel.title.type("Gear & tools")
        viewModel.saveForm()
        assertEquals(AssetTextError.FORMAT, viewModel.state.value.titleError)

        viewModel.title.type(" Safety gear ")
        viewModel.saveForm()
        assertEquals(null to "Safety gear", server.savedCategories.single())
        assertNull(viewModel.state.value.form)
        assertEquals(uiText(R.string.asset_category_created_successfully), shown.last().text)

        viewModel.edit(AssetCategory(id = "c-1", title = "Radios"))
        assertEquals("Radios", viewModel.title.text.toString())
        viewModel.saveForm()
        assertEquals("c-1" to "Radios", server.savedCategories.last())
    }

    @Test
    fun `a category is switched off after it is confirmed, and the filter narrows the list`() = runTest {
        server.categories = listOf(AssetCategory(id = "c-1", title = "Radios", isActive = 1))
        val viewModel = viewModel(AccountType.COMPANY)

        viewModel.askToToggle(server.categories.single())
        viewModel.confirmToggle()
        assertEquals(listOf("toggleCategory(c-1)"), server.calls)
        assertEquals(2, viewModel.state.value.list.items.single().isActive)

        viewModel.openStatusFilter()
        viewModel.chooseStatus(ActiveStatusFilter.ACTIVE)
        viewModel.applyStatusFilter()
        assertEquals(null to 1, server.categoryQueries.last())
    }

    @Test
    fun `a company role needs its key to read, add and rename`() = runTest {
        val bare = viewModel(AccountType.COMPANY_ROLE)
        assertFalse(bare.state.value.canView)
        val reader = viewModel(AccountType.COMPANY_ROLE, Permission.ASSET_CATEGORY_LIST)
        reader.add()
        assertNull(reader.state.value.form)
        reader.askToToggle(AssetCategory(id = "c-1"))
        assertNull(reader.state.value.toggling)
    }
}
