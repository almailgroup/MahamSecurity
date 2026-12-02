package solutions.maham.core.repository

import kotlinx.serialization.json.JsonElement
import okhttp3.ResponseBody
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Query
import retrofit2.http.QueryMap
import retrofit2.http.Streaming
import solutions.maham.core.export.ExportFormat
import solutions.maham.core.incident.IncidentAssignmentBody
import solutions.maham.core.incident.IncidentListQuery
import solutions.maham.core.incident.IncidentReportBody
import solutions.maham.core.incident.IncidentResponseBody
import solutions.maham.core.model.AssignableRole
import solutions.maham.core.model.IncidentAssignmentRecord
import solutions.maham.core.model.IncidentReport
import solutions.maham.core.model.IncidentType
import solutions.maham.core.model.RoleMember
import solutions.maham.core.model.SiteOption
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.QueryParams
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page

/**
 * Incident reports: the lists, one report, writing, changing and deleting one, the answers of
 * the company side and of the site side, and the company's assignment with its history. Every
 * call throws [ApiException]; a refusal carries the server's translated text.
 */
interface IncidentReportRepository {

    /** One page of the reports [query] names, newest first. A company role needs `incident_report_list`. */
    suspend fun reports(page: Int, pageSize: Int, query: IncidentListQuery): Page<IncidentReport>

    /** Every report [reports] would list for [query], as the bytes of an Excel or PDF file. */
    suspend fun exportReports(query: IncidentListQuery, format: ExportFormat): ByteArray

    /** One report as it is now. */
    suspend fun report(reportId: String): IncidentReport

    /** The kinds of incident a report can name. */
    suspend fun incidentTypes(): List<IncidentType>

    /** The active sites a report can be assigned to. */
    suspend fun activeSites(): List<SiteOption>

    /** Writes a report. Guards, site supervisors and Site Management only. */
    suspend fun add(body: IncidentReportBody)

    /** Changes the writer's own report while neither side has acted on it. */
    suspend fun update(body: IncidentReportBody)

    /** Deletes the writer's own report while neither side has acted on it. */
    suspend fun delete(reportId: String)

    /** Adds an answer of the company side, or with [asSite] of the site side. */
    suspend fun respond(body: IncidentResponseBody, asSite: Boolean)

    /** Hands a report to members of a role or to its Site Management. */
    suspend fun assign(body: IncidentAssignmentBody)

    /** The assignments of a report, in the order they were made. */
    suspend fun assignmentHistory(reportId: String): List<IncidentAssignmentRecord>

    /** The company's roles a report can go to. */
    suspend fun roles(): List<AssignableRole>

    /** The staff members of the role [roleId]. */
    suspend fun members(roleId: String): List<RoleMember>
}

internal interface IncidentReportService {

    @GET("incident-report/list-incident-reports")
    suspend fun reports(@QueryMap query: Map<String, String>): ApiResult<List<JsonElement>>

    /** Not encrypted. */
    @Streaming
    @GET("incident-report/export-incident-reports")
    suspend fun export(@QueryMap query: Map<String, String>): ResponseBody

    @GET("incident-report/get-incident-report-details")
    suspend fun report(@Query("incidentReportId") reportId: String): ApiResult<IncidentReport>

    @GET("incident-types/active")
    suspend fun incidentTypes(): ApiResult<List<JsonElement>>

    // `isPermission` lets the company read the list as the content of a picker.
    @GET("site/site-list?isPermission=true&isActive=1")
    suspend fun activeSites(): ApiResult<List<JsonElement>>

    @POST("incident-report/add-incident-report")
    suspend fun add(@Body body: IncidentReportBody): ApiResult<Unit>

    @PUT("incident-report/update-incident-report")
    suspend fun update(@Body body: IncidentReportBody): ApiResult<Unit>

    @DELETE("incident-report/delete-incident-report")
    suspend fun delete(@Query("incidentReportId") reportId: String): ApiResult<Unit>

