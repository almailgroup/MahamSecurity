package solutions.maham.core.repository

import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Query
import retrofit2.http.QueryMap
import solutions.maham.core.model.ACTIVE_STATUS
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.shifting.Shifting
import solutions.maham.core.shifting.ShiftingDraft
import solutions.maham.core.shifting.ShiftingQuery

/**
 * The shifts the company defines for its sites. Every call throws [ApiException]; a refusal
 * carries the server's translated text, such as a shift that is still scheduled.
 */
interface ShiftingRepository {

    suspend fun shiftings(page: Int, pageSize: Int, query: ShiftingQuery): Page<Shifting>

    /** Every active shift of [siteId], as the schedule screens offer them. */
    suspend fun activeShiftings(siteId: String): List<Shifting>

    suspend fun create(draft: ShiftingDraft)

    suspend fun update(shiftingId: String, draft: ShiftingDraft)

    /** Switches the shift on or off, whichever it is not. */
    suspend fun toggleStatus(shiftingId: String)

    suspend fun delete(shiftingId: String)
}

internal interface ShiftingService {

    @GET("shifting/shift-list?isPermission=true")
    suspend fun shiftings(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @POST("shifting/add-shifting")
    suspend fun create(@Body body: JsonObject): ApiResult<Unit>

    @PUT("shifting/update-shifting")
    suspend fun update(@Body body: JsonObject): ApiResult<Unit>

    @PATCH("shifting/shifting-status")
    suspend fun toggleStatus(@Query("shiftingId") shiftingId: String): ApiResult<Unit>

    @DELETE("shifting/delete-shifting")
    suspend fun delete(@Query("shiftingId") shiftingId: String): ApiResult<Unit>
}

class DefaultShiftingRepository(client: ApiClient) : ShiftingRepository {

    private val service: ShiftingService = client.create()

    override suspend fun shiftings(page: Int, pageSize: Int, query: ShiftingQuery): Page<Shifting> {
        val result = apiCall {
            service.shiftings(
                queryParams {
                    page(page, pageSize)
                    put("search", query.search?.trim()?.takeIf { it.isNotEmpty() })
                    put("isActive", query.isActive)
                    put("siteId", query.siteId?.takeIf { it.isNotEmpty() })
                },
            )
        }
        return Page(decodeEach(result.data, Shifting.serializer()).filter { !it.id.isNullOrEmpty() }, result.total)
    }

    override suspend fun activeShiftings(siteId: String): List<Shifting> {
        // No page and no limit: the server answers the whole list.
        val result = apiCall {
            service.shiftings(
                queryParams {
                    put("isActive", ACTIVE_STATUS)
                    put("siteId", siteId)
                },
            )
        }
        return decodeEach(result.data, Shifting.serializer()).filter { !it.id.isNullOrEmpty() }
    }

    override suspend fun create(draft: ShiftingDraft) {
        apiCall { service.create(draft.body(shiftingId = null)) }
    }

    override suspend fun update(shiftingId: String, draft: ShiftingDraft) {
        apiCall { service.update(draft.body(shiftingId)) }
    }

    override suspend fun toggleStatus(shiftingId: String) {
        apiCall { service.toggleStatus(shiftingId) }
    }

    override suspend fun delete(shiftingId: String) {
        apiCall { service.delete(shiftingId) }
    }
}
