import Foundation
import MahamCore

/// The inline styles a stretch of rich text can have.
public struct RichTextStyle: OptionSet, Sendable, Hashable {
    public let rawValue: Int

    public init(rawValue: Int) {
        self.rawValue = rawValue
    }

    public static let bold = RichTextStyle(rawValue: 1 << 0)
    public static let italic = RichTextStyle(rawValue: 1 << 1)
    public static let underline = RichTextStyle(rawValue: 1 << 2)
    public static let strikethrough = RichTextStyle(rawValue: 1 << 3)
}

/// A stretch of text with one set of styles and at most one link.
public struct RichTextRun: Sendable, Hashable {
    public var text: String
    public var style: RichTextStyle
    /// The address as written; it is not checked here.
    public var link: String?

    public init(_ text: String, style: RichTextStyle = [], link: String? = nil) {
        self.text = text
        self.style = style
        self.link = link
    }
}

/// One line of rich text: a paragraph, a heading or a list item.
public struct RichTextBlock: Sendable, Hashable {
    public enum Kind: Sendable, Hashable {
        case paragraph
        /// 1 to 6.
        case heading(Int)
        /// `depth` 0 is the outermost list.
        case bullet(depth: Int)
        case numbered(depth: Int)
    }

    public var kind: Kind
    public var runs: [RichTextRun]

    public init(_ kind: Kind = .paragraph, runs: [RichTextRun] = []) {
        self.kind = kind
        self.runs = runs
    }

    public var text: String { runs.map(\.text).joined() }

    public var listDepth: Int? {
        switch kind {
        case .bullet(let depth), .numbered(let depth): return depth
        case .paragraph, .heading: return nil
        }
    }
}

/// Rich text as the server stores it for policies and instructions: HTML written by the
/// Flutter app's editor (Quill) or the web panel, and plain text in older records.
///
/// The app reads paragraphs, headings, bulleted and numbered lists, bold, italic,
/// underline, strikethrough and links, which is everything the Flutter editor can write.
/// Anything else (colours, images, tables) is read as its text alone. Writing produces the
/// same small set of HTML, which the Flutter app and the web panel both read.
public struct RichTextDocument: Sendable, Hashable {
    public var blocks: [RichTextBlock]

    public init(blocks: [RichTextBlock] = []) {
        self.blocks = blocks
    }

    public init(html: String) {
        if Self.looksLikeHTML(html) {
            var reader = HTMLReader()
            reader.read(html)
            blocks = reader.finish()
        } else {
            blocks = Self.plainBlocks(html)
        }
    }

    /// The text without its styles, one block per line, as Quill's `toPlainText()` gives
    /// it. Forms measure this, not the HTML.
    public var plainText: String {
        blocks.map(\.text).joined(separator: "\n")
    }

