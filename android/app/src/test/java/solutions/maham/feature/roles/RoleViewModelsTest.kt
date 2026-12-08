package solutions.maham.feature.roles

import androidx.compose.runtime.snapshots.Snapshot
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
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.role.CompanyRole
import solutions.maham.core.role.PermissionCatalog
import solutions.maham.core.role.PermissionChoice
import solutions.maham.core.role.PermissionGroup
import solutions.maham.core.role.RoleAction
import solutions.maham.core.role.RoleChanges
import solutions.maham.core.role.RoleDetails
import solutions.maham.core.role.RoleHubEntry
import solutions.maham.core.role.RoleQuery
import solutions.maham.core.role.StaffAction
import solutions.maham.core.role.StaffMember
import solutions.maham.core.role.StaffQuery
import solutions.maham.core.role.StaffRole
import solutions.maham.core.task.TaskTextError
import solutions.maham.core.country.Countries
import solutions.maham.core.validation.MobileError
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
import solutions.maham.testing.ScriptedAccountRepository
import solutions.maham.testing.ScriptedRoleRepository
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls
import solutions.maham.testing.testUser

private val company: User = testUser(AccountType.COMPANY)
private val staffUser: User = testUser(AccountType.COMPANY_ROLE).copy(id = "u-9", roleId = "r-1")

private val desk = CompanyRole(id = "r-1", roleName = "Desk", status = 1)
private val audit = CompanyRole(id = "r-2", roleName = "Audit", status = 2)
private val night = CompanyRole(id = "r-3", roleName = "Night", status = 1)

private val listGuards = PermissionChoice("p-1", "List")
private val addGuards = PermissionChoice("p-2", "Add")
private val listSites = PermissionChoice("p-3", "List")
private val guards = PermissionGroup("Employee", listOf(listGuards, addGuards))
private val sites = PermissionGroup("Site", listOf(listSites))
private val permissionCatalog = PermissionCatalog(listOf(guards, sites))

private val lina = StaffMember(
    id = "u-1",
    name = "Lina",
    email = "lina@example.com",
    mobile = "+965 55512345",
    isActive = 1,
    role = StaffRole("r-9", "Old desk"),
)
private val omar = StaffMember(id = "u-2", name = "Omar", isActive = 2, role = StaffRole("r-1", "Desk"))

class RolePermissionViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    @Test
    fun `the hub offers each list the keys allow, and nothing without either`() = runTest {
        assertEquals(RoleHubEntry.entries, RolePermissionViewModel(signedInSession(company)).entries.value)
        assertEquals(
            listOf(RoleHubEntry.ROLE_LIST),
            RolePermissionViewModel(signedInSession(staffUser, Permission.SUPERVISOR_ROLE_LIST)).entries.value,
        )
        assertNull(RolePermissionViewModel(signedInSession(staffUser, Permission.SUPERVISOR_ADD)).entries.value)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class RoleListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedRoleRepository().apply {
        roleRows = { query -> listOf(desk, audit).filter { query.status == null || it.status == query.status } }
    }
    private val changes = RoleChanges()
    private val messenger = AppMessenger()

    private suspend fun viewModel(user: User = company, vararg permissions: Permission) =
        RoleListViewModel(server, changes, signedInSession(user, *permissions), messenger)

    @Test
    fun `the company lists, searches and filters the roles`() = runTest {
        val viewModel = viewModel()

        assertEquals(listOf(desk, audit), viewModel.state.value.list.items)
        assertTrue(viewModel.state.value.canAdd)
        assertEquals(RoleAction.entries, viewModel.state.value.actions(desk))

        viewModel.search.type(" DESK ")
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
        assertEquals(RoleQuery(search = "desk"), server.roleQueries.last())

        viewModel.openStatusFilter()
        viewModel.chooseStatus(ActiveStatusFilter.INACTIVE)
        viewModel.applyStatusFilter()
        assertEquals(RoleQuery(search = "desk", status = 2), server.roleQueries.last())
        assertTrue(viewModel.state.value.isFilterApplied)
        viewModel.clearStatusFilter()
        assertEquals(RoleQuery(search = "desk"), server.roleQueries.last())
    }

    @Test
    fun `a staff account sees no buttons on its own role and reads nothing without the list key`() = runTest {
        val viewModel = viewModel(staffUser, Permission.SUPERVISOR_ROLE_LIST, Permission.SUPERVISOR_ROLE_UPDATE)

        assertTrue(viewModel.state.value.actions(desk).isEmpty())
        assertEquals(listOf(RoleAction.TOGGLE_STATUS, RoleAction.EDIT), viewModel.state.value.actions(audit))
        assertFalse(viewModel.state.value.canAdd)
        viewModel.act(desk, RoleAction.TOGGLE_STATUS)
        assertNull(viewModel.state.value.question)

        server.calls.clear()
        assertFalse(viewModel(staffUser, Permission.SUPERVISOR_ROLE_ADD).state.value.canView)
        assertTrue(server.calls.isEmpty())
    }

    @Test
    fun `switching and deleting ask first, then change the row`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.act(desk, RoleAction.TOGGLE_STATUS)
        assertEquals(RoleQuestion(RoleAction.TOGGLE_STATUS, desk), viewModel.state.value.question)
        viewModel.confirmQuestion()
        assertTrue("toggleRoleStatus(r-1)" in server.calls)
        assertEquals(2, viewModel.state.value.list.items.first().status)
        assertNull(viewModel.state.value.question)

        server.changeFailure = httpFailure(400, "Role is assigned")
        viewModel.act(audit, RoleAction.DELETE)
        viewModel.confirmQuestion()
        assertEquals(2, viewModel.state.value.list.items.size)
        assertEquals(MessageKind.ERROR, shown.last().kind)

        server.changeFailure = null
        viewModel.act(audit, RoleAction.DELETE)
        viewModel.confirmQuestion()
        assertEquals(listOf("r-1"), viewModel.state.value.list.items.map { it.id })
        assertEquals(AppMessage(uiText(R.string.role_deleted_successfully), MessageKind.SUCCESS), shown.last())
    }

    @Test
    fun `add and edit open the form, and a saved role reads the list again`() = runTest {
        val viewModel = viewModel()

        viewModel.add()
        assertEquals(RoleListEvent.OpenForm(null), viewModel.events.first())
        viewModel.act(audit, RoleAction.EDIT)
        assertEquals(RoleListEvent.OpenForm(audit), viewModel.events.first())

        val reads = server.calls.count { it == "roles(1)" }
        changes.markChanged()
        assertEquals(reads + 1, server.calls.count { it == "roles(1)" })
    }
}

class RoleFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedRoleRepository().apply {
        catalog = { permissionCatalog }
        details = { RoleDetails(roleName = "Desk", status = 1, permissionIds = listOf("p-3", "gone")) }
    }
    private val changes = RoleChanges()
    private val messenger = AppMessenger()

    private suspend fun viewModel(role: CompanyRole? = null, user: User = company, vararg permissions: Permission) =
        RoleFormViewModel(role?.id, role?.roleName, server, changes, signedInSession(user, *permissions), messenger)
            .also { Snapshot.sendApplyNotifications() }

    @Test
    fun `a new role needs a name and a ticked permission, and sends them in form order`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        assertEquals(listOf("permissionCatalog"), server.calls)
        assertEquals(listOf(guards, sites), viewModel.state.value.groups)
        assertNull(viewModel.state.value.nameError)
        assertFalse(viewModel.state.value.canSave)

        viewModel.name.type("D")
        assertEquals(TaskTextError.TOO_SHORT, viewModel.state.value.nameError)
        viewModel.name.type("  Desk  ")
        assertNull(viewModel.state.value.nameError)
        assertFalse(viewModel.state.value.canSave)

        viewModel.toggle(listSites)
        viewModel.toggleModule(guards)
        assertTrue(viewModel.state.value.canSave)
        viewModel.save()

        assertEquals(Triple(null, "Desk", listOf("p-1", "p-2", "p-3")), server.savedRoles.single())
        assertEquals(AppMessage(uiText(R.string.role_created_successfully), MessageKind.SUCCESS), shown.last())
        assertEquals(RoleFormEvent.Saved, viewModel.events.first())
        assertEquals(1, changes.version.value)
    }

    @Test
    fun `a tap on the unfinished role asks for the name and a permission, and sends nothing`() = runTest {
        val viewModel = viewModel()
        assertTrue(viewModel.state.value.canAskForMissing)
        assertFalse(viewModel.state.value.permissionsMissing)

        viewModel.showAllErrors()

        assertEquals(TaskTextError.REQUIRED, viewModel.state.value.nameError)
        assertTrue(viewModel.state.value.permissionsMissing)
        viewModel.toggle(listSites)
        assertFalse(viewModel.state.value.permissionsMissing)
        assertTrue(server.savedRoles.isEmpty())
    }

    @Test
    fun `a change starts from the role's permissions and keeps an id the catalogue lost`() = runTest {
        val viewModel = viewModel(desk)
        val shown = record(messenger)

        assertEquals(listOf("permissionCatalog", "roleDetails(r-1)"), server.calls)
        assertEquals(setOf("p-3", "gone"), viewModel.state.value.selection.selected)
        assertTrue(viewModel.state.value.canSave)

        viewModel.toggleAll()
        viewModel.toggleAll()
        assertFalse(viewModel.state.value.canSave)
        viewModel.toggle(listGuards)
        viewModel.save()

        assertEquals(Triple("r-1", "Desk", listOf("p-1")), server.savedRoles.single())
        assertEquals(AppMessage(uiText(R.string.role_updated_successfully), MessageKind.SUCCESS), shown.last())
    }

    @Test
    fun `a failed read offers a retry, and a refused save keeps the form open`() = runTest {
        var fails = true
        server.catalog = { if (fails) throw httpFailure(500) else permissionCatalog }
        val viewModel = viewModel()
        val shown = record(messenger)

        assertNotNull(viewModel.state.value.loadError)
        fails = false
        viewModel.load()
        assertTrue(viewModel.state.value.isLoaded)

        server.changeFailure = httpFailure(409, "Role already exists")
        viewModel.name.type("Desk")
        viewModel.toggleAll()
        viewModel.save()
        assertEquals(MessageKind.ERROR, shown.last().kind)
        assertFalse(viewModel.state.value.isSaving)
        assertEquals(0, changes.version.value)
    }

    @Test
    fun `the form reads nothing without its key`() = runTest {
        assertFalse(viewModel(user = staffUser, permissions = arrayOf(Permission.SUPERVISOR_ROLE_LIST)).state.value.canUse)
        assertFalse(viewModel(desk, staffUser, Permission.SUPERVISOR_ROLE_ADD).state.value.canUse)
        assertTrue(server.calls.isEmpty())
        assertTrue(viewModel(desk, staffUser, Permission.SUPERVISOR_ROLE_UPDATE).state.value.canUse)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class StaffListViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedRoleRepository().apply {
        staffRows = { query -> listOf(lina, omar).filter { query.isActive == null || it.isActive == query.isActive } }
    }
    private val changes = RoleChanges()
    private val passwordChanges = EmployeeChanges()
    private val messenger = AppMessenger()

    private suspend fun viewModel(user: User = company, vararg permissions: Permission) =
        StaffListViewModel(server, ScriptedAccountRepository(), changes, passwordChanges, signedInSession(user, *permissions), messenger, testMediaUrls)

    @Test
    fun `the company lists, searches and filters its staff accounts`() = runTest {
        val viewModel = viewModel()

        assertEquals(listOf(lina, omar), viewModel.state.value.list.items)
        assertEquals(StaffAction.entries, viewModel.state.value.actions(lina))
        assertTrue(viewModel.state.value.canAdd)

        viewModel.search.type(" LINA ")
        advanceTimeBy(SEARCH_DELAY)
        runCurrent()
        assertEquals(StaffQuery(search = "lina"), server.staffQueries.last())
        viewModel.openStatusFilter()
        viewModel.chooseStatus(ActiveStatusFilter.ACTIVE)
        viewModel.applyStatusFilter()
        assertEquals(StaffQuery(search = "lina", isActive = 1), server.staffQueries.last())
    }

    @Test
    fun `the switch needs the update key, and a staff account does not change its own password`() = runTest {
        val lister = viewModel(staffUser, Permission.SUPERVISOR_LIST)
        assertTrue(lister.state.value.actions(lina).isEmpty())
        lister.act(lina, StaffAction.TOGGLE_STATUS)
        assertNull(lister.state.value.question)

        val keys = arrayOf(Permission.SUPERVISOR_LIST, Permission.SUPERVISOR_UPDATE, Permission.SUPERVISOR_SUPERVISOR_CHANGES_PASSWORD)
        val updater = viewModel(staffUser, *keys)
        assertEquals(listOf(StaffAction.TOGGLE_STATUS, StaffAction.EDIT, StaffAction.CHANGE_PASSWORD), updater.state.value.actions(lina))
        val self = lina.copy(id = "u-9")
        assertEquals(listOf(StaffAction.TOGGLE_STATUS, StaffAction.EDIT), updater.state.value.actions(self))
    }

    @Test
    fun `switching and deleting ask first, then change the row`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.act(omar, StaffAction.TOGGLE_STATUS)
        assertEquals(StaffQuestion(StaffAction.TOGGLE_STATUS, omar), viewModel.state.value.question)
        viewModel.confirmQuestion()
        assertTrue("toggleStaffStatus(u-2)" in server.calls)
        assertEquals(1, viewModel.state.value.list.items.last().isActive)

        viewModel.act(lina, StaffAction.DELETE)
        viewModel.dismissQuestion()
        assertNull(viewModel.state.value.question)
        viewModel.act(lina, StaffAction.DELETE)
        viewModel.confirmQuestion()
        assertEquals(listOf("u-2"), viewModel.state.value.list.items.map { it.id })
        assertEquals(AppMessage(uiText(R.string.supervisor_deleted_successfully), MessageKind.SUCCESS), shown.last())
    }

    @Test
    fun `editing opens the form, a new password goes through two-factor, and changes elsewhere read the list again`() = runTest {
        val viewModel = viewModel()

        viewModel.act(lina, StaffAction.EDIT)
        assertEquals(StaffListEvent.OpenForm(lina), viewModel.events.first())
        viewModel.act(lina, StaffAction.CHANGE_PASSWORD)
        assertEquals(PasswordGate(PasswordTarget("u-1", "Lina"), needsTwoFactor = true), viewModel.state.value.password.gate)
        viewModel.openTwoFactorSetup()
        assertEquals(StaffListEvent.OpenTwoFactorSetup, viewModel.events.first())

        val reads = server.calls.count { it == "staff(1)" }
        changes.markChanged()
        passwordChanges.markChanged()
        assertEquals(reads + 2, server.calls.count { it == "staff(1)" })
    }
}

class StaffFormViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedRoleRepository().apply { every = { listOf(desk, audit, night) } }
    private val changes = RoleChanges()
    private val messenger = AppMessenger()

    private suspend fun viewModel(member: StaffMember? = null, user: User = company, vararg permissions: Permission) =
        StaffFormViewModel(StaffFormRoute.of(member).input, server, changes, signedInSession(user, *permissions), messenger)
            .also { Snapshot.sendApplyNotifications() }

    @Test
    fun `a tap on the unfinished account shows every field's message and the role's, and sends nothing`() = runTest {
        val viewModel = viewModel()
        assertTrue(viewModel.state.value.canAskForMissing)

        viewModel.showAllErrors()

        assertEquals(setOf(StaffField.NAME, StaffField.EMAIL, StaffField.MOBILE, StaffField.PASSWORD), viewModel.state.value.errors.keys)
        assertTrue(viewModel.state.value.roleMissing)
        viewModel.chooseRole(night)
        assertFalse(viewModel.state.value.roleMissing)
        assertTrue(server.createdStaff.isEmpty())
    }

    @Test
    fun `a new account reads every active role and saves once each field passes`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        assertEquals(listOf("allRoles"), server.calls)
        assertEquals(listOf(desk, night), viewModel.state.value.roles)
        assertTrue(viewModel.state.value.errors.isEmpty())
        assertFalse(viewModel.state.value.canSave)

        viewModel.input(StaffField.NAME).type("Lina")
        viewModel.input(StaffField.EMAIL).type("lina@")
        viewModel.input(StaffField.MOBILE).type("123")
        viewModel.input(StaffField.PASSWORD).type("short")
        assertEquals(setOf(StaffField.EMAIL, StaffField.MOBILE, StaffField.PASSWORD), viewModel.state.value.errors.keys)

        viewModel.input(StaffField.EMAIL).type("lina@example.com")
        viewModel.input(StaffField.MOBILE).type("55512345")
        viewModel.input(StaffField.PASSWORD).type("Secret#12")
        assertTrue(viewModel.state.value.errors.isEmpty())
        assertFalse(viewModel.state.value.canSave)
        viewModel.openRolePicker()
        assertTrue(viewModel.state.value.isPickingRole)
        viewModel.chooseRole(night)
        assertEquals("Night", viewModel.state.value.roleTitle)
        assertTrue(viewModel.state.value.canSave)

        viewModel.save()
        val sent = server.createdStaff.single()
        assertEquals("lina@example.com", sent.email)
        assertEquals("+965 55512345", sent.mobile)
        assertEquals("r-3", sent.roleId)
        assertEquals("Secret#12", sent.password)
        assertEquals(AppMessage(uiText(R.string.supervisor_created_successfully), MessageKind.SUCCESS), shown.last())
        assertEquals(StaffFormEvent.Saved, viewModel.events.first())
        assertEquals(1, changes.version.value)
    }

    @Test
    fun `a change keeps a role the list does not offer, sends no password, and skips an unchanged save`() = runTest {
        val viewModel = viewModel(lina)
        val shown = record(messenger)

        assertEquals("Old desk", viewModel.state.value.roleTitle)
        assertTrue(viewModel.state.value.canSave)
        viewModel.save()
        assertTrue(server.updatedStaff.isEmpty())
        assertEquals(AppMessage(uiText(R.string.supervisor_updated_successfully), MessageKind.SUCCESS), shown.last())
        assertEquals(StaffFormEvent.Saved, viewModel.events.first())

        viewModel.chooseRole(desk)
        viewModel.save()
        val (id, sent) = server.updatedStaff.single()
        assertEquals("u-1", id)
        assertEquals("r-1", sent.roleId)
        assertNull(sent.password)
        assertEquals(1, changes.version.value)
    }

    @Test
    fun `a new country checks the typed number again`() = runTest {
        val viewModel = viewModel(lina)
        val india = Countries.byDialCode("91")!!

        viewModel.openCountryPicker()
        viewModel.chooseCountry(india)

        assertFalse(viewModel.state.value.isPickingCountry)
        assertEquals(MobileError.INVALID_FORMAT, viewModel.state.value.errors[StaffField.MOBILE])
        assertFalse(viewModel.state.value.canSave)
    }

    @Test
    fun `a failed role read offers a retry`() = runTest {
        var fails = true
        server.every = { if (fails) throw httpFailure(500) else listOf(desk) }
        val viewModel = viewModel()

        assertNotNull(viewModel.state.value.loadError)
        viewModel.openRolePicker()
        assertFalse(viewModel.state.value.isPickingRole)
        fails = false
        viewModel.load()
        assertNull(viewModel.state.value.loadError)
        assertEquals(listOf(desk), viewModel.state.value.roles)
    }

    @Test
    fun `the edit form needs the update key`() = runTest {
        assertFalse(viewModel(lina, staffUser, Permission.SUPERVISOR_LIST, Permission.SUPERVISOR_ADD).state.value.canUse)
        assertTrue(viewModel(null, staffUser, Permission.SUPERVISOR_ADD).state.value.canUse)
    }
}
