import Foundation

/// Employees' requests to change their profile, as their reviewers see them.
public protocol ProfileUpdateRepository: Sendable {
    /// `GET /profile-update-requests`: one page, newest first.
    func requests(_ query: ProfileUpdateQuery, page: Int, limit: Int) async throws -> ProfileUpdatePage

    /// `GET /profile-update-requests/{id}`: one request in full.
    func request(id: String) async throws -> ProfileUpdateRequest

    /// `PUT /profile-update-requests/{id}/action`.
    func decide(requestID: String, _ decision: ProfileUpdateDecision) async throws
}

public struct LiveProfileUpdateRepository: ProfileUpdateRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func requests(_ query: ProfileUpdateQuery, page: Int, limit: Int) async throws -> ProfileUpdatePage {
        let request = APIRequest.get("/profile-update-requests", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<ProfileUpdateRequest>.self)
        return ProfileUpdatePage(requests: response.data.elements, total: response.total)
    }

    /// The server answers this one with the bare document rather than an envelope.
    public func request(id: String) async throws -> ProfileUpdateRequest {
        try await client.send(.get("/profile-update-requests/\(Self.pathComponent(id))"), as: ProfileUpdateRequest.self).data
    }

    public func decide(requestID: String, _ decision: ProfileUpdateDecision) async throws {
        let path = "/profile-update-requests/\(Self.pathComponent(requestID))/action"
        try await client.perform(APIRequest(.put, path, body: .json(decision.body)))
    }

    private static func pathComponent(_ id: String) -> String {
        id.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? id
    }
}
