import Foundation

/// The visitor log: the list, a guard's entries and changes, the scans of a visitor's pass
/// and the list as a file.
public protocol VisitorRepository: Sendable {
    /// `GET /visitor/get-visitors`. The server decides whose visitors the user sees.
    func visitors(_ query: VisitorQuery, page: Int, limit: Int) async throws -> VisitorPage

    /// `POST /visitor/add-visitor`: a guard registers a visitor at the site they are
    /// checked in at.
    func addVisitor(_ request: VisitorRequest) async throws

    /// `PUT /visitor/update-visitor`.
    func updateVisitor(_ request: VisitorRequest) async throws

    /// `PUT /visitor/update-visitor` with the visitor and the check-out only, for the
    /// one-tap "Check-out". The server keeps every field the body leaves out, so the
    /// documents and vehicles stay as stored even when the list did not carry them. The
    /// time is the company's local time, as `VisitorRequest.checkOut` takes it.
    func checkOutVisitor(id: String, at time: String) async throws

    /// `DELETE /visitor/delete-visitor/{id}`.
    func deleteVisitor(id: String) async throws

    /// `POST /visitor/scan`: a guard records where a visitor's pass was scanned. The id is
    /// the visitor's record id or the pass id (`VS-...`). Answers the visitor.
    func scanVisitor(id: String, location: String) async throws -> Visitor

    /// `GET /visitor/scan-history/{id}`: the visitor in full and the scans of the pass.
    func scanHistory(visitorID: String) async throws -> VisitorScanHistory

    /// `GET /visitor/export`: the filtered list as an Excel or PDF file.
    func exportVisitors(_ query: VisitorQuery, format: AttendanceExportFormat) async throws -> Data
}

public struct LiveVisitorRepository: VisitorRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func visitors(_ query: VisitorQuery, page: Int, limit: Int) async throws -> VisitorPage {
        let request = APIRequest.get("/visitor/get-visitors", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<Visitor>.self)
        return VisitorPage(visitors: response.data.elements, total: response.total)
    }

    public func addVisitor(_ request: VisitorRequest) async throws {
        try await client.perform(APIRequest(.post, "/visitor/add-visitor", body: .json(request.body)))
    }

    public func updateVisitor(_ request: VisitorRequest) async throws {
        try await client.perform(APIRequest(.put, "/visitor/update-visitor", body: .json(request.body)))
    }

    public func checkOutVisitor(id: String, at time: String) async throws {
        let body: JSONValue = ["visitorId": .string(id), "checkOut": .string(time)]
        try await client.perform(APIRequest(.put, "/visitor/update-visitor", body: .json(body)))
    }

    public func deleteVisitor(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/visitor/delete-visitor/\(id)"))
    }

    public func scanVisitor(id: String, location: String) async throws -> Visitor {
        let body: JSONValue = ["visitorId": .string(id), "location": .string(location)]
        let response = try await client.send(APIRequest(.post, "/visitor/scan", body: .json(body)), as: ScanAnswer.self)
        guard let visitor = response.data.visitor else {
            throw APIError.invalidResponse(.undecodable("visitor scan"))
        }
        return visitor
    }

    public func scanHistory(visitorID: String) async throws -> VisitorScanHistory {
        try await client.send(.get("/visitor/scan-history/\(visitorID)"), as: VisitorScanHistory.self).data
    }

    public func exportVisitors(_ query: VisitorQuery, format: AttendanceExportFormat) async throws -> Data {
        let request = APIRequest.get("/visitor/export", query: query.exportParameters(format: format.rawValue))
        return try await client.data(for: request).body
    }
}

private struct ScanAnswer: Decodable, Sendable {
    let visitor: Visitor?

    private enum CodingKeys: String, CodingKey {
        case visitor
    }

    init(from decoder: any Decoder) throws {
        let container = try? decoder.container(keyedBy: CodingKeys.self)
        visitor = container?.lenient(Visitor.self, .visitor)
    }
}
