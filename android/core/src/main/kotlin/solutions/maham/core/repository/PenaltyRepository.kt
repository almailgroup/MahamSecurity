package solutions.maham.core.repository

import java.io.File
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import okhttp3.ResponseBody
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Path
import retrofit2.http.Query
import retrofit2.http.QueryMap
import retrofit2.http.Streaming
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.Penalty
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.model.SiteOption
import solutions.maham.core.model.SiteSupervisorOption
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.QueryParams
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.penalty.PENALTY_UPLOAD_FOLDER
import solutions.maham.core.penalty.PenaltyAttachmentBody
import solutions.maham.core.penalty.PenaltyCreateBody
import solutions.maham.core.penalty.PenaltyListQuery
import solutions.maham.core.penalty.PenaltyPerson
import solutions.maham.core.penalty.PenaltyReviewBody
import solutions.maham.core.penalty.PenaltyRevokeBody
import solutions.maham.core.penalty.PenaltySource
import solutions.maham.core.penalty.PenaltyStatus
import solutions.maham.core.task.LocalFile
import solutions.maham.core.task.TaskWorkforce

/**
 * Penalties and the company's penalty options. The company and its roles review; a site
 * supervisor raises penalties at their sites; a guard reads their own. Every call throws
 * [ApiException]; a refusal carries the server's translated text.
 */
interface PenaltyRepository {

    /** One page of the penalties [query] names, newest first. Penalties of missed selfies are left out. */
    suspend fun penalties(page: Int, pageSize: Int, query: PenaltyListQuery): Page<Penalty>

    /** How many penalties of [workforce] wait for a decision. */
    suspend fun pendingCount(workforce: TaskWorkforce): Int

    /** Every penalty [penalties] would list for [query], as the bytes of an Excel or PDF file. */
    suspend fun exportPenalties(query: PenaltyListQuery, format: ExportFormat): ByteArray

    suspend fun penalty(penaltyId: String): Penalty

    /** Raises a penalty. The company's and its roles' are approved at once; a site supervisor's wait. */
    suspend fun create(body: PenaltyCreateBody)

    /** Approves or rejects a pending penalty. */
    suspend fun review(penaltyId: String, body: PenaltyReviewBody)

    /** Takes back an approved penalty. */
    suspend fun revoke(penaltyId: String, body: PenaltyRevokeBody)

    /**
     * One page of the company's penalty options.
     *
     * @param isActive 1 active only, 2 inactive only, null both.
     */
    suspend fun options(page: Int, pageSize: Int, search: String?, isActive: Int?): Page<PenaltyOption>

    /** The options that may be picked for a new penalty. */
    suspend fun activeOptions(): List<PenaltyOption>

    /** Creates an option, or changes the one [optionId] names. [title] holds every language. */
    suspend fun saveOption(optionId: String?, title: Map<String, String>, amount: Double?)

    /** Switches an option on or off. */
    suspend fun toggleOption(optionId: String)

    /**
     * The active sites a penalty can be raised at.
     *
     * @param search what the add form's picker searches for on the server; null or blank for all.
     */
    suspend fun sites(search: String? = null): List<SiteOption>

    /**
     * The active people of [workforce] at [siteId].
     *
     * @param forNewPenalty the add form reads the site supervisors as the content of a picker,
     *   without the permission to manage them; the filter does not.
     * @param search what the add form's picker searches for on the server; null or blank for all.
     */
    suspend fun people(workforce: TaskWorkforce, siteId: String?, forNewPenalty: Boolean, search: String? = null): List<PenaltyPerson>
}

@Serializable
internal data class PenaltyOptionBody(
    @SerialName("_id") val id: String? = null,
    val title: Map<String, String>,
    val amount: Double? = null,
)

internal interface PenaltyService {

