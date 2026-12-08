package solutions.maham.testing

import solutions.maham.core.paging.Page
import solutions.maham.core.repository.RoleRepository
import solutions.maham.core.role.CompanyRole
import solutions.maham.core.role.PermissionCatalog
import solutions.maham.core.role.RoleDetails
import solutions.maham.core.role.RoleQuery
import solutions.maham.core.role.StaffDraft
import solutions.maham.core.role.StaffMember
import solutions.maham.core.role.StaffQuery

/** A role repository that answers what the test tells it to and remembers what it was asked. */
class ScriptedRoleRepository : RoleRepository {

    val calls = mutableListOf<String>()
    val roleQueries = mutableListOf<RoleQuery>()
    val staffQueries = mutableListOf<StaffQuery>()
    val savedRoles = mutableListOf<Triple<String?, String, List<String>>>()
    val createdStaff = mutableListOf<StaffDraft>()
    val updatedStaff = mutableListOf<Pair<String, StaffDraft>>()

    var roleRows: (RoleQuery) -> List<CompanyRole> = { emptyList() }
    var every: suspend () -> List<CompanyRole> = { emptyList() }
    var details: suspend (String) -> RoleDetails = { RoleDetails() }
    var catalog: suspend () -> PermissionCatalog = { PermissionCatalog() }
    var staffRows: (StaffQuery) -> List<StaffMember> = { emptyList() }

    /** Thrown by every change (save, delete, switch) while set. */
    var changeFailure: Exception? = null

    private fun change(call: String) {
        calls += call
        changeFailure?.let { throw it }
    }

    override suspend fun roles(page: Int, pageSize: Int, query: RoleQuery): Page<CompanyRole> {
        calls += "roles($page)"
        roleQueries += query
        val all = roleRows(query)
        return Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)
    }

    override suspend fun allRoles(): List<CompanyRole> {
        calls += "allRoles"
        return every()
    }

    override suspend fun roleDetails(roleId: String): RoleDetails {
        calls += "roleDetails($roleId)"
        return details(roleId)
    }

    override suspend fun permissionCatalog(): PermissionCatalog {
        calls += "permissionCatalog"
        return catalog()
    }

    override suspend fun createRole(name: String, permissionIds: List<String>) {
        change("createRole")
        savedRoles += Triple(null, name, permissionIds)
    }

    override suspend fun updateRole(roleId: String, name: String, permissionIds: List<String>) {
        change("updateRole($roleId)")
        savedRoles += Triple(roleId, name, permissionIds)
    }

    override suspend fun toggleRoleStatus(roleId: String) = change("toggleRoleStatus($roleId)")

    override suspend fun deleteRole(roleId: String) = change("deleteRole($roleId)")

    override suspend fun staff(page: Int, pageSize: Int, query: StaffQuery): Page<StaffMember> {
        calls += "staff($page)"
        staffQueries += query
        val all = staffRows(query)
        return Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)
    }

    override suspend fun createStaff(draft: StaffDraft) {
        change("createStaff")
        createdStaff += draft
    }

    override suspend fun updateStaff(staffId: String, draft: StaffDraft) {
        change("updateStaff($staffId)")
        updatedStaff += staffId to draft
    }

    override suspend fun deleteStaff(staffId: String) = change("deleteStaff($staffId)")

    override suspend fun toggleStaffStatus(staffId: String) = change("toggleStaffStatus($staffId)")
}
