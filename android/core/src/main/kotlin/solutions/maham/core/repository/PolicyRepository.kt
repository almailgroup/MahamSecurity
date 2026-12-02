package solutions.maham.core.repository

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Query
import retrofit2.http.QueryMap
import solutions.maham.core.model.Policy
import solutions.maham.core.model.PolicyTemplate
import solutions.maham.core.model.RoleTemplate
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.paging.toPage
import solutions.maham.core.policy.PolicyListQuery

/**
 * The company's policies and the policies addressed to the caller. Every call throws
 * [ApiException]; a company role without the permission is refused with HTTP 406.
 */
interface PolicyRepository {

    /** One page of policies, newest first. */
    suspend fun policies(page: Int, pageSize: Int, query: PolicyListQuery): Page<Policy>

    /** The templates a policy can be based on: the first fifty, as the Flutter form loads them. */
    suspend fun templates(): List<PolicyTemplate>

    /** The roles a company policy can be addressed to. */
    suspend fun roles(): List<RoleTemplate>

    /** Creates a policy, or changes the one [PolicyRequest.id] names. */
    suspend fun save(request: PolicyRequest)

    suspend fun delete(policyId: String)

    /** Switches the policy between active and inactive. */
    suspend fun toggleStatus(policyId: String)
}

/**
 * The body of `POST policies/add-update-policy`.
 *
 * @property id empty for a new policy.
 * @property title the title in each language (`en`, `hi`, `ar`, `ur`); [description] likewise, as HTML.
 * @property roleCodes for a company policy the codes of its roles, or `all`; empty otherwise.
 * @property policyTemplate the template's id, or empty for none.
 */
@Serializable
data class PolicyRequest(
    @SerialName("_id") val id: String,
    val title: Map<String, String>,
    val description: Map<String, String>,
    val targetType: Int,
    val roleCodes: List<String>,
    val policyTemplate: String,
)

internal interface PolicyService {

    @GET("policies/get-policies")
    suspend fun policies(@QueryMap query: Map<String, String>): ApiResult<List<Policy>>

    @GET("policy-templates/get-policies")
    suspend fun templates(@QueryMap query: Map<String, String>): ApiResult<List<PolicyTemplate>>

    @GET("role/role-templates")
    suspend fun roles(): ApiResult<List<RoleTemplate>>

    @POST("policies/add-update-policy")
    suspend fun save(@Body body: PolicyRequest): ApiResult<Unit>

    @DELETE("policies/delete-policy")
    suspend fun delete(@Query("policyId") policyId: String): ApiResult<Unit>

    @PATCH("policies/policy-status")
    suspend fun toggleStatus(@Query("policyId") policyId: String): ApiResult<Unit>
}

class DefaultPolicyRepository(client: ApiClient) : PolicyRepository {

    private val service: PolicyService = client.create()

    override suspend fun policies(page: Int, pageSize: Int, query: PolicyListQuery): Page<Policy> = apiCall {
        val audience = query.filter.audience?.targetType
        service.policies(
            queryParams {
                page(page, pageSize)
                put("status", query.filter.status.query)
                put("type", query.type.query)
                // The Flutter app names the audience `userType`, which the server does not
                // read; `visibleTo` is what narrows the list there.
                put("userType", audience?.toString() ?: ALL)
                put("visibleTo", audience)
                put("search", query.search)
            },
        )
    }.toPage()

    override suspend fun templates(): List<PolicyTemplate> = apiCall {
        service.templates(
            queryParams {
                page(1, TEMPLATE_PAGE_SIZE)
                put("status", ALL)
                put("type", "template")
                put("userType", ALL)
            },
        )
    }.data

    override suspend fun roles(): List<RoleTemplate> = apiCall { service.roles() }.data

    override suspend fun save(request: PolicyRequest) {
        apiCall { service.save(request) }
    }

    override suspend fun delete(policyId: String) {
        apiCall { service.delete(policyId) }
    }

    override suspend fun toggleStatus(policyId: String) {
        apiCall { service.toggleStatus(policyId) }
    }

    private companion object {
        const val ALL = "all"
        const val TEMPLATE_PAGE_SIZE = 50
    }
}
