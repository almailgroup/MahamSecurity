package solutions.maham.core.repository

import java.time.LocalDate
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.add
import kotlinx.serialization.json.addJsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.QueryMap
import solutions.maham.core.model.Holiday
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page

/**
 * The company's holidays under Settings. A company role needs `holiday_setting_view` to read
 * them and `holiday_setting_update` on top to add or remove one. Every call throws
 * [ApiException]; a refusal carries the server's translated text.
 */
interface HolidayRepository {

    /** One page of the holidays, latest day first. */
    suspend fun holidays(page: Int, pageSize: Int): Page<Holiday>

    /**
     * Adds one holiday. The server stores the day at midnight in the company's zone, and
     * silently leaves out a past day or a day that already is a holiday.
     */
    suspend fun addHoliday(title: String, day: LocalDate)

    suspend fun deleteHoliday(holidayId: String)
}

internal interface HolidayService {

    @GET("holiday-setting/get-holiday-setting")
    suspend fun holidays(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    /** Adds the holidays under `holidays` and removes the ids under `removeHolidays`. */
    @POST("holiday-setting/add-holiday-setting")
    suspend fun save(@Body body: JsonObject): ApiResult<Unit>
}

class DefaultHolidayRepository(client: ApiClient) : HolidayRepository {

    private val service: HolidayService = client.create()

    override suspend fun holidays(page: Int, pageSize: Int): Page<Holiday> {
        val result = apiCall { service.holidays(queryParams { page(page, pageSize) }) }
        return Page(decodeEach(result.data, Holiday.serializer()).filter { !it.id.isNullOrEmpty() }, result.total)
    }

    override suspend fun addHoliday(title: String, day: LocalDate) {
        // The Flutter request leaves `removeHolidays` out when nothing is removed.
        val body = buildJsonObject {
            putJsonArray("holidays") {
                addJsonObject {
                    put("title", title)
                    put("date", day.toString())
                }
            }
        }
        apiCall { service.save(body) }
    }

    override suspend fun deleteHoliday(holidayId: String) {
        val body = buildJsonObject {
            putJsonArray("removeHolidays") { add(holidayId) }
            putJsonArray("holidays") {}
        }
        apiCall { service.save(body) }
    }
}
