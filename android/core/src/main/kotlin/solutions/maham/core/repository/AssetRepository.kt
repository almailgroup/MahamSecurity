package solutions.maham.core.repository

import java.io.File
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Path
import retrofit2.http.Query
import retrofit2.http.QueryMap
import solutions.maham.core.asset.ASSET_ACTIVE
import solutions.maham.core.asset.ASSET_UPLOAD_FOLDER
import solutions.maham.core.asset.AssetAssignBody
import solutions.maham.core.asset.AssetHandoverBody
import solutions.maham.core.asset.AssetListQuery
import solutions.maham.core.asset.AssetPerson
import solutions.maham.core.asset.AssetReturnBody
import solutions.maham.core.asset.AssetStatus
import solutions.maham.core.asset.UploadedAssetPhoto
import solutions.maham.core.model.Asset
import solutions.maham.core.model.AssetCategory
import solutions.maham.core.model.LenientObjectSerializer
import solutions.maham.core.model.LenientStringSerializer
import solutions.maham.core.model.SiteOption
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.task.LocalFile

/**
 * The company's assets and their categories. The company and its roles manage them; a site
 * supervisor gives the assets of their sites to employees; a guard sees and hands on their own.
 * Every call throws [ApiException]; a refusal carries the server's translated text.
 */
interface AssetRepository {

    /**
     * One page of the company's categories, by title.
     *
     * @param isActive 1 active only, 2 inactive only, null both.
     */
    suspend fun categories(page: Int, pageSize: Int, search: String?, isActive: Int?): Page<AssetCategory>

    /** Every active category, as the forms and the filter offer them. */
    suspend fun activeCategories(): List<AssetCategory>

    /** Creates a category, or renames the one [categoryId] names. */
    suspend fun saveCategory(categoryId: String?, title: String)

    /** Switches a category on or off. */
    suspend fun toggleCategory(categoryId: String)

    /** One page of the assets the caller may see, newest first. */
    suspend fun assets(page: Int, pageSize: Int, query: AssetListQuery): Page<Asset>

    /** One page of the assets the signed-in guard holds now. */
    suspend fun myAssets(page: Int, pageSize: Int, search: String?): Page<Asset>

    /** The active assets in [status], as the assign form offers them. */
    suspend fun assignableAssets(status: AssetStatus?): List<Asset>

    /** One asset with its history. */
    suspend fun asset(assetId: String): Asset

    /** Creates an asset, or changes the one [assetId] names, with the body the form builds. */
    suspend fun save(assetId: String?, body: JsonObject)

    /** Switches an available asset on (1) or off (2). */
    suspend fun setActive(assetId: String, isActive: Int)

    suspend fun delete(assetId: String)

    /** Gives assets to a site supervisor or an employee, or moves one to another person. */
    suspend fun assign(body: AssetAssignBody)

    suspend fun returnAsset(assetId: String, body: AssetReturnBody)

    /** A guard hands an asset to a colleague on the same site. */
    suspend fun handOver(assetId: String, body: AssetHandoverBody)

    /** The colleagues a guard can hand an asset to. */
    suspend fun handoverColleagues(): List<AssetPerson>

    /** The active sites. */
    suspend fun sites(): List<SiteOption>

    /** The active site supervisors of [siteId], labelled with their number. */
    suspend fun siteSupervisors(siteId: String): List<AssetPerson>

    /** The active employees, of [siteId] when given, labelled with their site. */
    suspend fun employees(siteId: String?): List<AssetPerson>
}

@Serializable
internal data class AssetCategoryBody(@SerialName("_id") val id: String? = null, val title: String)

@Serializable
internal data class AssetActiveBody(val isActive: Int)

/** An employee of the assign form: the name and the name of the site. */
@Serializable
internal data class AssetEmployeeJson(
    @SerialName("_id") @Serializable(with = LenientStringSerializer::class) val id: String? = null,
    @Serializable(with = LenientStringSerializer::class) val name: String? = null,
    @Serializable(with = AssetNamedJsonSerializer::class) val siteDetails: AssetNamedJson? = null,
)

/** A site supervisor of the assign form: the name and the supervisor number. */
@Serializable
internal data class AssetSupervisorJson(
    @SerialName("_id") @Serializable(with = LenientStringSerializer::class) val id: String? = null,
    @Serializable(with = LenientStringSerializer::class) val name: String? = null,
    @Serializable(with = LenientStringSerializer::class) val supervisorNumber: String? = null,
)

@Serializable
internal data class AssetNamedJson(
    @SerialName("_id") @Serializable(with = LenientStringSerializer::class) val id: String? = null,
    @Serializable(with = LenientStringSerializer::class) val name: String? = null,
)

