package solutions.maham.core.repository

import java.io.File
import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Query
import retrofit2.http.QueryMap
import solutions.maham.core.delivery.DeliveryListQuery
import solutions.maham.core.model.Delivery
import solutions.maham.core.model.DeliveryDocument
import solutions.maham.core.model.DeliveryJson
import solutions.maham.core.model.DeliveryPerson
import solutions.maham.core.model.DeliveryType
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.task.LocalFile

/**
 * Deliveries and their types. A guard reports parcels and takes expected ones through to
 * received; the site approves and completes; the company, its roles and a site supervisor
 * read. Every call throws [ApiException]; a refusal carries the server's translated text.
 */
interface DeliveryRepository {

    /** One page of the deliveries of the caller's sites, newest first. */
    suspend fun deliveries(page: Int, pageSize: Int, query: DeliveryListQuery): Page<Delivery>

    suspend fun delivery(deliveryId: String): Delivery

    /** Reports a parcel (a guard) or announces one (the site, with [expectedAt]). */
    suspend fun create(deliveryTypeId: String, comment: String, expectedAt: Instant?, documents: List<DeliveryDocument>): Delivery

    /** A guard takes an expected parcel that waits for one. */
    suspend fun accept(deliveryId: String, comment: String): Delivery

    /** The assigned guard marks the parcel received, with proof. */
    suspend fun markReceived(deliveryId: String, comment: String, documents: List<DeliveryDocument>): Delivery

    /** The site approves a received parcel with handling instructions. */
    suspend fun approve(deliveryId: String, comment: String): Delivery

    /** The site completes a received or approved parcel. */
    suspend fun complete(deliveryId: String, comment: String): Delivery

    /** The guards of the delivery's site an expected parcel can be passed to. */
    suspend fun assignableGuards(deliveryId: String): List<DeliveryPerson>

    /** Passes an expected parcel to [toGuardId]; allowed once the assigned guard's shift has ended. */
    suspend fun assign(deliveryId: String, toGuardId: String, comment: String): Delivery

    /**
     * One page of the company's delivery types, by English title.
     *
     * @param isActive 1 active only, 2 inactive only, null both.
     */
    suspend fun types(page: Int, pageSize: Int, search: String?, isActive: Int?): Page<DeliveryType>

    /** Every active type, as the forms and the filter offer them. */
    suspend fun activeTypes(): List<DeliveryType>

    /** Creates a type, or renames the one [typeId] names. [title] holds every language. */
    suspend fun saveType(typeId: String?, title: Map<String, String>)

    /** Switches a type on or off. */
    suspend fun toggleType(typeId: String)
}

/** The body of `POST delivery/create`. */
@Serializable
internal data class DeliveryCreateBody(
    val deliveryType: String,
    val comment: String,
    val expectedAt: String? = null,
    val documents: List<DeliveryDocument>,
)

/** The body of the steps of a delivery; a missing comment is left out. */
@Serializable
internal data class DeliveryStepBody(
    val deliveryId: String,
    val comment: String? = null,
    val documents: List<DeliveryDocument>? = null,
    val action: String? = null,
    val toGuardId: String? = null,
)

@Serializable
internal data class DeliveryTypeBody(
    @SerialName("_id") val id: String? = null,
    val title: Map<String, String>,
)

internal interface DeliveryService {

