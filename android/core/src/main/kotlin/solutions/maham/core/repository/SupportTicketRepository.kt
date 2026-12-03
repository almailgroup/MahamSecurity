package solutions.maham.core.repository

import kotlinx.serialization.json.JsonElement
import okhttp3.ResponseBody
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Query
import retrofit2.http.QueryMap
import retrofit2.http.Streaming
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.model.ComplaintDefaultSites
import solutions.maham.core.model.RoleMember
import solutions.maham.core.model.SupportHistoryEntry
import solutions.maham.core.model.SupportMessage
import solutions.maham.core.model.SupportTicket
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.QueryParams
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.support.CreateSupportTicketBody
import solutions.maham.core.support.SupportAssignmentBody
import solutions.maham.core.support.SupportListArgs
import solutions.maham.core.support.SupportMessageBody

/**
 * What a ticket list asks for: whose tickets, and the search and filter of the list.
 *
 * @property reviewStatus the company's filter of its managed lists; [status] the ticket's own.
 */
data class SupportTicketQuery(
    val args: SupportListArgs = SupportListArgs(),
    val search: String? = null,
    val status: Int? = null,
    val reviewStatus: Int? = null,
)

/**
 * Support tickets: the lists, one ticket, its conversation and history, writing one, writing
 * in one, closing one, and the company's approval or assignment. Every call throws
 * [ApiException]; a refusal carries the server's translated text.
 */
interface SupportTicketRepository {

    /** One page of tickets, open ones first, then the newest. */
    suspend fun tickets(page: Int, pageSize: Int, query: SupportTicketQuery): Page<SupportTicket>

    /** Every ticket [tickets] would list for [query], as the bytes of an Excel or PDF file. */
    suspend fun export(query: SupportTicketQuery, format: ExportFormat): ByteArray

    suspend fun ticket(ticketId: String): SupportTicket

    /** One page of a ticket's messages, the newest first. */
    suspend fun messages(ticketId: String, page: Int, pageSize: Int): Page<SupportMessage>

    suspend fun create(body: CreateSupportTicketBody)

    suspend fun send(body: SupportMessageBody)

    suspend fun close(ticketId: String)

    /** Approves a waiting ticket and hands it on. The company only. */
    suspend fun approve(body: SupportAssignmentBody)

    /** Hands an escalated ticket to someone. */
    suspend fun assign(body: SupportAssignmentBody)

    suspend fun history(ticketId: String): List<SupportHistoryEntry>

    /** The company's roles that may handle tickets. */
    suspend fun roles(): List<AssignableRole>

    /** The staff members of the role [roleId]. */
    suspend fun members(roleId: String): List<RoleMember>

    /** The site management and site supervisors a ticket can go to instead of a role. */
    suspend fun defaultSites(ticketId: String): ComplaintDefaultSites
}

internal interface SupportTicketService {

    @GET("support/list-ticket")
    suspend fun tickets(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    /** Not encrypted. */
    @Streaming
    @GET("support/export-ticket")
    suspend fun export(@QueryMap query: Map<String, String>): ResponseBody

    @GET("support/ticket-details")
    suspend fun ticket(@Query("id") ticketId: String): ApiResult<SupportTicket>

    @GET("support/chat-list")
    suspend fun messages(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @POST("support/create-ticket")
    suspend fun create(@Body body: CreateSupportTicketBody): ApiResult<Unit>

    @POST("support/send-message")
    suspend fun send(@Body body: SupportMessageBody): ApiResult<Unit>

    @DELETE("support/close-ticket")
    suspend fun close(@Query("ticketId") ticketId: String): ApiResult<Unit>

    @POST("support/approve-ticket")
    suspend fun approve(@Body body: SupportAssignmentBody): ApiResult<Unit>

    @POST("support/assign-ticket")
    suspend fun assign(@Body body: SupportAssignmentBody): ApiResult<Unit>

    @GET("support/escalation-history")
    suspend fun history(@Query("ticketId") ticketId: String): ApiResult<List<JsonElement>>

    @GET("common/roles-list")
    suspend fun roles(@Query("module") module: String): ApiResult<List<JsonElement>>

    @GET("common/role-users")
    suspend fun members(@Query("roleId") roleId: String, @Query("module") module: String): ApiResult<List<JsonElement>>

    @GET("common/guard-default-site")
    suspend fun defaultSites(@Query("ticketId") ticketId: String): ApiResult<JsonElement>
}

class DefaultSupportTicketRepository(client: ApiClient) : SupportTicketRepository {

    private val service: SupportTicketService = client.create()

    override suspend fun tickets(page: Int, pageSize: Int, query: SupportTicketQuery): Page<SupportTicket> {
        val result = apiCall {
            service.tickets(
                queryParams {
                    page(page, pageSize)
                    putQuery(query)
                },
            )
        }
        return Page(decodeEach(result.data, SupportTicket.serializer()).filter { !it.ticketId.isNullOrEmpty() }, result.total)
    }

    override suspend fun export(query: SupportTicketQuery, format: ExportFormat): ByteArray = apiCall {
        // Read inside the call, so that a connection lost halfway reads as no connection.
        service.export(
            queryParams {
                putQuery(query)
                put("exportType", format.value)
            },
        ).use { it.bytes() }
    }

    private fun QueryParams.putQuery(query: SupportTicketQuery) {
        put("userType", query.args.userTypeQuery)
        put("search", query.search?.trim()?.takeIf { it.isNotEmpty() })
        put("status", query.status)
        put("reviewStatus", query.reviewStatus)
        put("listScope", query.args.listScope?.takeIf { it.isNotEmpty() })
    }

    override suspend fun ticket(ticketId: String): SupportTicket = apiCall { service.ticket(ticketId) }.data

    override suspend fun messages(ticketId: String, page: Int, pageSize: Int): Page<SupportMessage> {
        val result = apiCall {
            service.messages(
                queryParams {
                    put("ticketId", ticketId)
                    page(page, pageSize)
                },
            )
        }
        return Page(decodeEach(result.data, SupportMessage.serializer()), result.total)
    }

    override suspend fun create(body: CreateSupportTicketBody) {
        apiCall { service.create(body) }
    }

    override suspend fun send(body: SupportMessageBody) {
        apiCall { service.send(body) }
    }

    override suspend fun close(ticketId: String) {
        apiCall { service.close(ticketId) }
    }

    override suspend fun approve(body: SupportAssignmentBody) {
        apiCall { service.approve(body) }
    }

    override suspend fun assign(body: SupportAssignmentBody) {
        apiCall { service.assign(body) }
    }

    override suspend fun history(ticketId: String): List<SupportHistoryEntry> =
        decodeEach(apiCall { service.history(ticketId) }.data, SupportHistoryEntry.serializer())

    override suspend fun roles(): List<AssignableRole> =
        decodeEach(apiCall { service.roles(MODULE) }.data, AssignableRole.serializer())

    override suspend fun members(roleId: String): List<RoleMember> =
        decodeEach(apiCall { service.members(roleId, MODULE) }.data, RoleMember.serializer())

    override suspend fun defaultSites(ticketId: String): ComplaintDefaultSites =
        defaultSitesOf(apiCall { service.defaultSites(ticketId) }.data)

    private companion object {
        // The server's name for the support roles.
        const val MODULE = "support"
    }
}
