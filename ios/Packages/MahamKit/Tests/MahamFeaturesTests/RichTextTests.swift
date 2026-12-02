import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@Suite("Rich text: reading HTML")
struct RichTextReadingTests {
    @Test("Quill's paragraphs, styles and links are read")
    func quill() {
        let html = """
        <p>Wear the <strong>full</strong> uniform, <em>always</em>.</p>\
        <p><br></p>\
        <p><u>Report</u> to <a href="https://example.com/rules?a=1&amp;b=2" target="_blank">the rules</a> \
        <s>daily</s></p>
        """
        let document = RichTextDocument(html: html)

        #expect(document.blocks == [
            RichTextBlock(.paragraph, runs: [
                RichTextRun("Wear the "), RichTextRun("full", style: .bold), RichTextRun(" uniform, "),
                RichTextRun("always", style: .italic), RichTextRun("."),
            ]),
            RichTextBlock(.paragraph),
            RichTextBlock(.paragraph, runs: [
                RichTextRun("Report", style: .underline), RichTextRun(" to "),
                RichTextRun("the rules", link: "https://example.com/rules?a=1&b=2"), RichTextRun(" "),
                RichTextRun("daily", style: .strikethrough),
            ]),
        ])
        #expect(document.plainText == "Wear the full uniform, always.\n\nReport to the rules daily")
        #expect(document.hasText)
    }

    @Test("lists keep their kind, depth and numbering")
    func lists() {
        let html = """
        <ol><li>First</li><li>Second<ul><li>Inner</li></ul></li><li>Third</li></ol>\
        <p>Between</p><ol><li>Again</li></ol><ul><li class="ql-indent-1">Quill depth</li></ul>
        """
        let document = RichTextDocument(html: html)

        #expect(document.blocks.map(\.kind) == [
            .numbered(depth: 0), .numbered(depth: 0), .bullet(depth: 1), .numbered(depth: 0),
            .paragraph, .numbered(depth: 0), .bullet(depth: 1),
        ])
        #expect(document.blocks.map(\.text) == ["First", "Second", "Inner", "Third", "Between", "Again", "Quill depth"])
        #expect(document.markers == ["1.", "2.", "\u{2022}", "3.", nil, "1.", "\u{2022}"])
    }

    @Test("whitespace collapses as a browser collapses it, and entities are decoded")
    func whitespaceAndEntities() {
        let html = "\n  <div>\n   Tom &amp; Jerry&nbsp;&#8211;&#x41;   &lt;b&gt;\n</div>  <h2>Title</h2>a<br/>b &unknown; & c"
        let document = RichTextDocument(html: html)

        #expect(document.blocks.map(\.text) == ["Tom & Jerry\u{00A0}\u{2013}A <b>", "Title", "a", "b &unknown; & c"])
        #expect(document.blocks[1].kind == .heading(2))
    }

    @Test("scripts, styles and comments are not text")
    func hidden() {
        let document = RichTextDocument(html: "<style>p{}</style><p>Shown<!-- hidden --></p><script>x()</script>")
        #expect(document.plainText == "Shown")
    }

    @Test("plain text is read line by line")
    func plain() {
        let document = RichTextDocument(html: "\nFirst line\r\n\nThird 3 < 4\n")
        #expect(document.blocks.map(\.text) == ["First line", "", "Third 3 < 4"])
        #expect(RichTextDocument(html: "  ").hasText == false)
        #expect(RichTextDocument(html: "<p><br></p>").blocks.isEmpty)
    }
}

