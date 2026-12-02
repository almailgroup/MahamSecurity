package solutions.maham.core.repository

import kotlinx.serialization.Serializable
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.PUT
import retrofit2.http.Path
import retrofit2.http.QueryMap
import solutions.maham.core.model.ProfileUpdateRequest
import solutions.maham.core.model.ProfileUpdateStatus
import solutions.maham.core.model.SiteOption
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.paging.toPage
import solutions.maham.core.profileupdate.ProfileUpdateQuery

/**
 * Employees' requests to change their profile, for those who review them. Every call throws
 * [ApiException]; a company role without the permission is refused with HTTP 406.
 */
interface ProfileUpdateRequestRepository {

    /** One page of requests, newest first. */
    suspend fun requests(page: Int, pageSize: Int, query: ProfileUpdateQuery): Page<ProfileUpdateRequest>

    suspend fun request(requestId: String): ProfileUpdateRequest

    suspend fun approve(requestId: String)

    suspend fun reject(requestId: String, reason: String)

    /** Every site of the company, for the filter. */
    suspend fun sites(): List<SiteOption>
}

/** The body of `PUT profile-update-requests/<id>/action`: 1 approves, 2 rejects with a reason. */
@Serializable
data class ProfileUpdateDecisionBody(val action: Int, val rejectionReason: String? = null)

internal interface ProfileUpdateRequestService {

    @GET("profile-update-requests")
    suspend fun requests(@QueryMap query: Map<String, String>): ApiResult<List<ProfileUpdateRequest>>

    /** The server answers the request itself, without the usual wrapper. */
    @GET("profile-update-requests/{id}")
    suspend fun request(@Path("id") requestId: String): ApiResult<ProfileUpdateRequest>

    @PUT("profile-update-requests/{id}/action")
    suspend fun decide(@Path("id") requestId: String, @Body body: ProfileUpdateDecisionBody): ApiResult<Unit>

    // `isPermission` lets the account read the list as the content of a picker.
    @GET("site/site-list?isPermission=true")
    suspend fun sites(): ApiResult<List<SiteOption>>
}

class DefaultProfileUpdateRequestRepository(client: ApiClient) : ProfileUpdateRequestRepository {

    private val service: ProfileUpdateRequestService = client.create()

    override suspend fun requests(page: Int, pageSize: Int, query: ProfileUpdateQuery): Page<ProfileUpdateRequest> = apiCall {
        val filter = query.filter
        service.requests(
            queryParams {
                page(page, pageSize)
                put("companyStatus", filter.companyStatus?.value)
                put("siteStatus", filter.siteStatus?.value)
                put("siteId", filter.site?.id)
                put("search", query.search)
                // The Flutter app sends `fromDate` and `toDate`, which the server does not read;
                // `startDate` and `endDate` are what narrow the list there.
                put("fromDate", filter.fromDate?.toString())
                put("toDate", filter.toDate?.toString())
                put("startDate", filter.fromDate?.toString())
                put("endDate", filter.toDate?.toString())
            },
        )
    }.toPage()

    override suspend fun request(requestId: String): ProfileUpdateRequest = apiCall { service.request(requestId) }.data

    override suspend fun approve(requestId: String) {
        apiCall { service.decide(requestId, ProfileUpdateDecisionBody(ProfileUpdateStatus.APPROVED.value)) }
    }

    override suspend fun reject(requestId: String, reason: String) {
        apiCall { service.decide(requestId, ProfileUpdateDecisionBody(ProfileUpdateStatus.REJECTED.value, reason)) }
    }

    override suspend fun sites(): List<SiteOption> = apiCall { service.sites() }.data.filter { !it.id.isNullOrEmpty() }
}
