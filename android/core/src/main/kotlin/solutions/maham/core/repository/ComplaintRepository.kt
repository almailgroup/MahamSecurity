package solutions.maham.core.repository

import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import okhttp3.ResponseBody
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Query
import retrofit2.http.QueryMap
import retrofit2.http.Streaming
import solutions.maham.core.complaint.ComplaintAssignmentBody
import solutions.maham.core.complaint.ComplaintBody
import solutions.maham.core.complaint.ComplaintListQuery
import solutions.maham.core.complaint.ComplaintReplyBody
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.model.Complaint
import solutions.maham.core.model.ComplaintAssigneeOption
import solutions.maham.core.model.ComplaintDefaultSites
import solutions.maham.core.model.RoleMember
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiJson
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.QueryParams
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page

/**
 * Complaints: the lists of the writers and of whoever handles them, one complaint with its
 * history, writing, changing and deleting one, the reply, and the company's approval or
 * assignment. Every call throws [ApiException]; a refusal carries the server's translated text.
 */
interface ComplaintRepository {

    /** One page of the complaints [query] names, newest first. A company role needs `complaint_list`. */
    suspend fun complaints(page: Int, pageSize: Int, query: ComplaintListQuery): Page<Complaint>

    /** Every complaint [complaints] would list for [query], as the bytes of an Excel or PDF file. */
    suspend fun exportComplaints(query: ComplaintListQuery, format: ExportFormat): ByteArray

    /** One complaint with its files, history and what the caller may do with it. */
    suspend fun complaint(complaintId: String): Complaint

    /** Writes a complaint. Guards, site supervisors and Site Management only. */
    suspend fun add(body: ComplaintBody)

    /** Changes the writer's own complaint while it waits for review. */
    suspend fun update(body: ComplaintBody)

    /** Deletes the writer's own complaint while it waits for review. */
    suspend fun delete(complaintId: String)

    /** Sets the state of a complaint, with a reply and its files. */
    suspend fun reply(body: ComplaintReplyBody)

    /** Approves a waiting complaint and hands it on. The company only. */
    suspend fun approve(body: ComplaintAssignmentBody)

    /** Hands an approved or escalated complaint to someone else. */
    suspend fun reassign(body: ComplaintAssignmentBody)

    /** The company's roles a complaint can go to. */
    suspend fun roles(): List<AssignableRole>

    /** The staff members of the role [roleId]. */
    suspend fun members(roleId: String): List<RoleMember>

    /** The site management and site supervisors a complaint can go to instead of a role. */
    suspend fun defaultSites(complaintId: String): ComplaintDefaultSites
}

internal interface ComplaintService {

    @GET("complain/get-complain")
    suspend fun complaints(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    /** Not encrypted. */
    @Streaming
    @GET("complain/export-complain")
    suspend fun export(@QueryMap query: Map<String, String>): ResponseBody

    @GET("complain/get-complain-one-details")
    suspend fun complaint(@Query("complainId") complaintId: String): ApiResult<Complaint>

    @POST("complain/add-complain")
    suspend fun add(@Body body: ComplaintBody): ApiResult<Unit>

    @PUT("complain/update-complain")
    suspend fun update(@Body body: ComplaintBody): ApiResult<Unit>

    @DELETE("complain/delete-complain")
    suspend fun delete(@Query("complainId") complaintId: String): ApiResult<Unit>

    @PUT("complain/update-complain-status")
    suspend fun reply(@Body body: ComplaintReplyBody): ApiResult<Unit>

    @PUT("complain/approve-complain")
    suspend fun approve(@Body body: ComplaintAssignmentBody): ApiResult<Unit>

    @PUT("complain/reassign-complain")
    suspend fun reassign(@Body body: ComplaintAssignmentBody): ApiResult<Unit>

    @GET("common/roles-list")
    suspend fun roles(@Query("module") module: String): ApiResult<List<JsonElement>>

    @GET("common/role-users")
    suspend fun members(@Query("roleId") roleId: String, @Query("module") module: String): ApiResult<List<JsonElement>>

    @GET("common/guard-default-site")
    suspend fun defaultSites(@Query("complainId") complaintId: String): ApiResult<JsonElement>
}

class DefaultComplaintRepository(client: ApiClient) : ComplaintRepository {

