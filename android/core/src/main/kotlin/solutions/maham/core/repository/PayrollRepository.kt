package solutions.maham.core.repository

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.QueryMap
import solutions.maham.core.model.IncompleteTaskPenalty
import solutions.maham.core.model.MonthlyPayrollSummary
import solutions.maham.core.model.PayrollDashboardSummary
import solutions.maham.core.model.PayrollHistory
import solutions.maham.core.model.PayrollMonthStatus
import solutions.maham.core.model.PayrollPerson
import solutions.maham.core.model.PayrollProfile
import solutions.maham.core.model.PayrollResultRow
import solutions.maham.core.model.PayrollSetting
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.payroll.IncompleteTaskDecision
import solutions.maham.core.payroll.MonthlyPayrollQuery
import solutions.maham.core.payroll.PayrollBankUpdate
import solutions.maham.core.payroll.PayrollBonusUpdate
import solutions.maham.core.payroll.PayrollReleaseFailure
import solutions.maham.core.payroll.PayrollReleaseOutcome
import solutions.maham.core.payroll.PayrollSettingUpdate
import solutions.maham.core.task.TaskWorkforce

/**
 * The company's payroll: wages and bank accounts, the months' salaries, their release and the
 * payslips sent by email. Every call throws [ApiException]; a refusal carries the server's
 * translated text. Months are 1 to 12.
 */
interface PayrollRepository {

    /** One page of the wage settings of [workforce]. */
    suspend fun settings(page: Int, pageSize: Int, workforce: TaskWorkforce, search: String?): Page<PayrollSetting>

    suspend fun updateSetting(update: PayrollSettingUpdate)

    /** A person's wage revisions. */
    suspend fun history(personId: String): PayrollHistory

    /** How far each month of [year] got. */
    suspend fun monthStatuses(year: Int, workforce: TaskWorkforce): List<PayrollMonthStatus>

    /** The totals of a month. */
    suspend fun dashboardSummary(month: Int, year: Int, workforce: TaskWorkforce): PayrollDashboardSummary

    /** One page of the people of a month with their salaries. */
    suspend fun monthlySummaries(page: Int, pageSize: Int, query: MonthlyPayrollQuery): Page<MonthlyPayrollSummary>

    /** One person's month; null when the server has none. */
    suspend fun monthlySummary(personId: String, month: Int, year: Int): MonthlyPayrollSummary?

    /** The person a payslip viewer is for, with the join date the months start from. */
    suspend fun profile(personId: String, workforce: TaskWorkforce): PayrollProfile

    /**
     * Works the month's salaries out again. Answers the names of the people left out because
     * they have no net wage.
     */
    suspend fun calculateSalaries(month: Int, year: Int, workforce: TaskWorkforce): List<String>

    /** The incomplete task days of these people that need a decision before a release. */
    suspend fun incompleteTaskPenalties(month: Int, year: Int, personIds: List<String>): List<IncompleteTaskPenalty>

    suspend fun decideIncompleteTaskPenalties(month: Int, year: Int, decisions: List<IncompleteTaskDecision>)

    /** Releases the salaries of these people. A month that must be worked out again first is an outcome, not a failure. */
    suspend fun release(month: Int, year: Int, personIds: List<String>, workforce: TaskWorkforce): PayrollReleaseOutcome

    suspend fun emailPayslips(month: Int, year: Int, personIds: List<String>, workforce: TaskWorkforce)

    /** One page of the people of a month with their bank details and the salary figures a bonus is added to. */
    suspend fun people(page: Int, pageSize: Int, month: Int, year: Int, workforce: TaskWorkforce, search: String?): Page<PayrollPerson>

    suspend fun updateBankDetails(month: Int, year: Int, updates: List<PayrollBankUpdate>)

    suspend fun updateBonuses(month: Int, year: Int, updates: List<PayrollBonusUpdate>)
}

internal interface PayrollService {