    /// True when there is anything to read.
    public var hasText: Bool {
        !plainText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    // MARK: List markers

    /// What precedes each block when it is shown: `•` for a bulleted item, `3.` for the
    /// third item of a numbered list, nil for paragraphs and headings. Numbering restarts
    /// after anything that is not an item of the same list.
    public var markers: [String?] {
        var counters: [Int] = []
        var kinds: [RichTextBlock.Kind] = []
        return blocks.map { block in
            switch block.kind {
            case .paragraph, .heading:
                counters = []
                kinds = []
                return nil
            case .bullet(let depth), .numbered(let depth):
                let level = max(0, depth)
                if counters.count > level + 1 {
                    counters.removeLast(counters.count - level - 1)
                    kinds.removeLast(kinds.count - level - 1)
                }
                while counters.count < level + 1 {
                    counters.append(0)
                    kinds.append(block.kind)
                }
                if kinds[level] != block.kind {
                    counters[level] = 0
                    kinds[level] = block.kind
                }
                counters[level] += 1
                if case .numbered = block.kind {
                    return "\(counters[level])."
                }
                return "\u{2022}"
            }
        }
    }

    // MARK: Writing

    /// The document as HTML: `<p>` per paragraph (`<p><br></p>` for an empty one), `<hN>`,
    /// nested `<ul>` and `<ol>`, and `<strong>`, `<em>`, `<u>`, `<s>` and `<a>` inside.
    public var html: String {
        var output = ""
        var openLists: [Bool] = []
        for block in blocks {
            switch block.kind {
            case .bullet(let depth), .numbered(let depth):
                let ordered: Bool
                if case .numbered = block.kind { ordered = true } else { ordered = false }
                let target = max(0, depth) + 1
                while openLists.count > target {
                    output += "</li>" + Self.closeTag(ordered: openLists.removeLast())
                }
                if openLists.count == target {
                    output += "</li>"
                    if openLists[target - 1] != ordered {
                        output += Self.closeTag(ordered: openLists.removeLast())
                        output += Self.openTag(ordered: ordered)
                        openLists.append(ordered)
                    }
                }
                while openLists.count < target {
                    output += Self.openTag(ordered: ordered)
                    openLists.append(ordered)
                }
                output += "<li>" + Self.inlineHTML(block.runs)
            case .paragraph, .heading:
                while let ordered = openLists.popLast() {
                    output += "</li>" + Self.closeTag(ordered: ordered)
                }
                output += Self.blockHTML(block)
            }
        }
        while let ordered = openLists.popLast() {
            output += "</li>" + Self.closeTag(ordered: ordered)
        }
        return output
    }

    private static func openTag(ordered: Bool) -> String { ordered ? "<ol>" : "<ul>" }

    private static func closeTag(ordered: Bool) -> String { ordered ? "</ol>" : "</ul>" }

    private static func blockHTML(_ block: RichTextBlock) -> String {
        let content = inlineHTML(block.runs)
        if case .heading(let level) = block.kind {
            let tag = "h\(min(max(level, 1), 6))"
            return "<\(tag)>\(content.isEmpty ? "<br>" : content)</\(tag)>"
        }
        return "<p>\(content.isEmpty ? "<br>" : content)</p>"
    }

    static func inlineHTML(_ runs: [RichTextRun]) -> String {
        merged(runs).map { run in
            var html = escape(run.text)
            if run.style.contains(.strikethrough) { html = "<s>\(html)</s>" }
            if run.style.contains(.underline) { html = "<u>\(html)</u>" }
            if run.style.contains(.italic) { html = "<em>\(html)</em>" }
            if run.style.contains(.bold) { html = "<strong>\(html)</strong>" }
            if let link = run.link, !link.isEmpty {
                html = "<a href=\"\(escapeAttribute(link))\" target=\"_blank\">\(html)</a>"
            }
            return html
        }
        .joined()
    }

    /// Neighbouring runs with the same look become one, and empty runs go.
    static func merged(_ runs: [RichTextRun]) -> [RichTextRun] {
        var result: [RichTextRun] = []
        for run in runs where !run.text.isEmpty {
            if let last = result.last, last.style == run.style, last.link == run.link {
                result[result.count - 1].text += run.text
            } else {
                result.append(run)
            }
        }
        return result
    }

    static func escape(_ text: String) -> String {
        text.replacingOccurrences(of: "&", with: "&amp;")
            .replacingOccurrences(of: "<", with: "&lt;")
            .replacingOccurrences(of: ">", with: "&gt;")
    }

    static func escapeAttribute(_ text: String) -> String {
        escape(text).replacingOccurrences(of: "\"", with: "&quot;")
    }

    // MARK: Reading plain text

    static func looksLikeHTML(_ text: String) -> Bool {
        text.range(of: "<[A-Za-z!/][^>]*>", options: .regularExpression) != nil
    }

    private static func plainBlocks(_ text: String) -> [RichTextBlock] {
        let lines = text.replacingOccurrences(of: "\r\n", with: "\n")
            .replacingOccurrences(of: "\r", with: "\n")
            .components(separatedBy: "\n")
        var blocks = lines.map { line in
            RichTextBlock(.paragraph, runs: line.isEmpty ? [] : [RichTextRun(line)])
        }
        while blocks.first?.runs.isEmpty == true { blocks.removeFirst() }
        while blocks.last?.runs.isEmpty == true { blocks.removeLast() }
        return blocks
    }
}

/// The lines of the rich text editor, where a list item is written with its marker in front:
/// a tab per level of depth, then `• ` or the number and `. `.
public enum RichTextEditorLine {
    /// The marker the editor shows in front of a block, or an empty text for a paragraph or
    /// a heading.
    public static func marker(for kind: RichTextBlock.Kind, number: Int) -> String {
        switch kind {
        case .paragraph, .heading:
            return ""
        case .bullet(let depth):
            return String(repeating: "\t", count: max(0, depth)) + "\u{2022} "
        case .numbered(let depth):
            return String(repeating: "\t", count: max(0, depth)) + "\(number). "
        }
    }

