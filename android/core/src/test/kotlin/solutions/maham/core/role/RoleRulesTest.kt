package solutions.maham.core.role

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access
import solutions.maham.core.task.TaskTextError

class RoleRulesTest {

    private val company = Access(AccountType.COMPANY, emptySet())

    private fun role(vararg permissions: Permission) = Access(AccountType.COMPANY_ROLE, permissions.map { it.key }.toSet())

    private val desk = CompanyRole(id = "r-1", roleName = "Desk", status = 1)

    @Test
    fun `the hub shows each list to whoever may open it`() {
        assertEquals(RoleHubEntry.entries, RoleRules.hubEntries(company))
        assertEquals(listOf(RoleHubEntry.ROLE_LIST), RoleRules.hubEntries(role(Permission.SUPERVISOR_ROLE_LIST)))
        assertTrue(Access(AccountType.COMPANY_ROLE, emptySet()).allows(RoleRules.HUB).not())
        assertFalse(Access(AccountType.GUARD, emptySet()).allows(RoleRules.HUB))
        assertTrue(role(Permission.SUPERVISOR_LIST).allows(RoleRules.HUB))
    }

    @Test
    fun `a role card offers what the keys allow, and nothing on the account's own role`() {
        assertEquals(RoleAction.entries, RoleRules.roleActions(company, desk, ownRoleId = null))
        assertEquals(
            listOf(RoleAction.TOGGLE_STATUS, RoleAction.EDIT),
            RoleRules.roleActions(role(Permission.SUPERVISOR_ROLE_UPDATE), desk, ownRoleId = "r-2"),
        )
        assertEquals(listOf(RoleAction.DELETE), RoleRules.roleActions(role(Permission.SUPERVISOR_ROLE_DELETE), desk, ownRoleId = null))
        assertTrue(RoleRules.roleActions(role(Permission.SUPERVISOR_ROLE_UPDATE, Permission.SUPERVISOR_ROLE_DELETE), desk, "r-1").isEmpty())
    }

    @Test
    fun `the role add button needs the list key and the add key, the form only the add key`() {
        assertFalse(role(Permission.SUPERVISOR_ROLE_ADD).allows(RoleRules.ROLE_ADD))
        assertTrue(role(Permission.SUPERVISOR_ROLE_ADD).allows(RoleRules.ROLE_ADD_FORM))
        assertTrue(role(Permission.SUPERVISOR_ROLE_LIST, Permission.SUPERVISOR_ROLE_ADD).allows(RoleRules.ROLE_ADD))
    }

    @Test
    fun `switching a staff account needs the update key, and nobody changes their own password here`() {
        val lina = StaffMember(id = "u-1", name = "Lina", isActive = 1)
        assertEquals(StaffAction.entries, RoleRules.staffActions(company, lina, ownUserId = "company-1"))
        assertTrue(RoleRules.staffActions(role(Permission.SUPERVISOR_LIST), lina, ownUserId = "u-2").isEmpty())
        assertEquals(
            listOf(StaffAction.TOGGLE_STATUS, StaffAction.EDIT),
            RoleRules.staffActions(role(Permission.SUPERVISOR_UPDATE, Permission.SUPERVISOR_SUPERVISOR_CHANGES_PASSWORD), lina, ownUserId = "u-1"),
        )
        assertEquals(
            listOf(StaffAction.CHANGE_PASSWORD, StaffAction.DELETE),
            RoleRules.staffActions(role(Permission.SUPERVISOR_SUPERVISOR_CHANGES_PASSWORD, Permission.SUPERVISOR_DELETE), lina, ownUserId = "u-2"),
        )
    }

    @Test
    fun `the role name needs two characters once typed`() {
        assertEquals(TaskTextError.REQUIRED, RoleRules.ROLE_NAME.check(""))
        assertEquals(TaskTextError.TOO_SHORT, RoleRules.ROLE_NAME.check(" a "))
        assertNull(RoleRules.ROLE_NAME.check("Desk"))
        assertEquals(TaskTextError.TOO_LONG, RoleRules.ROLE_NAME.check("a".repeat(501)))
    }

    private val catalog = PermissionCatalog(
        listOf(
            PermissionGroup("Employee", listOf(PermissionChoice("p-1", "List"), PermissionChoice("p-2", "Add"))),
            PermissionGroup("Site", listOf(PermissionChoice("p-3", "List"))),
        ),
    )

    @Test
    fun `ticks follow the permission, the module and select all`() {
        var selection = PermissionSelection(catalog)
        val employee = catalog.groups[0]

        selection = selection.toggle(employee.permissions[0])
        assertFalse(selection.isModuleSelected(employee))
        selection = selection.toggleModule(employee)
        assertTrue(selection.isModuleSelected(employee))
        assertFalse(selection.isAllSelected)
        selection = selection.toggleAll()
        assertTrue(selection.isAllSelected)
        assertEquals(listOf("p-1", "p-2", "p-3"), selection.idsToSend)
        selection = selection.toggleModule(employee)
        assertEquals(setOf("p-3"), selection.selected)
        selection = selection.toggleAll().toggleAll()
        assertTrue(selection.selected.isEmpty())
        assertTrue(PermissionSelection.hasModuleToggle(employee))
        assertFalse(PermissionSelection.hasModuleToggle(catalog.groups[1]))
    }

    @Test
    fun `an id the catalogue no longer offers is kept and sent last`() {
        val selection = PermissionSelection(catalog, setOf("p-3", "gone", "p-1"))

        assertEquals(listOf("p-1", "p-3", "gone"), selection.idsToSend)
    }

    @Test
    fun `modules are ordered by their oldest permission id`() {
        val ordered = PermissionCatalog.inCreationOrder(
            listOf(
                PermissionGroup("B", listOf(PermissionChoice("64c0", "x"), PermissionChoice("64a1", "y"))),
                PermissionGroup("A", listOf(PermissionChoice("64b0", "z"))),
            ),
        )

        assertEquals(listOf("B", "A"), ordered.map { it.name })
    }
}
