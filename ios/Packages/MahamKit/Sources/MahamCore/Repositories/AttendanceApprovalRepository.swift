import Foundation

/// The answers to attendance: late check-in and early check-out requests, manual entry
/// requests, and the manual entries the company and site supervisors make from a day.
public protocol AttendanceApprovalRepository: Sendable {
    // MARK: Approval requests

    /// `GET /attendance/approval/list`.
    func approvals(_ query: AttendanceApprovalQuery, page: Int, limit: Int) async throws -> AttendanceApprovalPage

    /// `GET /attendance/approval/detail`.
    func approvalDetail(id: String) async throws -> AttendanceApprovalDetail

    /// `POST /attendance/approval/approve`.
    func approve(approvalID: String) async throws

    /// `POST /attendance/approval/reject`.
    func reject(approvalID: String, _ draft: ApprovalRejectionDraft) async throws

    /// `POST /attendance/approval/revoke-penalty`: revokes the day's final action.
    func revokeApproval(id: String, reason: String, attendance: PenaltyRevokeAttendance?) async throws

    // MARK: Manual entry requests

    /// `GET /attendance/manual/list`.
    func manualEntries(_ query: ManualEntryQuery, page: Int, limit: Int) async throws -> ManualEntryPage

    /// `GET /attendance/manual/detail`.
    func manualEntryDetail(id: String) async throws -> ManualEntryDetail

    /// `POST /attendance/manual/approve`.
    func approveManualEntry(id: String, _ draft: ManualEntryApprovalDraft) async throws

    /// `POST /attendance/manual/reject`.
    func rejectManualEntry(id: String, reason: String) async throws

    /// `POST /attendance/manual/cancel`: a site supervisor withdraws a pending request.
    func cancelManualEntry(id: String) async throws

    /// `POST /attendance/manual/revoke-penalty`: revokes the day's final action.
    func revokeManualEntry(id: String, reason: String, attendance: PenaltyRevokeAttendance?) async throws

    // MARK: Manual entries from a day

    /// `GET /attendance/manual/shift-context`: the day's manual entry requests.
    func manualShiftContext(guardID: String, schedulingID: String, date: String) async throws -> ManualShiftContext?

    /// `POST /attendance/manual/create`.
    func createManualEntry(_ draft: ManualEntryCreateDraft) async throws

    /// `POST /attendance/manual/times`.
    func addManualVisit(_ draft: ManualVisitDraft) async throws

    /// `POST /attendance/manual/update`.
    func changeManualTime(_ change: ManualTimeChange) async throws

    /// `GET /penalty-options/active`: the penalties a rejection can apply.
    func activePenaltyOptions() async throws -> [PenaltyOption]
}

public struct LiveAttendanceApprovalRepository: AttendanceApprovalRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func approvals(_ query: AttendanceApprovalQuery, page: Int, limit: Int) async throws -> AttendanceApprovalPage {
        let request = APIRequest.get("/attendance/approval/list", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<AttendanceApproval>.self)
        return AttendanceApprovalPage(approvals: response.data.elements, total: response.total)
    }

    public func approvalDetail(id: String) async throws -> AttendanceApprovalDetail {
        let request = APIRequest.get("/attendance/approval/detail", query: ["approvalRequestId": id])
        return try await client.send(request, as: AttendanceApprovalDetail.self).data
    }

    public func approve(approvalID: String) async throws {
        let body: JSONValue = ["approvalRequestId": .string(approvalID)]
        try await client.perform(APIRequest(.post, "/attendance/approval/approve", body: .json(body)))
    }

    public func reject(approvalID: String, _ draft: ApprovalRejectionDraft) async throws {
        let body = draft.body(requestID: approvalID)
        try await client.perform(APIRequest(.post, "/attendance/approval/reject", body: .json(body)))
    }

    public func revokeApproval(id: String, reason: String, attendance: PenaltyRevokeAttendance?) async throws {
        let body = Self.revokeBody(idKey: "approvalRequestId", id: id, reason: reason, attendance: attendance)
        try await client.perform(APIRequest(.post, "/attendance/approval/revoke-penalty", body: .json(body)))
    }

    public func manualEntries(_ query: ManualEntryQuery, page: Int, limit: Int) async throws -> ManualEntryPage {
        let request = APIRequest.get("/attendance/manual/list", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<ManualEntryRequest>.self)
        return ManualEntryPage(requests: response.data.elements, total: response.total)
    }

    public func manualEntryDetail(id: String) async throws -> ManualEntryDetail {
        try await client.send(.get("/attendance/manual/detail", query: ["id": id]), as: ManualEntryDetail.self).data
    }

    public func approveManualEntry(id: String, _ draft: ManualEntryApprovalDraft) async throws {
        try await client.perform(APIRequest(.post, "/attendance/manual/approve", body: .json(draft.body(requestID: id))))
    }

    public func rejectManualEntry(id: String, reason: String) async throws {
        let body: JSONValue = [
            "requestId": .string(id),
            "rejectionReason": .string(reason.trimmingCharacters(in: .whitespacesAndNewlines)),
        ]
        try await client.perform(APIRequest(.post, "/attendance/manual/reject", body: .json(body)))
    }

    public func cancelManualEntry(id: String) async throws {
        let body: JSONValue = ["requestId": .string(id)]
        try await client.perform(APIRequest(.post, "/attendance/manual/cancel", body: .json(body)))
    }

    public func revokeManualEntry(id: String, reason: String, attendance: PenaltyRevokeAttendance?) async throws {
        let body = Self.revokeBody(idKey: "requestId", id: id, reason: reason, attendance: attendance)
        try await client.perform(APIRequest(.post, "/attendance/manual/revoke-penalty", body: .json(body)))
    }

    public func manualShiftContext(guardID: String, schedulingID: String, date: String) async throws -> ManualShiftContext? {
        let query: QueryParameters = ["guardId": guardID, "schedulingId": schedulingID, "date": date]
        let request = APIRequest.get("/attendance/manual/shift-context", query: query)
        return try await client.send(request, as: ManualShiftContextAnswer.self).data.shiftContext
    }

    public func createManualEntry(_ draft: ManualEntryCreateDraft) async throws {
        try await client.perform(APIRequest(.post, "/attendance/manual/create", body: .json(draft.body)))
    }

    public func addManualVisit(_ draft: ManualVisitDraft) async throws {
        try await client.perform(APIRequest(.post, "/attendance/manual/times", body: .json(draft.body)))
    }

    public func changeManualTime(_ change: ManualTimeChange) async throws {
        try await client.perform(APIRequest(.post, "/attendance/manual/update", body: .json(change.body)))
    }

    public func activePenaltyOptions() async throws -> [PenaltyOption] {
        // The Flutter reject dialog asks without `isPermission`.
        try await client.send(.get("/penalty-options/active"), as: LossyList<PenaltyOption>.self).data.elements
    }

    private static func revokeBody(idKey: String, id: String, reason: String, attendance: PenaltyRevokeAttendance?) -> JSONValue {
        var body: [String: JSONValue] = [idKey: .string(id), "revokeReason": .string(reason)]
        if let attendance {
            body["attendanceAction"] = .string(attendance.rawValue)
        }
        return .object(body)
    }
}
