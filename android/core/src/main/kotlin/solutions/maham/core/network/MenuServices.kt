package solutions.maham.core.network

import kotlinx.serialization.Serializable
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Query
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.LegalDocument
import solutions.maham.core.model.LegalTranslations

internal interface DashboardService {

    @GET("dashboard/today-attendance-summary")
    suspend fun todaySummary(): ApiResult<DashboardSummary>
}

internal interface CmsService {

    /** Answers an empty object when the company has not written the page. */
    @GET("cms/get-cms")
    suspend fun page(@Query("type") type: Int, @Query("lang") language: String): ApiResult<LegalDocument>

    /** Without a language the server answers every language of the page. */
    @GET("cms/get-cms")
    suspend fun translations(@Query("type") type: Int): ApiResult<LegalTranslations>

    /** Replaces the page in the four languages at once. */
    @POST("cms/add-cms")
    suspend fun save(@Body body: LegalPageBody): ApiResult<Unit>
}

/** @property descriptions the HTML of the page by language code: `en`, `ar`, `hi` and `ur`, all four. */
@Serializable
internal data class LegalPageBody(val type: Int, val descriptions: Map<String, String>)
