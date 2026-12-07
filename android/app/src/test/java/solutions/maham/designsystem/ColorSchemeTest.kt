package solutions.maham.designsystem

import androidx.compose.material3.ColorScheme
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.settings.ThemeAccent
import solutions.maham.designsystem.theme.BrandAccent
import solutions.maham.designsystem.theme.TINT_ALPHA
import solutions.maham.designsystem.theme.brand
import solutions.maham.designsystem.theme.contrast
import solutions.maham.designsystem.theme.destructiveColors
import solutions.maham.designsystem.theme.mahamColorScheme
import solutions.maham.designsystem.theme.readableOn

class ColorSchemeTest {

    private val schemes: Map<String, ColorScheme> = buildMap {
        BrandAccent.entries.forEach { accent ->
            put("light $accent", mahamColorScheme(dark = false, accent))
            put("dark $accent", mahamColorScheme(dark = true, accent))
        }
    }

    private fun assertContrast(name: String, foreground: Color, background: Color, atLeast: Float) {
        val ratio = contrast(foreground, background)
        assertTrue("$name: contrast $ratio is below $atLeast", ratio >= atLeast)
    }

    @Test
    fun `the contrast ratio follows the usual definition`() {
        assertEquals(21f, contrast(Color.Black, Color.White), 0.01f)
        assertEquals(1f, contrast(Color.White, Color.White), 0.0001f)
        assertEquals(contrast(Color.Black, Color.Red), contrast(Color.Red, Color.Black), 0.0001f)
    }

    @Test
    fun `the light scheme keeps the brand values`() {
        val scheme = mahamColorScheme(dark = false)

        assertEquals(Color(0xFF3D3D3D), scheme.primary)
        assertEquals(Color(0xFFFFFFFF), scheme.onPrimary)
        assertEquals(Color(0xFFDEDEDE), scheme.surface)
        assertEquals(Color(0xFF161616), scheme.onSurface)
        assertEquals(Color(0xFF5C5C5C), scheme.onSurfaceVariant)
        assertEquals(Color(0xFFFFFFFF), scheme.surfaceContainerLowest)
        assertEquals(Color(0xFFE6E7EA), scheme.outlineVariant)
        assertEquals(Color(0xFFF1023B), scheme.error)
    }

    @Test
    fun `the dark scheme keeps the brand values and uses the light accent as its primary`() {
        val scheme = mahamColorScheme(dark = true)

        assertEquals(Color(0xFFD3D3D3), scheme.primary)
        assertEquals(Color(0xFF101828), scheme.onPrimary)
        assertEquals(Color(0xFF131313), scheme.surface)
        assertEquals(Color(0xFFFFFFFF), scheme.onSurface)
        assertEquals(Color(0xFF9E9E9E), scheme.onSurfaceVariant)
        assertEquals(Color(0xFF000000), scheme.surfaceContainerLowest)
        assertEquals(Color(0xFF2C2C2C), scheme.outlineVariant)
    }

    @Test
    fun `a coloured accent is the primary colour in both schemes`() {
        assertEquals(Color(0xFF86C06A), mahamColorScheme(dark = false, BrandAccent.GREEN).primary)
        assertEquals(Color(0xFFB6507A), mahamColorScheme(dark = true, BrandAccent.RED).primary)
    }

    @Test
    fun `text is readable on every surface it is drawn on`() {
        schemes.forEach { (name, scheme) ->
            val surfaces = listOf(
                scheme.surface,
                scheme.background,
                scheme.surfaceContainerLowest,
                scheme.surfaceContainerLow,
                scheme.surfaceContainer,
                scheme.surfaceContainerHigh,
                scheme.surfaceContainerHighest,
            )
            surfaces.forEach { surface ->
                assertContrast("$name onSurface", scheme.onSurface, surface, 7f)
                assertContrast("$name onSurfaceVariant", scheme.onSurfaceVariant, surface, 4.5f)
            }
            assertContrast("$name onPrimary", scheme.onPrimary, scheme.primary, 4.5f)
            assertContrast("$name onPrimaryContainer", scheme.onPrimaryContainer, scheme.primaryContainer, 4.5f)
            assertContrast("$name onSecondaryContainer", scheme.onSecondaryContainer, scheme.secondaryContainer, 4.5f)
            assertContrast("$name onTertiary", scheme.onTertiary, scheme.tertiary, 4.5f)
            assertContrast("$name onTertiaryContainer", scheme.onTertiaryContainer, scheme.tertiaryContainer, 4.5f)
            assertContrast("$name onErrorContainer", scheme.onErrorContainer, scheme.errorContainer, 4.5f)
            assertContrast("$name inverseOnSurface", scheme.inverseOnSurface, scheme.inverseSurface, 7f)
        }
    }

