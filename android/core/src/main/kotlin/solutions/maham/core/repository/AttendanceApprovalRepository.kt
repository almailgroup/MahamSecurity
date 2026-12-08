package solutions.maham.core.repository

import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.JsonElement
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Query
import retrofit2.http.QueryMap
import solutions.maham.core.attendance.ApprovalRejectBody
import solutions.maham.core.attendance.ApprovalRequestBody
import solutions.maham.core.attendance.ApprovalRevokeBody
import solutions.maham.core.attendance.AttendanceApprovalQuery
import solutions.maham.core.attendance.ManualApproveBody
import solutions.maham.core.attendance.ManualCreateBody
import solutions.maham.core.attendance.ManualEntryQuery
import solutions.maham.core.attendance.ManualRejectBody
import solutions.maham.core.attendance.ManualRequestBody
import solutions.maham.core.attendance.ManualRevokeBody
import solutions.maham.core.attendance.ManualTimesBody
import solutions.maham.core.attendance.ManualUpdateBody
import solutions.maham.core.model.ApprovalDetailExtras
import solutions.maham.core.model.AttendanceApproval
import solutions.maham.core.model.AttendanceApprovalDetail
import solutions.maham.core.model.ManualEntryDetail
import solutions.maham.core.model.ManualEntryDetailExtras
import solutions.maham.core.model.ManualEntryRequest
import solutions.maham.core.model.ManualShiftContext
import solutions.maham.core.model.ManualShiftContextAnswer
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiJson
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams
import solutions.maham.core.paging.Page
import solutions.maham.core.paging.toPage
import solutions.maham.core.selfie.RevokeAttendanceAction

/**
 * Late check-in and early check-out approvals, and manual entries of a past day. Every call
 * throws [ApiException] with the server's text.
 */
interface AttendanceApprovalRepository {

    /** One page of approval requests, a site supervisor's sites only. */
    suspend fun approvals(page: Int, pageSize: Int, query: AttendanceApprovalQuery): Page<AttendanceApproval>

    /** A request with its shift's other decisions and the history of the shift's requests. */
    suspend fun approvalDetail(approvalRequestId: String): AttendanceApprovalDetail

    /** The site supervisor's or the company's approval, by whose turn it is. */
    suspend fun approve(body: ApprovalRequestBody)

    suspend fun reject(body: ApprovalRejectBody)

    /** Revokes the rejection that decides the day; [action] says what the day becomes. */
    suspend fun revokeApproval(approvalRequestId: String, reason: String, action: RevokeAttendanceAction)

    /** One page of manual entry requests. */
    suspend fun manualEntries(page: Int, pageSize: Int, query: ManualEntryQuery): Page<ManualEntryRequest>

    /** A manual entry with the day's other manual requests and the history of the shift's requests. */
    suspend fun manualEntryDetail(requestId: String): ManualEntryDetail

    suspend fun approveManualEntry(body: ManualApproveBody)

    suspend fun rejectManualEntry(body: ManualRejectBody)

    /** The site supervisor withdraws a request still pending. */
    suspend fun cancelManualEntry(requestId: String)

    suspend fun revokeManualEntry(requestId: String, reason: String, action: RevokeAttendanceAction)

    /** The manual requests already filed for a person's shift on a day, `yyyy-MM-dd`. */
    suspend fun manualShiftContext(guardId: String, schedulingId: String, date: String): ManualShiftContext?

    suspend fun createManualEntry(body: ManualCreateBody)

    suspend fun addManualVisit(body: ManualTimesBody)

    suspend fun changeManualTime(body: ManualUpdateBody)

    /** The company's active penalty options, as the Flutter reject dialog asks for them. */
    suspend fun activePenaltyOptions(): List<PenaltyOption>
}

internal interface AttendanceApprovalService {

    @GET("attendance/approval/list")
    suspend fun approvals(@QueryMap query: Map<String, String>): ApiResult<List<AttendanceApproval>>

    @GET("attendance/approval/detail")
    suspend fun approvalDetail(@Query("approvalRequestId") id: String): ApiResult<JsonElement>

    @POST("attendance/approval/approve")
    suspend fun approve(@Body body: ApprovalRequestBody): ApiResult<Unit>

    @POST("attendance/approval/reject")
    suspend fun reject(@Body body: ApprovalRejectBody): ApiResult<Unit>

    @POST("attendance/approval/revoke-penalty")
    suspend fun revokeApproval(@Body body: ApprovalRevokeBody): ApiResult<Unit>

    @GET("attendance/manual/list")
    suspend fun manualEntries(@QueryMap query: Map<String, String>): ApiResult<List<ManualEntryRequest>>

    @GET("attendance/manual/detail")
    suspend fun manualEntryDetail(@Query("id") id: String): ApiResult<JsonElement>

    @POST("attendance/manual/approve")
    suspend fun approveManualEntry(@Body body: ManualApproveBody): ApiResult<Unit>

    @POST("attendance/manual/reject")
    suspend fun rejectManualEntry(@Body body: ManualRejectBody): ApiResult<Unit>

    @POST("attendance/manual/cancel")
    suspend fun cancelManualEntry(@Body body: ManualRequestBody): ApiResult<Unit>

