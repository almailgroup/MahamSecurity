import Foundation
import Testing
@testable import MahamFeatures

@Suite("Control labels: capital first letter")
struct ControlLabelSentenceCaseTests {
    private let english = Locale(identifier: "en")

    @Test("only the first letter is upper-cased", arguments: [
        ("read more", "Read more"),
        ("delete", "Delete"),
        ("Read All", "Read All"),
        ("eKYC", "EKYC"),
        ("Delete", "Delete"),
        ("x", "X"),
    ])
    func firstLetter(text: String, expected: String) {
        #expect(ControlLabel.sentenceCase(text, locale: english) == expected)
    }

    @Test("leading spaces are kept and the first letter after them is upper-cased")
    func leadingSpaces() {
        #expect(ControlLabel.sentenceCase("  read more", locale: english) == "  Read more")
    }

    @Test("labels without a lower-case first letter are unchanged", arguments: [
        "",
        "   ",
        "3 more",
        "+ add",
        "اقرأ المزيد",
        "مزید پڑھیں",
        "और पढ़ें",
    ])
    func unchanged(text: String) {
        #expect(ControlLabel.sentenceCase(text, locale: english) == text)
    }

    @Test("the language's own rules are used")
    func locale() {
        #expect(ControlLabel.sentenceCase("istanbul", locale: Locale(identifier: "tr")) == "İstanbul")
        #expect(ControlLabel.sentenceCase("istanbul", locale: english) == "Istanbul")
    }

    @Test("a letter with an accent keeps it")
    func accents() {
        #expect(ControlLabel.sentenceCase("élever", locale: Locale(identifier: "fr")) == "Élever")
    }
}

@Suite("Control labels: two lines between words")
struct ControlLabelSplitTests {
    @Test("one word cannot be split")
    func oneWord() {
        #expect(ControlLabel.twoLineSplits(of: "Delete").isEmpty)
        #expect(ControlLabel.twoLineSplits(of: "  Delete ").isEmpty)
        #expect(ControlLabel.twoLineSplits(of: "").isEmpty)
    }

    @Test("two words break between them")
    func twoWords() {
        #expect(ControlLabel.twoLineSplits(of: "Read more") == [ControlLabelLines(first: "Read", second: "more")])
    }

    @Test("the most even split comes first")
    func evenFirst() {
        let splits = ControlLabel.twoLineSplits(of: "Download attendance report now")
        #expect(splits.first == ControlLabelLines(first: "Download attendance", second: "report now"))
        let lengths = splits.map(\.longerLineLength)
        #expect(lengths == lengths.sorted())
    }

    @Test("among equally even splits the earlier break comes first")
    func ties() {
        let splits = ControlLabel.twoLineSplits(of: "ab cd ef")
        #expect(splits == [
            ControlLabelLines(first: "ab", second: "cd ef"),
            ControlLabelLines(first: "ab cd", second: "ef"),
        ])
    }

    @Test("at most the requested number of splits")
    func limit() {
        #expect(ControlLabel.twoLineSplits(of: "a b c d e f g").count == 3)
        #expect(ControlLabel.twoLineSplits(of: "a b c d e f g", limit: 1).count == 1)
        #expect(ControlLabel.twoLineSplits(of: "a b", limit: 0).isEmpty)
    }

    @Test("runs of spaces count as one break and are not kept")
    func spaces() {
        #expect(ControlLabel.twoLineSplits(of: "Read   more") == [ControlLabelLines(first: "Read", second: "more")])
    }

    @Test("a no-break space keeps its words together")
    func noBreakSpace() {
        #expect(ControlLabel.twoLineSplits(of: "10\u{00A0}KWD").isEmpty)
        #expect(ControlLabel.twoLineSplits(of: "Pay 10\u{00A0}KWD") == [ControlLabelLines(first: "Pay", second: "10\u{00A0}KWD")])
    }

    @Test("right-to-left labels break between their words too")
    func rightToLeft() {
        #expect(ControlLabel.twoLineSplits(of: "اقرأ المزيد") == [ControlLabelLines(first: "اقرأ", second: "المزيد")])
    }
}

@Suite("Control labels: growth with the text size")
struct ControlTextScalingTests {
    @Test("controls grow with the text size and stop at one and a half times", arguments: [
        (0.8, 1.0),
        (1.0, 1.0),
        (1.235, 1.235),
        (1.5, 1.5),
        (1.65, 1.5),
        (3.1, 1.5),
    ])
    func growth(textScale: Double, expected: Double) {
        #expect(abs(ControlTextScaling.growth(forTextScale: textScale) - expected) < 0.0001)
    }

    @Test("a broken scale counts as the default size")
    func notFinite() {
        #expect(ControlTextScaling.growth(forTextScale: .nan) == 1)
        #expect(ControlTextScaling.growth(forTextScale: .infinity) == 1)
    }

    @Test("button words are 18 and compact words 17 at the default size, at most 27 and 25.5")
    func labelSizes() {
        #expect(ControlTextScaling.pointSize(18, textScale: 1) == 18)
        #expect(ControlTextScaling.pointSize(17, textScale: 1) == 17)
        #expect(ControlTextScaling.pointSize(18, textScale: 2.5) == 27)
        #expect(ControlTextScaling.pointSize(17, textScale: 2.5) == 25.5)
    }

    @Test("a symbol beside words is 85% of their size and stops where they stop")
    func symbols() {
        #expect(abs(ControlTextScaling.symbolPointSize(besideLabelOf: 18, textScale: 1) - 15.3) < 0.0001)
        #expect(abs(ControlTextScaling.symbolPointSize(besideLabelOf: 17, textScale: 1) - 14.45) < 0.0001)
        let largest = ControlTextScaling.symbolPointSize(besideLabelOf: 18, textScale: 4)
        #expect(abs(largest - 18 * 0.85 * 1.5) < 0.0001)
        #expect(largest < ControlTextScaling.pointSize(18, textScale: 4))
    }

    @Test("a word shrinks to no less than 80%")
    func shrink() {
        #expect(ControlTextScaling.minimumWordScale == 0.8)
    }
}