@Suite("Rich text: writing HTML")
struct RichTextWritingTests {
    @Test("paragraphs, empty lines and styles are written as the Flutter editor writes them")
    func paragraphs() {
        let document = RichTextDocument(blocks: [
            RichTextBlock(.paragraph, runs: [
                RichTextRun("Tom & "), RichTextRun("Jerry", style: [.bold, .italic]),
                RichTextRun(" <3", style: [.bold, .italic]),
            ]),
            RichTextBlock(.paragraph),
            RichTextBlock(.heading(3), runs: [RichTextRun("Rules")]),
            RichTextBlock(.paragraph, runs: [
                RichTextRun("site", style: .underline, link: "https://x.test/?a=\"1\""),
                RichTextRun("gone", style: .strikethrough),
            ]),
        ])

        #expect(document.html == """
        <p>Tom &amp; <strong><em>Jerry &lt;3</em></strong></p><p><br></p><h3>Rules</h3>\
        <p><a href="https://x.test/?a=&quot;1&quot;" target="_blank"><u>site</u></a><s>gone</s></p>
        """)
    }

    @Test("lists nest, change kind and close properly")
    func lists() {
        let document = RichTextDocument(blocks: [
            RichTextBlock(.bullet(depth: 0), runs: [RichTextRun("a")]),
            RichTextBlock(.bullet(depth: 1), runs: [RichTextRun("b")]),
            RichTextBlock(.bullet(depth: 0), runs: [RichTextRun("c")]),
            RichTextBlock(.numbered(depth: 0), runs: [RichTextRun("d")]),
            RichTextBlock(.paragraph, runs: [RichTextRun("e")]),
            RichTextBlock(.numbered(depth: 0), runs: [RichTextRun("f")]),
        ])

        #expect(document.html == """
        <ul><li>a<ul><li>b</li></ul></li><li>c</li></ul><ol><li>d</li></ol><p>e</p><ol><li>f</li></ol>
        """)
    }

    @Test("what is written reads back the same")
    func roundTrip() {
        let html = """
        <p>One <strong>bold</strong> <a href="https://a.test" target="_blank">link</a></p><ol><li>x</li><li>y<ul><li>z</li></ul></li></ol>\
        <p><br></p><p>End</p>
        """
        let document = RichTextDocument(html: html)
        #expect(RichTextDocument(html: document.html) == document)
        #expect(document.html == html)
    }
}

@Suite("Rich text: editor lines")
struct RichTextEditorLineTests {
    @Test("a typed line is a list item when it starts with a marker")
    func classify() {
        #expect(RichTextEditorLine.classify("\u{2022} Item").kind == .bullet(depth: 0))
        #expect(RichTextEditorLine.classify("\u{2022} Item").markerLength == 2)
        #expect(RichTextEditorLine.classify("- Item").kind == .bullet(depth: 0))
        #expect(RichTextEditorLine.classify("\t\t12. Item").kind == .numbered(depth: 2))
        #expect(RichTextEditorLine.classify("\t\t12. Item").markerLength == 6)
        #expect(RichTextEditorLine.classify("12.Item").kind == .paragraph)
        #expect(RichTextEditorLine.classify("1234. Item").kind == .paragraph)
        #expect(RichTextEditorLine.classify("Plain").markerLength == 0)
    }

    @Test("the editor writes each item's marker, numbered in order")
    func markers() {
        let document = RichTextDocument(html: "<ol><li>a</li><li>b<ul><li>c</li></ul></li></ol><p>d</p>")
        #expect(RichTextEditorLine.markers(of: document) == ["1. ", "2. ", "\t\u{2022} ", ""])
        #expect(RichTextEditorLine.marker(for: .heading(1), number: 1) == "")
    }
}

@Suite("Rich text: links")
struct RichTextLinkTests {
    @Test("a link needs a known prefix and a text")
    func validity() {
        #expect(RichTextLink.isValid(" https://example.com "))
        #expect(RichTextLink.isValid("tel:+96555512345"))
        #expect(!RichTextLink.isValid("example.com"))
        #expect(!RichTextLink.isValid(""))
        #expect(RichTextLink.canInsert(text: "Rules", link: "mailto:hr@example.com"))
        #expect(!RichTextLink.canInsert(text: "  ", link: "https://example.com"))
        #expect(RichTextLink.error(for: "") == nil)
        #expect(RichTextLink.error(for: "www.example.com") == .pleaseEnterValidLink)
        #expect(RichTextLink.error(for: "https://example.com") == nil)
    }
}