    @POST("attendance/manual/revoke-penalty")
    suspend fun revokeManualEntry(@Body body: ManualRevokeBody): ApiResult<Unit>

    @GET("attendance/manual/shift-context")
    suspend fun manualShiftContext(@QueryMap query: Map<String, String>): ApiResult<ManualShiftContextAnswer>

    @POST("attendance/manual/create")
    suspend fun createManualEntry(@Body body: ManualCreateBody): ApiResult<Unit>

    @POST("attendance/manual/times")
    suspend fun addManualVisit(@Body body: ManualTimesBody): ApiResult<Unit>

    @POST("attendance/manual/update")
    suspend fun changeManualTime(@Body body: ManualUpdateBody): ApiResult<Unit>

    @GET("penalty-options/active")
    suspend fun activePenaltyOptions(): ApiResult<List<PenaltyOption>>
}

class DefaultAttendanceApprovalRepository(client: ApiClient) : AttendanceApprovalRepository {

    private val service: AttendanceApprovalService = client.create()

    override suspend fun approvals(page: Int, pageSize: Int, query: AttendanceApprovalQuery): Page<AttendanceApproval> = apiCall {
        service.approvals(
            queryParams {
                page(page, pageSize)
                query.parameters().forEach { (name, value) -> put(name, value) }
            },
        ).let { result -> result.copy(data = result.data.filterNot { it.id.isNullOrBlank() }) }
    }.toPage()

    // The request and what the details add share one object; it is read once for each.
    override suspend fun approvalDetail(approvalRequestId: String): AttendanceApprovalDetail = apiCall {
        val element = service.approvalDetail(approvalRequestId).data
        val approval = ApiJson.decodeFromJsonElement(AttendanceApproval.serializer(), element)
        if (approval.id.isNullOrBlank()) throw SerializationException("An approval request needs an id")
        val extras = ApiJson.decodeFromJsonElement(ApprovalDetailExtras.serializer(), element)
        AttendanceApprovalDetail(approval, extras.shiftContext, extras.requestActionHistory, extras.shiftActionHistoryByRequest)
    }

    override suspend fun approve(body: ApprovalRequestBody) {
        apiCall { service.approve(body) }
    }

    override suspend fun reject(body: ApprovalRejectBody) {
        apiCall { service.reject(body) }
    }

    override suspend fun revokeApproval(approvalRequestId: String, reason: String, action: RevokeAttendanceAction) {
        apiCall { service.revokeApproval(ApprovalRevokeBody(approvalRequestId, reason.trim(), action.value)) }
    }

    override suspend fun manualEntries(page: Int, pageSize: Int, query: ManualEntryQuery): Page<ManualEntryRequest> = apiCall {
        service.manualEntries(
            queryParams {
                page(page, pageSize)
                query.parameters().forEach { (name, value) -> put(name, value) }
            },
        ).let { result -> result.copy(data = result.data.filterNot { it.id.isNullOrBlank() }) }
    }.toPage()

    override suspend fun manualEntryDetail(requestId: String): ManualEntryDetail = apiCall {
        val element = service.manualEntryDetail(requestId).data
        val request = ApiJson.decodeFromJsonElement(ManualEntryRequest.serializer(), element)
        if (request.id.isNullOrBlank()) throw SerializationException("A manual entry request needs an id")
        val extras = ApiJson.decodeFromJsonElement(ManualEntryDetailExtras.serializer(), element)
        ManualEntryDetail(request, extras.shiftContext, extras.requestActionHistory, extras.shiftActionHistoryByRequest)
    }

    override suspend fun approveManualEntry(body: ManualApproveBody) {
        apiCall { service.approveManualEntry(body) }
    }

    override suspend fun rejectManualEntry(body: ManualRejectBody) {
        apiCall { service.rejectManualEntry(body.copy(rejectionReason = body.rejectionReason.trim())) }
    }

    override suspend fun cancelManualEntry(requestId: String) {
        apiCall { service.cancelManualEntry(ManualRequestBody(requestId)) }
    }

    override suspend fun revokeManualEntry(requestId: String, reason: String, action: RevokeAttendanceAction) {
        apiCall { service.revokeManualEntry(ManualRevokeBody(requestId, reason.trim(), action.value)) }
    }

    override suspend fun manualShiftContext(guardId: String, schedulingId: String, date: String): ManualShiftContext? = apiCall {
        service.manualShiftContext(
            queryParams {
                put("guardId", guardId)
                put("schedulingId", schedulingId)
                put("date", date)
            },
        )
    }.data.shiftContext

    override suspend fun createManualEntry(body: ManualCreateBody) {
        apiCall { service.createManualEntry(body) }
    }

    override suspend fun addManualVisit(body: ManualTimesBody) {
        apiCall { service.addManualVisit(body) }
    }

    override suspend fun changeManualTime(body: ManualUpdateBody) {
        apiCall { service.changeManualTime(body) }
    }

    override suspend fun activePenaltyOptions(): List<PenaltyOption> =
        apiCall { service.activePenaltyOptions() }.data.filterNot { it.id.isNullOrBlank() }
}
