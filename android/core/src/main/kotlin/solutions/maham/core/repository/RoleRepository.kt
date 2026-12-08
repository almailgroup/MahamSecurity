package solutions.maham.core.repository

import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.add
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Query
import retrofit2.http.QueryMap
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.role.CompanyRole
import solutions.maham.core.role.PermissionCatalog
import solutions.maham.core.role.RoleDetails
import solutions.maham.core.role.RoleQuery
import solutions.maham.core.role.StaffDraft
import solutions.maham.core.role.StaffMember
import solutions.maham.core.role.StaffQuery

/**
 * The company's roles and its staff accounts. A company role needs `supervisor_role_list` for
 * every role call and `supervisor_list` for every staff call, with the key of the action on
 * top; the permission catalogue and one role's details need nothing. Every call throws
 * [ApiException]; a refusal carries the server's translated text.
 */
interface RoleRepository {

    /** One page of roles, newest first. */
    suspend fun roles(page: Int, pageSize: Int, query: RoleQuery): Page<CompanyRole>

    /**
     * Every role of the company, for the staff form. The list check is skipped
     * (`isPermission`), as the Flutter form asks, so an account that may add staff can choose
     * a role without the key of the role list.
     */
    suspend fun allRoles(): List<CompanyRole>

    suspend fun roleDetails(roleId: String): RoleDetails

    suspend fun permissionCatalog(): PermissionCatalog

    suspend fun createRole(name: String, permissionIds: List<String>)

    suspend fun updateRole(roleId: String, name: String, permissionIds: List<String>)

    /** Switches the role on or off, whichever it is not; the server does the same to its accounts. */
    suspend fun toggleRoleStatus(roleId: String)

    suspend fun deleteRole(roleId: String)

    /** One page of staff accounts, newest first. */
    suspend fun staff(page: Int, pageSize: Int, query: StaffQuery): Page<StaffMember>

    suspend fun createStaff(draft: StaffDraft)

    /** The password is never changed here. */
    suspend fun updateStaff(staffId: String, draft: StaffDraft)

    suspend fun deleteStaff(staffId: String)

    /** Switches the account on or off, whichever it is not. */
    suspend fun toggleStaffStatus(staffId: String)
}

internal interface RoleService {

    @GET("role/list")
    suspend fun roles(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @GET("role/details")
    suspend fun roleDetails(@Query("id") roleId: String): ApiResult<JsonElement>

    @GET("permission/list")
    suspend fun permissions(): ApiResult<JsonElement>

    @POST("role/add")
    suspend fun createRole(@Body body: JsonObject): ApiResult<Unit>

    @PUT("role/edit")
    suspend fun updateRole(@Body body: JsonObject): ApiResult<Unit>

    @PUT("role/update-status")
    suspend fun toggleRoleStatus(@Query("id") roleId: String): ApiResult<Unit>

    @DELETE("role/delete")
    suspend fun deleteRole(@Query("id") roleId: String): ApiResult<Unit>

    @GET("role/get-sub-admin")
    suspend fun staff(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @POST("role/add-sub-admin")
    suspend fun createStaff(@Body body: JsonObject): ApiResult<Unit>

    @PUT("role/update-sub-admin")
    suspend fun updateStaff(@Body body: JsonObject): ApiResult<Unit>

    @DELETE("role/delete-sub-admin")
    suspend fun deleteStaff(@Query("id") staffId: String): ApiResult<Unit>

    @PATCH("role/update-sub-admin-status")
    suspend fun toggleStaffStatus(@Query("id") staffId: String): ApiResult<Unit>
}

class DefaultRoleRepository(client: ApiClient) : RoleRepository {

    private val service: RoleService = client.create()

    override suspend fun roles(page: Int, pageSize: Int, query: RoleQuery): Page<CompanyRole> {
        val result = apiCall {
            service.roles(
                queryParams {
                    put("isPermission", true)
                    page(page, pageSize)
                    put("search", query.search?.trim()?.takeIf { it.isNotEmpty() })
                    put("status", query.status)
                },
            )
        }
        return Page(decodeEach(result.data, CompanyRole.serializer()).filter { !it.id.isNullOrEmpty() }, result.total)
    }

    override suspend fun allRoles(): List<CompanyRole> {
        // Zero for both numbers is the server's "no paging": it skips nothing and sets no limit.
        val result = apiCall { service.roles(queryParams { put("isPermission", true); put("page", 0); put("limit", 0) }) }
        return decodeEach(result.data, CompanyRole.serializer()).filter { !it.id.isNullOrEmpty() }
    }

    override suspend fun roleDetails(roleId: String): RoleDetails = RoleDetails.from(apiCall { service.roleDetails(roleId) }.data)

    override suspend fun permissionCatalog(): PermissionCatalog = PermissionCatalog.from(apiCall { service.permissions() }.data)

    override suspend fun createRole(name: String, permissionIds: List<String>) {
        apiCall { service.createRole(roleBody(roleId = null, name, permissionIds)) }
    }

    override suspend fun updateRole(roleId: String, name: String, permissionIds: List<String>) {
        apiCall { service.updateRole(roleBody(roleId, name, permissionIds)) }
    }

    override suspend fun toggleRoleStatus(roleId: String) {
        apiCall { service.toggleRoleStatus(roleId) }
    }

    override suspend fun deleteRole(roleId: String) {
        apiCall { service.deleteRole(roleId) }
    }

    override suspend fun staff(page: Int, pageSize: Int, query: StaffQuery): Page<StaffMember> {
        val result = apiCall {
            service.staff(
                queryParams {
                    page(page, pageSize)
                    put("search", query.search?.trim()?.takeIf { it.isNotEmpty() })
                    put("isActive", query.isActive)
                },
            )
        }
        return Page(decodeEach(result.data, StaffMember.serializer()).filter { !it.id.isNullOrEmpty() }, result.total)
    }

    override suspend fun createStaff(draft: StaffDraft) {
        apiCall { service.createStaff(draft.body(staffId = null)) }
    }

    override suspend fun updateStaff(staffId: String, draft: StaffDraft) {
        apiCall { service.updateStaff(draft.body(staffId)) }
    }

    override suspend fun deleteStaff(staffId: String) {
        apiCall { service.deleteStaff(staffId) }
    }

    override suspend fun toggleStaffStatus(staffId: String) {
        apiCall { service.toggleStaffStatus(staffId) }
    }

    private fun roleBody(roleId: String?, name: String, permissionIds: List<String>): JsonObject = buildJsonObject {
        if (roleId != null) put("roleId", roleId)
        put("roleName", name)
        putJsonArray("permissionIds") { permissionIds.forEach(::add) }
    }
}