    @GET("delivery/list")
    suspend fun deliveries(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @GET("delivery/details")
    suspend fun delivery(@Query("deliveryId") deliveryId: String): ApiResult<JsonElement>

    @POST("delivery/create")
    suspend fun create(@Body body: DeliveryCreateBody): ApiResult<JsonElement>

    @POST("delivery/accept")
    suspend fun accept(@Body body: DeliveryStepBody): ApiResult<JsonElement>

    @POST("delivery/received")
    suspend fun received(@Body body: DeliveryStepBody): ApiResult<JsonElement>

    @POST("delivery/review")
    suspend fun review(@Body body: DeliveryStepBody): ApiResult<JsonElement>

    @POST("delivery/close")
    suspend fun close(@Body body: DeliveryStepBody): ApiResult<JsonElement>

    @GET("delivery/assignable-guards")
    suspend fun assignableGuards(@Query("deliveryId") deliveryId: String): ApiResult<List<JsonElement>>

    @POST("delivery/assign")
    suspend fun assign(@Body body: DeliveryStepBody): ApiResult<JsonElement>

    @GET("delivery/types")
    suspend fun types(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @POST("delivery/types")
    suspend fun createType(@Body body: DeliveryTypeBody): ApiResult<Unit>

    @PUT("delivery/types")
    suspend fun updateType(@Body body: DeliveryTypeBody): ApiResult<Unit>

    @PATCH("delivery/types/status")
    suspend fun toggleType(@Query("typeId") typeId: String): ApiResult<Unit>
}

class DefaultDeliveryRepository(client: ApiClient) : DeliveryRepository {

    private val service: DeliveryService = client.create()

    override suspend fun deliveries(page: Int, pageSize: Int, query: DeliveryListQuery): Page<Delivery> {
        val filter = query.filter
        val result = apiCall {
            service.deliveries(
                queryParams {
                    page(page, pageSize)
                    put("search", query.search?.trim()?.takeIf { it.isNotEmpty() })
                    put("status", filter.status?.value)
                    put("deliveryType", filter.type?.id?.takeIf { it.isNotEmpty() })
                    put("siteManagementId", filter.site?.id?.takeIf { it.isNotEmpty() })
                    put("fromDate", filter.fromDate?.toString())
                    put("toDate", filter.toDate?.toString())
                },
            )
        }
        return Page(DeliveryJson.deliveries(result.data), result.total)
    }

    override suspend fun delivery(deliveryId: String): Delivery = record { service.delivery(deliveryId) }

    override suspend fun create(deliveryTypeId: String, comment: String, expectedAt: Instant?, documents: List<DeliveryDocument>): Delivery =
        record {
            service.create(
                DeliveryCreateBody(
                    deliveryType = deliveryTypeId,
                    comment = comment,
                    expectedAt = expectedAt?.toString(),
                    documents = documents,
                ),
            )
        }

    override suspend fun accept(deliveryId: String, comment: String): Delivery =
        record { service.accept(DeliveryStepBody(deliveryId = deliveryId, comment = comment)) }

    override suspend fun markReceived(deliveryId: String, comment: String, documents: List<DeliveryDocument>): Delivery =
        record { service.received(DeliveryStepBody(deliveryId = deliveryId, comment = comment, documents = documents)) }

    override suspend fun approve(deliveryId: String, comment: String): Delivery =
        record { service.review(DeliveryStepBody(deliveryId = deliveryId, action = APPROVE, comment = comment)) }

    override suspend fun complete(deliveryId: String, comment: String): Delivery =
        record { service.close(DeliveryStepBody(deliveryId = deliveryId, comment = comment.trim().takeIf { it.isNotEmpty() })) }

    override suspend fun assignableGuards(deliveryId: String): List<DeliveryPerson> =
        DeliveryJson.people(apiCall { service.assignableGuards(deliveryId) }.data).filter { it.id.isNotEmpty() }

    override suspend fun assign(deliveryId: String, toGuardId: String, comment: String): Delivery =
        record {
            service.assign(
                DeliveryStepBody(deliveryId = deliveryId, toGuardId = toGuardId, comment = comment.trim().takeIf { it.isNotEmpty() }),
            )
        }

    override suspend fun types(page: Int, pageSize: Int, search: String?, isActive: Int?): Page<DeliveryType> {
        val result = apiCall {
            service.types(
                queryParams {
                    page(page, pageSize)
                    put("isActive", isActive)
                    put("search", search?.trim()?.takeIf { it.isNotEmpty() })
                },
            )
        }
        return Page(DeliveryJson.types(result.data), result.total)
    }

    // The Flutter app reads up to 20 pages of 200, which covers every company.
    override suspend fun activeTypes(): List<DeliveryType> {
        val all = mutableListOf<DeliveryType>()
        for (page in 1..ACTIVE_TYPE_PAGES) {
            val batch = types(page, ACTIVE_TYPE_PAGE_SIZE, search = null, isActive = DeliveryType.ACTIVE).items
            all += batch
            if (batch.size < ACTIVE_TYPE_PAGE_SIZE) break
        }
        return all.filter { it.id.isNotEmpty() }
    }

    override suspend fun saveType(typeId: String?, title: Map<String, String>) {
        val id = typeId?.takeIf { it.isNotEmpty() }
        apiCall {
            if (id == null) service.createType(DeliveryTypeBody(title = title)) else service.updateType(DeliveryTypeBody(id = id, title = title))
        }
    }

    override suspend fun toggleType(typeId: String) {
        apiCall { service.toggleType(typeId) }
    }

    private suspend fun record(call: suspend () -> ApiResult<JsonElement>): Delivery =
        DeliveryJson.delivery(apiCall { call() }.data) ?: throw ApiException.InvalidResponse()

    private companion object {
        const val APPROVE = "approve"
        const val ACTIVE_TYPE_PAGES = 20
        const val ACTIVE_TYPE_PAGE_SIZE = 200
    }
}

/** The storage folder of delivery files, as the Flutter app names it. */
const val DELIVERY_UPLOAD_FOLDER = "document"

/**
 * Uploads [files] one after another and lists them as the delivery requests take them: the
 * file's name and media type, its storage key with forward slashes and no leading slash, and
 * its size.
 */
suspend fun UploadRepository.uploadDeliveryFiles(files: List<LocalFile>): List<DeliveryDocument> =
    files.map { file ->
        val key = uploadFile(File(file.path), file.mimeType, DELIVERY_UPLOAD_FOLDER)
        DeliveryDocument(
            name = file.name,
            type = file.mimeType,
            fileUrl = key.replace('\\', '/').trimStart('/'),
            size = file.size,
        )
    }