    /// The markers of every block of a document, in the editor's form.
    public static func markers(of document: RichTextDocument) -> [String] {
        zip(document.blocks, document.markers).map { block, marker in
            guard let marker else { return "" }
            let number = Int(marker.dropLast()) ?? 1
            return Self.marker(for: block.kind, number: number)
        }
    }

    /// What a typed line is, and how many UTF-16 code units its marker takes. A line that
    /// starts with `• `, `- ` or a number followed by `. ` is a list item.
    public static func classify(_ line: String) -> (kind: RichTextBlock.Kind, markerLength: Int) {
        let scalars = Array(line.unicodeScalars)
        var index = 0
        while index < scalars.count, scalars[index] == "\t" { index += 1 }
        let depth = index
        let prefix = String(String.UnicodeScalarView(scalars[0..<index]))
        let rest = String(String.UnicodeScalarView(scalars[index...]))
        if rest.hasPrefix("\u{2022} ") || rest.hasPrefix("- ") {
            let marker = prefix + String(rest.prefix(2))
            return (.bullet(depth: depth), marker.utf16.count)
        }
        let digits = rest.prefix { $0.isASCII && $0.isNumber }
        if !digits.isEmpty, digits.count <= 3, rest.dropFirst(digits.count).hasPrefix(". ") {
            let marker = prefix + String(digits) + ". "
            return (.numbered(depth: depth), marker.utf16.count)
        }
        return (.paragraph, 0)
    }
}

/// Reads HTML into blocks. It is forgiving: unknown tags are ignored, unclosed tags close
/// at the end, and text outside any block becomes a paragraph.
private struct HTMLReader {
    private var blocks: [RichTextBlock] = []
    private var runs: [RichTextRun] = []
    private var kind: RichTextBlock.Kind = .paragraph
    /// Set by `<br>`, so that an empty line is kept.
    private var keepsEmptyBlock = false
    private var bold = 0
    private var italic = 0
    private var underline = 0
    private var strikethrough = 0
    private var links: [String?] = []
    /// Whether each open list is numbered.
    private var lists: [Bool] = []
    private var openItems = 0
    /// Inside `<script>`, `<style>` and similar, whose text is not shown.
    private var hidden = 0

    mutating func read(_ html: String) {
        var rest = Substring(html)
        while !rest.isEmpty {
            guard let open = rest.firstIndex(of: "<") else {
                text(rest)
                break
            }
            if open > rest.startIndex {
                text(rest[rest.startIndex..<open])
            }
            let tagStart = rest[open...]
            if tagStart.hasPrefix("<!--") {
                if let end = tagStart.range(of: "-->") {
                    rest = tagStart[end.upperBound...]
                } else {
                    rest = ""
                }
                continue
            }
            guard let close = tagStart.firstIndex(of: ">") else {
                text(tagStart)
                break
            }
            tag(tagStart[tagStart.index(after: tagStart.startIndex)..<close])
            rest = tagStart[tagStart.index(after: close)...]
        }
    }

    mutating func finish() -> [RichTextBlock] {
        flush()
        while blocks.first?.runs.isEmpty == true { blocks.removeFirst() }
        while blocks.last?.runs.isEmpty == true { blocks.removeLast() }
        return blocks
    }

    // MARK: Text

    private mutating func text(_ raw: Substring) {
        guard hidden == 0 else { return }
        var value = Self.collapsingWhitespace(Self.decodeEntities(String(raw)))
        if !hasText {
            value = String(value.drop { $0 == " " })
        }
        guard !value.isEmpty else { return }
        let run = RichTextRun(value, style: currentStyle, link: links.last ?? nil)
        if let last = runs.last, last.style == run.style, last.link == run.link {
            runs[runs.count - 1].text += value
        } else {
            runs.append(run)
        }
    }

    private var hasText: Bool {
        runs.contains { !$0.text.isEmpty }
    }