    @GET("payroll/payroll-setting/list")
    suspend fun settings(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @PUT("payroll/payroll-setting/update")
    suspend fun updateSetting(@Body body: JsonObject): ApiResult<Unit>

    @GET("payroll/payroll-setting/history")
    suspend fun history(@QueryMap query: Map<String, String>): ApiResult<PayrollHistory>

    @GET("payroll/monthly-status")
    suspend fun monthStatuses(@QueryMap query: Map<String, String>): ApiResult<List<PayrollMonthStatus>>

    @GET("payroll/dashboard-summary")
    suspend fun dashboardSummary(@QueryMap query: Map<String, String>): ApiResult<PayrollDashboardSummary>

    @GET("payroll/bulk-monthly-summary")
    suspend fun monthlySummaries(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    /** Answers an empty object for a month without a record. */
    @GET("payroll/monthly-summary")
    suspend fun monthlySummary(@QueryMap query: Map<String, String>): ApiResult<JsonElement>

    /** The path is spelled as the server spells it. */
    @GET("gaurd/get-guard")
    suspend fun employee(@QueryMap query: Map<String, String>): ApiResult<PayrollProfile>

    @GET("site-supervisor/get")
    suspend fun siteSupervisor(@QueryMap query: Map<String, String>): ApiResult<PayrollProfile>

    @POST("payroll/calculate-salary")
    suspend fun calculate(@Body body: JsonObject): ApiResult<List<PayrollResultRow>>

    @GET("payroll/incomplete-task-penalties")
    suspend fun incompleteTaskPenalties(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @POST("payroll/incomplete-task-penalties/decide")
    suspend fun decideIncompleteTaskPenalties(@Body body: JsonObject): ApiResult<Unit>

    @POST("payroll/release-bulk")
    suspend fun release(@Body body: JsonObject): ApiResult<List<PayrollResultRow>>

    @POST("payroll/send-payslip-email")
    suspend fun emailPayslips(@Body body: JsonObject): ApiResult<Unit>

    @GET("payroll/guard-list")
    suspend fun people(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    @PUT("payroll/payroll-setting/update-multiple-bank-details")
    suspend fun updateBankDetails(@Body body: JsonObject): ApiResult<Unit>

    @POST("payroll/update-overtime-bonus")
    suspend fun updateBonuses(@Body body: JsonObject): ApiResult<Unit>
}

class DefaultPayrollRepository(client: ApiClient) : PayrollRepository {

    private val service: PayrollService = client.create()

    override suspend fun settings(page: Int, pageSize: Int, workforce: TaskWorkforce, search: String?): Page<PayrollSetting> {
        val result = apiCall {
            service.settings(
                queryParams {
                    page(page, pageSize)
                    put("assigneeUserType", workforce.userType)
                    put("search", search.filled())
                },
            )
        }
        // A setting without an id can be neither edited nor told apart.
        return Page(decodeEach(result.data, PayrollSetting.serializer()).filter { !it.id.isNullOrEmpty() }, result.total)
    }

    override suspend fun updateSetting(update: PayrollSettingUpdate) {
        apiCall { service.updateSetting(update.toJson()) }
    }

    override suspend fun history(personId: String): PayrollHistory =
        apiCall { service.history(queryParams { put("guardId", personId) }) }.data

    override suspend fun monthStatuses(year: Int, workforce: TaskWorkforce): List<PayrollMonthStatus> = apiCall {
        service.monthStatuses(
            queryParams {
                put("year", year)
                put("assigneeUserType", workforce.userType)
            },
        )
    }.data.filter { it.month in 1..MONTHS }

    override suspend fun dashboardSummary(month: Int, year: Int, workforce: TaskWorkforce): PayrollDashboardSummary = apiCall {
        service.dashboardSummary(
            queryParams {
                put("month", month)
                put("year", year)
                put("assigneeUserType", workforce.userType)
            },
        )
    }.data

    override suspend fun monthlySummaries(page: Int, pageSize: Int, query: MonthlyPayrollQuery): Page<MonthlyPayrollSummary> {
        val result = apiCall {
            service.monthlySummaries(
                queryParams {
                    put("month", query.month)
                    put("year", query.year)
                    page(page, pageSize)
                    put("assigneeUserType", query.workforce.userType)
                    put("guardTypeId", query.employeeTypeId.filled())
                    put("search", query.search.filled())
                },
            )
        }
        // A summary without its person can be neither chosen nor released.
        return Page(decodeEach(result.data, MonthlyPayrollSummary.serializer()).filter { it.id != null }, result.total)
    }

    override suspend fun monthlySummary(personId: String, month: Int, year: Int): MonthlyPayrollSummary? {
        val data = apiCall {
            service.monthlySummary(
                queryParams {
                    put("guardId", personId)
                    put("month", month)
                    put("year", year)
                },
            )
        }.data
        // A month without a record comes as an empty object.
        val record = data as? JsonObject ?: return null
        if (record["guard"] !is JsonObject) return null
        return decodeEach(listOf(record), MonthlyPayrollSummary.serializer()).firstOrNull()
    }

    override suspend fun profile(personId: String, workforce: TaskWorkforce): PayrollProfile = apiCall {
        when (workforce) {
            // The payroll screens read the employee without the permission to manage employees.
            TaskWorkforce.EMPLOYEES -> service.employee(
                queryParams {
                    put("guardId", personId)
                    put("isPermission", true)
                },
            )
            TaskWorkforce.SITE_SUPERVISORS -> service.siteSupervisor(queryParams { put("siteSupervisorId", personId) })
        }
    }.data

    override suspend fun calculateSalaries(month: Int, year: Int, workforce: TaskWorkforce): List<String> {
        val body = buildJsonObject {
            put("month", month)
            put("year", year)
            put("assigneeUserType", workforce.userType)
        }
        return apiCall { service.calculate(body) }.data
            .filter { it.code == NET_WAGE_NOT_SET }
            .mapNotNull { it.name?.trim()?.takeIf(String::isNotEmpty) }
    }

    override suspend fun incompleteTaskPenalties(month: Int, year: Int, personIds: List<String>): List<IncompleteTaskPenalty> {
        val result = apiCall {
            service.incompleteTaskPenalties(
                queryParams {
                    put("month", month)
                    put("year", year)
                    put("guardIds", personIds.joinToString(","))
                },
            )
        }
        return decodeEach(result.data, IncompleteTaskPenalty.serializer()).filter { !it.id.isNullOrEmpty() }
    }

    override suspend fun decideIncompleteTaskPenalties(month: Int, year: Int, decisions: List<IncompleteTaskDecision>) {
        val body = buildJsonObject {
            put("month", month)
            put("year", year)
            put("decisions", JsonArray(decisions.map(IncompleteTaskDecision::toJson)))
        }
        apiCall { service.decideIncompleteTaskPenalties(body) }
    }

    override suspend fun release(month: Int, year: Int, personIds: List<String>, workforce: TaskWorkforce): PayrollReleaseOutcome {
        val rows = try {
            apiCall { service.release(batchBody(month, year, personIds, workforce)) }.data
        } catch (failure: ApiException.Http) {
            if (failure.asksForRecalculation()) return PayrollReleaseOutcome.RecalculationRequired
            throw failure
        }
        val failures = rows.mapNotNull { row ->
            row.error?.takeIf { it.isNotBlank() }?.let { PayrollReleaseFailure(name = row.name?.trim().orEmpty(), reason = it) }
        }
        return if (failures.isEmpty()) PayrollReleaseOutcome.Released else PayrollReleaseOutcome.PartiallyReleased(failures)
    }

    // The Flutter app reads the word from the error text and from an `error` member of the data.
    private fun ApiException.Http.asksForRecalculation(): Boolean =
        serverMessage == RECALCULATION_REQUIRED ||
            code == RECALCULATION_REQUIRED ||
            ((body?.get("data") as? JsonObject)?.get("error") as? JsonPrimitive)?.content == RECALCULATION_REQUIRED

    override suspend fun emailPayslips(month: Int, year: Int, personIds: List<String>, workforce: TaskWorkforce) {
        apiCall { service.emailPayslips(batchBody(month, year, personIds, workforce)) }
    }

    override suspend fun people(
        page: Int,
        pageSize: Int,
        month: Int,
        year: Int,
        workforce: TaskWorkforce,
        search: String?,
    ): Page<PayrollPerson> {
        val result = apiCall {
            service.people(
                queryParams {
                    put("month", month)
                    put("year", year)
                    page(page, pageSize)
                    put("assigneeUserType", workforce.userType)
                    put("search", search.filled())
                },
            )
        }
        return Page(decodeEach(result.data, PayrollPerson.serializer()).filter { !it.id.isNullOrEmpty() }, result.total)
    }

    override suspend fun updateBankDetails(month: Int, year: Int, updates: List<PayrollBankUpdate>) {
        val body = buildJsonObject {
            put("month", month)
            put("year", year)
            put("guards", JsonArray(updates.map(PayrollBankUpdate::toJson)))
        }
        apiCall { service.updateBankDetails(body) }
    }

    override suspend fun updateBonuses(month: Int, year: Int, updates: List<PayrollBonusUpdate>) {
        val body = buildJsonObject {
            put("month", month)
            put("year", year)
            put("guards", JsonArray(updates.map(PayrollBonusUpdate::toJson)))
        }
        apiCall { service.updateBonuses(body) }
    }

    private fun batchBody(month: Int, year: Int, personIds: List<String>, workforce: TaskWorkforce) = buildJsonObject {
        put("year", year)
        put("month", month)
        put("guardIds", JsonArray(personIds.map(::JsonPrimitive)))
        put("assigneeUserType", workforce.userType)
    }

    private fun String?.filled(): String? = this?.trim()?.takeIf { it.isNotEmpty() }

    private companion object {
        /** The server's word for "work the salaries out again first". */
        const val RECALCULATION_REQUIRED = "recalculation_required"
        const val NET_WAGE_NOT_SET = "NET_WAGE_NOT_SET"
        const val MONTHS = 12
    }
}
