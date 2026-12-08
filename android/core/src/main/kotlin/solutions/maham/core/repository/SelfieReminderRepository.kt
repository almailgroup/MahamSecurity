package solutions.maham.core.repository

import okhttp3.ResponseBody
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.QueryMap
import retrofit2.http.Streaming
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.CheckedInGuard
import solutions.maham.core.model.SelfieRequest
import solutions.maham.core.model.SelfieReminderActions
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.QueryParams
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.paging.toPage
import solutions.maham.core.selfie.RevokeAttendanceAction
import solutions.maham.core.selfie.SelfieReminderQuery
import solutions.maham.core.selfie.SelfieReviewBody
import solutions.maham.core.selfie.SelfieRevokeBody
import solutions.maham.core.selfie.SelfieSendBody

/** The reviewer's side of selfie reminders. Every call throws [ApiException] with the server's text. */
interface SelfieReminderRepository {

    /** One page of a tab of the requests (a site supervisor's sites only), within the query's filter. */
    suspend fun reminders(page: Int, pageSize: Int, query: SelfieReminderQuery): Page<SelfieRequest>

    /** Every request [reminders] would list for [query], as the bytes of an Excel or PDF file. */
    suspend fun exportReminders(query: SelfieReminderQuery, format: ExportFormat): ByteArray

    /** The history of a request and the decisions already taken on the same shift and day. */
    suspend fun actions(reminderId: String): SelfieReminderActions

    /**
     * Approves or rejects a missed request. A site supervisor's answer is the site's
     * recommendation; the company's decides.
     */
    suspend fun review(reminderId: String, body: SelfieReviewBody)

    /** Revokes a rejection that decides the guard's day; [action] says what the day becomes. */
    suspend fun revoke(reminderId: String, reason: String, action: RevokeAttendanceAction)

    /** Sends a reminder now. The server refuses one sent to the same guard too recently. */
    suspend fun send(body: SelfieSendBody)

    /** The guards checked in right now, whom a reminder can be sent to. */
    suspend fun checkedInGuards(): List<CheckedInGuard>
}

internal interface SelfieReminderService {

    @GET("selfie-reminders/missed")
    suspend fun reminders(@QueryMap query: Map<String, String>): ApiResult<List<SelfieRequest>>

    /** Not encrypted. */
    @Streaming
    @GET("selfie-reminders/missed/export")
    suspend fun export(@QueryMap query: Map<String, String>): ResponseBody

    @GET("selfie-reminders/{id}/action-history")
    suspend fun actions(@Path("id") id: String): ApiResult<SelfieReminderActions>

    @POST("selfie-reminders/{id}/review")
    suspend fun review(@Path("id") id: String, @Body body: SelfieReviewBody): ApiResult<Unit>

    @POST("selfie-reminders/{id}/revoke")
    suspend fun revoke(@Path("id") id: String, @Body body: SelfieRevokeBody): ApiResult<Unit>

    @POST("selfie-reminders/send")
    suspend fun send(@Body body: SelfieSendBody): ApiResult<Unit>

    @GET("selfie-reminders/checked-in-guards")
    suspend fun checkedInGuards(): ApiResult<List<CheckedInGuard>>
}

class DefaultSelfieReminderRepository(client: ApiClient) : SelfieReminderRepository {

    private val service: SelfieReminderService = client.create()

    override suspend fun reminders(page: Int, pageSize: Int, query: SelfieReminderQuery): Page<SelfieRequest> = apiCall {
        service.reminders(
            queryParams {
                page(page, pageSize)
                putQuery(query)
            },
        )
    }.toPage()

    override suspend fun exportReminders(query: SelfieReminderQuery, format: ExportFormat): ByteArray = apiCall {
        // Read inside the call, so that a connection lost halfway reads as no connection.
        service.export(
            queryParams {
                put("exportType", format.value)
                putQuery(query)
            },
        ).use { it.bytes() }
    }

    // The Flutter list sends the range under both pairs of names; the list reads `fromDate` and
    // `toDate`, older servers read the other pair.
    private fun QueryParams.putQuery(query: SelfieReminderQuery) {
        val from = query.filter.fromDate?.toString()
        val to = query.filter.toDate?.toString()
        put("search", query.search?.trim()?.lowercase()?.ifEmpty { null })
        put("siteId", query.filter.site?.id?.ifEmpty { null })
        put("startDate", from)
        put("endDate", to)
        put("fromDate", from)
        put("toDate", to)
        put("listType", query.listType.value)
        put("assigneeUserType", query.workforce?.accountType?.value)
    }

    override suspend fun actions(reminderId: String): SelfieReminderActions = apiCall { service.actions(reminderId) }.data

    override suspend fun review(reminderId: String, body: SelfieReviewBody) {
        apiCall { service.review(reminderId, body) }
    }

    override suspend fun revoke(reminderId: String, reason: String, action: RevokeAttendanceAction) {
        apiCall { service.revoke(reminderId, SelfieRevokeBody(revokeReason = reason.trim(), attendanceAction = action.value)) }
    }

    override suspend fun send(body: SelfieSendBody) {
        apiCall { service.send(body) }
    }

    override suspend fun checkedInGuards(): List<CheckedInGuard> =
        apiCall { service.checkedInGuards() }.data.filterNot { it.id.isNullOrBlank() }
}
