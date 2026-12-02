package solutions.maham.core.repository

import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query
import retrofit2.http.QueryMap
import solutions.maham.core.model.PeerColleagues
import solutions.maham.core.model.PeerPerson
import solutions.maham.core.model.PeerVerification
import solutions.maham.core.model.SiteOption
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.peer.PeerAssignBody
import solutions.maham.core.peer.PeerCloseBody
import solutions.maham.core.peer.PeerReassignBody
import solutions.maham.core.peer.PeerSubmitBody
import solutions.maham.core.peer.PeerVerificationQuery

/** Peer verifications: the reviewers' list and actions, and the guard's answers. Every call throws [ApiException]. */
interface PeerVerificationRepository {

    /** One page of the checks of the caller's company (a site supervisor's sites only), newest first. */
    suspend fun verifications(page: Int, pageSize: Int, query: PeerVerificationQuery): Page<PeerVerification>

    /** The active sites the list's filter offers. */
    suspend fun filterSites(): List<SiteOption>

    /** The sites the caller may assign checks for. */
    suspend fun sites(): List<PeerPerson>

    /** The guards checked in at [siteId] right now. */
    suspend fun checkedInGuards(siteId: String): List<PeerPerson>

    /**
     * The colleagues who may be asked about [guardId]: checked in at the same site, not on leave
     * or week off. For an "assign again", [peerVerificationId] names the check, whose site is
     * then used; otherwise [siteId] may name the site.
     */
    suspend fun colleagues(guardId: String, peerVerificationId: String?, siteId: String?): PeerColleagues

    /** Starts a check. The server refuses a second pending check for the same guard. */
    suspend fun assign(body: PeerAssignBody)

    /** Asks new colleagues about a failed check, with a new deadline. */
    suspend fun reassign(peerVerificationId: String, body: PeerReassignBody)

    suspend fun close(peerVerificationId: String, reviewNote: String?)

    /** For a guard: the pending checks they were asked to answer, soonest deadline first. */
    suspend fun assigned(): List<PeerVerification>

    /** For a guard: the photo or the note, sent from where they stand. */
    suspend fun submit(body: PeerSubmitBody)
}

internal interface PeerVerificationService {

    @GET("peer-verifications")
    suspend fun verifications(@QueryMap query: Map<String, String>): ApiResult<List<PeerVerification>>

    @GET("site/site-list?isPermission=true&isActive=1")
    suspend fun filterSites(): ApiResult<List<SiteOption>>

    @GET("peer-verifications/sites")
    suspend fun sites(): ApiResult<List<PeerPerson>>

    @GET("peer-verifications/checked-in-guards")
    suspend fun checkedInGuards(@Query("siteId") siteId: String): ApiResult<List<PeerPerson>>

    @GET("peer-verifications/colleagues")
    suspend fun colleagues(@QueryMap query: Map<String, String>): ApiResult<PeerColleagues>

    @POST("peer-verifications")
    suspend fun assign(@Body body: PeerAssignBody): ApiResult<Unit>

    @POST("peer-verifications/{id}/reassign")
    suspend fun reassign(@Path("id") id: String, @Body body: PeerReassignBody): ApiResult<Unit>

    @POST("peer-verifications/{id}/close")
    suspend fun close(@Path("id") id: String, @Body body: PeerCloseBody): ApiResult<Unit>

    @GET("peer-verifications/assigned")
    suspend fun assigned(): ApiResult<List<PeerVerification>>

    @POST("peer-verifications/submit")
    suspend fun submit(@Body body: PeerSubmitBody): ApiResult<Unit>
}

class DefaultPeerVerificationRepository(client: ApiClient) : PeerVerificationRepository {

    private val service: PeerVerificationService = client.create()

    override suspend fun verifications(page: Int, pageSize: Int, query: PeerVerificationQuery): Page<PeerVerification> {
        val result = apiCall {
            service.verifications(
                queryParams {
                    page(page, pageSize)
                    put("search", query.search)
                    put("siteId", query.filter.site?.id?.ifEmpty { null })
                    put("status", query.filter.status?.value)
                    put("fromDate", query.filter.fromDate?.toString())
                    put("toDate", query.filter.toDate?.toString())
                },
            )
        }
        // A row without an id can be neither opened nor acted on; the Flutter parser drops it too.
        return Page(result.data.withIds(), result.total)
    }

    override suspend fun filterSites(): List<SiteOption> = apiCall { service.filterSites() }.data

    override suspend fun sites(): List<PeerPerson> = apiCall { service.sites() }.data.filter { it.isSomebody }

    override suspend fun checkedInGuards(siteId: String): List<PeerPerson> =
        apiCall { service.checkedInGuards(siteId) }.data.filter { it.isSomebody }

    override suspend fun colleagues(guardId: String, peerVerificationId: String?, siteId: String?): PeerColleagues {
        val found = apiCall {
            service.colleagues(
                queryParams {
                    put("guardId", guardId)
                    put("peerVerificationId", peerVerificationId?.ifEmpty { null })
                    put("siteId", siteId?.ifEmpty { null })
                },
            )
        }.data
        return found.copy(colleagues = found.colleagues.filter { it.isSomebody })
    }

    override suspend fun assign(body: PeerAssignBody) {
        apiCall { service.assign(body) }
    }

    override suspend fun reassign(peerVerificationId: String, body: PeerReassignBody) {
        apiCall { service.reassign(peerVerificationId, body) }
    }

    override suspend fun close(peerVerificationId: String, reviewNote: String?) {
        apiCall { service.close(peerVerificationId, PeerCloseBody(reviewNote?.trim()?.ifEmpty { null })) }
    }

    override suspend fun assigned(): List<PeerVerification> = apiCall { service.assigned() }.data.withIds()

    override suspend fun submit(body: PeerSubmitBody) {
        apiCall { service.submit(body) }
    }

    private fun List<PeerVerification>.withIds() = filterNot { it.id.isNullOrBlank() }
}
