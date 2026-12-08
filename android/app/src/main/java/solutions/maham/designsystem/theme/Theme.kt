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
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalViewConfiguration
import androidx.compose.ui.platform.ViewConfiguration
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.DpSize

private val LocalStatusColors = staticCompositionLocalOf { StatusColors() }
private val LocalDestructiveColors = staticCompositionLocalOf { destructiveColors(dark = false) }
private val LocalControlType = staticCompositionLocalOf { mahamControlType(naturalLineHeight = false, Density(1f)) }

private const val URDU = "ur"

/**
 * The MAHAM look. Wrap every screen and every preview in it.
 *
 * Colours, type and shapes are read through [MaterialTheme]; the state colours through
 * [MahamTheme.status]; spacing through [Spacing]. Dynamic colour is never used.
 *
 * Every tappable thing gets at least [Sizes.minTouchTarget] in both directions, for the owner's
 * clear-controls rule. Two settings are needed for that: Material's minimum interactive size
 * gives a button, a checkbox, a radio button or a switch that much room in the layout, and the
 * minimum touch target of the view configuration makes the whole of that room answer a tap.
 * Stand-alone icon buttons and top-bar actions take [Sizes.touchTarget] themselves.
 *
 * The control labels of [MahamTheme.controlType] are worked out here for the phone's text size,
 * with their growth cap applied.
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
    val density = LocalDensity.current
    val controlType = remember(isUrdu, density) { mahamControlType(naturalLineHeight = isUrdu, density = density) }
    val viewConfiguration = LocalViewConfiguration.current
    val largeTargets = remember(viewConfiguration) { LargeTouchTargets(viewConfiguration) }
    CompositionLocalProvider(
        LocalStatusColors provides StatusColors(),
        LocalDestructiveColors provides destructiveColors(darkTheme),
        LocalControlType provides controlType,
        LocalMinimumInteractiveComponentSize provides Sizes.minTouchTarget,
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

    /** The label styles of buttons, chips and labelled actions, capped for large text sizes. */
    val controlType: ControlType
        @Composable
        @ReadOnlyComposable
        get() = LocalControlType.current
}

/** The platform's view configuration with the app's minimum touch target. */
private class LargeTouchTargets(private val base: ViewConfiguration) : ViewConfiguration by base {
    override val minimumTouchTargetSize: DpSize
        get() = DpSize(Sizes.minTouchTarget, Sizes.minTouchTarget)
}
