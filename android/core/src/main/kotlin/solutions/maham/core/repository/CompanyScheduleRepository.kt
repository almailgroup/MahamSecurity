package solutions.maham.core.repository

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
import solutions.maham.core.model.ACTIVE_STATUS
import solutions.maham.core.model.EmployeeAvailability
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.QueryParams
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.scheduling.CompanySchedule
import solutions.maham.core.scheduling.CompanyScheduleQuery
import solutions.maham.core.scheduling.PeriodChangeDraft
import solutions.maham.core.scheduling.PeriodChangeOutcome
import solutions.maham.core.scheduling.ScheduleDraft
import solutions.maham.core.scheduling.UnstaffedSite
import solutions.maham.core.sitesupervisor.SiteSupervisor

/**
 * The company's schedules: who works where, in which shift, between which days, and who is free.
 * A company role needs `scheduling_list` for every call, and the key of the action on top;
 * cancelling and changing a period need `scheduling_update`. Every call throws [ApiException];
 * a refusal carries the server's translated text, such as a person who already works then.
 */
interface CompanyScheduleRepository {

    /** `GET scheduling/scheduling-list?isPermission=true`: one page of schedules. */
    suspend fun schedules(page: Int, pageSize: Int, query: CompanyScheduleQuery): Page<CompanySchedule>

    /**
     * `GET scheduling/assigned-schedules`: a site supervisor's view of the schedules at their
     * sites. The server reads the search, the person, the days and the type only.
     */
    suspend fun supervisedSchedules(page: Int, pageSize: Int, query: CompanyScheduleQuery): Page<CompanySchedule>

    suspend fun create(draft: ScheduleDraft)

    suspend fun update(scheduleId: String, draft: ScheduleDraft)

    /** A cancelled schedule cannot be made active again. */
    suspend fun cancel(scheduleId: String)

    /** Refused once the person checked in. */
    suspend fun delete(scheduleId: String)

    suspend fun changePeriod(draft: PeriodChangeDraft): PeriodChangeOutcome

    /**
     * `GET scheduling/employee-availability` with an exact match on the days left: one page of
     * the people who are free or whose schedule ends soon.
     *
     * @param daysLeft `free`, a number of days from 1 to 7, or null for both.
     */
    suspend fun availability(page: Int, pageSize: Int, search: String?, daysLeft: String?, workforce: Workforce): Page<EmployeeAvailability>

    /** Active sites no employee is scheduled at today. The server searches the site's name. */
    suspend fun sitesWithoutEmployee(page: Int, pageSize: Int, search: String?): Page<UnstaffedSite>

    /** Active sites without an active site supervisor. The server searches the site's name. */
    suspend fun sitesWithoutSupervisor(page: Int, pageSize: Int, search: String?): Page<UnstaffedSite>

    /**
     * The active site supervisors with their sites, as the schedule screens offer them. Sent with
     * `isPermission`, as Flutter does, so a role without `site_supervisor_list` reads them too.
     */
    suspend fun activeSupervisors(): List<SiteSupervisor>
}

internal interface CompanyScheduleService {