internal object AssetNamedJsonSerializer : LenientObjectSerializer<AssetNamedJson>({ AssetNamedJson.serializer() })

internal interface AssetService {

    @GET("assets/categories")
    suspend fun categories(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @POST("assets/categories")
    suspend fun createCategory(@Body body: AssetCategoryBody): ApiResult<Unit>

    @PUT("assets/categories")
    suspend fun updateCategory(@Body body: AssetCategoryBody): ApiResult<Unit>

    @PATCH("assets/categories/status")
    suspend fun toggleCategory(@Query("categoryId") categoryId: String): ApiResult<Unit>

    @GET("assets")
    suspend fun assets(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    /** The path is spelled as the server spells it. */
    @GET("gaurd/assets")
    suspend fun myAssets(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @GET("assets/{id}")
    suspend fun asset(@Path("id") assetId: String): ApiResult<Asset>

    @POST("assets")
    suspend fun create(@Body body: JsonObject): ApiResult<Unit>

    @PUT("assets/{id}")
    suspend fun update(@Path("id") assetId: String, @Body body: JsonObject): ApiResult<Unit>

    @PATCH("assets/{id}/status")
    suspend fun setActive(@Path("id") assetId: String, @Body body: AssetActiveBody): ApiResult<Unit>

    @DELETE("assets/{id}")
    suspend fun delete(@Path("id") assetId: String): ApiResult<Unit>

    @POST("assets/assignments")
    suspend fun assign(@Body body: AssetAssignBody): ApiResult<Unit>

    @POST("assets/{id}/return")
    suspend fun returnAsset(@Path("id") assetId: String, @Body body: AssetReturnBody): ApiResult<Unit>

    @POST("assets/{id}/reassign-guard")
    suspend fun handOver(@Path("id") assetId: String, @Body body: AssetHandoverBody): ApiResult<Unit>

    @GET("assets/handover-guards")
    suspend fun handoverColleagues(): ApiResult<List<AssetNamedJson>>

    // `isPermission` lets the account read the list as the content of a picker.
    @GET("site/site-list?isPermission=true&isActive=1")
    suspend fun sites(): ApiResult<List<SiteOption>>

    @GET("site-supervisor/list")
    suspend fun siteSupervisors(@QueryMap query: Map<String, String>): ApiResult<List<AssetSupervisorJson>>

    @GET("gaurd/guard-list?isPermission=true")
    suspend fun employees(@QueryMap query: Map<String, String>): ApiResult<List<AssetEmployeeJson>>
}

class DefaultAssetRepository(client: ApiClient) : AssetRepository {

    private val service: AssetService = client.create()

    override suspend fun categories(page: Int, pageSize: Int, search: String?, isActive: Int?): Page<AssetCategory> {
        val result = apiCall {
            service.categories(
                queryParams {
                    page(page, pageSize)
                    put("search", search?.trim()?.takeIf { it.isNotEmpty() })
                    put("isActive", isActive)
                },
            )
        }
        return Page(decodeEach(result.data, AssetCategory.serializer()).filter { !it.id.isNullOrEmpty() }, result.total)
    }

    // One page of 200 would hide later titles from the forms and the filter; the Flutter app
    // reads up to 50 pages.
    override suspend fun activeCategories(): List<AssetCategory> {
        val all = LinkedHashMap<String, AssetCategory>()
        for (page in 1..ACTIVE_CATEGORY_PAGES) {
            val batch = categories(page, ACTIVE_CATEGORY_PAGE_SIZE, search = null, isActive = ASSET_ACTIVE).items
            batch.forEach { category -> category.id?.let { all.putIfAbsent(it, category) } }
            if (batch.size < ACTIVE_CATEGORY_PAGE_SIZE) break
        }
        return all.values.toList()
    }

    override suspend fun saveCategory(categoryId: String?, title: String) {
        val id = categoryId?.takeIf { it.isNotEmpty() }
        apiCall {
            if (id == null) {
                service.createCategory(AssetCategoryBody(title = title))
            } else {
                service.updateCategory(AssetCategoryBody(id = id, title = title))
            }
        }
    }

    override suspend fun toggleCategory(categoryId: String) {
        apiCall { service.toggleCategory(categoryId) }
    }

    override suspend fun assets(page: Int, pageSize: Int, query: AssetListQuery): Page<Asset> {
        val filter = query.filter
        val result = apiCall {
            service.assets(
                queryParams {
                    page(page, pageSize)
                    put("search", query.search?.trim()?.takeIf { it.isNotEmpty() })
                    put("status", filter.status?.value)
                    put("category", filter.category?.id?.takeIf { it.isNotEmpty() })
                    put("condition", filter.condition?.value)
                    put("siteId", filter.site?.id?.takeIf { it.isNotEmpty() })
                },
            )
        }
        return Page(assetsOf(result.data), result.total)
    }

    override suspend fun myAssets(page: Int, pageSize: Int, search: String?): Page<Asset> {
        val result = apiCall {
            service.myAssets(
                queryParams {
                    page(page, pageSize)
                    put("search", search?.trim()?.takeIf { it.isNotEmpty() })
                },
            )
        }
        return Page(assetsOf(result.data), result.total)
    }

    override suspend fun assignableAssets(status: AssetStatus?): List<Asset> = assetsOf(
        apiCall {
            service.assets(
                queryParams {
                    page(1, ASSIGNABLE_PAGE_SIZE)
                    put("status", status?.value)
                    put("isActive", ASSET_ACTIVE)
                },
            )
        }.data,
    )

    // A row without an id can be neither opened nor acted on.
    private fun assetsOf(rows: List<JsonElement>): List<Asset> =
        decodeEach(rows, Asset.serializer()).filter { !it.id.isNullOrEmpty() }

    override suspend fun asset(assetId: String): Asset = apiCall { service.asset(assetId) }.data

    override suspend fun save(assetId: String?, body: JsonObject) {
        val id = assetId?.takeIf { it.isNotEmpty() }
        apiCall { if (id == null) service.create(body) else service.update(id, body) }
    }

    override suspend fun setActive(assetId: String, isActive: Int) {
        apiCall { service.setActive(assetId, AssetActiveBody(isActive)) }
    }

    override suspend fun delete(assetId: String) {
        apiCall { service.delete(assetId) }
    }

    override suspend fun assign(body: AssetAssignBody) {
        apiCall { service.assign(body) }
    }

    override suspend fun returnAsset(assetId: String, body: AssetReturnBody) {
        apiCall { service.returnAsset(assetId, body) }
    }

    override suspend fun handOver(assetId: String, body: AssetHandoverBody) {
        apiCall { service.handOver(assetId, body) }
    }

    override suspend fun handoverColleagues(): List<AssetPerson> =
        apiCall { service.handoverColleagues() }.data.mapNotNull { person(it.id, it.name?.trim()?.ifEmpty { null } ?: "-") }

    override suspend fun sites(): List<SiteOption> = apiCall { service.sites() }.data.filter { !it.id.isNullOrEmpty() }

    override suspend fun siteSupervisors(siteId: String): List<AssetPerson> = apiCall {
        service.siteSupervisors(
            queryParams {
                page(1, SUPERVISOR_PAGE_SIZE)
                put("isActive", ASSET_ACTIVE)
                put("siteId", siteId)
                // Lets a company role that may assign assets read the list without site_supervisor_list.
                put("isPermission", true)
            },
        )
    }.data.mapNotNull { person(it.id, labelled(it.name, it.supervisorNumber)) }

    override suspend fun employees(siteId: String?): List<AssetPerson> = apiCall {
        service.employees(
            queryParams {
                put("isActive", ASSET_ACTIVE)
                put("siteId", siteId?.takeIf { it.isNotEmpty() })
            },
        )
    }.data.mapNotNull { person(it.id, labelled(it.name, it.siteDetails?.name)) }

    private fun person(id: String?, label: String): AssetPerson? = id?.takeIf { it.isNotEmpty() }?.let { AssetPerson(it, label) }

    /** "Name (detail)", the name alone, or a dash. */
    private fun labelled(name: String?, detail: String?): String {
        val cleanName = name?.trim().orEmpty()
        val cleanDetail = detail?.trim().orEmpty()
        return when {
            cleanName.isNotEmpty() && cleanDetail.isNotEmpty() -> "$cleanName ($cleanDetail)"
            cleanName.isNotEmpty() -> cleanName
            else -> "-"
        }
    }

    private companion object {
        const val ACTIVE_CATEGORY_PAGES = 50
        const val ACTIVE_CATEGORY_PAGE_SIZE = 200
        const val ASSIGNABLE_PAGE_SIZE = 200
        const val SUPERVISOR_PAGE_SIZE = 500
    }
}

/**
 * Uploads the new photos of an asset one after another and lists them as the asset request
 * takes them, each with the thumbnail the lists show.
 */
suspend fun UploadRepository.uploadAssetPhotos(files: List<LocalFile>): List<UploadedAssetPhoto> =
    files.map { file ->
        val stored = uploadWithThumbnail(File(file.path), file.mimeType, ASSET_UPLOAD_FOLDER)
        UploadedAssetPhoto(name = file.name, fileUrl = stored.key, fileType = file.mimeType, fileSize = file.size, thumbnail = stored.thumbnail)
    }