    @POST("incident-report/add-company-incident-response")
    suspend fun companyResponse(@Body body: IncidentResponseBody): ApiResult<Unit>

    @POST("incident-report/add-site-incident-response")
    suspend fun siteResponse(@Body body: IncidentResponseBody): ApiResult<Unit>

    @POST("incident-report/assign-incident-report")
    suspend fun assign(@Body body: IncidentAssignmentBody): ApiResult<Unit>

    @GET("incident-report/incident-assignment-history")
    suspend fun assignmentHistory(@Query("incidentReportId") reportId: String): ApiResult<List<JsonElement>>

    @GET("common/roles-list")
    suspend fun roles(@Query("module") module: String): ApiResult<List<JsonElement>>

    @GET("common/role-users")
    suspend fun members(@Query("roleId") roleId: String, @Query("module") module: String): ApiResult<List<JsonElement>>
}

class DefaultIncidentReportRepository(client: ApiClient) : IncidentReportRepository {

    private val service: IncidentReportService = client.create()

    override suspend fun reports(page: Int, pageSize: Int, query: IncidentListQuery): Page<IncidentReport> {
        val result = apiCall {
            service.reports(
                queryParams {
                    page(page, pageSize)
                    putListQuery(query)
                },
            )
        }
        return Page(decodeEach(result.data, IncidentReport.serializer()).filter { !it.id.isNullOrEmpty() }, result.total)
    }

    override suspend fun exportReports(query: IncidentListQuery, format: ExportFormat): ByteArray = apiCall {
        // Read inside the call, so that a connection lost halfway reads as no connection.
        service.export(
            queryParams {
                putListQuery(query)
                put("exportType", format.value)
            },
        ).use { it.bytes() }
    }

    private fun QueryParams.putListQuery(query: IncidentListQuery) {
        put("reportType", query.reportType)
        put("search", query.search?.takeIf { it.isNotEmpty() })
        put("status", query.status?.takeIf { it.isNotEmpty() })
        put("siteId", query.siteId?.takeIf { it.isNotEmpty() })
        put("guardId", query.guardId?.takeIf { it.isNotEmpty() })
        put("fromDate", query.fromDate?.toString())
        put("toDate", query.toDate?.toString())
    }

    override suspend fun report(reportId: String): IncidentReport = apiCall { service.report(reportId) }.data

    override suspend fun incidentTypes(): List<IncidentType> =
        decodeEach(apiCall { service.incidentTypes() }.data, IncidentType.serializer()).filter { !it.id.isNullOrEmpty() }

    override suspend fun activeSites(): List<SiteOption> =
        decodeEach(apiCall { service.activeSites() }.data, SiteOption.serializer())

    override suspend fun add(body: IncidentReportBody) {
        apiCall { service.add(body) }
    }

    override suspend fun update(body: IncidentReportBody) {
        apiCall { service.update(body) }
    }

    override suspend fun delete(reportId: String) {
        apiCall { service.delete(reportId) }
    }

    override suspend fun respond(body: IncidentResponseBody, asSite: Boolean) {
        apiCall { if (asSite) service.siteResponse(body) else service.companyResponse(body) }
    }

    override suspend fun assign(body: IncidentAssignmentBody) {
        apiCall { service.assign(body) }
    }

    override suspend fun assignmentHistory(reportId: String): List<IncidentAssignmentRecord> =
        decodeEach(apiCall { service.assignmentHistory(reportId) }.data, IncidentAssignmentRecord.serializer())

    override suspend fun roles(): List<AssignableRole> =
        decodeEach(apiCall { service.roles(MODULE) }.data, AssignableRole.serializer())

    override suspend fun members(roleId: String): List<RoleMember> =
        decodeEach(apiCall { service.members(roleId, MODULE) }.data, RoleMember.serializer())

    private companion object {
        // The server's name for the incident report roles.
        const val MODULE = "incident-reports"
    }
}
