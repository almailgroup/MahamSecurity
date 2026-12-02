package solutions.maham.core.richtext

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class RichTextHtmlTest {

    @Test
    fun `quill paragraphs with formats become paragraphs with ranges`() {
        val text = RichTextHtml.parse("<p>Wear the <strong>uniform</strong> at <em>all</em> <u>times</u>.</p><p>Second</p>")

        assertEquals("Wear the uniform at all times.\nSecond", text.text)
        assertEquals(
            listOf(
                StyleSpan(9, 16, InlineStyle.BOLD),
                StyleSpan(20, 23, InlineStyle.ITALIC),
                StyleSpan(24, 29, InlineStyle.UNDERLINE),
            ),
            text.styles,
        )
        assertEquals(listOf(null, null), text.lists)
    }

    @Test
    fun `an empty quill line is kept and a trailing break is not`() {
        assertEquals("One\n\nTwo", RichTextHtml.parse("<p>One</p><p><br></p><p>Two</p>").text)
        assertEquals("One", RichTextHtml.parse("<p>One<br></p>").text)
        assertEquals("One\nTwo", RichTextHtml.parse("<p>One<br>Two</p>").text)
        assertEquals("a\n\nb", RichTextHtml.parse("a<br><br>b").text)
    }

    @Test
    fun `lists keep their kind per item, and numbering restarts after a plain paragraph`() {
        val text = RichTextHtml.parse(
            "<ul><li>Badge</li><li>Radio</li></ul><ol><li>Sign in</li><li><p>Patrol</p></li></ol><p>Note</p><ol><li>Again</li></ol>",
        )

        assertEquals("Badge\nRadio\nSign in\nPatrol\nNote\nAgain", text.text)
        assertEquals(
            listOf(ListKind.BULLET, ListKind.BULLET, ListKind.NUMBERED, ListKind.NUMBERED, null, ListKind.NUMBERED),
            text.lists,
        )
        assertEquals(listOf("• ", "• ", "1. ", "2. ", null, "1. "), text.markers())
    }

    @Test
    fun `links keep their address, entities are decoded and whitespace collapses`() {
        val text = RichTextHtml.parse(
            "<p>See   the\n <a href=\"https://example.com/a?x=1&amp;y=2\" target=\"_blank\">site &amp; rules</a>&nbsp;now</p>",
        )

        assertEquals("See the site & rules now", text.text)
        assertEquals(listOf(LinkSpan(8, 20, "https://example.com/a?x=1&y=2")), text.links)
    }

    @Test
    fun `headings read as bold paragraphs and unknown tags as their text`() {
        val text = RichTextHtml.parse("<h2>Rules</h2><table><tr><td>Cell</td></tr></table><span style=\"color:red\">Red</span>")

        assertEquals("Rules\nCellRed", text.text)
        assertEquals(listOf(StyleSpan(0, 5, InlineStyle.BOLD)), text.styles)
    }

    @Test
    fun `a text without tags is plain text, one paragraph per line`() {
        val text = RichTextHtml.parse("First line\r\nSecond & last")

        assertEquals("First line\nSecond & last", text.text)
        assertTrue(text.styles.isEmpty())
        assertEquals(RichText.EMPTY, RichTextHtml.parse("  "))
        assertEquals(RichText.EMPTY, RichTextHtml.parse(null))
    }

    @Test
    fun `scripts and comments are left out`() {
        assertEquals("Safe", RichTextHtml.parse("<script>alert('x')</script><!-- note --><p>Safe</p>").text)
    }

    @Test
    fun `writing gives quill html with nested tags kept open across pieces`() {
        val text = RichText.of(
            text = "Read the guide now\n\nBadge\nRadio\nFirst",
            styles = listOf(StyleSpan(5, 14, InlineStyle.BOLD), StyleSpan(9, 14, InlineStyle.ITALIC)),
            links = listOf(LinkSpan(0, 14, "https://example.com/?a=1&b=\"2\"")),
            lists = listOf(null, null, ListKind.BULLET, ListKind.BULLET, ListKind.NUMBERED),
        )

        assertEquals(
            "<p><a href=\"https://example.com/?a=1&amp;b=&quot;2&quot;\" target=\"_blank\">Read <strong>the <em>guide</em></strong></a> now</p>" +
                "<p><br></p>" +
                "<ul><li>Badge</li><li>Radio</li></ul>" +
                "<ol><li>First</li></ol>",
            RichTextHtml.write(text),
        )
    }

    @Test
    fun `markup characters are escaped and what is written reads back the same`() {
        val text = RichText.of(
            text = "1 < 2 & 3 > 0\nمرحبا بالجميع",
            styles = listOf(StyleSpan(0, 5, InlineStyle.UNDERLINE)),
            lists = listOf(ListKind.NUMBERED, null),
        )

        val html = RichTextHtml.write(text)

        assertEquals("<ol><li><u>1 &lt; 2</u> &amp; 3 &gt; 0</li></ol><p>مرحبا بالجميع</p>", html)
        assertEquals(text, RichTextHtml.parse(html))
        assertEquals("", RichTextHtml.write(RichText.EMPTY))
    }
}
