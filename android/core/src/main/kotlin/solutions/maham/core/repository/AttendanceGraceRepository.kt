package solutions.maham.core.repository

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Path
import retrofit2.http.QueryMap
import solutions.maham.core.grace.CompanyGraceBaseline
import solutions.maham.core.grace.GraceConfig
import solutions.maham.core.grace.GraceConfigDraft
import solutions.maham.core.grace.GraceGroupAssignment
import solutions.maham.core.grace.GraceGroupDetail
import solutions.maham.core.grace.GraceGroupPage
import solutions.maham.core.grace.GraceJson
import solutions.maham.core.grace.GracePreview
import solutions.maham.core.grace.GraceScope
import solutions.maham.core.grace.GraceWorkforce
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams

/**
 * "Attendance Grace Settings": the grace rules of the company, its sites, its groups and single
 * people, and the groups themselves. A company role needs `grace_setting_view` to read and
 * `grace_setting_update` too to change anything; the group reads also accept `guard_list`.
 * Every call throws [ApiException]; a refusal carries the server's translated text.
 */
interface AttendanceGraceRepository {

    /** `GET grace-config/baseline`: the company default of [workforce]. */
    suspend fun baseline(workforce: GraceWorkforce): CompanyGraceBaseline

    /** `GET grace-config?siteManagmentIds=`: the site rules of the given sites. */
    suspend fun siteConfigs(siteIds: List<String>, workforce: GraceWorkforce): List<GraceConfig>

    /** `GET grace-config?guardIds=`: the personal rules of the given employees or site supervisors. */
    suspend fun personConfigs(personIds: List<String>, workforce: GraceWorkforce): List<GraceConfig>

    /** `POST grace-config`. The server answers 409 when the target already has a rule. */
    suspend fun createConfig(draft: GraceConfigDraft)

    /** `PUT grace-config/:id` with both minutes. */
    suspend fun updateConfig(id: String, lateCheckInTime: Int, earlyCheckOutTime: Int)

    /** `DELETE grace-config/:id`. The company default cannot be deleted. */
    suspend fun deleteConfig(id: String)

    /** `GET grace-config/resolve/:guardId`: the rule the person gets today. */
    suspend fun preview(personId: String): GracePreview

    /** `GET guard-groups`, newest first. */
    suspend fun groups(page: Int, pageSize: Int, search: String?, workforce: GraceWorkforce): GraceGroupPage

    /** `GET guard-groups/:id`, with the members. */
    suspend fun group(id: String): GraceGroupDetail

    /** `GET guard-groups/assignments`: every person who is in a group, of both workforces. */
    suspend fun assignments(): List<GraceGroupAssignment>

    /** `POST guard-groups`. The server answers 409 when the workforce has a group of that name. */
    suspend fun createGroup(name: String, description: String, workforce: GraceWorkforce)

    /** `PUT guard-groups/:id`. */
    suspend fun updateGroup(id: String, name: String, description: String)

    /** `DELETE guard-groups/:id`, which also deletes the group's rule. */
    suspend fun deleteGroup(id: String)

    /**
     * `PUT guard-groups/:id/members` with the whole new member list. The server answers 422
     * when someone is already in another group.
     */
    suspend fun updateMembers(groupId: String, personIds: List<String>)
}

@Serializable
internal data class GraceMinutesBody(val lateCheckInTime: Int, val earlyCheckOutTime: Int)

@Serializable
internal data class GraceGroupBody(val name: String, val description: String, val assigneeUserType: Int? = null)

@Serializable
internal data class GraceMembersBody(val guardIds: List<String>)

internal interface AttendanceGraceService {

    @GET("grace-config/baseline")
    suspend fun baseline(@QueryMap query: Map<String, String>): ApiResult<JsonElement>

