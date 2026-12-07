package solutions.maham.core.repository

import kotlinx.serialization.Serializable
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
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.site.RegeneratedSiteQr
import solutions.maham.core.site.Site
import solutions.maham.core.site.SiteDraft
import solutions.maham.core.site.SiteQuery

/**
 * The company's sites. Every call throws [ApiException]; a refusal carries the server's
 * translated text, such as a site that still has schedules or employees when it is switched
 * off or deleted.
 */
interface SiteRepository {

    suspend fun sites(page: Int, pageSize: Int, query: SiteQuery): Page<Site>

    /** One site with its address ids and, for an account that may see it, its QR code. */
    suspend fun site(siteId: String): Site

    suspend fun create(draft: SiteDraft)

    suspend fun update(siteId: String, draft: SiteDraft)

    suspend fun delete(siteId: String)

    /** Switches the site on or off, whichever it is not. */
    suspend fun toggleStatus(siteId: String)

    /** Makes a new QR code; the old one stops working at once. */
    suspend fun regenerateQr(siteId: String): RegeneratedSiteQr
}

@Serializable
internal data class SiteIdBody(val siteId: String)

internal interface SiteService {

    @GET("site/site-list")
    suspend fun sites(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    // `isPermission` lets an account that may open the list read one site without `site_view`.
    @GET("site/get-site?isPermission=true")
    suspend fun site(@Query("siteId") siteId: String): ApiResult<Site>

    @POST("site/add-site")
    suspend fun create(@Body body: JsonObject): ApiResult<Unit>

    @PUT("site/update-site")
    suspend fun update(@Body body: JsonObject): ApiResult<Unit>

    @DELETE("site/delete-site")
    suspend fun delete(@Query("siteId") siteId: String): ApiResult<Unit>

    @PATCH("site/site-status")
    suspend fun toggleStatus(@Query("siteId") siteId: String): ApiResult<Unit>

    @POST("site/regenerate-qr")
    suspend fun regenerateQr(@Body body: SiteIdBody): ApiResult<RegeneratedSiteQr>
}

class DefaultSiteRepository(client: ApiClient) : SiteRepository {

    private val service: SiteService = client.create()

    override suspend fun sites(page: Int, pageSize: Int, query: SiteQuery): Page<Site> {
        val result = apiCall {
            service.sites(
                queryParams {
                    put("isPermission", true)
                    page(page, pageSize)
                    put("search", query.search?.trim()?.takeIf { it.isNotEmpty() })
                    put("isActive", query.isActive)
                },
            )
        }
        // A row without an id can be neither opened nor acted on.
        return Page(decodeEach(result.data, Site.serializer()).filter { !it.id.isNullOrEmpty() }, result.total)
    }

    override suspend fun site(siteId: String): Site = apiCall { service.site(siteId) }.data

    override suspend fun create(draft: SiteDraft) {
        apiCall { service.create(draft.body(siteId = null)) }
    }

    override suspend fun update(siteId: String, draft: SiteDraft) {
        apiCall { service.update(draft.body(siteId)) }
    }

    override suspend fun delete(siteId: String) {
        apiCall { service.delete(siteId) }
    }

    override suspend fun toggleStatus(siteId: String) {
        apiCall { service.toggleStatus(siteId) }
    }

    override suspend fun regenerateQr(siteId: String): RegeneratedSiteQr = apiCall { service.regenerateQr(SiteIdBody(siteId)) }.data
}