    @GET("scheduling/scheduling-list?isPermission=true")
    suspend fun schedules(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @GET("scheduling/assigned-schedules")
    suspend fun supervisedSchedules(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @POST("scheduling/add-scheduling")
    suspend fun create(@Body body: JsonObject): ApiResult<Unit>

    @PUT("scheduling/update-scheduling")
    suspend fun update(@Body body: JsonObject): ApiResult<Unit>

    @PATCH("scheduling/cancel-scheduling")
    suspend fun cancel(@Query("schedulingId") scheduleId: String): ApiResult<Unit>

    @DELETE("scheduling/delete-scheduling")
    suspend fun delete(@Query("schedulingId") scheduleId: String): ApiResult<Unit>

    @POST("scheduling/change-period")
    suspend fun changePeriod(@Body body: JsonObject): ApiResult<PeriodChangeOutcome>

    @GET("scheduling/employee-availability")
    suspend fun availability(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @GET("dashboard/sites-without-assigned-guard")
    suspend fun sitesWithoutEmployee(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @GET("dashboard/unassigned-site-managements")
    suspend fun sitesWithoutSupervisor(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @GET("site-supervisor/list")
    suspend fun supervisors(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>
}

class DefaultCompanyScheduleRepository(client: ApiClient) : CompanyScheduleRepository {

    private val service: CompanyScheduleService = client.create()

    override suspend fun schedules(page: Int, pageSize: Int, query: CompanyScheduleQuery): Page<CompanySchedule> {
        val result = apiCall {
            service.schedules(
                queryParams {
                    page(page, pageSize)
                    common(query)
                    put("isCancel", query.isCancel)
                    put("siteId", query.siteId.nonEmpty())
                },
            )
        }
        return Page(decodeEach(result.data, CompanySchedule.serializer()).filter { !it.id.isNullOrEmpty() }, result.total)
    }

    override suspend fun supervisedSchedules(page: Int, pageSize: Int, query: CompanyScheduleQuery): Page<CompanySchedule> {
        val result = apiCall {
            service.supervisedSchedules(
                queryParams {
                    page(page, pageSize)
                    common(query)
                },
            )
        }
        return Page(decodeEach(result.data, CompanySchedule.serializer()).filter { !it.id.isNullOrEmpty() }, result.total)
    }

    private fun QueryParams.common(query: CompanyScheduleQuery) {
        put("search", query.search.nonEmpty())
        put("assigneeId", query.assigneeId.nonEmpty())
        put("fromDate", query.fromDate.nonEmpty())
        put("toDate", query.toDate.nonEmpty())
        put("assigneeUserType", query.workforce?.accountType?.value)
    }

    override suspend fun create(draft: ScheduleDraft) {
        apiCall { service.create(draft.body(scheduleId = null)) }
    }

    override suspend fun update(scheduleId: String, draft: ScheduleDraft) {
        apiCall { service.update(draft.body(scheduleId)) }
    }

    override suspend fun cancel(scheduleId: String) {
        apiCall { service.cancel(scheduleId) }
    }

    override suspend fun delete(scheduleId: String) {
        apiCall { service.delete(scheduleId) }
    }

    override suspend fun changePeriod(draft: PeriodChangeDraft): PeriodChangeOutcome {
        val result = apiCall { service.changePeriod(draft.body()) }
        return result.data.copy(message = result.message)
    }

    override suspend fun availability(page: Int, pageSize: Int, search: String?, daysLeft: String?, workforce: Workforce): Page<EmployeeAvailability> {
        val result = apiCall {
            service.availability(
                queryParams {
                    page(page, pageSize)
                    put("search", search.nonEmpty())
                    put("daysLeft", daysLeft)
                    put("exactMatch", true)
                    put("assigneeUserType", workforce.accountType.value)
                },
            )
        }
        return Page(decodeEach(result.data, EmployeeAvailability.serializer()), result.total)
    }

    override suspend fun sitesWithoutEmployee(page: Int, pageSize: Int, search: String?): Page<UnstaffedSite> =
        unstaffed(apiCall { service.sitesWithoutEmployee(unstaffedQuery(page, pageSize, search)) })

    override suspend fun sitesWithoutSupervisor(page: Int, pageSize: Int, search: String?): Page<UnstaffedSite> =
        unstaffed(apiCall { service.sitesWithoutSupervisor(unstaffedQuery(page, pageSize, search)) })

    private fun unstaffedQuery(page: Int, pageSize: Int, search: String?) = queryParams {
        page(page, pageSize)
        put("search", search.nonEmpty())
    }

    private fun unstaffed(result: ApiResult<List<JsonElement>>): Page<UnstaffedSite> =
        Page(decodeEach(result.data, UnstaffedSite.serializer()).filter { !it.siteManagementId.isNullOrBlank() }, result.total)

    override suspend fun activeSupervisors(): List<SiteSupervisor> {
        val result = apiCall {
            service.supervisors(
                queryParams {
                    put("isPermission", true)
                    put("isActive", ACTIVE_STATUS)
                },
            )
        }
        return decodeEach(result.data, SiteSupervisor.serializer()).filter { !it.id.isNullOrEmpty() }
    }

    private fun String?.nonEmpty(): String? = this?.trim()?.takeIf { it.isNotEmpty() }
}