    private var currentStyle: RichTextStyle {
        var style: RichTextStyle = []
        if bold > 0 { style.insert(.bold) }
        if italic > 0 { style.insert(.italic) }
        if underline > 0 { style.insert(.underline) }
        if strikethrough > 0 { style.insert(.strikethrough) }
        return style
    }

    /// Ends the block being read. It is kept when it has text, or when a `<br>` asked for
    /// an empty line.
    private mutating func flush() {
        if var last = runs.popLast() {
            while last.text.hasSuffix(" ") { last.text.removeLast() }
            if !last.text.isEmpty { runs.append(last) }
        }
        if hasText || keepsEmptyBlock {
            blocks.append(RichTextBlock(kind, runs: hasText ? runs : []))
        }
        runs = []
        keepsEmptyBlock = false
    }

    // MARK: Tags

    private mutating func tag(_ content: Substring) {
        var body = content.trimmingCharacters(in: .whitespacesAndNewlines)
        let isClosing = body.hasPrefix("/")
        if isClosing { body.removeFirst() }
        if body.hasSuffix("/") { body.removeLast() }
        let name = body.prefix { $0.isLetter || $0.isNumber }.lowercased()
        guard !name.isEmpty else { return }
        let attributes = Self.attributes(String(body.dropFirst(name.count)))
        if isClosing {
            close(name)
        } else {
            open(name, attributes: attributes)
        }
    }

    private mutating func open(_ name: String, attributes: [String: String]) {
        switch name {
        case "script", "style", "head", "title", "template":
            hidden += 1
        case "br":
            if !hasText { keepsEmptyBlock = true }
            flush()
        case "p", "div", "blockquote", "pre", "section", "article", "header", "footer", "tr", "dt", "dd":
            flush()
            // A paragraph inside a list item is that item's text.
            if openItems == 0 { kind = .paragraph }
        case "h1", "h2", "h3", "h4", "h5", "h6":
            flush()
            kind = .heading(Int(name.dropFirst()) ?? 1)
        case "ul", "ol":
            flush()
            lists.append(name == "ol")
        case "li":
            flush()
            openItems += 1
            let depth = max(0, lists.count - 1) + (Self.indent(attributes) ?? 0)
            kind = lists.last == true ? .numbered(depth: depth) : .bullet(depth: depth)
        case "strong", "b":
            bold += 1
        case "em", "i", "cite":
            italic += 1
        case "u", "ins":
            underline += 1
        case "s", "strike", "del":
            strikethrough += 1
        case "a":
            let href = attributes["href"]?.trimmingCharacters(in: .whitespacesAndNewlines)
            links.append(href.flatMap { $0.isEmpty ? nil : Self.decodeEntities($0) })
        default:
            break
        }
    }

    private mutating func close(_ name: String) {
        switch name {
        case "script", "style", "head", "title", "template":
            hidden = max(0, hidden - 1)
        case "p", "div", "blockquote", "pre", "section", "article", "header", "footer", "tr", "dt", "dd":
            flush()
        case "h1", "h2", "h3", "h4", "h5", "h6":
            flush()
            kind = .paragraph
        case "ul", "ol":
            flush()
            if !lists.isEmpty { lists.removeLast() }
            kind = .paragraph
        case "li":
            flush()
            openItems = max(0, openItems - 1)
            kind = .paragraph
        case "strong", "b":
            bold = max(0, bold - 1)
        case "em", "i", "cite":
            italic = max(0, italic - 1)
        case "u", "ins":
            underline = max(0, underline - 1)
        case "s", "strike", "del":
            strikethrough = max(0, strikethrough - 1)
        case "a":
            if !links.isEmpty { links.removeLast() }
        default:
            break
        }
    }

    /// Quill writes the depth of a list item as the class `ql-indent-N`.
    private static func indent(_ attributes: [String: String]) -> Int? {
        guard let classes = attributes["class"] else { return nil }
        for name in classes.split(separator: " ") where name.hasPrefix("ql-indent-") {
            return Int(name.dropFirst("ql-indent-".count))
        }
        return nil
    }

    // MARK: Parsing helpers

