import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@Suite("Text for failed requests")
struct ErrorTextTests {
    @Test("the server's own message is shown as it is")
    func serverMessage() {
        let error = APIError.http(HTTPFailure(status: 422, message: "Mobile number already exists."))
        #expect(error.displayText == .verbatim("Mobile number already exists."))
        #expect(error.summary.title == .key(.unknownErrorTitle))
        #expect(error.summary.message == .verbatim("Mobile number already exists."))
    }

    @Test("a refusal without a message gets the app's text, by status")
    func withoutMessage() {
        #expect(APIError.http(HTTPFailure(status: 400)).displayText == .key(.unknownErrorDescription))
        #expect(APIError.http(HTTPFailure(status: 404, message: "  ")).displayText == .key(.unknownErrorDescription))
        #expect(APIError.http(HTTPFailure(status: 503)).displayText == .key(.serverErrorDescription))
        #expect(APIError.http(HTTPFailure(status: 503)).summary.title == .key(.serverErrorTitle))
    }

    @Test("failures below HTTP have their own texts")
    func belowHTTP() {
        #expect(APIError.noConnection.displayText == .key(.internetErrorDescription))
        #expect(APIError.noConnection.summary.title == .key(.internetErrorTitle))
        #expect(APIError.timeout.displayText == .key(.timeoutErrorMessage))
        #expect(APIError.timeout.summary.title == .key(.internetErrorTitle))
        #expect(APIError.invalidResponse(.undecodable("data")).displayText == .key(.serverErrorDescription))
        #expect(APIError.invalidResponse(.undecryptable(.macMismatch)).summary.title == .key(.serverErrorTitle))
        #expect(APIError.transport("tls").displayText == .key(.unknownErrorDescription))
        #expect(APIError.invalidRequest("body").summary.title == .key(.unknownErrorTitle))
    }

    @Test("only a cancellation and the end of the session are silent")
    func silence() {
        #expect(APIError.cancelled.isSilent)
        #expect(APIError.sessionEnded.isSilent)
        #expect(!APIError.noConnection.isSilent)
        #expect(!APIError.http(HTTPFailure(status: 401)).isSilent)
    }

    @Test("a load phase exposes its failure")
    func loadPhase() {
        let summary = APIError.noConnection.summary
        #expect(LoadPhase.failed(summary).failure == summary)
        #expect(LoadPhase.loaded.failure == nil)
        #expect(LoadPhase.loading.isLoading)
        #expect(!LoadPhase.idle.isLoading)
    }
}

@Suite("Initials and badges")
struct PersonInitialsTests {
    @Test("first letters of the first and last word", arguments: [
        ("Ahmed Al Sabah", "AS"),
        ("ahmed", "A"),
        ("  mary   ann  ", "MA"),
        ("محمد العلي", "ما"),
        ("राज कुमार", "राकु"),
        ("(Site) 4 guard", "SG"),
        ("7", "7"),
        ("", ""),
        ("   ", ""),
        ("-- !!", ""),
    ])
    func initials(name: String, expected: String) {
        #expect(PersonInitials.of(name) == expected)
    }

    @Test("a badge is hidden at zero and capped at 99+", arguments: [
        (0, nil), (-3, nil), (1, "1"), (42, "42"), (99, "99"), (100, "99+"), (12_345, "99+"),
    ] as [(Int, String?)])
    func badge(count: Int, expected: String?) {
        #expect(BadgeCount.text(for: count) == expected)
    }
}

@MainActor
@Suite("Message banner")
struct MessageCenterTests {
    /// A sleep that ends only when the test says so.
    private final class ManualTimer: Sendable {
        let gate = Gate()
        let sleeps = Locked<[Duration]>([])

        var sleep: MessageCenter.Sleep {
            { [gate, sleeps] duration in
                sleeps.update { $0.append(duration) }
                await gate.pass()
                try Task.checkCancellation()
            }
        }
    }

    @Test("a message is visible until its time is over")
    func autoDismiss() async {
        let timer = ManualTimer()
        let center = MessageCenter(displayDuration: .seconds(3), sleep: timer.sleep)

        center.showSuccess(.key(.success))

        #expect(center.current?.kind == .success)
        #expect(center.current?.text == .key(.success))
        #expect(await eventually { await timer.gate.hasArrival })
        #expect(center.current != nil)
        #expect(timer.sleeps.get() == [.seconds(3)])

        await timer.gate.open()
        #expect(await eventually { center.current == nil })
    }

    @Test("a new message replaces the visible one, and the old timer cannot remove it")
    func replacement() async {
        let never = ManualTimer()
        let center = MessageCenter(sleep: never.sleep)

        center.show(.verbatim("first"))
        let first = center.current
        #expect(await eventually { await never.gate.hasArrival })
        center.show(.verbatim("second"), kind: .error)

        #expect(center.current?.text == .verbatim("second"))
        #expect(center.current?.kind == .error)
        #expect(center.current?.id != first?.id)

        // Both timers end now: the first was cancelled, the second removes its own message.
        await never.gate.open()
        #expect(await eventually { center.current == nil })
    }

    @Test("the user can dismiss a message at once")
    func manualDismiss() async {
        let timer = ManualTimer()
        let center = MessageCenter(sleep: timer.sleep)

        center.show(.verbatim("saved"))
        center.dismiss()
        #expect(center.current == nil)

        center.show(.verbatim("again"))
        #expect(center.current?.text == .verbatim("again"))
        await timer.gate.open()
    }

