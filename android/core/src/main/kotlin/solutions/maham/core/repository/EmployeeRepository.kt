package solutions.maham.core.repository

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.HTTP
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Path
import retrofit2.http.Query
import retrofit2.http.QueryMap
import solutions.maham.core.employee.Employee
import solutions.maham.core.employee.EmployeeDraft
import solutions.maham.core.employee.EmployeeFormDefaults
import solutions.maham.core.employee.EmployeeQuery
import solutions.maham.core.employee.EmployeeSite
import solutions.maham.core.employee.EmployeeType
import solutions.maham.core.employee.LeaveBalanceOverride
import solutions.maham.core.employee.LeavePolicyChangeCheck
import solutions.maham.core.employee.LeavePolicyChangePreview
import solutions.maham.core.employee.LeavePolicyOption
import solutions.maham.core.employee.PlaceOption
import solutions.maham.core.employee.SelfieReminderSettings
import solutions.maham.core.employee.SelfieReminderSettingsJson
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page

/**
 * The company's employees and employee types, and the lists the employee form chooses from.
 * Every call throws [ApiException]; a refusal carries the server's translated text. The server
 * spells the employee paths `gaurd/`.
 */
interface EmployeeRepository {

    /** One page of the employees the caller may see. */
    suspend fun employees(page: Int, pageSize: Int, query: EmployeeQuery): Page<Employee>

    /** One employee with the records the server joins to it. */
    suspend fun employee(employeeId: String): Employee

    suspend fun create(draft: EmployeeDraft)

    suspend fun update(employeeId: String, draft: EmployeeDraft)

    suspend fun delete(employeeId: String)

    /** Switches an employee on or off. */
    suspend fun toggleStatus(employeeId: String)

    /** Tells the employee that a document has expired. */
    suspend fun sendDocumentNotification(employeeId: String)

    /**
     * One page of the employee types.
     *
     * @param isActive 1 active only, 2 inactive only, null both.
     */
    suspend fun types(page: Int, pageSize: Int, search: String?, isActive: Int?): Page<EmployeeType>

    /** Every employee type, of [isActive] when given. */
    suspend fun allTypes(isActive: Int?): List<EmployeeType>

    suspend fun createType(title: String)

    /** Renames [type], keeping whether it is on. */
    suspend fun renameType(type: EmployeeType, title: String)

    suspend fun deleteType(typeId: String)

    suspend fun toggleType(typeId: String)

    /** The company's sites, on and off. */
    suspend fun sites(): List<EmployeeSite>

    suspend fun leavePolicies(): List<LeavePolicyOption>

    suspend fun states(countryId: String): List<PlaceOption>

    suspend fun cities(stateId: String): List<PlaceOption>

    /** The company setting a new employee's form starts from. */
    suspend fun formDefaults(): EmployeeFormDefaults

    /**
     * Whether the selfie reminder is on.
     *
     * @param skipsPermission lets an account read the setting as part of the list it shows.
     */
    suspend fun selfieReminderSettings(skipsPermission: Boolean): SelfieReminderSettings

    suspend fun leavePolicyChangeCheck(employeeId: String): LeavePolicyChangeCheck

    /** What moving the employee to [policyId] would do; nothing changes yet. */
    suspend fun previewLeavePolicyChange(employeeId: String, policyId: String): LeavePolicyChangePreview

    /** Moves the employee to [policyId] with the balances the company set. */
    suspend fun confirmLeavePolicyChange(employeeId: String, policyId: String, overrides: List<LeaveBalanceOverride>)
}

/** Sets another account's password, once the caller proved who they are with two-factor. */
interface AccountPasswordRepository {
    suspend fun resetPassword(userId: String, newPassword: String, confirmPassword: String)
}

@Serializable
internal data class EmployeeTypeTitleBody(val title: String)

@Serializable
internal data class EmployeeTypeChangeBody(@SerialName("_id") val id: String, val title: String, val isActive: Int? = null)

@Serializable
internal data class EmployeeTypeIdBody(@SerialName("_id") val id: String)

@Serializable
internal data class EmployeeIdBody(val guardId: String)

@Serializable
internal data class LeavePolicyIdBody(val newPolicyId: String)

@Serializable
internal data class ResetUserPasswordBody(val userId: String, val newPassword: String, val confirmPassword: String)

internal interface EmployeeService {

