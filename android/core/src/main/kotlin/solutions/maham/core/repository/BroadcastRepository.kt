package solutions.maham.core.repository

import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.QueryMap
import solutions.maham.core.broadcast.BroadcastOption
import solutions.maham.core.broadcast.EmailDraft
import solutions.maham.core.broadcast.NotificationDraft
import solutions.maham.core.broadcast.SentEmail
import solutions.maham.core.broadcast.SentEmailQuery
import solutions.maham.core.broadcast.SentNotification
import solutions.maham.core.model.RoleTemplate
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page

/**
 * Notifications and emails the company sends from Settings, and the roles and people they can
 * go to. A company role needs `company_send_notification_list` (or `company_send_email_list`)
 * to read a list and the add key to send. Every call throws [ApiException]; a refusal carries
 * the server's translated text.
 */
interface BroadcastRepository {

    /** The staff roles a notification or an email can name. */
    suspend fun roles(): List<RoleTemplate>

    /** The active site accounts. */
    suspend fun sites(): List<BroadcastOption>

    /** Every site supervisor. */
    suspend fun supervisors(): List<BroadcastOption>

    /**
     * The employees the user may see. The notification form offers only active ones; the email
     * form offers every one, as the Flutter forms ask (`getGuardList(page: 0)` for emails).
     */
    suspend fun employees(activeOnly: Boolean): List<BroadcastOption>

    /** One page of the sent notifications, newest first. */
    suspend fun notifications(page: Int, pageSize: Int, search: String?): Page<SentNotification>

    suspend fun sendNotification(draft: NotificationDraft)

    /** The same notification again, to the same people; the server stores it as a new one. */
    suspend fun resendNotification(notificationId: String)

    /** One page of the sent emails, newest first. */
    suspend fun emails(page: Int, pageSize: Int, query: SentEmailQuery): Page<SentEmail>

    suspend fun sendEmail(draft: EmailDraft)
}

internal interface BroadcastService {

    @GET("send-notification/roles")
    suspend fun roles(): ApiResult<List<JsonElement>>

    @GET("site/site-list")
    suspend fun sites(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @GET("site-supervisor/list")
    suspend fun supervisors(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @GET("gaurd/guard-list")
    suspend fun employees(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @GET("send-notification/list")
    suspend fun notifications(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @POST("send-notification/send")
    suspend fun sendNotification(@Body body: JsonObject): ApiResult<Unit>

    @POST("send-notification/resend")
    suspend fun resendNotification(@Body body: JsonObject): ApiResult<Unit>

    @GET("send-email/list")
    suspend fun emails(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @POST("send-email/send")
    suspend fun sendEmail(@Body body: JsonObject): ApiResult<Unit>
}

class DefaultBroadcastRepository(client: ApiClient) : BroadcastRepository {

    private val service: BroadcastService = client.create()

    override suspend fun roles(): List<RoleTemplate> =
        decodeEach(apiCall { service.roles() }.data, RoleTemplate.serializer()).filter { !it.id.isNullOrEmpty() }

    override suspend fun sites(): List<BroadcastOption> =
        options(apiCall { service.sites(queryParams { put("isPermission", true); put("isActive", 1) }) }.data)

    // Page zero is the server's "everyone": it pages only when both numbers are above zero.
    override suspend fun supervisors(): List<BroadcastOption> =
        options(apiCall { service.supervisors(queryParams { put("page", 0); put("limit", 10) }) }.data)

    override suspend fun employees(activeOnly: Boolean): List<BroadcastOption> =
        options(
            apiCall {
                service.employees(
                    queryParams {
                        put("isPermission", true)
                        if (activeOnly) put("isActive", 1)
                    },
                )
            }.data,
        )

    override suspend fun notifications(page: Int, pageSize: Int, search: String?): Page<SentNotification> {
        val result = apiCall {
            service.notifications(
                queryParams {
                    page(page, pageSize)
                    put("search", search?.trim()?.takeIf { it.isNotEmpty() })
                },
            )
        }
        return Page(decodeEach(result.data, SentNotification.serializer()).filter { !it.id.isNullOrEmpty() }, result.total)
    }

    override suspend fun sendNotification(draft: NotificationDraft) {
        apiCall { service.sendNotification(draft.body()) }
    }

    override suspend fun resendNotification(notificationId: String) {
        apiCall { service.resendNotification(buildJsonObject { put("notificationId", notificationId) }) }
    }

    override suspend fun emails(page: Int, pageSize: Int, query: SentEmailQuery): Page<SentEmail> {
        val result = apiCall {
            service.emails(
                queryParams {
                    page(page, pageSize)
                    put("search", query.search?.trim()?.takeIf { it.isNotEmpty() })
                    put("targetType", query.target?.value)
                    put("fromDate", query.fromDate)
                    put("toDate", query.toDate)
                },
            )
        }
        return Page(decodeEach(result.data, SentEmail.serializer()).filter { !it.id.isNullOrEmpty() }, result.total)
    }

    override suspend fun sendEmail(draft: EmailDraft) {
        apiCall { service.sendEmail(draft.body()) }
    }

    private fun options(elements: List<JsonElement>): List<BroadcastOption> =
        decodeEach(elements, BroadcastOption.serializer()).filter { !it.id.isNullOrEmpty() }
}
