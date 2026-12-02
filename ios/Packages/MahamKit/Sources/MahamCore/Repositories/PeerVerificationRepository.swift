import Foundation

/// Peer verification: the reviewers' list, what assigning looks up, assigning, assigning
/// again and closing; and for a guard, the checks assigned to them and the answer.
public protocol PeerVerificationRepository: Sendable {
    /// `GET /peer-verifications`.
    func peerVerifications(_ query: PeerVerificationQuery, page: Int, limit: Int) async throws -> PeerVerificationPage

    /// `GET /site/site-list?isPermission=true&isActive=1`: the sites of the list's filter.
    func filterSites() async throws -> [SiteOption]

    /// `GET /peer-verifications/sites`: the sites the user may assign a check for.
    func assignableSites() async throws -> [PeerPerson]

    /// `GET /peer-verifications/checked-in-guards`: the employees checked in at a site now.
    func checkedInEmployees(siteID: String) async throws -> [PeerPerson]

    /// `GET /peer-verifications/colleagues`: who may confirm an employee. When assigning
    /// again, the check's id makes the server keep to the check's site.
    func colleagues(employeeID: String, peerVerificationID: String?, siteID: String?) async throws -> PeerColleagueLookup

    /// `POST /peer-verifications`.
    func assign(siteID: String, employeeID: String, colleagueIDs: [String], deadlineMinutes: Int) async throws

    /// `POST /peer-verifications/{id}/reassign`.
    func reassign(id: String, colleagueIDs: [String], deadlineMinutes: Int) async throws

    /// `POST /peer-verifications/{id}/close`. An empty note is not sent.
    func close(id: String, reviewNote: String?) async throws

    /// `GET /peer-verifications/assigned`: the checks a guard is asked to answer.
    func assigned() async throws -> [PeerVerification]

    /// `POST /peer-verifications/submit`: a guard's answer, with where they stand.
    func submit(id: String, photoKey: String?, note: String?, latitude: Double, longitude: Double) async throws
}

public struct LivePeerVerificationRepository: PeerVerificationRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func peerVerifications(_ query: PeerVerificationQuery, page: Int, limit: Int) async throws -> PeerVerificationPage {
        let request = APIRequest.get("/peer-verifications", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<PeerVerification>.self)
        return PeerVerificationPage(records: response.data.elements, total: response.total)
    }

    public func filterSites() async throws -> [SiteOption] {
        let request = APIRequest.get("/site/site-list", query: ["isPermission": true, "isActive": 1])
        return try await client.send(request, as: LossyList<SiteOption>.self).data.elements
    }

    public func assignableSites() async throws -> [PeerPerson] {
        try await people(APIRequest.get("/peer-verifications/sites"))
    }

    public func checkedInEmployees(siteID: String) async throws -> [PeerPerson] {
        try await people(APIRequest.get("/peer-verifications/checked-in-guards", query: ["siteId": siteID]))
    }

    public func colleagues(employeeID: String, peerVerificationID: String?, siteID: String?) async throws -> PeerColleagueLookup {
        var query: QueryParameters = ["guardId": employeeID]
        query.set("peerVerificationId", Self.filled(peerVerificationID))
        query.set("siteId", Self.filled(siteID))
        let request = APIRequest.get("/peer-verifications/colleagues", query: query)
        return try await client.send(request, as: PeerColleagueLookup.self).data
    }

    public func assign(siteID: String, employeeID: String, colleagueIDs: [String], deadlineMinutes: Int) async throws {
        let body: JSONValue = [
            "siteId": .string(siteID),
            "guardId": .string(employeeID),
            "colleagueIds": .array(colleagueIDs.map(JSONValue.string)),
            "deadlineMinutes": .int(deadlineMinutes),
        ]
        try await client.perform(APIRequest(.post, "/peer-verifications", body: .json(body)))
    }

    public func reassign(id: String, colleagueIDs: [String], deadlineMinutes: Int) async throws {
        let body: JSONValue = [
            "colleagueIds": .array(colleagueIDs.map(JSONValue.string)),
            "deadlineMinutes": .int(deadlineMinutes),
        ]
        try await client.perform(APIRequest(.post, "/peer-verifications/\(id)/reassign", body: .json(body)))
    }

    public func close(id: String, reviewNote: String?) async throws {
        var body: [String: JSONValue] = [:]
        if let note = Self.filled(reviewNote) {
            body["reviewNote"] = .string(note)
        }
        try await client.perform(APIRequest(.post, "/peer-verifications/\(id)/close", body: .json(.object(body))))
    }

    public func assigned() async throws -> [PeerVerification] {
        let request = APIRequest.get("/peer-verifications/assigned")
        return try await client.send(request, as: LossyList<PeerVerification>.self).data.elements
    }

    public func submit(id: String, photoKey: String?, note: String?, latitude: Double, longitude: Double) async throws {
        var body: [String: JSONValue] = [
            "peerVerificationId": .string(id),
            // The server reads a GeoJSON order here, unlike the SOS alert.
            "coordinates": .array([.double(longitude), .double(latitude)]),
        ]
        if let photoKey = Self.filled(photoKey) {
            body["photo"] = .string(photoKey)
        }
        if let note = Self.filled(note) {
            body["note"] = .string(note)
        }
        try await client.perform(APIRequest(.post, "/peer-verifications/submit", body: .json(.object(body))))
    }

    private func people(_ request: APIRequest) async throws -> [PeerPerson] {
        try await client.send(request, as: LossyList<PeerPerson>.self).data.elements.filter(\.isSomebody)
    }

    private static func filled(_ text: String?) -> String? {
        guard let text, !text.isEmpty else { return nil }
        return text
    }
}
