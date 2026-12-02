import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

@Suite("Feedback: sending")
struct FeedbackRepositoryTests {
    @Test("the rating and topic are sent as their numbers, with the text and the day")
    func send() async throws {
        let (client, transport, _) = try Fixture.client(
            tokens: RepositoryFixture.tokens,
            handler: RepositoryFixture.server([
                "/api/feedback/add-feedback": try Fixture.encrypted(#"{"message":"Feedback added"}"#, status: 201),
            ])
        )
        let draft = FeedbackDraft(rating: .happy, topic: .bug, description: "The map is slow", date: "2026-12-02")

        try await LiveFeedbackRepository(client: client).sendFeedback(draft)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "POST")
        #expect(try Fixture.decryptedBody(of: request) == .object([
            "rating": 4,
            "topic": 3,
            "description": "The map is slow",
            "date": "2026-12-02",
        ]))
    }

    @Test("the five ratings and four topics carry the server's numbers")
    func numbers() {
        #expect(FeedbackRating.allCases.map(\.rawValue) == [1, 2, 3, 4, 5])
        #expect(FeedbackRating.allCases.map(\.emoji) == ["😢", "😟", "😐", "🙂", "😊"])
        #expect(FeedbackTopic.allCases.map(\.rawValue) == [1, 2, 3, 4])
    }
}
