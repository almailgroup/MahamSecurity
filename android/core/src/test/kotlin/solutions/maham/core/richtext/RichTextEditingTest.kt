package solutions.maham.core.richtext

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

class RichTextEditingTest {

    /** Types [typed] at the caret, the way a keyboard reports it. */
    private fun RichTextEditing.type(typed: String): RichTextEditing {
        val text = document.text
        val caret = selectionStart
        val next = text.substring(0, caret) + typed + text.substring(caret)
        return change(next, caret + typed.length, caret + typed.length)
    }

    private fun RichTextEditing.backspace(): RichTextEditing {
        val text = document.text
        val caret = selectionStart
        return change(text.substring(0, caret - 1) + text.substring(caret), caret - 1, caret - 1)
    }

    private fun RichTextEditing.select(start: Int, end: Int) = change(document.text, start, end)

    @Test
    fun `turning bold on with the caret formats what is typed next`() {
        val editing = RichTextEditing().type("Hi ").toggle(InlineStyle.BOLD).type("all").toggle(InlineStyle.BOLD).type("!")

        assertEquals("Hi all!", editing.document.text)
        assertEquals(listOf(StyleSpan(3, 6, InlineStyle.BOLD)), editing.document.styles)
        assertTrue(editing.activeStyles.isEmpty())
    }

    @Test
    fun `typing after a formatted character continues its format`() {
        val start = RichTextEditing(RichText.of("ab", listOf(StyleSpan(0, 1, InlineStyle.ITALIC))))

        val moved = start.select(1, 1)
        assertEquals(setOf(InlineStyle.ITALIC), moved.activeStyles)

        val typed = moved.type("x")
        assertEquals("axb", typed.document.text)
        assertEquals(listOf(StyleSpan(0, 2, InlineStyle.ITALIC)), typed.document.styles)
    }

    @Test
    fun `a character typed next to an identical one goes where the caret is`() {
        val start = RichTextEditing(RichText.of("aa", listOf(StyleSpan(0, 1, InlineStyle.BOLD)))).select(2, 2).select(0, 0)

        val typed = start.change("aaa", 1, 1)

        // The new first character takes the format of the character after it: the caret was at the start.
        assertEquals(listOf(StyleSpan(0, 2, InlineStyle.BOLD)), typed.document.styles)
    }

    @Test
    fun `a selection is formatted, and formatted again it loses the format`() {
        val start = RichTextEditing(RichText.of("Report every incident")).select(7, 12)

        val bold = start.toggle(InlineStyle.BOLD)
        assertEquals(listOf(StyleSpan(7, 12, InlineStyle.BOLD)), bold.document.styles)
        assertEquals(setOf(InlineStyle.BOLD), bold.activeStyles)

        val wider = bold.select(0, 12).toggle(InlineStyle.BOLD)
        assertEquals(listOf(StyleSpan(0, 12, InlineStyle.BOLD)), wider.document.styles)

        val off = wider.select(3, 9).toggle(InlineStyle.BOLD)
        assertEquals(listOf(StyleSpan(0, 3, InlineStyle.BOLD), StyleSpan(9, 12, InlineStyle.BOLD)), off.document.styles)
    }

    @Test
    fun `enter in a list item continues the list, and enter in an empty item ends it`() {
        val list = RichTextEditing().type("Badge").toggleList(ListKind.BULLET)
        assertEquals(ListKind.BULLET, list.activeList)

        val second = list.type("\n")
        assertEquals("Badge\n", second.document.text)
        assertEquals(listOf(ListKind.BULLET, ListKind.BULLET), second.document.lists)

        val ended = second.type("\n")
        assertEquals("Badge\n", ended.document.text)
        assertEquals(listOf(ListKind.BULLET, null), ended.document.lists)
        assertEquals(6, ended.selectionStart)
        assertNull(ended.activeList)
    }

    @Test
    fun `backspace at the start of a list item makes it a plain paragraph first`() {
        val start = RichTextEditing(RichText.of("Intro\nStep", lists = listOf(null, ListKind.NUMBERED))).select(6, 6)

        val plain = start.backspace()
        assertEquals("Intro\nStep", plain.document.text)
        assertEquals(listOf(null, null), plain.document.lists)

        val joined = plain.backspace()
        assertEquals("IntroStep", joined.document.text)
        assertEquals(listOf<ListKind?>(null), joined.document.lists)
    }

    @Test
    fun `the list button switches every paragraph of the selection`() {
        val start = RichTextEditing(RichText.of("One\nTwo\nThree", lists = listOf(ListKind.BULLET, null, null))).select(1, 6)

        val numbered = start.toggleList(ListKind.NUMBERED)
        assertEquals(listOf(ListKind.NUMBERED, ListKind.NUMBERED, null), numbered.document.lists)

        val plain = numbered.toggleList(ListKind.NUMBERED)
        assertEquals(listOf(null, null, null), plain.document.lists)
    }

    @Test
    fun `a link replaces the selection with its text and leaves the caret after it`() {
        val start = RichTextEditing(RichText.of("Read the rules")).select(9, 14)
        assertEquals("rules", start.selectedText)

        val linked = start.insertLink("site rules", " https://example.com/rules ")

        assertEquals("Read the site rules", linked.document.text)
        assertEquals(listOf(LinkSpan(9, 19, "https://example.com/rules")), linked.document.links)
        assertEquals(19, linked.selectionStart)
        assertEquals("https://example.com/rules", linked.select(10, 12).selectedLink)
    }

    @Test
    fun `typing at the end of a link does not lengthen it, typing inside does`() {
        val start = RichTextEditing(RichText.of("go here", links = listOf(LinkSpan(3, 7, "https://a.example"))))

        assertEquals(listOf(LinkSpan(3, 7, "https://a.example")), start.select(7, 7).type("!").document.links)
        assertEquals(listOf(LinkSpan(3, 8, "https://a.example")), start.select(5, 5).type("x").document.links)
    }

    @Test
    fun `pasting over a selection keeps the formats around it`() {
        val start = RichTextEditing(RichText.of("abcdef", listOf(StyleSpan(0, 6, InlineStyle.UNDERLINE)))).select(2, 4)

        val pasted = start.change("abXYZef", 5, 5)

        assertEquals(listOf(StyleSpan(0, 7, InlineStyle.UNDERLINE)), pasted.document.styles)
    }

    @Test
    fun `a selection change alone keeps the document`() {
        val start = RichTextEditing(RichText.of("abc"))

        assertSame(start, start.change("abc", 0, 0))
        assertEquals(2, start.change("abc", 2, 2).selectionStart)
    }

    @Test
    fun `a new document puts the caret at its end`() {
        val replaced = RichTextEditing().replacingDocument(RichText.of("Template text"))

        assertEquals(13, replaced.selectionStart)
        assertEquals("Template text", replaced.document.text)
    }
}
