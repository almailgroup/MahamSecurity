package solutions.maham.core.network

import retrofit2.http.GET
import retrofit2.http.Query
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.model.LegalDocument

internal interface DashboardService {

    @GET("dashboard/today-attendance-summary")
    suspend fun todaySummary(): ApiResult<DashboardSummary>
}

internal interface CmsService {

    /** Answers an empty object when the company has not written the page. */
    @GET("cms/get-cms")
    suspend fun page(@Query("type") type: Int, @Query("lang") language: String): ApiResult<LegalDocument>
}