    @Test("a success stays four seconds, an error ten, unless it is tapped away")
    func durations() async {
        let timer = ManualTimer()
        let center = MessageCenter(sleep: timer.sleep)

        #expect(center.duration(of: .success) == .seconds(4))
        #expect(center.duration(of: .info) == .seconds(4))
        #expect(center.duration(of: .error) == .seconds(10))

        center.show(.verbatim("failed"), kind: .error)
        #expect(await eventually { await timer.gate.hasArrival })
        #expect(timer.sleeps.get() == [.seconds(10)])
        center.dismiss()
        #expect(center.current == nil)
        await timer.gate.open()
    }

    @Test("an error can carry its next step: the button removes the message and takes the step")
    func action() async {
        let center = MessageCenter(sleep: { _ in throw CancellationError() })
        let settings = FakeSettings()

        center.show(.key(.pleaseEnableLocationServicesInSettings), kind: .error, action: .openSettings(settings))
        #expect(center.current?.actionTitle == .openSettingsButtonLabel)

        center.performAction()
        #expect(settings.opened == 1)
        #expect(center.current == nil)

        // The step goes with its message: nothing is left to take afterwards.
        center.performAction()
        #expect(settings.opened == 1)

        var taken = 0
        center.show(.verbatim("first"), kind: .error, action: MessageAction(title: .editProfile) { taken += 1 })
        center.show(.verbatim("second"), kind: .error)
        #expect(center.current?.actionTitle == nil)
        center.performAction()
        #expect(taken == 0)
        #expect(center.current?.text == .verbatim("second"))
    }

    @Test("a success is felt as a success, an error as a warning, a notice not at all")
    func feedback() {
        #expect(AppMessage.Kind.success.feedback == .success)
        #expect(AppMessage.Kind.error.feedback == .warning)
        #expect(AppMessage.Kind.info.feedback == nil)
    }

    @Test("a failed request is shown with its text, unless it is silent")
    func errors() {
        let center = MessageCenter(sleep: { _ in try await Task.sleep(for: .seconds(60)) })

        center.showError(.cancelled)
        center.showError(.sessionEnded)
        #expect(center.current == nil)

        center.showError(.noConnection)
        #expect(center.current?.kind == .error)
        #expect(center.current?.text == .key(.internetErrorDescription))
        center.dismiss()
    }
}

@Suite("Phone numbers in right-to-left text")
struct PhoneNumberDirectionTests {
    @Test("in Arabic, +965 55512345 keeps its order: the number sits in a left-to-right isolate")
    func arabicLine() {
        let number = "+965 55512345"
        let line = "الهاتف: " + DirectionalText.leftToRight(number)
        let scalars = Array(line.unicodeScalars)
        let start = scalars.firstIndex(of: "\u{2066}")
        let end = scalars.lastIndex(of: "\u{2069}")
        #expect(start != nil && end == scalars.index(before: scalars.endIndex))
        if let start, let end {
            #expect(String(String.UnicodeScalarView(scalars[(start + 1)..<end])) == number)
        }
        #expect(DirectionalText.leftToRight("-") == "\u{2066}-\u{2069}")
    }
}

@Suite("Empty lists offer a next step")
struct EmptyListContentTests {
    @Test("a list with nothing yet keeps its own words; a filter or a search makes it say nothing matches")
    func resolve() {
        #expect(EmptyListContent.resolve(isFilterApplied: false) == .nothingYet)
        #expect(EmptyListContent.resolve(isFilterApplied: false, searchText: "") == .nothingYet)
        #expect(EmptyListContent.resolve(isFilterApplied: true) == .noMatches)
        #expect(EmptyListContent.resolve(isFilterApplied: false, searchText: "Ahmed") == .noMatches)
        #expect(EmptyListContent.resolve(isFilterApplied: true, searchText: "Ahmed") == .noMatches)
    }

    @Test("spaces alone search nothing, as the lists trim what is typed")
    func spacesAreNoSearch() {
        #expect(EmptyListContent.resolve(isFilterApplied: false, searchText: "   \n") == .nothingYet)
        #expect(!EmptyListContent.isSearching(" "))
        #expect(EmptyListContent.isSearching(" a "))
    }

    @Test("an empty list repeats no bottom button; Clear shows on every list a filter or search empties")
    func emptyStateButton() {
        // A list with a bottom button passes no action of its own, so its empty state stays
        // without a button and the bottom button is the one way to add.
        #expect(EmptyListContent.nothingYet.button(emptyStateAction: false) == .nothing)
        #expect(EmptyListContent.nothingYet.button(emptyStateAction: true) == .action)
        #expect(EmptyListContent.noMatches.button(emptyStateAction: false) == .clear)
        #expect(EmptyListContent.noMatches.button(emptyStateAction: true) == .clear)
    }

    @Test("nothing matches: one title, one message, and Clear in every language")
    func words() {
        #expect(EmptyListContent.noMatchesTitle == .noDataFound)
        #expect(EmptyListContent.noMatchesMessage == .emptyListNoMatches)
        #expect(EmptyListContent.clearTitle == .clear)
        #expect(LKey.nativeKeys.contains(.emptyListNoMatches))
    }
}