    private val service: ComplaintService = client.create()

    override suspend fun complaints(page: Int, pageSize: Int, query: ComplaintListQuery): Page<Complaint> {
        val result = apiCall {
            service.complaints(
                queryParams {
                    page(page, pageSize)
                    putListQuery(query)
                },
            )
        }
        return Page(decodeEach(result.data, Complaint.serializer()).filter { !it.id.isNullOrEmpty() }, result.total)
    }

    override suspend fun exportComplaints(query: ComplaintListQuery, format: ExportFormat): ByteArray = apiCall {
        // Read inside the call, so that a connection lost halfway reads as no connection.
        service.export(
            queryParams {
                putListQuery(query)
                put("exportType", format.value)
            },
        ).use { it.bytes() }
    }

    private fun QueryParams.putListQuery(query: ComplaintListQuery) {
        put("search", query.search?.takeIf { it.isNotEmpty() })
        put("status", query.status?.value)
        put("siteId", query.siteId?.takeIf { it.isNotEmpty() })
        put("complainType", query.complainType)
        put("creatorUserType", query.creatorUserType)
        put("listScope", query.listScope)
        put("fromDate", query.fromDate?.toString())
        put("toDate", query.toDate?.toString())
    }

    override suspend fun complaint(complaintId: String): Complaint = apiCall { service.complaint(complaintId) }.data

    override suspend fun add(body: ComplaintBody) {
        apiCall { service.add(body) }
    }

    override suspend fun update(body: ComplaintBody) {
        apiCall { service.update(body) }
    }

    override suspend fun delete(complaintId: String) {
        apiCall { service.delete(complaintId) }
    }

    override suspend fun reply(body: ComplaintReplyBody) {
        apiCall { service.reply(body) }
    }

    override suspend fun approve(body: ComplaintAssignmentBody) {
        apiCall { service.approve(body) }
    }

    override suspend fun reassign(body: ComplaintAssignmentBody) {
        apiCall { service.reassign(body) }
    }

    override suspend fun roles(): List<AssignableRole> =
        decodeEach(apiCall { service.roles(MODULE) }.data, AssignableRole.serializer())

    override suspend fun members(roleId: String): List<RoleMember> =
        decodeEach(apiCall { service.members(roleId, MODULE) }.data, RoleMember.serializer())

    override suspend fun defaultSites(complaintId: String): ComplaintDefaultSites =
        defaultSitesOf(apiCall { service.defaultSites(complaintId) }.data)

    private companion object {
        // The server's name for the complaint roles.
        const val MODULE = "complain"
    }
}

/**
 * Reads the answer of `common/guard-default-site` as the Flutter model does: its `sites`, else
 * the answer itself as the one site; and its `supervisors`.
 */
internal fun defaultSitesOf(element: JsonElement): ComplaintDefaultSites {
    val json = element as? JsonObject ?: return ComplaintDefaultSites()
    val sites = optionsOf(json["sites"])
    val own = optionOf(json)
    return ComplaintDefaultSites(
        sites = sites.ifEmpty { listOfNotNull(own) },
        supervisors = optionsOf(json["supervisors"]),
    )
}

private fun optionsOf(element: JsonElement?): List<ComplaintAssigneeOption> =
    (element as? JsonArray).orEmpty().mapNotNull { optionOf(it as? JsonObject) }

private fun optionOf(json: JsonObject?): ComplaintAssigneeOption? {
    json ?: return null
    val id = (json["_id"] ?: json["id"]).text() ?: return null
    return ComplaintAssigneeOption(id = id, name = json["name"].text().orEmpty())
}

private fun JsonElement?.text(): String? =
    (this as? JsonPrimitive)?.takeUnless { it is JsonNull }?.content?.trim()?.takeIf { it.isNotEmpty() }

/** Decodes the records of a list one by one, skipping one that cannot be read. */
internal fun <T> decodeEach(elements: List<JsonElement>, serializer: KSerializer<T>): List<T> = elements.mapNotNull { element ->
    if (element !is JsonObject) return@mapNotNull null
    try {
        ApiJson.decodeFromJsonElement(serializer, element)
    } catch (_: SerializationException) {
        null
    }
}