    @GET("gaurd/guard-list")
    suspend fun employees(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @GET("gaurd/get-guard")
    suspend fun employee(@Query("guardId") employeeId: String): ApiResult<Employee>

    @POST("gaurd/add-guard")
    suspend fun create(@Body body: JsonObject): ApiResult<Unit>

    @PUT("gaurd/update-guard")
    suspend fun update(@Body body: JsonObject): ApiResult<Unit>

    @DELETE("gaurd/delete-guard")
    suspend fun delete(@Query("guardId") employeeId: String): ApiResult<Unit>

    @PATCH("gaurd/guard-status")
    suspend fun toggleStatus(@Query("guardId") employeeId: String): ApiResult<Unit>

    @POST("gaurd/send-manual-notification")
    suspend fun sendDocumentNotification(@Body body: EmployeeIdBody): ApiResult<Unit>

    @GET("gaurd/get-guard-types")
    suspend fun types(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @POST("gaurd/add-guard-type")
    suspend fun createType(@Body body: EmployeeTypeTitleBody): ApiResult<Unit>

    @PUT("gaurd/update-guard-type")
    suspend fun renameType(@Body body: EmployeeTypeChangeBody): ApiResult<Unit>

    // The server reads the id of the type from the body of the DELETE.
    @HTTP(method = "DELETE", path = "gaurd/delete-guard-type", hasBody = true)
    suspend fun deleteType(@Body body: EmployeeTypeIdBody): ApiResult<Unit>

    @PATCH("gaurd/active-guard-types")
    suspend fun toggleType(@Query("guardTypeId") typeId: String): ApiResult<Unit>

    // `isPermission` lets the account read the list as the content of a picker.
    @GET("site/site-list?isPermission=true")
    suspend fun sites(): ApiResult<List<JsonElement>>

    @GET("company-leave-policy/company-get-leave-policies")
    suspend fun leavePolicies(): ApiResult<List<JsonElement>>

    @GET("countries/list-states")
    suspend fun states(@Query("country_id") countryId: String): ApiResult<List<JsonElement>>

    @GET("countries/list-cities")
    suspend fun cities(@Query("state_id") stateId: String): ApiResult<List<JsonElement>>

    @GET("setting/v2/get-setting")
    suspend fun formDefaults(): ApiResult<EmployeeFormDefaults>

    @GET("setting/selfie-reminder")
    suspend fun selfieReminderSettings(@QueryMap query: Map<String, String>): ApiResult<SelfieReminderSettingsJson>

    @GET("gaurd/{id}/leave-policy/can-change")
    suspend fun leavePolicyChangeCheck(@Path("id") employeeId: String): ApiResult<LeavePolicyChangeCheck>

    @PUT("gaurd/{id}/leave-policy/change")
    suspend fun previewLeavePolicyChange(@Path("id") employeeId: String, @Body body: LeavePolicyIdBody): ApiResult<LeavePolicyChangePreview>

    @POST("gaurd/{id}/leave-policy/confirm")
    suspend fun confirmLeavePolicyChange(@Path("id") employeeId: String, @Body body: JsonObject): ApiResult<Unit>
}

internal interface AccountPasswordService {

    @POST("user/auth/reset-user-password")
    suspend fun resetPassword(@Body body: ResetUserPasswordBody): ApiResult<Unit>
}

class DefaultEmployeeRepository(client: ApiClient) : EmployeeRepository {

    private val service: EmployeeService = client.create()

    override suspend fun employees(page: Int, pageSize: Int, query: EmployeeQuery): Page<Employee> {
        val result = apiCall {
            service.employees(
                queryParams {
                    put("isPermission", true)
                    page(page, pageSize)
                    put("search", query.search?.trim()?.takeIf { it.isNotEmpty() })
                    put("isActive", query.isActive)
                    put("siteId", query.siteId?.takeIf { it.isNotEmpty() })
                    put("guardTypeId", query.employeeTypeId?.takeIf { it.isNotEmpty() })
                    if (query.expiredOnly) put("isExpire", 1)
                },
            )
        }
        // A row without an id can be neither opened nor acted on.
        return Page(decodeEach(result.data, Employee.serializer()).filter { !it.id.isNullOrEmpty() }, result.total)
    }

    override suspend fun employee(employeeId: String): Employee = apiCall { service.employee(employeeId) }.data

    override suspend fun create(draft: EmployeeDraft) {
        apiCall { service.create(draft.body(employeeId = null)) }
    }

    override suspend fun update(employeeId: String, draft: EmployeeDraft) {
        apiCall { service.update(draft.body(employeeId)) }
    }

    override suspend fun delete(employeeId: String) {
        apiCall { service.delete(employeeId) }
    }

    override suspend fun toggleStatus(employeeId: String) {
        apiCall { service.toggleStatus(employeeId) }
    }

    override suspend fun sendDocumentNotification(employeeId: String) {
        apiCall { service.sendDocumentNotification(EmployeeIdBody(employeeId)) }
    }

    override suspend fun types(page: Int, pageSize: Int, search: String?, isActive: Int?): Page<EmployeeType> {
        val result = apiCall {
            service.types(
                queryParams {
                    put("isPermission", true)
                    page(page, pageSize)
                    put("search", search?.trim()?.takeIf { it.isNotEmpty() })
                    put("isActive", isActive)
                },
            )
        }
        return Page(decodeEach(result.data, EmployeeType.serializer()).filter { !it.id.isNullOrEmpty() }, result.total)
    }

    // Without a page the server answers with every type.
    override suspend fun allTypes(isActive: Int?): List<EmployeeType> = types(page = 0, pageSize = 0, search = null, isActive = isActive).items

    override suspend fun createType(title: String) {
        apiCall { service.createType(EmployeeTypeTitleBody(title)) }
    }

    override suspend fun renameType(type: EmployeeType, title: String) {
        val id = type.id ?: return
        apiCall { service.renameType(EmployeeTypeChangeBody(id = id, title = title, isActive = type.isActive)) }
    }

    override suspend fun deleteType(typeId: String) {
        apiCall { service.deleteType(EmployeeTypeIdBody(typeId)) }
    }

    override suspend fun toggleType(typeId: String) {
        apiCall { service.toggleType(typeId) }
    }

    override suspend fun sites(): List<EmployeeSite> =
        decodeEach(apiCall { service.sites() }.data, EmployeeSite.serializer()).filter { !it.id.isNullOrEmpty() }

    override suspend fun leavePolicies(): List<LeavePolicyOption> =
        decodeEach(apiCall { service.leavePolicies() }.data, LeavePolicyOption.serializer()).filter { !it.id.isNullOrEmpty() }

    override suspend fun states(countryId: String): List<PlaceOption> =
        decodeEach(apiCall { service.states(countryId) }.data, PlaceOption.serializer()).filter { !it.id.isNullOrEmpty() }

    override suspend fun cities(stateId: String): List<PlaceOption> =
        decodeEach(apiCall { service.cities(stateId) }.data, PlaceOption.serializer()).filter { !it.id.isNullOrEmpty() }

    override suspend fun formDefaults(): EmployeeFormDefaults = apiCall { service.formDefaults() }.data

    override suspend fun selfieReminderSettings(skipsPermission: Boolean): SelfieReminderSettings = apiCall {
        service.selfieReminderSettings(queryParams { if (skipsPermission) put("isPermission", true) })
    }.data.settings()

    override suspend fun leavePolicyChangeCheck(employeeId: String): LeavePolicyChangeCheck =
        apiCall { service.leavePolicyChangeCheck(employeeId) }.data

    override suspend fun previewLeavePolicyChange(employeeId: String, policyId: String): LeavePolicyChangePreview =
        apiCall { service.previewLeavePolicyChange(employeeId, LeavePolicyIdBody(policyId)) }.data

    override suspend fun confirmLeavePolicyChange(employeeId: String, policyId: String, overrides: List<LeaveBalanceOverride>) {
        val body = buildJsonObject {
            put("newPolicyId", policyId)
            put("leaveBalanceOverrides", JsonArray(overrides.map(LeaveBalanceOverride::toJson)))
        }
        apiCall { service.confirmLeavePolicyChange(employeeId, body) }
    }
}

class DefaultAccountPasswordRepository(client: ApiClient) : AccountPasswordRepository {

    private val service: AccountPasswordService = client.create()

    override suspend fun resetPassword(userId: String, newPassword: String, confirmPassword: String) {
        apiCall { service.resetPassword(ResetUserPasswordBody(userId, newPassword, confirmPassword)) }
    }
}
