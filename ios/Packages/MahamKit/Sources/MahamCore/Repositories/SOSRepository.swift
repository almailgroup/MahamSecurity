import Foundation

/// SOS: raising an alert, the history, one alert with its answers, and answering one.
public protocol SOSRepository: Sendable {
    /// `POST /sos/send-alert`.
    func sendAlert(_ draft: SOSAlertDraft) async throws

    /// `GET /sos/history`: the alerts the user may see, newest first, optionally between two
    /// days (`yyyy-MM-dd`, in the company's time zone).
    func history(fromDate: String?, toDate: String?, page: Int, limit: Int) async throws -> SOSHistoryPage

    /// `GET /sos/export`: the history between the same days as a file.
    func exportHistory(fromDate: String?, toDate: String?, format: AttendanceExportFormat) async throws -> Data

    /// `GET /sos/details/{id}`.
    func alert(id: String) async throws -> SOSAlert

    /// `POST /sos/response`.
    func reply(toAlert id: String, message: String) async throws
}

public struct LiveSOSRepository: SOSRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func sendAlert(_ draft: SOSAlertDraft) async throws {
        try await client.perform(APIRequest(.post, "/sos/send-alert", body: .json(draft.body)))
    }

    public func history(fromDate: String?, toDate: String?, page: Int, limit: Int) async throws -> SOSHistoryPage {
        var query: QueryParameters = ["page": page, "limit": limit]
        query.set("startDate", Self.day(fromDate))
        query.set("endDate", Self.day(toDate))
        let response = try await client.send(APIRequest.get("/sos/history", query: query), as: LossyList<SOSAlert>.self)
        return SOSHistoryPage(alerts: response.data.elements, total: response.total)
    }

    public func exportHistory(fromDate: String?, toDate: String?, format: AttendanceExportFormat) async throws -> Data {
        var query = QueryParameters()
        query.set("startDate", Self.day(fromDate))
        query.set("endDate", Self.day(toDate))
        query.set("exportType", format.rawValue)
        return try await client.data(for: APIRequest.get("/sos/export", query: query)).body
    }

    public func alert(id: String) async throws -> SOSAlert {
        try await client.send(.get("/sos/details/\(id)"), as: SOSAlert.self).data
    }

    public func reply(toAlert id: String, message: String) async throws {
        let body: JSONValue = [
            "sosId": .string(id),
            "message": .string(message.trimmingCharacters(in: .whitespacesAndNewlines)),
        ]
        try await client.perform(APIRequest(.post, "/sos/response", body: .json(body)))
    }

    private static func day(_ text: String?) -> String? {
        guard let text, !text.isEmpty else { return nil }
        return text
    }
}
