package solutions.maham.designsystem.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.LocalMinimumInteractiveComponentSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalViewConfiguration
import androidx.compose.ui.platform.ViewConfiguration
import androidx.compose.ui.unit.DpSize

private val LocalStatusColors = staticCompositionLocalOf { StatusColors() }
private val LocalDestructiveColors = staticCompositionLocalOf { destructiveColors(dark = false) }
private val LocalControlType = staticCompositionLocalOf { mahamControlType(naturalLineHeight = false) }

private const val URDU = "ur"

/**
 * The MAHAM look. Wrap every screen and every preview in it.
 *
 * Colours, type and shapes are read through [MaterialTheme]; the state colours through
 * [MahamTheme.status]; spacing through [Spacing]. Dynamic colour is never used.
 *
 * Every tappable thing gets at least [Sizes.touchTarget] in both directions, for the owner's
 * large-controls rule. Two settings are needed for that: Material's minimum interactive size
 * gives an icon button, a checkbox, a radio button or a switch that much room in the layout,
 * and the minimum touch target of the view configuration makes the whole of that room answer
 * a tap (Compose widens a small control's hit area only up to that size, 48dp by default).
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
    val controlType = remember(isUrdu) { mahamControlType(naturalLineHeight = isUrdu) }
    val viewConfiguration = LocalViewConfiguration.current
    val largeTargets = remember(viewConfiguration) { LargeTouchTargets(viewConfiguration) }
    CompositionLocalProvider(
        LocalStatusColors provides StatusColors(),
        LocalDestructiveColors provides destructiveColors(darkTheme),
        LocalControlType provides controlType,
        LocalMinimumInteractiveComponentSize provides Sizes.touchTarget,
        LocalViewConfiguration provides largeTargets,
    ) {
        MaterialTheme(colorScheme = colorScheme, typography = typography, shapes = MahamShapes, content = content)
    }
}

object MahamTheme {
    val status: StatusColors
        @Composable
        @ReadOnlyComposable
        get() = LocalStatusColors.current

    /** The colours of delete, reject and sign-out buttons. */
    val destructive: DestructiveColors
        @Composable
        @ReadOnlyComposable
        get() = LocalDestructiveColors.current

    /** The label styles of buttons, chips and labelled actions. */
    val controlType: ControlType
        @Composable
        @ReadOnlyComposable
        get() = LocalControlType.current
}

/** The platform's view configuration with the app's larger minimum touch target. */
private class LargeTouchTargets(private val base: ViewConfiguration) : ViewConfiguration by base {
    override val minimumTouchTargetSize: DpSize
        get() = DpSize(Sizes.touchTarget, Sizes.touchTarget)
}
