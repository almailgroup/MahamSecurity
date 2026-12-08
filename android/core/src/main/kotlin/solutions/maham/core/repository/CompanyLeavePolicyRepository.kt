package solutions.maham.core.repository

import kotlin.coroutines.cancellation.CancellationException
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Query
import retrofit2.http.QueryMap
import solutions.maham.core.leavepolicy.CompanyLeavePolicy
import solutions.maham.core.leavepolicy.CompanyLeavePolicyDraft
import solutions.maham.core.leavepolicy.CompanyLeaveType
import solutions.maham.core.leavepolicy.CompanyLeaveTypeDraft
import solutions.maham.core.leavepolicy.LeavePolicyAudience
import solutions.maham.core.leavepolicy.LeavePolicyQuery
import solutions.maham.core.leavepolicy.LeaveYearType
import solutions.maham.core.model.LeaveTypeOption
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page

/**
 * The company's leave policies under the profile menu. A company role reads them with
 * `leave_policy_list` and changes them with `leave_policy_list` and `leave_policy_upsert`.
 * Every call but [canAddPolicy] throws [ApiException] with the server's text.
 */
interface CompanyLeavePolicyRepository {

    /** The policies, newest first. */
    suspend fun policies(page: Int, pageSize: Int, query: LeavePolicyQuery): Page<CompanyLeavePolicy>

    /** Every type of a policy. */
    suspend fun leaveTypes(policyId: String): List<CompanyLeaveType>

    /**
     * Whether a policy of [yearType] may be added for [audience]. A refusal of the question (400)
     * counts as yes and any other failure as no, as in the Flutter app.
     */
    suspend fun canAddPolicy(yearType: LeaveYearType, audience: LeavePolicyAudience): Boolean

    suspend fun addPolicy(draft: CompanyLeavePolicyDraft)

    suspend fun addLeaveType(draft: CompanyLeaveTypeDraft, policyId: String)

    suspend fun updateLeaveType(draft: CompanyLeaveTypeDraft, leaveTypeId: String)

    /** Turns a type on or off. */
    suspend fun toggleLeaveTypeStatus(leaveTypeId: String)
}

internal interface CompanyLeavePolicyService {

    @GET("company-leave-policy/company-get-leave-policies")
    suspend fun policies(@QueryMap query: Map<String, String>): ApiResult<List<CompanyLeavePolicy>>

    @GET("company-leave-policy/company-get-leave-types")
    suspend fun leaveTypes(@Query("policyId") policyId: String): ApiResult<List<LeaveTypeOption>>

    @GET("company-leave-policy/company-check-leave-year-type")
    suspend fun checkYearType(@QueryMap query: Map<String, String>): ApiResult<JsonElement>

    @POST("company-leave-policy/company-add-leave-policy")
    suspend fun addPolicy(@Body body: JsonObject): ApiResult<Unit>

    @POST("company-leave-policy/company-add-leave-type")
    suspend fun addLeaveType(@Query("policyId") policyId: String, @Body body: JsonObject): ApiResult<Unit>

    @PUT("company-leave-policy/company-update-leave-type")
    suspend fun updateLeaveType(@Query("leaveTypeId") leaveTypeId: String, @Body body: JsonObject): ApiResult<Unit>

    @PATCH("company-leave-policy/company-update-leave-type-status")
    suspend fun toggleStatus(@Query("leaveTypeId") leaveTypeId: String): ApiResult<Unit>
}

class DefaultCompanyLeavePolicyRepository(client: ApiClient) : CompanyLeavePolicyRepository {

    private val service: CompanyLeavePolicyService = client.create()

    override suspend fun policies(page: Int, pageSize: Int, query: LeavePolicyQuery): Page<CompanyLeavePolicy> {
        val result = apiCall {
            service.policies(
                queryParams {
                    page(page, pageSize)
                    query.search?.trim()?.takeIf { it.isNotEmpty() }?.let { put("search", it) }
                    query.yearType?.let { put("leaveYearType", it.code) }
                },
            )
        }
        return Page(result.data.filter { !it.id.isNullOrEmpty() }, result.total)
    }

    override suspend fun leaveTypes(policyId: String): List<CompanyLeaveType> =
        apiCall { service.leaveTypes(policyId) }.data.mapNotNull(CompanyLeaveType::of)

    override suspend fun canAddPolicy(yearType: LeaveYearType, audience: LeavePolicyAudience): Boolean = try {
        val answer = apiCall {
            service.checkYearType(queryParams { put("leaveYearType", yearType.code); put("applicableFor", audience.code) })
        }.data
        isFree(answer)
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (refused: ApiException.Http) {
        refused.status == 400
    } catch (_: Exception) {
        false
    }

    /** `{exists}` inside `data`, a bare flag, or the whole body with `success` when `data` is missing. */
    private fun isFree(answer: JsonElement): Boolean = when (answer) {
        is JsonObject -> when {
            "exists" in answer -> (answer["exists"] as? JsonPrimitive)?.booleanOrNull != true
            "success" in answer -> (answer["success"] as? JsonPrimitive)?.booleanOrNull == true
            else -> true
        }
        is JsonPrimitive -> answer.booleanOrNull != true
        else -> true
    }

    override suspend fun addPolicy(draft: CompanyLeavePolicyDraft) {
        apiCall { service.addPolicy(draft.body()) }
    }

    override suspend fun addLeaveType(draft: CompanyLeaveTypeDraft, policyId: String) {
        apiCall { service.addLeaveType(policyId, draft.body()) }
    }

    override suspend fun updateLeaveType(draft: CompanyLeaveTypeDraft, leaveTypeId: String) {
        apiCall { service.updateLeaveType(leaveTypeId, draft.body()) }
    }

    override suspend fun toggleLeaveTypeStatus(leaveTypeId: String) {
        apiCall { service.toggleStatus(leaveTypeId) }
    }
}
