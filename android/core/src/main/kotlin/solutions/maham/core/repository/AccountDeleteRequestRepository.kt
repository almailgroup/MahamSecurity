package solutions.maham.core.repository

import kotlinx.serialization.Serializable
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.QueryMap
import solutions.maham.core.model.AccountDeleteRequest
import solutions.maham.core.model.AccountDeletionStatus
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.paging.toPage

/**
 * The account delete requests that wait for the viewer, and the decision on one. Every call
 * throws [ApiException].
 */
interface AccountDeleteRequestRepository {

    /**
     * One page of requests, newest first.
     *
     * @param search matched by the server against the requester's name.
     * @param requesterUserType only the requests of this account type; null for all of them.
     */
    suspend fun requests(page: Int, pageSize: Int, search: String?, requesterUserType: Int?): Page<AccountDeleteRequest>

    suspend fun approve(requestId: String)

    /** @param reason required by the server. */
    suspend fun reject(requestId: String, reason: String)
}

/** The body of `POST user/account-delete-request-approval-reject`: 2 approves, 3 rejects. */
@Serializable
data class AccountDeletionDecisionBody(val requestId: String, val status: Int, val rejectReason: String? = null)

internal interface AccountDeleteRequestService {

    @GET("user/account-delete-request-list")
    suspend fun requests(@QueryMap query: Map<String, String>): ApiResult<List<AccountDeleteRequest>>

    @POST("user/account-delete-request-approval-reject")
    suspend fun decide(@Body body: AccountDeletionDecisionBody): ApiResult<Unit>
}

class DefaultAccountDeleteRequestRepository(client: ApiClient) : AccountDeleteRequestRepository {

    private val service: AccountDeleteRequestService = client.create()

    override suspend fun requests(page: Int, pageSize: Int, search: String?, requesterUserType: Int?): Page<AccountDeleteRequest> =
        apiCall {
            service.requests(
                queryParams {
                    page(page, pageSize)
                    put("search", search?.takeIf { it.isNotEmpty() })
                    put("requesterUserType", requesterUserType)
                },
            )
        }.toPage()

    override suspend fun approve(requestId: String) {
        apiCall { service.decide(AccountDeletionDecisionBody(requestId, AccountDeletionStatus.APPROVED.value)) }
    }

    override suspend fun reject(requestId: String, reason: String) {
        apiCall { service.decide(AccountDeletionDecisionBody(requestId, AccountDeletionStatus.REJECTED.value, reason)) }
    }
}