    @GET("grace-config")
    suspend fun configs(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @POST("grace-config")
    suspend fun createConfig(@Body body: JsonObject): ApiResult<Unit>

    @PUT("grace-config/{id}")
    suspend fun updateConfig(@Path("id") id: String, @Body body: GraceMinutesBody): ApiResult<Unit>

    @DELETE("grace-config/{id}")
    suspend fun deleteConfig(@Path("id") id: String): ApiResult<Unit>

    @GET("grace-config/resolve/{guardId}")
    suspend fun preview(@Path("guardId") personId: String): ApiResult<JsonElement>

    @GET("guard-groups")
    suspend fun groups(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @GET("guard-groups/assignments")
    suspend fun assignments(): ApiResult<List<JsonElement>>

    @GET("guard-groups/{id}")
    suspend fun group(@Path("id") id: String): ApiResult<JsonElement>

    @POST("guard-groups")
    suspend fun createGroup(@Body body: GraceGroupBody): ApiResult<Unit>

    @PUT("guard-groups/{id}")
    suspend fun updateGroup(@Path("id") id: String, @Body body: GraceGroupBody): ApiResult<Unit>

    @DELETE("guard-groups/{id}")
    suspend fun deleteGroup(@Path("id") id: String): ApiResult<Unit>

    @PUT("guard-groups/{id}/members")
    suspend fun updateMembers(@Path("id") id: String, @Body body: GraceMembersBody): ApiResult<Unit>
}

class DefaultAttendanceGraceRepository(client: ApiClient) : AttendanceGraceRepository {

    private val service: AttendanceGraceService = client.create()

    override suspend fun baseline(workforce: GraceWorkforce): CompanyGraceBaseline =
        GraceJson.baseline(apiCall { service.baseline(queryParams { put("assigneeUserType", workforce.value) }) }.data)

    override suspend fun siteConfigs(siteIds: List<String>, workforce: GraceWorkforce): List<GraceConfig> =
        configs("siteManagmentIds", siteIds, workforce)

    override suspend fun personConfigs(personIds: List<String>, workforce: GraceWorkforce): List<GraceConfig> =
        configs("guardIds", personIds, workforce)

    // One page as long as the list asked about, so that every rule of the shown rows comes back.
    private suspend fun configs(idsName: String, ids: List<String>, workforce: GraceWorkforce): List<GraceConfig> {
        val query = queryParams {
            if (ids.isNotEmpty()) putIds(idsName, ids)
            put("limit", ids.size)
            put("assigneeUserType", workforce.value)
        }
        return apiCall { service.configs(query) }.data.mapNotNull(GraceJson::config)
    }

    override suspend fun createConfig(draft: GraceConfigDraft) {
        val body = buildJsonObject {
            put("scopeType", draft.scope.value)
            put("lateCheckInTime", draft.lateCheckInTime)
            put("earlyCheckOutTime", draft.earlyCheckOutTime)
            put("assigneeUserType", draft.workforce.value)
            draft.targetId?.let { target ->
                when (draft.scope) {
                    GraceScope.SITE -> put("siteManagmentId", target)
                    GraceScope.GROUP -> put("guardGroupId", target)
                    GraceScope.PERSON -> put("guardId", target)
                    GraceScope.COMPANY -> Unit
                }
            }
        }
        apiCall { service.createConfig(body) }
    }

    override suspend fun updateConfig(id: String, lateCheckInTime: Int, earlyCheckOutTime: Int) {
        apiCall { service.updateConfig(id, GraceMinutesBody(lateCheckInTime, earlyCheckOutTime)) }
    }

    override suspend fun deleteConfig(id: String) {
        apiCall { service.deleteConfig(id) }
    }

    override suspend fun preview(personId: String): GracePreview = GraceJson.preview(apiCall { service.preview(personId) }.data)

    override suspend fun groups(page: Int, pageSize: Int, search: String?, workforce: GraceWorkforce): GraceGroupPage {
        val query = queryParams {
            page(page, pageSize)
            put("assigneeUserType", workforce.value)
            put("search", search?.trim()?.takeIf { it.isNotEmpty() })
        }
        val result = apiCall { service.groups(query) }
        return GraceGroupPage(result.data.mapNotNull(GraceJson::group), result.total)
    }

    override suspend fun group(id: String): GraceGroupDetail =
        GraceJson.groupDetail(apiCall { service.group(id) }.data) ?: throw ApiException.InvalidResponse()

    override suspend fun assignments(): List<GraceGroupAssignment> =
        apiCall { service.assignments() }.data.mapNotNull(GraceJson::assignment)

    override suspend fun createGroup(name: String, description: String, workforce: GraceWorkforce) {
        apiCall { service.createGroup(GraceGroupBody(name, description, workforce.value)) }
    }

    override suspend fun updateGroup(id: String, name: String, description: String) {
        apiCall { service.updateGroup(id, GraceGroupBody(name, description)) }
    }

    override suspend fun deleteGroup(id: String) {
        apiCall { service.deleteGroup(id) }
    }

    override suspend fun updateMembers(groupId: String, personIds: List<String>) {
        apiCall { service.updateMembers(groupId, GraceMembersBody(personIds)) }
    }
}
