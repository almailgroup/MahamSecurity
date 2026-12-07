package solutions.maham.designsystem.theme

import androidx.compose.material3.ColorScheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.luminance
import solutions.maham.core.settings.ThemeAccent

/** The brand colours, as the Flutter colour and theme files name and define them. */
internal object Palette {
    val White = Color(0xFFFFFFFF)
    val Black = Color(0xFF000000)

    /** Text on light surfaces. */
    val Ink = Color(0xFF161616)

    /** Text on a light accent. */
    val Navy = Color(0xFF101828)

    /** The dark neutral of bars and buttons (`neutralChromeDark`). */
    val Graphite = Color(0xFF3D3D3D)

    /** The default accent swatch (`themeBlue`; the name is historical, the colour is a light grey). */
    val Silver = Color(0xFFD3D3D3)

    val LightSurface = Color(0xFFDEDEDE)
    val LightSurfaceHigh = Color(0xFFE6E7EA)
    val LightMutedText = Color(0xFF5C5C5C)

    val DarkSurface = Color(0xFF131313)
    val DarkSurfaceHigh = Color(0xFF1E1E1E)
    val DarkSurfaceHighest = Color(0xFF2C2C2C)
    val DarkMutedText = Color(0xFF9E9E9E)
    val DarkSoftText = Color(0xFFB8B8B8)
    val DarkBrightText = Color(0xFFE8E8E8)

    val Outline = Color(0xFF7C7C7C)

    val Red = Color(0xFFF1023B)

    /** The fill of a destructive button: the brand red deepened until white reads on it at 4.5:1. */
    val DeepRed = Color(0xFFD1003A)

    /** A destructive label on a light surface or a light red tint. */
    val DarkRed = Color(0xFFA0002B)

    /** A destructive label on a dark surface or a dark red tint. */
    val SoftRed = Color(0xFFFF7A93)
    val Blue = Color(0xFF2563EB)
    val PaleBlue = Color(0xFFDBEAFE)
    val SteelBlue = Color(0xFF9DB2CE)

    val Pending = Color(0xFFF5AF19)
    val InProgress = Color(0xFFFF6B00)
    val Success = Color(0xFF00AA73)
    val Info = Color(0xFF32ADE6)
}

/**
 * The accent the user picks under "Change Theme", with its colour. The choice itself is kept
 * by `ThemeManager` as a [ThemeAccent]; [brand] leads from one to the other.
 *
 * @property storageKey the value the Flutter app stores under `primary_color_key`.
 * @property swatch the colour of the accent as the picker shows it.
 */
enum class BrandAccent(val storageKey: String, val swatch: Color) {
    NEUTRAL("themeBlue", Palette.Silver),
    GREEN("themeGreen", Color(0xFF86C06A)),
    RED("themeRed", Color(0xFFB6507A)),
    YELLOW("themeYellow", Color(0xFFE1983D));

    companion object {
        val DEFAULT = NEUTRAL

        fun fromStorage(key: String?): BrandAccent = entries.firstOrNull { it.storageKey == key } ?: DEFAULT
    }
}

val ThemeAccent.brand: BrandAccent
    get() = BrandAccent.fromStorage(storageValue)

/** The contrast ratio of two opaque colours, from 1 (none) to 21 (black on white). */
internal fun contrast(first: Color, second: Color): Float {
    val lighter = maxOf(first.luminance(), second.luminance())
    val darker = minOf(first.luminance(), second.luminance())
    return (lighter + 0.05f) / (darker + 0.05f)
}

/** White or navy, whichever reads better on [background]. */
internal fun readableOn(background: Color): Color =
    if (contrast(Palette.White, background) >= contrast(Palette.Navy, background)) Palette.White else Palette.Navy

/**
 * The Material colour roles for the brand.
 *
 * The values are the Flutter ones with three deliberate differences, all for legibility:
 * - In the dark scheme the neutral accent is the light swatch itself, not the dark neutral. Material
 *   components draw `primary` as a foreground on surfaces (text buttons, focus rings, switches,
 *   progress), and the dark neutral on a dark surface cannot be read.
 * - `outline` is a mid grey in both schemes, so that field borders can be seen. The pale
 *   Flutter outline is `outlineVariant`, used for dividers.
 * - Text on an accent is white or navy by contrast, not by a fixed brightness threshold.
 */
fun mahamColorScheme(dark: Boolean, accent: BrandAccent = BrandAccent.DEFAULT): ColorScheme =
    if (dark) darkScheme(accent) else lightScheme(accent)

