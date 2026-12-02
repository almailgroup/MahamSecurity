import Foundation

/// The account deletion requests the signed-in user reviews.
public protocol AccountDeletionRepository: Sendable {
    /// `GET /user/account-delete-request-list`: one page, newest first.
    func requests(_ query: AccountDeletionQuery, page: Int, limit: Int) async throws -> AccountDeletionPage

    /// `POST /user/account-delete-request-approval-reject`.
    func decide(requestID: String, _ decision: AccountDeletionDecision) async throws
}

public struct LiveAccountDeletionRepository: AccountDeletionRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func requests(_ query: AccountDeletionQuery, page: Int, limit: Int) async throws -> AccountDeletionPage {
        let request = APIRequest.get("/user/account-delete-request-list", query: query.parameters(page: page, limit: limit))
        let response = try await client.send(request, as: LossyList<AccountDeletionRequest>.self)
        return AccountDeletionPage(requests: response.data.elements, total: response.total)
    }

    public func decide(requestID: String, _ decision: AccountDeletionDecision) async throws {
        let body = decision.body(requestID: requestID)
        try await client.perform(APIRequest(.post, "/user/account-delete-request-approval-reject", body: .json(body)))
    }
}
