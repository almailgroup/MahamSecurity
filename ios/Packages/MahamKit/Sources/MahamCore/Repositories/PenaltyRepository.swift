import Foundation

/// Penalties and the company's catalogue of penalty options: the lists, adding a penalty,
/// the review (approve, reject, revoke), and the choices the forms offer.
public protocol PenaltyRepository: Sendable {
    /// `GET /penalties`: one page of penalties.
    func penalties(_ query: PenaltyQuery, page: Int, limit: Int) async throws -> PenaltyPage

    /// `GET /penalties` with one row: the number of standard penalties of a workforce that
    /// wait for a decision (`meta.total`).
    func pendingCount(workforce: Workforce) async throws -> Int

    /// `GET /penalties/<id>`.
    func penalty(id: String) async throws -> Penalty

    /// `GET /penalties/export`: the filtered list as a file.
    func exportPenalties(_ query: PenaltyQuery, format: AttendanceExportFormat) async throws -> Data

    /// `POST /penalties`.
    func createPenalty(_ draft: PenaltyDraft) async throws

    /// `PATCH /penalties/<id>/review` with status 2 and the approved amount.
    func approvePenalty(id: String, amount: Double) async throws

    /// `PATCH /penalties/<id>/review` with status 3 and the reason.
    func rejectPenalty(id: String, reason: String) async throws

    /// `PATCH /penalties/<id>/revoke`. The attendance choice goes with a penalty that
    /// decides its day.
    func revokePenalty(id: String, reason: String, attendance: PenaltyRevokeAttendance?) async throws

    /// `GET /penalty-options`: one page of the catalogue.
    func penaltyOptions(_ query: PenaltyOptionQuery, page: Int, limit: Int) async throws -> PenaltyOptionPage

    /// `GET /penalty-options/active?isPermission=true`.
    func activePenaltyOptions() async throws -> [PenaltyOption]

    /// `POST /penalty-options`, or `PUT /penalty-options` for a draft with an id.
    func savePenaltyOption(_ draft: PenaltyOptionDraft) async throws

    /// `PATCH /penalty-options/status`: switches an option on or off.
    func togglePenaltyOptionStatus(id: String) async throws

    /// `GET /site/site-list?isPermission=true&isActive=1` without paging, narrowed by a
    /// search.
    func activeSites(search: String?) async throws -> [SiteOption]

    /// The active employees (`GET /gaurd/guard-list?isPermission=true`) or site
    /// supervisors (`GET /site-supervisor/list`) of one site, narrowed by a search.
    /// `checksPermission` asks the server to keep to what the user may manage.
    func activePeople(
        workforce: Workforce,
        siteID: String?,
        search: String?,
        checksPermission: Bool
    ) async throws -> [PenaltyPerson]
}

public struct LivePenaltyRepository: PenaltyRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func penalties(_ query: PenaltyQuery, page: Int, limit: Int) async throws -> PenaltyPage {
        let request = APIRequest.get("/penalties", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<Penalty>.self)
        return PenaltyPage(penalties: response.data.elements, total: response.total)
    }

    public func pendingCount(workforce: Workforce) async throws -> Int {
        let query: QueryParameters = [
            "page": 1,
            "limit": 1,
            "status": PenaltyStatus.pending.serverToken,
            "source": "standard",
            "assigneeUserType": workforce.rawValue,
        ]
        return try await client.send(.get("/penalties", query: query), as: LossyList<Penalty>.self).total ?? 0
    }

    public func penalty(id: String) async throws -> Penalty {
        try await client.send(.get("/penalties/\(id)"), as: Penalty.self).data
    }

    public func exportPenalties(_ query: PenaltyQuery, format: AttendanceExportFormat) async throws -> Data {
        let request = APIRequest.get("/penalties/export", query: query.exportParameters(format: format))
        return try await client.data(for: request).body
    }

    public func createPenalty(_ draft: PenaltyDraft) async throws {
        try await client.perform(APIRequest(.post, "/penalties", body: .json(draft.body)))
    }

    public func approvePenalty(id: String, amount: Double) async throws {
        let body: JSONValue = [
            "status": .int(PenaltyStatus.approved.rawValue),
            "companyPenaltyAmount": TaskPenaltyDraft.number(amount),
        ]
        try await client.perform(APIRequest(.patch, "/penalties/\(id)/review", body: .json(body)))
    }

    public func rejectPenalty(id: String, reason: String) async throws {
        let body: JSONValue = ["status": .int(PenaltyStatus.rejected.rawValue), "rejectReason": .string(reason)]
        try await client.perform(APIRequest(.patch, "/penalties/\(id)/review", body: .json(body)))
    }

    public func revokePenalty(id: String, reason: String, attendance: PenaltyRevokeAttendance?) async throws {
        var body: [String: JSONValue] = ["revokeReason": .string(reason)]
        if let attendance {
            body["attendanceAction"] = .string(attendance.rawValue)
        }
        try await client.perform(APIRequest(.patch, "/penalties/\(id)/revoke", body: .json(.object(body))))
    }

    public func penaltyOptions(_ query: PenaltyOptionQuery, page: Int, limit: Int) async throws -> PenaltyOptionPage {
        let request = APIRequest.get("/penalty-options", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<PenaltyOption>.self)
        return PenaltyOptionPage(options: response.data.elements, total: response.total)
    }

    public func activePenaltyOptions() async throws -> [PenaltyOption] {
        let request = APIRequest.get("/penalty-options/active", query: ["isPermission": "true"])
        return try await client.send(request, as: LossyList<PenaltyOption>.self).data.elements
    }

    public func savePenaltyOption(_ draft: PenaltyOptionDraft) async throws {
        let method: HTTPMethod = draft.id?.isEmpty == false ? .put : .post
        try await client.perform(APIRequest(method, "/penalty-options", body: .json(draft.body)))
    }

    public func togglePenaltyOptionStatus(id: String) async throws {
        try await client.perform(APIRequest(.patch, "/penalty-options/status", query: ["optionId": id]))
    }

    public func activeSites(search: String?) async throws -> [SiteOption] {
        var query: QueryParameters = ["isPermission": true, "isActive": 1]
        if let search, !search.isEmpty {
            query.set("search", search)
        }
        return try await client.send(.get("/site/site-list", query: query), as: LossyList<SiteOption>.self).data.elements
    }

    public func activePeople(
        workforce: Workforce,
        siteID: String?,
        search: String?,
        checksPermission: Bool
    ) async throws -> [PenaltyPerson] {
        var query: QueryParameters
        let path: String
        switch workforce {
        case .employees:
            // Without page and limit the server sends the whole filtered list. The path's
            // spelling is the server's.
            query = ["isPermission": true, "isActive": 1]
            path = "/gaurd/guard-list"
        case .siteSupervisors:
            // Page 0 and limit 0 is how the Flutter app asks for the whole list.
            query = ["page": 0, "limit": 0, "isActive": 1]
            if checksPermission {
                query.set("isPermission", "true")
            }
            path = "/site-supervisor/list"
        }
        if let siteID, !siteID.isEmpty {
            query.set("siteId", siteID)
        }
        if let search, !search.isEmpty {
            query.set("search", search)
        }
        let people = try await client.send(.get(path, query: query), as: LossyList<PenaltyPerson>.self).data.elements
        return people.filter { !$0.id.isEmpty }
    }
}
