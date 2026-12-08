package solutions.maham.core.repository

import java.time.ZoneId
import kotlin.time.Instant
import kotlinx.serialization.json.JsonElement
import okhttp3.ResponseBody
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Path
import retrofit2.http.QueryMap
import retrofit2.http.Streaming
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.Visitor
import solutions.maham.core.model.VisitorHistory
import solutions.maham.core.model.VisitorJson
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.QueryParams
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.visitor.VisitorDraft
import solutions.maham.core.visitor.VisitorListQuery
import solutions.maham.core.visitor.VisitorRequest
import solutions.maham.core.visitor.VisitorScanBody

/**
 * The visitor log: the visitors a guard registered or scanned, or those of the caller's sites;
 * registering, changing, deleting and scanning them. Every call throws [ApiException]; a
 * refusal carries the server's translated text.
 */
interface VisitorRepository {

    /** One page of the log, newest first. A company role needs `visitor_list`. */
    suspend fun visitors(page: Int, pageSize: Int, query: VisitorListQuery): Page<Visitor>

    /** Every visitor [visitors] would list for [query], as the bytes of an Excel or PDF file. */
    suspend fun exportVisitors(query: VisitorListQuery, format: ExportFormat): ByteArray

    /**
     * A visitor with its pages and vehicle photos, and every scan of the pass. [visitorId] may be
     * the record id or the pass code.
     */
    suspend fun history(visitorId: String): VisitorHistory

    /** Registers a visitor at the site of the guard's running schedule. Guards only, while checked in. */
    suspend fun add(request: VisitorRequest)

    /** Changes a visitor who has not checked out. Guards only, while checked in at the visitor's site. */
    suspend fun update(request: VisitorRequest)

    suspend fun delete(visitorId: String)

    /**
     * Records a scan of the pass [visitorId] (a record id or a pass code) at [location]. Guards
     * only, while checked in at the visitor's site. Answers with the visitor and its scans.
     */
    suspend fun scan(visitorId: String, location: String): VisitorHistory
}

/** What a one-tap [checkOut] came to. */
sealed interface VisitorCheckOut {

    /** The check-out was saved. */
    data object Saved : VisitorCheckOut

    /** The server no longer has the visitor; nothing was sent. */
    data object Gone : VisitorCheckOut

    /**
     * Nothing was sent: [visitor], as read again, has neither a civil ID nor a passport, with its
     * pages, that the server takes. The edit form completes it.
     */
    data class Incomplete(val visitor: Visitor) : VisitorCheckOut
}

/**
 * "Check-out" on a visitor still inside: the visitor is read again from the endpoint the edit
 * form loads it from, for its numbers and pages, then the update sends its id, the check-out at
 * [now] on the company's clock [zone] and one identity with its pages
 * ([VisitorDraft.checkOutRequest]).
 */
suspend fun VisitorRepository.checkOut(visitorId: String, now: Instant, zone: ZoneId): VisitorCheckOut {
    val stored = history(visitorId).visitor ?: return VisitorCheckOut.Gone
    val request = VisitorDraft.checkOutRequest(stored, now, zone) ?: return VisitorCheckOut.Incomplete(stored)
    update(request)
    return VisitorCheckOut.Saved
}

internal interface VisitorService {

    @GET("visitor/get-visitors")
    suspend fun visitors(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    /** Not encrypted. */
    @Streaming
    @GET("visitor/export")
    suspend fun export(@QueryMap query: Map<String, String>): ResponseBody

    @GET("visitor/scan-history/{id}")
    suspend fun history(@Path("id") visitorId: String): ApiResult<JsonElement>

    @POST("visitor/add-visitor")
    suspend fun add(@Body body: VisitorRequest): ApiResult<Unit>

    @PUT("visitor/update-visitor")
    suspend fun update(@Body body: VisitorRequest): ApiResult<Unit>

    @DELETE("visitor/delete-visitor/{id}")
    suspend fun delete(@Path("id") visitorId: String): ApiResult<Unit>

    @POST("visitor/scan")
    suspend fun scan(@Body body: VisitorScanBody): ApiResult<JsonElement>
}

class DefaultVisitorRepository(client: ApiClient) : VisitorRepository {

    private val service: VisitorService = client.create()

    override suspend fun visitors(page: Int, pageSize: Int, query: VisitorListQuery): Page<Visitor> {
        val result = apiCall {
            service.visitors(
                queryParams {
                    page(page, pageSize)
                    putListQuery(query)
                },
            )
        }
        return Page(VisitorJson.visitors(result.data), result.total)
    }

    override suspend fun exportVisitors(query: VisitorListQuery, format: ExportFormat): ByteArray = apiCall {
        // Read inside the call, so that a connection lost halfway reads as no connection.
        service.export(
            queryParams {
                putListQuery(query)
                put("exportType", format.value)
            },
        ).use { it.bytes() }
    }

    private fun QueryParams.putListQuery(query: VisitorListQuery) {
        put("search", query.search?.trim()?.takeIf { it.isNotEmpty() })
        put("guardId", query.filter.employee?.id)
        put("siteId", query.siteId)
        put("fromDate", query.filter.fromDate?.toString())
        put("toDate", query.filter.toDate?.toString())
    }

    override suspend fun history(visitorId: String): VisitorHistory =
        VisitorJson.history(apiCall { service.history(visitorId.trim()) }.data)

    override suspend fun add(request: VisitorRequest) {
        apiCall { service.add(request) }
    }

    override suspend fun update(request: VisitorRequest) {
        apiCall { service.update(request) }
    }

    override suspend fun delete(visitorId: String) {
        apiCall { service.delete(visitorId) }
    }

    override suspend fun scan(visitorId: String, location: String): VisitorHistory =
        VisitorJson.history(apiCall { service.scan(VisitorScanBody(visitorId = visitorId.trim(), location = location.trim())) }.data)
}
