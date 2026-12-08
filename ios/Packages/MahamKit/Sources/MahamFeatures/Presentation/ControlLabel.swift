import Foundation

/// How the words of a control are shown: a button, a chip, a segmented choice, a toolbar
/// item. The design system's label draws what these rules decide.
///
/// The owner's rule: a label starts with a capital letter where the language has letter
/// case, stays on one line when it fits, otherwise wraps only between words to at most
/// two lines, and a word that still does not fit shrinks a little instead of breaking.
public enum ControlLabel {
    /// The label with its first letter upper-cased in the given language: "Read more"
    /// for "read more". Only that one letter changes, so "eKYC" becomes "EKYC" but
    /// "Read All" keeps its second capital. Scripts without letter case (Arabic, Urdu,
    /// Hindi) are unchanged, as is a label that starts with a digit or a symbol.
    public static func sentenceCase(_ text: String, locale: Locale) -> String {
        guard let index = text.firstIndex(where: { !$0.isWhitespace }) else { return text }
        let first: Character = text[index]
        guard first.isLowercase else { return text }
        let upper: String = String(first).uppercased(with: locale)
        return String(text[..<index]) + upper + String(text[text.index(after: index)...])
    }

    /// The ways to put a label on two lines, breaking only between words, the most even
    /// first (by the length of the longer line, the first break first among equals). A
    /// label of one word has none. At most `limit` are returned: the more even ones are
    /// the ones that fit first.
    public static func twoLineSplits(of text: String, limit: Int = 3) -> [ControlLabelLines] {
        let words: [String] = text
            .split(whereSeparator: isBreakableSpace)
            .map { (word: Substring) -> String in String(word) }
        guard words.count > 1, limit > 0 else { return [] }
        let splits: [ControlLabelLines] = (1..<words.count).map { (index: Int) -> ControlLabelLines in
            ControlLabelLines(
                first: words[..<index].joined(separator: " "),
                second: words[index...].joined(separator: " ")
            )
        }
        let ordered: [ControlLabelLines] = splits.enumerated()
            .sorted { (lhs: (offset: Int, element: ControlLabelLines), rhs: (offset: Int, element: ControlLabelLines)) -> Bool in
                if lhs.element.longerLineLength != rhs.element.longerLineLength {
                    return lhs.element.longerLineLength < rhs.element.longerLineLength
                }
                return lhs.offset < rhs.offset
            }
            .map { (pair: (offset: Int, element: ControlLabelLines)) -> ControlLabelLines in pair.element }
        return Array(ordered.prefix(limit))
    }

    /// A space a line may break at. No-break spaces keep the words around them together,
    /// as a translator meant them to.
    private static func isBreakableSpace(_ character: Character) -> Bool {
        character.isWhitespace && character != "\u{00A0}" && character != "\u{202F}" && character != "\u{2007}"
    }
}

/// A label put on two lines between two of its words.
public struct ControlLabelLines: Sendable, Hashable {
    public let first: String
    public let second: String

    public init(first: String, second: String) {
        self.first = first
        self.second = second
    }

    /// The number of characters of the longer line, which stands in for its width.
    public var longerLineLength: Int {
        max(first.count, second.count)
    }
}

/// How much the words and symbols of a control grow with the person's text size.
///
/// Body text, row titles and messages follow the text size with no limit. Inside buttons,
/// chips and toolbars the growth stops at one and a half times the default size, so a
/// large text setting cannot blow the controls up; and they are never drawn smaller than
/// at the default size. A symbol beside words is a little smaller than the words.
public enum ControlTextScaling {
    /// The most a control's words and symbols grow: 1.5 times their default size.
    public static let maximumGrowth: Double = 1.5
    /// A symbol in a button or a chip is this share of the size of its words.
    public static let symbolShare: Double = 0.85
    /// The least a word that does not fit may shrink to, as a share of its size.
    public static let minimumWordScale: Double = 0.8

    /// The factor a control's words are drawn at, given the factor by which body text is
    /// drawn at the person's text size (1 at the default size).
    public static func growth(forTextScale textScale: Double) -> Double {
        guard textScale.isFinite else { return 1 }
        return min(max(textScale, 1), maximumGrowth)
    }

    /// The point size of a control's words or of a stand-alone symbol, `size` at the
    /// default text size.
    public static func pointSize(_ size: Double, textScale: Double) -> Double {
        size * growth(forTextScale: textScale)
    }

    /// The point size of a symbol drawn beside words of `labelSize` points (at the
    /// default text size): it grows with the words and stops where they stop.
    public static func symbolPointSize(besideLabelOf labelSize: Double, textScale: Double) -> Double {
        pointSize(labelSize * symbolShare, textScale: textScale)
    }
}
