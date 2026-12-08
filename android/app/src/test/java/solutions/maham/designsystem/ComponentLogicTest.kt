package solutions.maham.designsystem

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.settings.ThemeMode
import solutions.maham.designsystem.component.badgeText
import solutions.maham.designsystem.component.clearAction
import solutions.maham.designsystem.component.initialsOf
import solutions.maham.designsystem.component.labelRes
import solutions.maham.designsystem.text.leftToRight

class ComponentLogicTest {

    private val nonJoiner = Char(0x200C).toString()

    @Test
    fun `initials are the first letters of the first and the last word`() {
        assertEquals("A${nonJoiner}K", initialsOf("Ahmed Al Khalid"))
        assertEquals("S${nonJoiner}R", initialsOf("  sara   rao "))
    }

    @Test
    fun `one word gives one initial`() {
        assertEquals("M", initialsOf("maham"))
    }

    @Test
    fun `no name gives no initials`() {
        assertEquals("", initialsOf(null))
        assertEquals("", initialsOf(""))
        assertEquals("", initialsOf("   "))
        assertEquals("", initialsOf("- ."))
    }

    @Test
    fun `punctuation in front of a name is skipped`() {
        assertEquals("O${nonJoiner}S", initialsOf("(Omar) -Saleh"))
    }

    @Test
    fun `arabic initials are kept apart so that they do not join`() {
        val name = "محمد علي"

        assertEquals("م${nonJoiner}ع", initialsOf(name))
    }

    @Test
    fun `a hindi initial keeps its vowel sign`() {
        assertEquals("कि", initialsOf("किरण"))
    }

    @Test
    fun `a phone number is isolated so that right-to-left text keeps its order`() {
        assertEquals("\u2066+965 55512345\u2069", "+965 55512345".leftToRight())
        assertEquals("an empty number stays empty", "", "".leftToRight())
    }

    @Test
    fun `a search offers Clear only while something is typed, and Clear empties it`() {
        val search = TextFieldState()
        assertNull(search.clearAction())

        search.setTextAndPlaceCursorAtEnd("gate")
        search.clearAction()!!.invoke()

        assertEquals("", search.text.toString())
        assertNull(search.clearAction())
    }

    @Test
    fun `a badge is hidden at zero and capped above ninety-nine`() {
        assertNull(badgeText(0))
        assertNull(badgeText(-3))
        assertEquals("1", badgeText(1))
        assertEquals("99", badgeText(99))
        assertEquals("99+", badgeText(100))
    }

    @Test
    fun `every theme mode has its label`() {
        assertEquals(
            mapOf(
                ThemeMode.LIGHT to R.string.light_mode,
                ThemeMode.DARK to R.string.dark_mode,
                ThemeMode.SYSTEM to R.string.theme_follows_device,
            ),
            ThemeMode.entries.associateWith { it.labelRes },
        )
    }
}
