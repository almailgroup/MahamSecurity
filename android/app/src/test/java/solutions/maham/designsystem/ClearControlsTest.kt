package solutions.maham.designsystem

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertHeightIsAtLeast
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.dp
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import solutions.maham.R
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ButtonRowArrangement
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.ChoiceChip
import solutions.maham.designsystem.component.LABEL_MIN_SCALE
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.breaksInsideAWord
import solutions.maham.designsystem.component.fitsSideBySide
import solutions.maham.designsystem.component.sentenceCase
import solutions.maham.designsystem.theme.CONTROL_TEXT_MAX_GROWTH
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.testing.ScreenTest

/** The line height of the controls' labels, as a share of their font size. */
private const val LINE_HEIGHT = 1.2f

/**
 * The owner's clear-controls rule: words on buttons are never split, buttons share a row only
 * while every label fits on one line, labels start with a capital letter, and controls stop
 * growing at large text sizes. The text is measured with the real fonts.
 */
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class ClearControlsTest : ScreenTest() {

    private fun show(content: @Composable () -> Unit) {
        compose.setContent { MahamTheme(content = content) }
    }

    /** The layout of the words of the label that reads [text], as the screen draws them. */
    private fun labelLayout(text: String): TextLayoutResult {
        val node: SemanticsNode = compose.onNodeWithText(text, useUnmergedTree = true).fetchSemanticsNode()
        val results = mutableListOf<TextLayoutResult>()
        node.config[SemanticsActions.GetTextLayoutResult].action!!.invoke(results)
        return results.single()
    }

    private fun SemanticsNodeInteraction.bounds() = getUnclippedBoundsInRoot()

    /**
     * The size the words are drawn at, as a share of the size of their style. The controls'
     * lines are 1.2 times their font size, so the height of the first line tells it.
     */
    private fun TextLayoutResult.drawnScale(): Float {
        val full = with(layoutInput.density) { layoutInput.style.fontSize.toPx() } * LINE_HEIGHT
        return (getLineBottom(0) - getLineTop(0)) / full
    }

    /** Measures a word the way a label measures it, at its full size on one line. */
    private object TextMeasurerHolder {
        @Composable
        fun measure(text: String, style: TextStyle): Float =
            rememberTextMeasurer().measure(text, style, softWrap = false).size.width.toFloat()
    }

    @Test
    @Config(fontScale = 2.0f)
    fun `at a large text size buttons that do not fit stack across the row and no word is split`() {
        show {
            ButtonRow(modifier = Modifier.width(320.dp), arrangement = ButtonRowArrangement.APART) {
                SecondaryButton(text = "read more", onClick = {}, leadingIcon = painterResource(R.drawable.ic_arrow_down))
                SecondaryButton(text = "Delete", onClick = {}, destructive = true, leadingIcon = painterResource(R.drawable.ic_delete))
            }
        }

        val readMore = compose.onNodeWithText("Read more").bounds()
        val delete = compose.onNodeWithText("Delete").bounds()
        // One under the other, each across the whole row, 12dp apart.
        assertEquals(320f, (readMore.right - readMore.left).value, 0.5f)
        assertEquals(320f, (delete.right - delete.left).value, 0.5f)
        assertTrue(delete.top - readMore.bottom >= Spacing.betweenButtons)
        listOf("Read more", "Delete").forEach { label ->
            val layout = labelLayout(label)
            assertFalse("\"$label\" is split inside a word", layout.breaksInsideAWord())
            assertEquals("\"$label\" fits on one line once stacked", 1, layout.lineCount)
        }
    }

    @Test
    @Config(fontScale = 2.0f)
    fun `a label in a narrow button wraps between words and never breaks inside one`() {
        show {
            Column {
                PrimaryButton(text = "Clear Filters", onClick = {}, modifier = Modifier.width(150.dp))
                SecondaryButton(text = "Notifications", onClick = {}, modifier = Modifier.width(150.dp))
                ChoiceChip(label = "Wednesday", selected = true, onClick = {}, modifier = Modifier.width(130.dp))
            }
        }

        val wrapped = labelLayout("Clear Filters")
        assertFalse("\"Clear Filters\" is split inside a word", wrapped.breaksInsideAWord())
        assertEquals(2, wrapped.lineCount)
        assertEquals(1f, wrapped.drawnScale(), 0.03f)

        // Words wider than the button even at 80%: smaller still, but whole.
        listOf("Notifications", "Wednesday").forEach { word ->
            val layout = labelLayout(word)
            assertFalse("\"$word\" is split", layout.breaksInsideAWord())
            assertEquals(1, layout.lineCount)
            assertTrue("\"$word\" is drawn smaller", layout.drawnScale() < 0.95f)
        }
    }

    @Test
    @Config(fontScale = 1.3f)
    fun `a word a little too wide shrinks by no more than a fifth`() {
        show {
            // A button with room for 90% of the word at its full size.
            val word = TextMeasurerHolder.measure("Notifications", MahamTheme.controlType.button)
            val width = with(LocalDensity.current) { (word * 0.9f).toDp() } + Spacing.large * 2
            SecondaryButton(text = "Notifications", onClick = {}, modifier = Modifier.width(width))
        }

        val layout = labelLayout("Notifications")
        assertFalse(layout.breaksInsideAWord())
        assertEquals(1, layout.lineCount)
        assertTrue("drawn at ${layout.drawnScale()}", layout.drawnScale() in LABEL_MIN_SCALE - 0.03f..0.93f)
    }

    @Test
    fun `at the default text size short labels share the row`() {
        show {
            ButtonRow(modifier = Modifier.width(360.dp), arrangement = ButtonRowArrangement.APART) {
                MahamTextButton(text = "read more", onClick = {})
                MahamTextButton(text = "Delete", onClick = {}, destructive = true)
            }
        }

        val readMore = compose.onNodeWithText("Read more").bounds()
        val delete = compose.onNodeWithText("Delete").bounds()
        assertEquals(readMore.top.value, delete.top.value, 0.5f)
        // Apart: one at each edge.
        assertTrue(delete.left - readMore.right >= Spacing.betweenButtons)
        assertEquals(1, labelLayout("Read more").lineCount)
    }

    @Test
    fun `card actions are compact, a main action is regular`() {
        show {
            Column {
                ButtonRow { SecondaryButton(text = "Edit", onClick = {}) }
                PrimaryButton(text = "Save", onClick = {})
            }
        }

        val edit = compose.onNodeWithText("Edit").bounds()
        assertEquals(Sizes.compactButtonHeight.value, (edit.bottom - edit.top).value, 0.5f)
        compose.onNodeWithText("Save").assertHeightIsAtLeast(Sizes.buttonHeight)
        assertEquals(17f, labelLayout("Edit").layoutInput.style.fontSize.value, 0.01f)
        assertEquals(18f, labelLayout("Save").layoutInput.style.fontSize.value, 0.01f)
        assertEquals(ButtonSize.COMPACT.minHeight, Sizes.compactButtonHeight)
    }

    @Test
    @Config(fontScale = 2.0f)
    fun `labels inside controls stop growing at one and a half times their size`() {
        show {
            Column {
                PrimaryButton(text = "Save", onClick = {})
                ButtonRow { SecondaryButton(text = "Edit", onClick = {}) }
            }
        }

        mapOf("Save" to 18f, "Edit" to 17f).forEach { (label, size) ->
            val input = labelLayout(label).layoutInput
            val onScreen = with(input.density) { input.style.fontSize.toDp() }.value
            // Grown with the text size, but only so far.
            assertTrue("\"$label\" is ${onScreen}dp", onScreen > size * 1.2f)
            assertTrue("\"$label\" is ${onScreen}dp", onScreen <= size * CONTROL_TEXT_MAX_GROWTH + 0.1f)
        }
    }

    @Test
    fun `labels start with a capital letter in languages with letter case`() {
        assertEquals("Read more", sentenceCase("read more", java.util.Locale.ENGLISH))
        assertEquals("Delete", sentenceCase("Delete", java.util.Locale.ENGLISH))
        assertEquals("اقرأ المزيد", sentenceCase("اقرأ المزيد", java.util.Locale.forLanguageTag("ar")))
        assertEquals("", sentenceCase("", java.util.Locale.ENGLISH))
    }

    @Test
    fun `buttons share a row only while every one fits at full size`() {
        assertTrue(fitsSideBySide(listOf(100, 120), available = 240, gap = 12, arrangement = ButtonRowArrangement.END))
        assertFalse(fitsSideBySide(listOf(100, 130), available = 240, gap = 12, arrangement = ButtonRowArrangement.END))
        // An equal share each: the wider one decides.
        assertFalse(fitsSideBySide(listOf(60, 120), available = 240, gap = 12, arrangement = ButtonRowArrangement.FILL))
        assertTrue(fitsSideBySide(listOf(60, 110), available = 240, gap = 12, arrangement = ButtonRowArrangement.FILL))
        assertTrue(fitsSideBySide(listOf(500), available = 240, gap = 12, arrangement = ButtonRowArrangement.END))
    }
}
