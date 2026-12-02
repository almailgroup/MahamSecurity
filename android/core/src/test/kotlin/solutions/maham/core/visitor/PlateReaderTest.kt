package solutions.maham.core.visitor

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class PlateReaderTest {

    private fun line(text: String, left: Float, top: Float, right: Float, bottom: Float) = TextLineBox(text, left, top, right, bottom)

    @Test
    fun aPlateInTwoStackedRows_isReadAsOneNumber() {
        val lines = listOf(
            line("KA 53", 100f, 100f, 300f, 160f),
            line("J-2497", 90f, 170f, 310f, 230f),
        )
        assertEquals("KA53J2497", PlateReader.bestCandidate(lines))
    }

    @Test
    fun smallTextAroundThePlate_isLeftOut() {
        val lines = listOf(
            line("INDIA", 10f, 10f, 60f, 20f),
            line("AB 1234", 100f, 100f, 400f, 180f),
        )
        assertEquals("AB1234", PlateReader.bestCandidate(lines))
    }

    @Test
    fun lettersWithDigits_winOverDigitsAlone() {
        val lines = listOf(
            line("12345678", 0f, 0f, 200f, 60f),
            line("KWT 4521", 600f, 0f, 800f, 60f),
        )
        assertEquals("KWT4521", PlateReader.bestCandidate(lines))
    }

    @Test
    fun nothingPlausible_readsAsNothing() {
        assertNull(PlateReader.bestCandidate(emptyList()))
        assertNull(PlateReader.bestCandidate(listOf(line("A1", 0f, 0f, 50f, 40f))))
        assertNull(PlateReader.bestCandidate(listOf(line("ABCDEFGHIJKLMNOPQ", 0f, 0f, 500f, 40f))))
    }
}