    @Test
    fun `borders can be told from the surfaces they sit on`() {
        schemes.forEach { (name, scheme) ->
            listOf(scheme.surface, scheme.surfaceContainerLowest).forEach { surface ->
                assertContrast("$name outline", scheme.outline, surface, 3f)
            }
        }
    }

    @Test
    fun `the default accent is readable as text on a surface`() {
        // Text buttons, links and focus rings draw the primary colour straight on a surface.
        listOf(mahamColorScheme(dark = false), mahamColorScheme(dark = true)).forEach { scheme ->
            listOf(scheme.surface, scheme.surfaceContainerLowest, scheme.surfaceContainerLow).forEach { surface ->
                assertContrast("default accent", scheme.primary, surface, 4.5f)
            }
        }
    }

    @Test
    fun `every accent can be told from a dark surface`() {
        BrandAccent.entries.forEach { accent ->
            val scheme = mahamColorScheme(dark = true, accent)
            assertContrast("dark $accent primary", scheme.primary, scheme.surface, 3f)
        }
    }

    @Test
    fun `the brand red is legible as a large label and as a border`() {
        // 4.3 to 1 with white: enough for the bold label of a button, short of body text.
        schemes.forEach { (name, scheme) ->
            assertContrast("$name onError", scheme.onError, scheme.error, 4f)
            assertContrast("$name error on surface", scheme.error, scheme.surface, 3f)
        }
    }

    @Test
    fun `the label of a tinted button is readable on its tinted shape`() {
        schemes.forEach { (name, scheme) ->
            listOf(scheme.surface, scheme.surfaceContainerLowest, scheme.surfaceContainerLow).forEach { surface ->
                val shape = scheme.primary.copy(alpha = TINT_ALPHA).compositeOver(surface)
                assertContrast("$name tinted button", scheme.onSurface, shape, 4.5f)
            }
            val action = scheme.inversePrimary.copy(alpha = TINT_ALPHA).compositeOver(scheme.inverseSurface)
            assertContrast("$name message action", scheme.inversePrimary, action, 4.5f)
        }
    }

    @Test
    fun `every destructive label is readable where it is drawn`() {
        listOf(false, true).forEach { dark ->
            val scheme = mahamColorScheme(dark = dark)
            val red = destructiveColors(dark)
            val name = if (dark) "dark" else "light"
            assertContrast("$name filled destructive", red.onContainer, red.container, 4.5f)
            listOf(scheme.surface, scheme.surfaceContainerLowest, scheme.surfaceContainerLow).forEach { surface ->
                assertContrast("$name outlined destructive", red.content, surface, 4.5f)
                assertContrast("$name tinted destructive", red.content, red.tint.compositeOver(surface), 4.5f)
            }
        }
    }

    @Test
    fun `text on an accent is white or navy, whichever reads better`() {
        assertEquals(Color(0xFFFFFFFF), readableOn(Color(0xFF3D3D3D)))
        assertEquals(Color(0xFF101828), readableOn(Color(0xFFD3D3D3)))
        assertEquals(Color(0xFF101828), readableOn(Color(0xFF86C06A)))
        assertEquals(Color(0xFF101828), readableOn(Color(0xFFE1983D)))
    }

    @Test
    fun `the accent is restored from the key the Flutter app stores`() {
        assertEquals(BrandAccent.GREEN, BrandAccent.fromStorage("themeGreen"))
        assertEquals(BrandAccent.NEUTRAL, BrandAccent.fromStorage("themeBlue"))
        assertEquals(BrandAccent.NEUTRAL, BrandAccent.fromStorage(null))
        assertEquals(BrandAccent.NEUTRAL, BrandAccent.fromStorage("unknown"))
        assertEquals(
            listOf("themeBlue", "themeGreen", "themeRed", "themeYellow"),
            BrandAccent.entries.map { it.storageKey },
        )
    }

    @Test
    fun `every accent the user can choose has its own colours`() {
        assertEquals(BrandAccent.NEUTRAL, ThemeAccent.NEUTRAL.brand)
        assertEquals(BrandAccent.GREEN, ThemeAccent.GREEN.brand)
        assertEquals(BrandAccent.RED, ThemeAccent.RED.brand)
        assertEquals(BrandAccent.YELLOW, ThemeAccent.YELLOW.brand)
        assertEquals(BrandAccent.entries.toSet(), ThemeAccent.entries.map { it.brand }.toSet())
    }
}
