package solutions.maham.core.role

import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access
import solutions.maham.core.session.AccessRule
import solutions.maham.core.shifting.ChangeLog
import solutions.maham.core.task.TaskTextRule

/** What the buttons of a role card do, in the order the card shows them. */
enum class RoleAction { TOGGLE_STATUS, EDIT, DELETE }

/** What the buttons of a staff card do, in the order the card shows them. */
enum class StaffAction { TOGGLE_STATUS, EDIT, CHANGE_PASSWORD, DELETE }

/** The two lists behind "Role & Permission", in the order the hub shows them. */
enum class RoleHubEntry { STAFF_LIST, ROLE_LIST }

/**
 * Who may do what with roles and staff accounts. The keys are the Flutter app's
 * (`role_permission_view.dart`, `role_list_view.dart`, `supervisor_list_view.dart`); the
 * server (`roleRoutes.ts`) asks for the list key on top of each action's key.
 */
object RoleRules {

    private val COMPANY_SIDE = setOf(AccountType.COMPANY, AccountType.COMPANY_ROLE)

    /** "Role & Permission" itself: either list is enough. */
    val HUB = AccessRule(COMPANY_SIDE, listOf(Permission.SUPERVISOR_ROLE_LIST, Permission.SUPERVISOR_LIST), needsAll = false)

    val ROLE_LIST = AccessRule(COMPANY_SIDE, listOf(Permission.SUPERVISOR_ROLE_LIST))

    /** The add button of the role list. */
    val ROLE_ADD = AccessRule(COMPANY_SIDE, listOf(Permission.SUPERVISOR_ROLE_LIST, Permission.SUPERVISOR_ROLE_ADD))

    /** The add form itself, which the Flutter app guards with the add key alone. */
    val ROLE_ADD_FORM = AccessRule(COMPANY_SIDE, listOf(Permission.SUPERVISOR_ROLE_ADD))

    /** Edit, the edit form and the status switch. */
    val ROLE_UPDATE = AccessRule(COMPANY_SIDE, listOf(Permission.SUPERVISOR_ROLE_UPDATE))
    val ROLE_DELETE = AccessRule(COMPANY_SIDE, listOf(Permission.SUPERVISOR_ROLE_DELETE))

    val STAFF_LIST = AccessRule(COMPANY_SIDE, listOf(Permission.SUPERVISOR_LIST))

    /** The add button of the staff list. */
    val STAFF_ADD = AccessRule(COMPANY_SIDE, listOf(Permission.SUPERVISOR_LIST, Permission.SUPERVISOR_ADD))
    val STAFF_ADD_FORM = AccessRule(COMPANY_SIDE, listOf(Permission.SUPERVISOR_ADD))

    /**
     * Edit, the edit form and the status switch. The Flutter card shows the switch to every
     * role, but the server refuses it without this key, so the switch follows it too.
     */
    val STAFF_UPDATE = AccessRule(COMPANY_SIDE, listOf(Permission.SUPERVISOR_UPDATE))
    val STAFF_DELETE = AccessRule(COMPANY_SIDE, listOf(Permission.SUPERVISOR_DELETE))
    val STAFF_CHANGE_PASSWORD = AccessRule(COMPANY_SIDE, listOf(Permission.SUPERVISOR_SUPERVISOR_CHANGES_PASSWORD))

    /** The role name as the form checks it once typed (`ExtraInput.dirty`). */
    val ROLE_NAME = TaskTextRule(minLength = 2, maxLength = 500, needsLetter = false)

    /** The rows of "Role & Permission" the user may open. */
    fun hubEntries(access: Access): List<RoleHubEntry> = buildList {
        if (access.allows(STAFF_LIST)) add(RoleHubEntry.STAFF_LIST)
        if (access.allows(ROLE_LIST)) add(RoleHubEntry.ROLE_LIST)
    }

    /**
     * The buttons of a role card. The role the signed-in staff account holds shows none, so
     * nobody switches off, changes or deletes their own role.
     *
     * @param ownRoleId the role of the signed-in account; null for the company itself.
     */
    fun roleActions(access: Access, role: CompanyRole, ownRoleId: String?): List<RoleAction> {
        if (!ownRoleId.isNullOrEmpty() && ownRoleId == role.id) return emptyList()
        return buildList {
            if (access.allows(ROLE_UPDATE)) add(RoleAction.TOGGLE_STATUS)
            if (access.allows(ROLE_UPDATE)) add(RoleAction.EDIT)
            if (access.allows(ROLE_DELETE)) add(RoleAction.DELETE)
        }
    }

    /**
     * The buttons of a staff card. A staff account does not set its own password here.
     *
     * @param ownUserId the signed-in account.
     */
    fun staffActions(access: Access, member: StaffMember, ownUserId: String?): List<StaffAction> = buildList {
        if (access.allows(STAFF_UPDATE)) {
            add(StaffAction.TOGGLE_STATUS)
            add(StaffAction.EDIT)
        }
        val isSelf = access.accountType == AccountType.COMPANY_ROLE && !ownUserId.isNullOrEmpty() && ownUserId == member.id
        if (access.allows(STAFF_CHANGE_PASSWORD) && !isSelf) add(StaffAction.CHANGE_PASSWORD)
        if (access.allows(STAFF_DELETE)) add(StaffAction.DELETE)
    }
}

/**
 * The ticks of the role form: which permissions are chosen, by id. The rules are the Flutter
 * form's: a module of several permissions has a tick of its own, and "Select all" ticks or
 * clears every permission.
 */
data class PermissionSelection(val catalog: PermissionCatalog = PermissionCatalog(), val selected: Set<String> = emptySet()) {

    val isAllSelected: Boolean
        get() = catalog.allIds.let { all -> all.isNotEmpty() && selected.containsAll(all) }

    fun isSelected(permission: PermissionChoice): Boolean = permission.id in selected

    fun isModuleSelected(group: PermissionGroup): Boolean = selected.containsAll(group.ids)

    fun toggle(permission: PermissionChoice): PermissionSelection =
        copy(selected = if (permission.id in selected) selected - permission.id else selected + permission.id)

    fun toggleModule(group: PermissionGroup): PermissionSelection =
        copy(selected = if (isModuleSelected(group)) selected - group.ids.toSet() else selected + group.ids)

    fun toggleAll(): PermissionSelection = copy(selected = if (isAllSelected) emptySet() else catalog.allIds.toSet())

    /**
     * The ticked ids as they are sent: in the order of the form, then any id the role held
     * that the catalogue no longer offers, which the server keeps.
     */
    val idsToSend: List<String>
        get() {
            val offered = catalog.allIds
            return offered.filter { it in selected } + selected.filterNot { it in offered }.sorted()
        }

    companion object {
        /** A module of a single permission shows only its name, without a tick of its own. */
        fun hasModuleToggle(group: PermissionGroup): Boolean = group.permissions.size > 1
    }
}

/** Tells the role and staff lists that a role or an account was saved on another screen. */
class RoleChanges : ChangeLog()