    @GET("penalties")
    suspend fun penalties(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    /** Not encrypted. */
    @Streaming
    @GET("penalties/export")
    suspend fun export(@QueryMap query: Map<String, String>): ResponseBody

    @GET("penalties/{id}")
    suspend fun penalty(@Path("id") penaltyId: String): ApiResult<Penalty>

    @POST("penalties")
    suspend fun create(@Body body: PenaltyCreateBody): ApiResult<Unit>

    @PATCH("penalties/{id}/review")
    suspend fun review(@Path("id") penaltyId: String, @Body body: PenaltyReviewBody): ApiResult<Unit>

    @PATCH("penalties/{id}/revoke")
    suspend fun revoke(@Path("id") penaltyId: String, @Body body: PenaltyRevokeBody): ApiResult<Unit>

    @GET("penalty-options")
    suspend fun options(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    // `isPermission` lets an account that may not manage options read them to pick one.
    @GET("penalty-options/active?isPermission=true")
    suspend fun activeOptions(): ApiResult<List<JsonElement>>

    @POST("penalty-options")
    suspend fun createOption(@Body body: PenaltyOptionBody): ApiResult<Unit>

    @PUT("penalty-options")
    suspend fun updateOption(@Body body: PenaltyOptionBody): ApiResult<Unit>

    @PATCH("penalty-options/status")
    suspend fun toggleOption(@Query("optionId") optionId: String): ApiResult<Unit>

    // `isPermission` lets the account read the list as the content of a picker.
    @GET("site/site-list?isPermission=true&isActive=1")
    suspend fun sites(@Query("search") search: String?): ApiResult<List<SiteOption>>

    /** The path is spelled as the server spells it. */
    @GET("gaurd/guard-list?isPermission=true")
    suspend fun employees(@QueryMap query: Map<String, String>): ApiResult<List<EmployeeOption>>

    @GET("site-supervisor/list")
    suspend fun siteSupervisors(@QueryMap query: Map<String, String>): ApiResult<List<SiteSupervisorOption>>
}

class DefaultPenaltyRepository(client: ApiClient) : PenaltyRepository {

    private val service: PenaltyService = client.create()

    override suspend fun penalties(page: Int, pageSize: Int, query: PenaltyListQuery): Page<Penalty> {
        val result = apiCall {
            service.penalties(
                queryParams {
                    page(page, pageSize)
                    putListQuery(query)
                },
            )
        }
        // A row without an id can be neither opened nor acted on.
        return Page(decodeEach(result.data, Penalty.serializer()).filter { !it.id.isNullOrEmpty() }, result.total)
    }

    override suspend fun pendingCount(workforce: TaskWorkforce): Int = apiCall {
        service.penalties(
            queryParams {
                page(1, 1)
                put("status", PenaltyStatus.PENDING.name)
                put("source", PenaltySource.STANDARD.value)
                put("assigneeUserType", workforce.userType)
            },
        )
    }.total ?: 0

    override suspend fun exportPenalties(query: PenaltyListQuery, format: ExportFormat): ByteArray = apiCall {
        // Read inside the call, so that a connection lost halfway reads as no connection.
        service.export(
            queryParams {
                page(1, EXPORT_PAGE_SIZE)
                put("exportType", format.value)
                putListQuery(query)
            },
        ).use { it.bytes() }
    }

    private fun QueryParams.putListQuery(query: PenaltyListQuery) {
        val filter = query.filter
        // Several statuses go by name, comma separated, as the Flutter payroll list sends them.
        if (query.statuses.isEmpty()) put("status", filter.status?.value) else put("status", query.statuses.joinToString(",") { it.name })
        put("source", query.source?.value)
        put("search", query.search?.trim()?.takeIf { it.isNotEmpty() })
        put("fromDate", filter.fromDate?.toString())
        put("toDate", filter.toDate?.toString())
        put("siteId", filter.site?.id?.takeIf { it.isNotEmpty() })
        put("siteSupervisorId", filter.siteSupervisor?.id?.takeIf { it.isNotEmpty() })
        put("assigneeUserType", query.workforce?.userType)
    }

    override suspend fun penalty(penaltyId: String): Penalty = apiCall { service.penalty(penaltyId) }.data

    override suspend fun create(body: PenaltyCreateBody) {
        apiCall { service.create(body) }
    }

    override suspend fun review(penaltyId: String, body: PenaltyReviewBody) {
        apiCall { service.review(penaltyId, body) }
    }

    override suspend fun revoke(penaltyId: String, body: PenaltyRevokeBody) {
        apiCall { service.revoke(penaltyId, body) }
    }

    override suspend fun options(page: Int, pageSize: Int, search: String?, isActive: Int?): Page<PenaltyOption> {
        val result = apiCall {
            service.options(
                queryParams {
                    page(page, pageSize)
                    put("search", search?.trim()?.takeIf { it.isNotEmpty() })
                    put("isActive", isActive)
                },
            )
        }
        return Page(decodeEach(result.data, PenaltyOption.serializer()).filter { !it.id.isNullOrEmpty() }, result.total)
    }

    override suspend fun activeOptions(): List<PenaltyOption> =
        decodeEach(apiCall { service.activeOptions() }.data, PenaltyOption.serializer()).filter { !it.id.isNullOrEmpty() }

    override suspend fun saveOption(optionId: String?, title: Map<String, String>, amount: Double?) {
        val id = optionId?.takeIf { it.isNotEmpty() }
        apiCall {
            if (id == null) {
                service.createOption(PenaltyOptionBody(title = title, amount = amount))
            } else {
                service.updateOption(PenaltyOptionBody(id = id, title = title, amount = amount))
            }
        }
    }

    override suspend fun toggleOption(optionId: String) {
        apiCall { service.toggleOption(optionId) }
    }

    override suspend fun sites(search: String?): List<SiteOption> =
        apiCall { service.sites(search?.trim()?.ifEmpty { null }) }.data.filter { !it.id.isNullOrEmpty() }

    override suspend fun people(workforce: TaskWorkforce, siteId: String?, forNewPenalty: Boolean, search: String?): List<PenaltyPerson> {
        val query = queryParams {
            put("isActive", ACTIVE)
            put("siteId", siteId?.takeIf { it.isNotEmpty() })
            put("search", search?.trim()?.ifEmpty { null })
        }
        return when (workforce) {
            TaskWorkforce.EMPLOYEES -> apiCall { service.employees(query) }.data.mapNotNull { person(it.id, it.name, it.email) }
            TaskWorkforce.SITE_SUPERVISORS -> {
                val withPermission = if (forNewPenalty) query + (IS_PERMISSION to "true") else query
                apiCall { service.siteSupervisors(withPermission) }.data.mapNotNull { person(it.id, it.name, it.email) }
            }
        }
    }

    private fun person(id: String?, name: String?, email: String?): PenaltyPerson? =
        id?.takeIf { it.isNotEmpty() }?.let { PenaltyPerson(it, name?.trim().orEmpty(), email?.trim()?.ifEmpty { null }) }

    private companion object {
        const val ACTIVE = 1
        const val IS_PERMISSION = "isPermission"
        const val EXPORT_PAGE_SIZE = 10
    }
}

/**
 * Uploads the images of a new penalty one after another and lists them as the request takes
 * them: the storage key as `path` and `fileUrl`, the name, the size and the media type.
 */
suspend fun UploadRepository.uploadPenaltyImages(files: List<LocalFile>): List<PenaltyAttachmentBody> =
    files.map { file ->
        val key = uploadFile(File(file.path), file.mimeType, PENALTY_UPLOAD_FOLDER)
        PenaltyAttachmentBody(path = key, fileUrl = key, name = file.name, size = file.size, type = file.mimeType)
    }
