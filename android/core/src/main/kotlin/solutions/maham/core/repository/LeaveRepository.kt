package solutions.maham.core.repository

import kotlinx.serialization.Serializable
import okhttp3.ResponseBody
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Path
import retrofit2.http.Query
import retrofit2.http.QueryMap
import retrofit2.http.Streaming
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.leave.LeaveDecision
import solutions.maham.core.leave.LeaveListQuery
import solutions.maham.core.leave.LeaveListScope
import solutions.maham.core.leave.LeaveRequestBody
import solutions.maham.core.leave.LeaveWorkforce
import solutions.maham.core.model.AssignedShift
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.Holiday
import solutions.maham.core.model.Leave
import solutions.maham.core.model.LeaveBalances
import solutions.maham.core.model.LeaveTypeOption
import solutions.maham.core.model.SiteSupervisorDetails
import solutions.maham.core.model.SiteSupervisorOption
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.HomeService
import solutions.maham.core.network.QueryParams
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.paging.toPage

/**
 * Leave requests and what the apply form looks up. Every call throws [ApiException]; a refusal
 * carries the server's translated text.
 */
interface LeaveRepository {

    /** One page of the leave [query] names, newest first. */
    suspend fun leaves(page: Int, pageSize: Int, query: LeaveListQuery): Page<Leave>

    /** Every leave [leaves] would list for [query], as the bytes of an Excel or PDF file. */
    suspend fun exportLeaves(query: LeaveListQuery, format: ExportFormat): ByteArray

    /** One leave with its files. A company role needs `leave_view`. */
    suspend fun leave(leaveId: String): Leave

    /**
     * Approves or rejects. The company's answer decides the leave; a site supervisor's is the
     * site's recommendation. A rejection needs [reason].
     */
    suspend fun decide(leaveId: String, decision: LeaveDecision, reason: String?)

    /**
     * Approves or rejects several leaves in one request, each with its own reason. The server
     * needs a rejection's reason to have two characters or more.
     */
    suspend fun decideAll(decisions: List<LeaveBulkDecision>)

    suspend fun cancel(leaveId: String)

    /** Applies for a leave, or changes the one [LeaveRequestBody.id] names. */
    suspend fun save(request: LeaveRequestBody)

    /** The leave policy and balances of the employee or site supervisor [personId]. */
    suspend fun balances(personId: String): LeaveBalances

    /**
     * The leave types of the policy [policyId].
     *
     * @param assigneeId the person a site supervisor applies for, whose own copy of the policy
     *   the server then answers with.
     */
    suspend fun leaveTypes(policyId: String, assigneeId: String?): List<LeaveTypeOption>

    /** The company's holidays. */
    suspend fun holidays(): List<Holiday>

    /** One employee's record, for the week-offs and join date the list lacks. */
    suspend fun employee(employeeId: String): EmployeeOption

    /** The active site supervisors a company user can apply for. */
    suspend fun siteSupervisors(): List<SiteSupervisorOption>

    suspend fun siteSupervisor(supervisorId: String): SiteSupervisorDetails

    /** The active schedules of the employee [employeeId] on the calling site supervisor's sites. */
    suspend fun employeeSchedules(employeeId: String): List<AssignedShift>
}

/** The body of `POST leave/update-leave-status`, and one leave of `POST leave/bulk-update-leave-status`. */
@Serializable
internal data class LeaveDecisionBody(val leaveId: String, val status: Int, val rejectionReason: String? = null)

@Serializable
internal data class LeaveBulkDecisionBody(val leaves: List<LeaveDecisionBody>)

/** One leave of a decision on several leaves. [reason] goes with a rejection only. */
data class LeaveBulkDecision(val leaveId: String, val decision: LeaveDecision, val reason: String? = null)

internal interface LeaveService {

    @GET("leave/leave-list")
    suspend fun leaves(@QueryMap query: Map<String, String>): ApiResult<List<Leave>>

    /** For a site supervisor: the leave of the people on the supervisor's sites. */
    @GET("leave/get-site-leave-list")
    suspend fun siteLeaves(@QueryMap query: Map<String, String>): ApiResult<List<Leave>>

    /** Not encrypted. */
    @Streaming
    @GET("leave/export")
    suspend fun export(@QueryMap query: Map<String, String>): ResponseBody

    @GET("leave/leave-details/{leaveId}")
    suspend fun leave(@Path("leaveId") leaveId: String): ApiResult<Leave>

    @POST("leave/update-leave-status")
    suspend fun decide(@Body body: LeaveDecisionBody): ApiResult<Unit>

    @POST("leave/bulk-update-leave-status")
    suspend fun decideAll(@Body body: LeaveBulkDecisionBody): ApiResult<Unit>

    @PUT("leave/{leaveId}/cancel")
    suspend fun cancel(@Path("leaveId") leaveId: String): ApiResult<Unit>

    @POST("leave/apply-leave")
    suspend fun save(@Body body: LeaveRequestBody): ApiResult<Unit>

    /** The path is spelled as the server spells it. */
    @GET("gaurd/{personId}/leave-balances")
    suspend fun balances(@Path("personId") personId: String): ApiResult<LeaveBalances>

    // `isPermission` lets the apply form read these without the permission to manage them, as
    // the Flutter form does.
    @GET("company-leave-policy/company-get-leave-types")
    suspend fun leaveTypes(@QueryMap query: Map<String, String>): ApiResult<List<LeaveTypeOption>>