    /// `name="value"`, `name='value'` and `name=value`; names lower-cased.
    private static func attributes(_ text: String) -> [String: String] {
        var result: [String: String] = [:]
        var rest = Substring(text)
        while true {
            rest = rest.drop { $0.isWhitespace }
            let name = rest.prefix { !$0.isWhitespace && $0 != "=" }
            guard !name.isEmpty else { break }
            rest = rest.dropFirst(name.count).drop { $0.isWhitespace }
            guard rest.first == "=" else {
                result[name.lowercased()] = ""
                continue
            }
            rest = rest.dropFirst().drop { $0.isWhitespace }
            let value: Substring
            if let quote = rest.first, quote == "\"" || quote == "'" {
                let inside = rest.dropFirst()
                let end = inside.firstIndex(of: quote) ?? inside.endIndex
                value = inside[inside.startIndex..<end]
                rest = end < inside.endIndex ? inside[inside.index(after: end)...] : ""
            } else {
                value = rest.prefix { !$0.isWhitespace }
                rest = rest.dropFirst(value.count)
            }
            result[name.lowercased()] = String(value)
        }
        return result
    }

    private static func collapsingWhitespace(_ text: String) -> String {
        var result = ""
        result.reserveCapacity(text.count)
        var lastWasSpace = false
        for character in text {
            if character == " " || character == "\n" || character == "\t" || character == "\r\n"
                || character == "\r" || character == "\u{000C}" {
                if !lastWasSpace { result.append(" ") }
                lastWasSpace = true
            } else {
                result.append(character)
                lastWasSpace = false
            }
        }
        return result
    }

    private static let namedEntities: [String: String] = [
        "amp": "&", "lt": "<", "gt": ">", "quot": "\"", "apos": "'", "nbsp": "\u{00A0}",
        "ndash": "\u{2013}", "mdash": "\u{2014}", "hellip": "\u{2026}", "lsquo": "\u{2018}",
        "rsquo": "\u{2019}", "ldquo": "\u{201C}", "rdquo": "\u{201D}", "bull": "\u{2022}",
        "copy": "\u{00A9}", "reg": "\u{00AE}", "trade": "\u{2122}",
    ]

    static func decodeEntities(_ text: String) -> String {
        guard text.contains("&") else { return text }
        var result = ""
        var rest = Substring(text)
        while let ampersand = rest.firstIndex(of: "&") {
            result += rest[rest.startIndex..<ampersand]
            let after = rest[rest.index(after: ampersand)...]
            guard let semicolon = after.prefix(10).firstIndex(of: ";") else {
                result += "&"
                rest = after
                continue
            }
            let entity = after[after.startIndex..<semicolon]
            if let decoded = decode(entity) {
                result += decoded
                rest = after[after.index(after: semicolon)...]
            } else {
                result += "&"
                rest = after
            }
        }
        result += rest
        return result
    }

    private static func decode(_ entity: Substring) -> String? {
        if entity.hasPrefix("#") {
            let digits = entity.dropFirst()
            let value: UInt32?
            if digits.hasPrefix("x") || digits.hasPrefix("X") {
                value = UInt32(digits.dropFirst(), radix: 16)
            } else {
                value = UInt32(digits, radix: 10)
            }
            return value.flatMap(Unicode.Scalar.init).map { String(Character($0)) }
        }
        return namedEntities[entity.lowercased()]
    }
}

/// The links the rich text editor accepts, as the Flutter editor's link dialog does.
public enum RichTextLink {
    /// The prefixes `flutter_quill`'s link validator recognises.
    public static let prefixes = [
        "http://", "https://", "ftp://", "mailto:", "tel:", "sms:", "callto:", "whatsapp:",
        "wtai:", "market:", "geopoint:", "ymsgr:", "msnim:", "gtalk:", "skype:", "sip:",
    ]

    public static func isValid(_ link: String) -> Bool {
        let trimmed = link.trimmingCharacters(in: .whitespacesAndNewlines)
        return !trimmed.isEmpty && prefixes.contains { trimmed.hasPrefix($0) }
    }

    /// The dialog's "OK" is enabled once both fields are filled and the link is valid.
    public static func canInsert(text: String, link: String) -> Bool {
        !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && isValid(link)
    }

    /// The message under the link field: none while it is empty or valid.
    public static func error(for link: String) -> LKey? {
        let trimmed = link.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty || isValid(trimmed) ? nil : .pleaseEnterValidLink
    }
}
