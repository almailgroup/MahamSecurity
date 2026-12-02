import Foundation

/// The reviewers' side of selfie reminders: the list in its four tabs, a request's history,
/// the review, the revoke of a final action, sending a reminder by hand, and the export.
public protocol SelfieRequestRepository: Sendable {
    /// `GET /selfie-reminders/missed`.
    func requests(_ query: SelfieRequestQuery, page: Int, limit: Int) async throws -> SelfieRequestPage

    /// `GET /selfie-reminders/missed/export`: the filtered tab as a file.
    func exportRequests(_ query: SelfieRequestQuery, format: AttendanceExportFormat) async throws -> Data

    /// `GET /selfie-reminders/{id}/action-history`.
    func history(id: String) async throws -> SelfieRequestHistory

    /// `POST /selfie-reminders/{id}/review`.
    func review(id: String, _ draft: SelfieReviewDraft) async throws

    /// `POST /selfie-reminders/{id}/revoke`.
    func revoke(id: String, reason: String, attendance: SelfieRevokeAttendance?) async throws

    /// `POST /selfie-reminders/send`.
    func sendReminder(to target: SelfieReminderTarget) async throws

    /// `GET /selfie-reminders/checked-in-guards`: the employees who may be sent a reminder.
    func checkedInEmployees() async throws -> [EmployeeOption]

    /// `GET /penalty-options/active`: the penalties a rejection can apply.
    func activePenaltyOptions() async throws -> [PenaltyOption]
}

public struct LiveSelfieRequestRepository: SelfieRequestRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func requests(_ query: SelfieRequestQuery, page: Int, limit: Int) async throws -> SelfieRequestPage {
        let request = APIRequest.get("/selfie-reminders/missed", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<SelfieRequest>.self)
        return SelfieRequestPage(requests: response.data.elements, total: response.total)
    }

    public func exportRequests(_ query: SelfieRequestQuery, format: AttendanceExportFormat) async throws -> Data {
        var parameters: QueryParameters = ["exportType": format.rawValue]
        for item in query.filterParameters.items {
            parameters.set(item.name, item.value)
        }
        return try await client.data(for: APIRequest.get("/selfie-reminders/missed/export", query: parameters)).body
    }

    public func history(id: String) async throws -> SelfieRequestHistory {
        try await client.send(.get("/selfie-reminders/\(id)/action-history"), as: SelfieRequestHistory.self).data
    }

    public func review(id: String, _ draft: SelfieReviewDraft) async throws {
        try await client.perform(APIRequest(.post, "/selfie-reminders/\(id)/review", body: .json(draft.body)))
    }

    public func revoke(id: String, reason: String, attendance: SelfieRevokeAttendance?) async throws {
        var body: [String: JSONValue] = ["revokeReason": .string(reason)]
        if let attendance {
            body["attendanceAction"] = .string(attendance.rawValue)
        }
        try await client.perform(APIRequest(.post, "/selfie-reminders/\(id)/revoke", body: .json(.object(body))))
    }

    public func sendReminder(to target: SelfieReminderTarget) async throws {
        try await client.perform(APIRequest(.post, "/selfie-reminders/send", body: .json(target.body)))
    }

    public func checkedInEmployees() async throws -> [EmployeeOption] {
        let request = APIRequest.get("/selfie-reminders/checked-in-guards")
        return try await client.send(request, as: LossyList<EmployeeOption>.self).data.elements.filter { !$0.id.isEmpty }
    }

    public func activePenaltyOptions() async throws -> [PenaltyOption] {
        // The Flutter reject dialog asks without `isPermission`.
        try await client.send(.get("/penalty-options/active"), as: LossyList<PenaltyOption>.self).data.elements
    }
}
