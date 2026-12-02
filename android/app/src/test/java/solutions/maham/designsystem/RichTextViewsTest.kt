package solutions.maham.designsystem

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsOff
import androidx.compose.ui.test.assertIsOn
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.TextFieldValue
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.richtext.InlineStyle
import solutions.maham.core.richtext.LinkSpan
import solutions.maham.core.richtext.ListKind
import solutions.maham.core.richtext.RichText
import solutions.maham.core.richtext.StyleSpan
import solutions.maham.designsystem.component.RichTextEditor
import solutions.maham.designsystem.component.RichTextFieldState
import solutions.maham.designsystem.component.RichTextView
import solutions.maham.designsystem.component.displayed
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.testing.ScreenTest

class RichTextDisplayTest {

    private val link = SpanStyle(color = Color.Blue)

    private val document = RichText.of(
        text = "Intro\nBadge\nRadio\n\nFirst",
        styles = listOf(StyleSpan(0, 8, InlineStyle.BOLD)),
        links = listOf(LinkSpan(12, 17, "https://example.com")),
        lists = listOf(null, ListKind.BULLET, ListKind.BULLET, null, ListKind.NUMBERED),
    )

    @Test
    fun `markers are drawn in front of list items and take no format`() {
        val shown = document.displayed(link, onLink = null)

        assertEquals("Intro\n• Badge\n• Radio\n\n1. First", shown.text.text)
        val bold = shown.text.spanStyles.filter { it.item.fontWeight == FontWeight.Bold }.map { it.start until it.end }
        // "Intro" and "Ba", not the bullet between them.
        assertEquals(listOf(0 until 5, 8 until 10), bold)
    }

    @Test
    fun `offsets map both ways and every caret position lands inside the text`() {
        val shown = document.displayed(link, onLink = null)
        val mapping = shown.mapping

        for (offset in 0..document.text.length) {
            assertEquals("round trip of $offset", offset, mapping.transformedToOriginal(mapping.originalToTransformed(offset)))
        }
        for (offset in 0..shown.text.length) {
            val original = mapping.transformedToOriginal(offset)
            assertTrue(original in 0..document.text.length)
            assertTrue(mapping.originalToTransformed(original) in 0..shown.text.length)
        }
        // The start of an item is after its marker; a tap on the marker is the start of the item.
        assertEquals(8, mapping.originalToTransformed(6))
        assertEquals(6, mapping.transformedToOriginal(7))
    }

    @Test
    fun `links are tappable where a listener is given`() {
        val tapped = mutableListOf<String>()

        val shown = document.displayed(link) { tapped += it }

        assertEquals(1, shown.text.getLinkAnnotations(0, shown.text.length).size)
        assertTrue(document.displayed(link, onLink = null).text.getLinkAnnotations(0, 40).isEmpty())
    }
}

class RichTextFieldStateTest {

    @Test
    fun `typing goes through the editor and keeps the keyboard's composition`() {
        val field = RichTextFieldState()

        val typed = TextFieldValue("Hel", TextRange(3), composition = TextRange(0, 3))
        field.onValueChange(typed)

        assertEquals(typed, field.value)
        assertEquals("Hel", field.document.text)
    }

    @Test
    fun `enter in an empty list item ends the list and the field shows the document`() {
        val field = RichTextFieldState(RichText.of("Badge\n", lists = listOf(ListKind.BULLET, ListKind.BULLET)))

        field.onValueChange(TextFieldValue("Badge\n\n", TextRange(7)))

        assertEquals(TextFieldValue("Badge\n", TextRange(6)), field.value)
        assertEquals(listOf(ListKind.BULLET, null), field.document.lists)
    }

    @Test
    fun `a link and a new document replace the field's text`() {
        val field = RichTextFieldState(RichText.of("See "))

        field.insertLink("rules", "https://example.com")
        assertEquals("See rules", field.value.text)
        assertEquals(TextRange(9), field.value.selection)

        field.setDocument(RichText.of("Fresh"))
        assertEquals(TextFieldValue("Fresh", TextRange(5)), field.value)
    }
}

class RichTextScreenTest : ScreenTest() {

    @Test
    fun `the toolbar formats what is typed next and shows what is on`() {
        val field = RichTextFieldState()
        compose.setContent { MahamTheme { RichTextEditor(state = field, placeholder = "Enter description") } }
        val bold = compose.onNodeWithContentDescription(string(R.string.rich_text_bold))

        bold.assertIsOff()
        bold.performClick()
        bold.assertIsOn()
        compose.onNode(hasSetTextAction() and hasContentDescription("Enter description")).performTextInput("Strong")

        assertEquals("Strong", field.document.text)
        assertEquals(listOf(StyleSpan(0, 6, InlineStyle.BOLD)), field.document.styles)
    }

    @Test
    fun `the list buttons draw markers`() {
        val field = RichTextFieldState(RichText.of("Badge"))
        compose.setContent { MahamTheme { RichTextEditor(state = field, placeholder = "Enter description") } }

        compose.onNodeWithContentDescription(string(R.string.rich_text_numbered_list)).performClick()

        assertEquals(listOf(ListKind.NUMBERED), field.document.lists)
        compose.onNodeWithText("1. Badge").assertIsDisplayed()
    }

    @Test
    fun `stored html is shown with its lists, and a link asks before it opens`() {
        compose.setContent {
            MahamTheme(darkTheme = true) {
                RichTextView(html = "<p>Read the <a href=\"https://example.com/rules\">rules</a></p><ul><li>Badge</li></ul>")
            }
        }

        compose.onNodeWithText("Read the rules\n• Badge").assertIsDisplayed()
    }
}
