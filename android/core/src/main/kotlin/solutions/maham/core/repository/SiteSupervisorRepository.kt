package solutions.maham.core.repository

import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Query
import retrofit2.http.QueryMap
import solutions.maham.core.employee.LeavePolicyOption
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.sitesupervisor.SiteSupervisor
import solutions.maham.core.sitesupervisor.SiteSupervisorDraft
import solutions.maham.core.sitesupervisor.SiteSupervisorQuery

/**
 * The company's site supervisors, and the leave policies made for them. Every call throws
 * [ApiException]; a refusal carries the server's translated text. A change of leave policy goes
 * through the employee endpoints of [EmployeeRepository], which serve supervisors too.
 */
interface SiteSupervisorRepository {

    suspend fun supervisors(page: Int, pageSize: Int, query: SiteSupervisorQuery): Page<SiteSupervisor>

    suspend fun supervisor(supervisorId: String): SiteSupervisor

    suspend fun create(draft: SiteSupervisorDraft)

    suspend fun update(supervisorId: String, draft: SiteSupervisorDraft)

    suspend fun delete(supervisorId: String)

    /** Switches the supervisor on or off, whichever they are not. */
    suspend fun toggleStatus(supervisorId: String)

    /** The leave policies a site supervisor can be given (`usableFor` 2). */
    suspend fun leavePolicies(): List<LeavePolicyOption>
}

internal interface SiteSupervisorService {

    @GET("site-supervisor/list")
    suspend fun supervisors(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @GET("site-supervisor/get")
    suspend fun supervisor(@Query("siteSupervisorId") supervisorId: String): ApiResult<SiteSupervisor>

    @POST("site-supervisor/add")
    suspend fun create(@Body body: JsonObject): ApiResult<Unit>

    @PUT("site-supervisor/update")
    suspend fun update(@Body body: JsonObject): ApiResult<Unit>

    @DELETE("site-supervisor/delete")
    suspend fun delete(@Query("siteSupervisorId") supervisorId: String): ApiResult<Unit>

    @PATCH("site-supervisor/status")
    suspend fun toggleStatus(@Query("siteSupervisorId") supervisorId: String): ApiResult<Unit>

    // Every policy in one page, as the Flutter form asks; `isPermission` lets the form read them without the policy keys.
    @GET("company-leave-policy/company-get-leave-policies?page=1&limit=500&usableFor=2&isPermission=true")
    suspend fun leavePolicies(): ApiResult<List<JsonElement>>
}

class DefaultSiteSupervisorRepository(client: ApiClient) : SiteSupervisorRepository {

    private val service: SiteSupervisorService = client.create()

    override suspend fun supervisors(page: Int, pageSize: Int, query: SiteSupervisorQuery): Page<SiteSupervisor> {
        val result = apiCall {
            service.supervisors(
                queryParams {
                    page(page, pageSize)
                    put("search", query.search?.trim()?.takeIf { it.isNotEmpty() })
                    put("isActive", query.isActive)
                    if (query.skipsPermissionCheck) put("isPermission", true)
                },
            )
        }
        // A row without an id can be neither opened nor acted on.
        return Page(decodeEach(result.data, SiteSupervisor.serializer()).filter { !it.id.isNullOrEmpty() }, result.total)
    }

    override suspend fun supervisor(supervisorId: String): SiteSupervisor = apiCall { service.supervisor(supervisorId) }.data

    override suspend fun create(draft: SiteSupervisorDraft) {
        apiCall { service.create(draft.body(supervisorId = null)) }
    }

    override suspend fun update(supervisorId: String, draft: SiteSupervisorDraft) {
        apiCall { service.update(draft.body(supervisorId)) }
    }

    override suspend fun delete(supervisorId: String) {
        apiCall { service.delete(supervisorId) }
    }

    override suspend fun toggleStatus(supervisorId: String) {
        apiCall { service.toggleStatus(supervisorId) }
    }

    override suspend fun leavePolicies(): List<LeavePolicyOption> =
        decodeEach(apiCall { service.leavePolicies() }.data, LeavePolicyOption.serializer()).filter { !it.id.isNullOrEmpty() }
}