    @GET("holiday-setting/get-holiday-setting")
    suspend fun holidays(@QueryMap query: Map<String, String>): ApiResult<List<Holiday>>

    @GET("gaurd/get-guard?isPermission=true")
    suspend fun employee(@Query("guardId") employeeId: String): ApiResult<EmployeeOption>

    @GET("site-supervisor/list")
    suspend fun siteSupervisors(@QueryMap query: Map<String, String>): ApiResult<List<SiteSupervisorOption>>

    @GET("site-supervisor/get?isPermission=true")
    suspend fun siteSupervisor(@Query("siteSupervisorId") supervisorId: String): ApiResult<SiteSupervisorDetails>
}

class DefaultLeaveRepository(client: ApiClient) : LeaveRepository {

    private val service: LeaveService = client.create()
    private val schedules: HomeService = client.create()

    override suspend fun leaves(page: Int, pageSize: Int, query: LeaveListQuery): Page<Leave> = apiCall {
        val parameters = queryParams {
            page(page, pageSize)
            putListQuery(query)
        }
        if (query.scope == LeaveListScope.SITE) service.siteLeaves(parameters) else service.leaves(parameters)
    }.toPage()

    override suspend fun exportLeaves(query: LeaveListQuery, format: ExportFormat): ByteArray = apiCall {
        // Read inside the call, so that a connection lost halfway reads as no connection. The
        // server narrows the export as the list it shows; the Flutter app sent the overall
        // state as the steps' states instead, which reads "Cancelled" as "Escalated".
        service.export(
            queryParams {
                putListQuery(query)
                put("exportType", format.value)
            },
        ).use { it.bytes() }
    }

    private fun QueryParams.putListQuery(query: LeaveListQuery) {
        val filter = query.filter
        put("search", query.search)
        put("status", filter.status?.value)
        if (query.scope == LeaveListScope.OWN) return
        put("leaveType", filter.category?.value)
        put("startDate", filter.fromDate?.toString())
        put("endDate", filter.toDate?.toString())
        when (query.scope) {
            LeaveListScope.COMPANY -> {
                put("siteId", query.siteId)
                put("assigneeUserType", query.workforce?.userType)
            }
            // The supervisor's list is always the employees'.
            LeaveListScope.SITE -> put("assigneeUserType", LeaveWorkforce.EMPLOYEES.userType)
            LeaveListScope.OWN -> Unit
        }
    }

    override suspend fun leave(leaveId: String): Leave = apiCall { service.leave(leaveId) }.data

    override suspend fun decide(leaveId: String, decision: LeaveDecision, reason: String?) {
        val body = LeaveDecisionBody(
            leaveId = leaveId,
            status = decision.value,
            rejectionReason = reason?.trim()?.takeIf { decision == LeaveDecision.REJECT && it.isNotEmpty() },
        )
        apiCall { service.decide(body) }
    }

    override suspend fun decideAll(decisions: List<LeaveBulkDecision>) {
        val body = LeaveBulkDecisionBody(
            decisions.map { decision ->
                LeaveDecisionBody(
                    leaveId = decision.leaveId,
                    status = decision.decision.value,
                    rejectionReason = decision.reason?.trim()?.takeIf { decision.decision == LeaveDecision.REJECT && it.isNotEmpty() },
                )
            },
        )
        apiCall { service.decideAll(body) }
    }

    override suspend fun cancel(leaveId: String) {
        apiCall { service.cancel(leaveId) }
    }

    override suspend fun save(request: LeaveRequestBody) {
        apiCall { service.save(request) }
    }

    override suspend fun balances(personId: String): LeaveBalances = apiCall { service.balances(personId) }.data

    override suspend fun leaveTypes(policyId: String, assigneeId: String?): List<LeaveTypeOption> = apiCall {
        service.leaveTypes(
            queryParams {
                put("policyId", policyId)
                put("assigneeId", assigneeId?.takeIf { it.isNotEmpty() })
                put("isPermission", true)
            },
        )
    }.data

    // The form needs every holiday, so one large page is asked for, as in the Flutter form.
    override suspend fun holidays(): List<Holiday> = apiCall {
        service.holidays(
            queryParams {
                page(1, ALL_HOLIDAYS)
                put("isPermission", true)
            },
        )
    }.data

    override suspend fun employee(employeeId: String): EmployeeOption = apiCall { service.employee(employeeId) }.data

    override suspend fun siteSupervisors(): List<SiteSupervisorOption> = apiCall {
        service.siteSupervisors(
            queryParams {
                put("isActive", ACTIVE)
                put("isPermission", true)
            },
        )
    }.data

    override suspend fun siteSupervisor(supervisorId: String): SiteSupervisorDetails =
        apiCall { service.siteSupervisor(supervisorId) }.data

    override suspend fun employeeSchedules(employeeId: String): List<AssignedShift> = apiCall {
        schedules.assignedShifts(
            queryParams {
                page(1, ALL_SCHEDULES)
                put("isCancel", ACTIVE)
                put("assigneeId", employeeId)
                put("assigneeUserType", LeaveWorkforce.EMPLOYEES.userType)
            },
        )
    }.data

    private companion object {
        const val ACTIVE = 1
        const val ALL_HOLIDAYS = 500
        const val ALL_SCHEDULES = 500
    }
}
