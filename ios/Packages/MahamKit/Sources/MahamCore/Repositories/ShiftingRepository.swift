import Foundation

/// The company's shifts per site. A Company role needs `shifting_list` for every call, and
/// the key of the action on top; switching a shift on or off needs `shifting_update`.
public protocol ShiftingRepository: Sendable {
    /// `GET /shifting/shift-list?isPermission=true`: one page of shifts, earliest start
    /// first.
    func shiftings(_ query: ShiftingQuery, page: Int, limit: Int) async throws -> ShiftingPage

    /// Every active shift of one site, without paging.
    func activeShiftings(siteID: String) async throws -> [Shifting]

    /// `POST /shifting/add-shifting`. Refused when the site already has a shift with the
    /// same hours.
    func createShifting(_ draft: ShiftingDraft) async throws

    /// `PUT /shifting/update-shifting`. The site cannot change; a shift with hours of its
    /// own keeps the name the server gives it.
    func updateShifting(id: String, _ draft: ShiftingDraft) async throws

    /// `DELETE /shifting/delete-shifting`. Refused while the shift has active schedules.
    func deleteShifting(id: String) async throws

    /// `PATCH /shifting/shifting-status`: the server switches the shift on or off. Refused
    /// while the shift has active schedules.
    func toggleShiftingStatus(id: String) async throws
}

public struct LiveShiftingRepository: ShiftingRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func shiftings(_ query: ShiftingQuery, page: Int, limit: Int) async throws -> ShiftingPage {
        let request = APIRequest.get("/shifting/shift-list", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<Shifting>.self)
        return ShiftingPage(shiftings: response.data.elements, total: response.total)
    }

    public func activeShiftings(siteID: String) async throws -> [Shifting] {
        // Page 0 asks for the whole list: the server pages only when both numbers are set.
        let query = ShiftingQuery(activeStatus: 1, siteID: siteID)
        let request = APIRequest.get("/shifting/shift-list", query: query.parameters(page: 0, limit: 0))
        return try await client.send(request, as: LossyList<Shifting>.self).data.elements
    }

    public func createShifting(_ draft: ShiftingDraft) async throws {
        try await client.perform(APIRequest(.post, "/shifting/add-shifting", body: .json(draft.body(shiftingID: nil))))
    }

    public func updateShifting(id: String, _ draft: ShiftingDraft) async throws {
        try await client.perform(APIRequest(.put, "/shifting/update-shifting", body: .json(draft.body(shiftingID: id))))
    }

    public func deleteShifting(id: String) async throws {
        try await client.perform(APIRequest(.delete, "/shifting/delete-shifting", query: ["shiftingId": id]))
    }

    public func toggleShiftingStatus(id: String) async throws {
        try await client.perform(APIRequest(.patch, "/shifting/shifting-status", query: ["shiftingId": id]))
    }
}
