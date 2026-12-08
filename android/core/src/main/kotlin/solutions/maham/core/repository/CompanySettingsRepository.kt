package solutions.maham.core.repository

import kotlinx.serialization.json.JsonObject
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.QueryMap
import solutions.maham.core.companysettings.CommonSettings
import solutions.maham.core.companysettings.CommonSettingsDraft
import solutions.maham.core.companysettings.CompanySettings
import solutions.maham.core.companysettings.CompanySettingsDraft
import solutions.maham.core.companysettings.SelfieReminderConfiguration
import solutions.maham.core.model.SiteOption
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams

/**
 * The company's settings screens under Settings: the company's details, the common settings and
 * the selfie reminders. A company role needs the screen's view key to read and its view and
 * update keys to save. Every call throws [ApiException] with the server's text.
 */
interface CompanySettingsRepository {

    suspend fun companySettings(): CompanySettings

    /** Creates or replaces the company's details. */
    suspend fun saveCompanySettings(draft: CompanySettingsDraft)

    suspend fun commonSettings(): CommonSettings

    suspend fun saveCommonSettings(draft: CommonSettingsDraft)

    suspend fun selfieReminders(): SelfieReminderConfiguration

    suspend fun saveSelfieReminders(configuration: SelfieReminderConfiguration)

    /** Every site of the company, which a selfie reminder override can name. */
    suspend fun sites(): List<SiteOption>
}

internal interface CompanySettingsService {

    @GET("company/get-company-settings")
    suspend fun companySettings(): ApiResult<CompanySettings>

    @POST("company/create-company-settings")
    suspend fun saveCompanySettings(@Body body: JsonObject): ApiResult<Unit>

    @GET("setting/v2/get-setting")
    suspend fun commonSettings(): ApiResult<CommonSettings>

    @POST("setting/add-update-setting")
    suspend fun saveCommonSettings(@Body body: JsonObject): ApiResult<Unit>

    @GET("setting/selfie-reminder")
    suspend fun selfieReminders(): ApiResult<SelfieReminderConfiguration>

    @PUT("setting/selfie-reminder")
    suspend fun saveSelfieReminders(@Body body: JsonObject): ApiResult<Unit>

    @GET("site/site-list")
    suspend fun sites(@QueryMap query: Map<String, String>): ApiResult<List<SiteOption>>
}

class DefaultCompanySettingsRepository(client: ApiClient) : CompanySettingsRepository {

    private val service: CompanySettingsService = client.create()

    override suspend fun companySettings(): CompanySettings = apiCall { service.companySettings() }.data

    override suspend fun saveCompanySettings(draft: CompanySettingsDraft) {
        apiCall { service.saveCompanySettings(draft.body()) }
    }

    override suspend fun commonSettings(): CommonSettings = apiCall { service.commonSettings() }.data

    override suspend fun saveCommonSettings(draft: CommonSettingsDraft) {
        apiCall { service.saveCommonSettings(draft.body()) }
    }

    override suspend fun selfieReminders(): SelfieReminderConfiguration = apiCall { service.selfieReminders() }.data

    override suspend fun saveSelfieReminders(configuration: SelfieReminderConfiguration) {
        apiCall { service.saveSelfieReminders(configuration.body()) }
    }

    // Page and limit zero are the server's "every site" (Flutter `getSiteList(page: 0, limit: 0)`).
    override suspend fun sites(): List<SiteOption> =
        apiCall { service.sites(queryParams { put("page", 0); put("limit", 0) }) }.data.filter { !it.id.isNullOrEmpty() }
}
