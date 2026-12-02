package solutions.maham.core.repository

import kotlinx.serialization.Serializable
import okhttp3.ResponseBody
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.QueryMap
import retrofit2.http.Streaming
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.SosHistoryEntry
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.QueryParams
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.paging.toPage
import solutions.maham.core.sos.SosAlertBody
import solutions.maham.core.sos.SosHistoryFilter

/** SOS alerts: raising one, the history, one alert with its replies, and replying. Every call throws [ApiException]. */
interface SosRepository {

    /**
     * Raises an alert. The server tells everybody concerned: the company, its roles, the site's
     * supervisors and guards. It refuses an alert without a note once two alerts of the sender
     * are younger than five minutes.
     */
    suspend fun sendAlert(body: SosAlertBody)

    /** One page of the alerts the caller may see, newest first, within [filter]. */
    suspend fun history(page: Int, pageSize: Int, filter: SosHistoryFilter): Page<SosHistoryEntry>

    /** Every alert [history] would list for [filter], as the bytes of an Excel or PDF file. */
    suspend fun exportHistory(filter: SosHistoryFilter, format: ExportFormat): ByteArray

    /** One alert with its sender and replies. */
    suspend fun alert(sosId: String): SosHistoryEntry

    /** Adds a reply of 2 to 255 characters; the sender is told. */
    suspend fun reply(sosId: String, message: String)
}

/** The body of `POST sos/response`. */
@Serializable
internal data class SosReplyBody(val sosId: String, val message: String)

internal interface SosService {

    @POST("sos/send-alert")
    suspend fun sendAlert(@Body body: SosAlertBody): ApiResult<Unit>

    @GET("sos/history")
    suspend fun history(@QueryMap query: Map<String, String>): ApiResult<List<SosHistoryEntry>>

    /** Not encrypted. */
    @Streaming
    @GET("sos/export")
    suspend fun export(@QueryMap query: Map<String, String>): ResponseBody

    @GET("sos/details/{sosId}")
    suspend fun alert(@Path("sosId") sosId: String): ApiResult<SosHistoryEntry>

    @POST("sos/response")
    suspend fun reply(@Body body: SosReplyBody): ApiResult<Unit>
}

class DefaultSosRepository(client: ApiClient) : SosRepository {

    private val service: SosService = client.create()

    override suspend fun sendAlert(body: SosAlertBody) {
        apiCall { service.sendAlert(body) }
    }

    override suspend fun history(page: Int, pageSize: Int, filter: SosHistoryFilter): Page<SosHistoryEntry> = apiCall {
        service.history(
            queryParams {
                page(page, pageSize)
                putDates(filter)
            },
        )
    }.toPage()

    override suspend fun exportHistory(filter: SosHistoryFilter, format: ExportFormat): ByteArray = apiCall {
        // Read inside the call, so that a connection lost halfway reads as no connection.
        service.export(
            queryParams {
                putDates(filter)
                put("exportType", format.value)
            },
        ).use { it.bytes() }
    }

    private fun QueryParams.putDates(filter: SosHistoryFilter) {
        put("startDate", filter.fromDate?.toString())
        put("endDate", filter.toDate?.toString())
    }

    override suspend fun alert(sosId: String): SosHistoryEntry = apiCall { service.alert(sosId.trim()) }.data

    override suspend fun reply(sosId: String, message: String) {
        apiCall { service.reply(SosReplyBody(sosId = sosId, message = message.trim())) }
    }
}