private fun lightScheme(accent: BrandAccent): ColorScheme {
    val neutral = accent == BrandAccent.NEUTRAL
    val primary = if (neutral) Palette.Graphite else accent.swatch
    val accentContainer = if (neutral) Palette.Silver else accent.swatch.copy(alpha = 0.24f).compositeOver(Palette.White)
    return lightColorScheme(
        primary = primary,
        onPrimary = readableOn(primary),
        primaryContainer = accentContainer,
        onPrimaryContainer = Palette.Ink,
        inversePrimary = Palette.Silver,
        secondary = Palette.LightMutedText,
        onSecondary = Palette.White,
        secondaryContainer = accentContainer,
        onSecondaryContainer = Palette.Ink,
        tertiary = Palette.Blue,
        onTertiary = Palette.White,
        tertiaryContainer = Palette.PaleBlue,
        onTertiaryContainer = Palette.Ink,
        background = Palette.LightSurface,
        onBackground = Palette.Ink,
        surface = Palette.LightSurface,
        onSurface = Palette.Ink,
        surfaceVariant = Palette.LightSurfaceHigh,
        onSurfaceVariant = Palette.LightMutedText,
        // Elevation is shown by the container roles, never by tinting.
        surfaceTint = Palette.LightSurface,
        inverseSurface = Palette.Ink,
        inverseOnSurface = Palette.White,
        error = Palette.Red,
        onError = Palette.White,
        errorContainer = Palette.Red.copy(alpha = 0.12f).compositeOver(Palette.White),
        onErrorContainer = Palette.Ink,
        outline = Palette.Outline,
        outlineVariant = Palette.LightSurfaceHigh,
        scrim = Palette.Black,
        surfaceBright = Palette.White,
        surfaceDim = Palette.LightSurface,
        surfaceContainerLowest = Palette.White,
        surfaceContainerLow = Palette.White,
        surfaceContainer = Palette.White,
        surfaceContainerHigh = Palette.LightSurfaceHigh,
        surfaceContainerHighest = Palette.LightSurfaceHigh,
    )
}

private fun darkScheme(accent: BrandAccent): ColorScheme {
    val neutral = accent == BrandAccent.NEUTRAL
    val primary = accent.swatch
    val accentContainer = if (neutral) Palette.Graphite else accent.swatch.copy(alpha = 0.24f).compositeOver(Palette.Black)
    return darkColorScheme(
        primary = primary,
        onPrimary = readableOn(primary),
        primaryContainer = accentContainer,
        onPrimaryContainer = Palette.White,
        inversePrimary = Palette.Graphite,
        secondary = Palette.DarkSoftText,
        onSecondary = Palette.Navy,
        secondaryContainer = accentContainer,
        onSecondaryContainer = Palette.White,
        tertiary = Palette.SteelBlue,
        onTertiary = Palette.Navy,
        tertiaryContainer = Palette.Blue,
        onTertiaryContainer = Palette.White,
        background = Palette.DarkSurface,
        onBackground = Palette.White,
        surface = Palette.DarkSurface,
        onSurface = Palette.White,
        surfaceVariant = Palette.DarkSurfaceHigh,
        onSurfaceVariant = Palette.DarkMutedText,
        surfaceTint = Palette.DarkSurface,
        inverseSurface = Palette.DarkBrightText,
        inverseOnSurface = Palette.Ink,
        error = Palette.Red,
        onError = Palette.White,
        errorContainer = Palette.Red.copy(alpha = 0.24f).compositeOver(Palette.Black),
        onErrorContainer = Palette.White,
        outline = Palette.Outline,
        outlineVariant = Palette.DarkSurfaceHighest,
        scrim = Palette.Black,
        surfaceBright = Palette.DarkSurfaceHighest,
        surfaceDim = Palette.DarkSurface,
        surfaceContainerLowest = Palette.Black,
        surfaceContainerLow = Palette.DarkSurfaceHigh,
        surfaceContainer = Palette.DarkSurfaceHigh,
        surfaceContainerHigh = Palette.DarkSurfaceHigh,
        surfaceContainerHighest = Palette.DarkSurfaceHighest,
    )
}

/**
 * The colours of a state, for chips, dots and message icons. They are the same in light and
 * dark. Draw them as a dot, an icon or a tinted background; as small text on a surface most of
 * them are too pale to read.
 *
 * @property info the blue the Flutter theme calls `warning`.
 */
@Immutable
data class StatusColors(
    val pending: Color = Palette.Pending,
    val inProgress: Color = Palette.InProgress,
    val success: Color = Palette.Success,
    val info: Color = Palette.Info,
    val danger: Color = Palette.Red,
)

/**
 * The colours of a destructive action: delete, reject, sign out. The brand red carries white
 * text at only 4.4:1 and is paler still as text on a surface, so destructive buttons use
 * these deeper shades, which keep every label at 4.5:1 or more in light and dark.
 *
 * @property container the fill of a filled destructive button, with [onContainer] on it.
 * @property content the label, icon and border of an outlined or tinted destructive button,
 *   drawn on a surface or on [tint].
 * @property tint the faint red behind a tinted destructive button; it is drawn over the surface.
 */
@Immutable
data class DestructiveColors(
    val container: Color,
    val onContainer: Color,
    val content: Color,
    val tint: Color,
)

internal fun destructiveColors(dark: Boolean) = DestructiveColors(
    container = Palette.DeepRed,
    onContainer = Palette.White,
    content = if (dark) Palette.SoftRed else Palette.DarkRed,
    tint = Palette.Red.copy(alpha = if (dark) 0.16f else 0.12f),
)

/** How strongly the accent tints the shape of a tinted button. The label is the surface's text colour. */
internal const val TINT_ALPHA = 0.16f
