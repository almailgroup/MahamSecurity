import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@Suite("No silent grey button: a tap on an unfinished form shows what is missing")
struct FormCheckTests {
    private enum Field: Hashable, Sendable {
        case title, site, amount
    }

    @Test("a fresh form shows no message and has nowhere to scroll")
    func fresh() {
        let check = FormCheck<Field>()
        #expect(!check.showsAllErrors)
        #expect(check.incompleteTap == nil)
        #expect(check.firstInvalidField == nil)
        #expect(check.shows(DisplayText.key(.required)) == nil)
    }

    @Test("a tap on an unfinished form shows every message, names the first field and sends nothing")
    func incomplete() {
        var check = FormCheck<Field>()
        let mayGo = check.attempt([.site, .amount])
        #expect(!mayGo)
        #expect(check.showsAllErrors)
        #expect(check.firstInvalidField == .site)
        #expect(check.incompleteTap == FormCheck<Field>.IncompleteTap(number: 1, firstInvalidField: .site))
        #expect(check.shows(DisplayText.key(.required)) == .key(.required))
        // A field that passes has no message to show.
        #expect(check.shows(DisplayText?.none) == nil)
    }

    @Test("every tap counts, so the same first field scrolls and is felt again")
    func repeated() {
        var check = FormCheck<Field>()
        check.attempt([.title])
        let first = check.incompleteTap
        check.attempt([.title])
        #expect(check.incompleteTap != first)
        #expect(check.incompleteTap?.number == 2)
        #expect(check.firstInvalidField == .title)
        check.attempt([.amount])
        #expect(check.firstInvalidField == .amount)
        #expect(check.incompleteTap?.number == 3)
    }

    @Test("a complete form may be sent; the tap is not counted as unfinished")
    func complete() {
        var check = FormCheck<Field>()
        let mayGo = check.attempt([])
        #expect(mayGo)
        #expect(check.showsAllErrors)
        #expect(check.incompleteTap == nil)
    }

    @Test("a field that shows its message as it is edited shows it before the first tap")
    func early() {
        let check = FormCheck<Field>()
        #expect(check.shows(DisplayText.key(.required), early: true) == .key(.required))
        #expect(check.shows(DisplayText.key(.required), early: false) == nil)
    }

    @Test("starting over hides the messages again")
    func reset() {
        var check = FormCheck<Field>()
        check.attempt([.title])
        check.reset()
        #expect(check == FormCheck<Field>())
    }

    @Test("the failing fields keep the screen's order")
    func failing() {
        #expect(FormCheck<Field>.failing((.title, false), (.site, true), (.amount, true)) == [.site, .amount])
        #expect(FormCheck<Field>.failing((.title, false), (.site, false)).isEmpty)
    }
}
