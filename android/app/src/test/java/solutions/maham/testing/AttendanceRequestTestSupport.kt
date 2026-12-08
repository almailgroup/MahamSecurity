package solutions.maham.testing

import solutions.maham.core.attendance.ApprovalRejectBody
import solutions.maham.core.attendance.ApprovalRequestBody
import solutions.maham.core.attendance.AttendanceApprovalQuery
import solutions.maham.core.attendance.ManualApproveBody
import solutions.maham.core.attendance.ManualCreateBody
import solutions.maham.core.attendance.ManualEntryQuery
import solutions.maham.core.attendance.ManualRejectBody
import solutions.maham.core.attendance.ManualTimesBody
import solutions.maham.core.attendance.ManualUpdateBody
import solutions.maham.core.model.AttendanceApproval
import solutions.maham.core.model.AttendanceApprovalDetail
import solutions.maham.core.model.ManualEntryDetail
import solutions.maham.core.model.ManualEntryRequest
import solutions.maham.core.model.ManualShiftContext
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.paging.Page
import solutions.maham.core.repository.AttendanceApprovalRepository
import solutions.maham.core.selfie.RevokeAttendanceAction

/**
 * An approval and manual entry service over what the test keeps; it remembers every call and
 * every body, and fails a change while [changeFailure] says so.
 */
class ScriptedAttendanceApprovalRepository : AttendanceApprovalRepository {

    val calls = mutableListOf<String>()
    val approvalQueries = mutableListOf<AttendanceApprovalQuery>()
    val manualQueries = mutableListOf<ManualEntryQuery>()
    val sent = mutableListOf<Any>()

    var approvals: (AttendanceApprovalQuery) -> List<AttendanceApproval> = { emptyList() }
    var approvalDetail: suspend (String) -> AttendanceApprovalDetail = { AttendanceApprovalDetail(AttendanceApproval(id = it)) }
    var manualEntries: (ManualEntryQuery) -> List<ManualEntryRequest> = { emptyList() }
    var manualDetail: suspend (String) -> ManualEntryDetail = { ManualEntryDetail(ManualEntryRequest(id = it)) }
    var shiftContext: suspend () -> ManualShiftContext? = { null }
    var options: List<PenaltyOption> = emptyList()

    /** Decides, for each change by its name, whether it fails. */
    var changeFailure: (call: String) -> Exception? = { null }

    private fun change(call: String, body: Any) {
        calls += call
        changeFailure(call)?.let { throw it }
        sent += body
    }

    override suspend fun approvals(page: Int, pageSize: Int, query: AttendanceApprovalQuery): Page<AttendanceApproval> {
        calls += "approvals($page)"
        approvalQueries += query
        val all = approvals(query)
        return Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)
    }

    override suspend fun approvalDetail(approvalRequestId: String): AttendanceApprovalDetail {
        calls += "approvalDetail($approvalRequestId)"
        return approvalDetail.invoke(approvalRequestId)
    }

    override suspend fun approve(body: ApprovalRequestBody) = change("approve", body)

    override suspend fun reject(body: ApprovalRejectBody) = change("reject", body)

    override suspend fun revokeApproval(approvalRequestId: String, reason: String, action: RevokeAttendanceAction) =
        change("revokeApproval($approvalRequestId)", Triple(approvalRequestId, reason, action))

    override suspend fun manualEntries(page: Int, pageSize: Int, query: ManualEntryQuery): Page<ManualEntryRequest> {
        calls += "manualEntries($page)"
        manualQueries += query
        val all = manualEntries(query)
        return Page(all.drop((page - 1) * pageSize).take(pageSize), total = all.size)
    }

    override suspend fun manualEntryDetail(requestId: String): ManualEntryDetail {
        calls += "manualEntryDetail($requestId)"
        return manualDetail(requestId)
    }

    override suspend fun approveManualEntry(body: ManualApproveBody) = change("approveManualEntry", body)

    override suspend fun rejectManualEntry(body: ManualRejectBody) = change("rejectManualEntry", body)

    override suspend fun cancelManualEntry(requestId: String) = change("cancelManualEntry($requestId)", requestId)

    override suspend fun revokeManualEntry(requestId: String, reason: String, action: RevokeAttendanceAction) =
        change("revokeManualEntry($requestId)", Triple(requestId, reason, action))

    override suspend fun manualShiftContext(guardId: String, schedulingId: String, date: String): ManualShiftContext? {
        calls += "manualShiftContext($guardId, $schedulingId, $date)"
        return shiftContext()
    }

    override suspend fun createManualEntry(body: ManualCreateBody) = change("createManualEntry", body)

    override suspend fun addManualVisit(body: ManualTimesBody) = change("addManualVisit", body)

    override suspend fun changeManualTime(body: ManualUpdateBody) = change("changeManualTime(${body.type})", body)

    override suspend fun activePenaltyOptions(): List<PenaltyOption> {
        calls += "activePenaltyOptions"
        return options
    }
}
