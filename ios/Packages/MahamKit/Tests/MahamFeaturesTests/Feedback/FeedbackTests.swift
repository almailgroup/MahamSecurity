import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

final class StubFeedbackRepository: FeedbackRepository, @unchecked Sendable {
    let sent = Locked<[FeedbackDraft]>([])
    let outcome = Locked<Result<Void, APIError>>(.success(()))

    func sendFeedback(_ draft: FeedbackDraft) async throws {
        sent.update { $0.append(draft) }
        try outcome.get().get()
    }
}

@Suite("Feedback: the form")
@MainActor
struct FeedbackTests {
    private func makeModel(_ menu: MenuHarness, _ repository: StubFeedbackRepository) -> FeedbackModel {
        let time = TestTime()
        return FeedbackModel(
            navigation: menu.navigation,
            messages: menu.messages,
            feedback: repository,
            timekeeper: time.running,
            timeZone: TimeZone(identifier: "Asia/Kuwait") ?? .current
        )
    }

    @Test("a topic, a rating and some text are all needed")
    func validation() async {
        let menu = await MenuHarness.signedIn(as: .guard)
        let model = makeModel(menu, StubFeedbackRepository())

        #expect(!model.canSubmit)
        model.select(.suggestion)
        model.select(.veryHappy)
        #expect(!model.canSubmit)
        model.setDescription("   ")
        #expect(!model.canSubmit)
        model.setDescription("Great app")
        #expect(model.canSubmit)
    }

    @Test("Submit on an unfinished form says what is missing, points at the first and sends nothing")
    func submitShowsWhatIsMissing() async {
        let menu = await MenuHarness.signedIn(as: .guard)
        let repository = StubFeedbackRepository()
        let model = makeModel(menu, repository)
        #expect(model.topicError == nil)

        await model.submit()

        #expect(repository.sent.get().isEmpty)
        #expect(model.check.firstInvalidField == .topic)
        #expect(model.topicError == .key(.errorExtraInputRequired))
        #expect(model.ratingError == .key(.errorExtraInputRequired))
        #expect(model.descriptionError == .key(.errorExtraInputRequired))

        model.select(.suggestion)
        model.select(.veryHappy)
        await model.submit()
        #expect(model.check.firstInvalidField == .description)
        #expect(model.topicError == nil && model.ratingError == nil)

        model.setDescription("Great app")
        await model.submit()
        #expect(repository.sent.get().count == 1)
    }

    @Test("the description stops at 300 characters")
    func limit() async {
        let menu = await MenuHarness.signedIn(as: .company)
        let model = makeModel(menu, StubFeedbackRepository())

        model.setDescription(String(repeating: "a", count: 320))

        #expect(model.description.count == 300)
    }

    @Test("sending trims the text, adds the day, thanks the user and closes the screen")
    func send() async {
        let menu = await MenuHarness.signedIn(as: .siteSupervisor)
        menu.navigation.push(.feedback)
        let repository = StubFeedbackRepository()
        let model = makeModel(menu, repository)
        model.select(.feature)
        model.select(.neutral)
        model.setDescription("  Dark mode please \n")

        await model.submit()

        // 1_700_000_000 is 14 Nov 2023, 22:13 UTC, which is the 15th in Kuwait.
        #expect(repository.sent.get() == [
            FeedbackDraft(rating: .neutral, topic: .feature, description: "Dark mode please", date: "2023-11-15"),
        ])
        #expect(menu.successText == .key(.feedbackSuccess))
        #expect(menu.pushed.isEmpty)
    }

    @Test("a failure says so and keeps the form")
    func failure() async {
        let menu = await MenuHarness.signedIn(as: .guard)
        menu.navigation.push(.feedback)
        let repository = StubFeedbackRepository()
        repository.outcome.set(.failure(.noConnection))
        let model = makeModel(menu, repository)
        model.select(.other)
        model.select(.sad)
        model.setDescription("Crashes")

        await model.submit()

        #expect(menu.errorText == .key(.feedbackError))
        #expect(menu.pushed == [.feedback])
        #expect(model.description == "Crashes")
        #expect(model.canSubmit)
    }
}
