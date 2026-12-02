import Foundation

/// Feedback about the app, read by the platform's administrators.
public protocol FeedbackRepository: Sendable {
    /// `POST /feedback/add-feedback`.
    func sendFeedback(_ draft: FeedbackDraft) async throws
}

public struct LiveFeedbackRepository: FeedbackRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func sendFeedback(_ draft: FeedbackDraft) async throws {
        try await client.perform(APIRequest(.post, "/feedback/add-feedback", body: .json(draft.body)))
    }
}
