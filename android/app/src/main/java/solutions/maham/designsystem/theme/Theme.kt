package solutions.maham.designsystem.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.platform.LocalConfiguration

private val LocalStatusColors = staticCompositionLocalOf { StatusColors() }

private const val URDU = "ur"

/**
 * The MAHAM look. Wrap every screen and every preview in it.
 *
 * Colours, type and shapes are read through [MaterialTheme]; the state colours through
 * [MahamTheme.status]; spacing through [Spacing]. Dynamic colour is never used.
 */
@Composable
fun MahamTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    accent: BrandAccent = BrandAccent.DEFAULT,
    content: @Composable () -> Unit,
) {
    val colorScheme = remember(darkTheme, accent) { mahamColorScheme(darkTheme, accent) }
    val isUrdu = LocalConfiguration.current.locales[0].language == URDU
    val typography = remember(isUrdu) { mahamTypography(naturalLineHeight = isUrdu) }
    CompositionLocalProvider(LocalStatusColors provides StatusColors()) {
        MaterialTheme(colorScheme = colorScheme, typography = typography, shapes = MahamShapes, content = content)
    }
}

object MahamTheme {
    val status: StatusColors
        @Composable
        @ReadOnlyComposable
        get() = LocalStatusColors.current
}
