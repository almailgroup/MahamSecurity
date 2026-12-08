package solutions.maham.designsystem.theme

import androidx.compose.material3.Typography
import androidx.compose.runtime.Immutable
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp

/**
 * The Flutter type scale on the system font. Sizes are in sp, so the device's font size
 * setting applies; the Flutter app ignores it.
 *
 * @param naturalLineHeight leaves the line height to the font. Urdu is drawn in a Nastaliq
 *   face whose lines are far taller than the scale's 1.2 and 1.5, and would overlap.
 */
internal fun mahamTypography(naturalLineHeight: Boolean): Typography {
    fun style(size: Int, weight: FontWeight, tracking: Double, lineHeight: Float) =
        scaleStyle(size, weight, tracking, lineHeight, naturalLineHeight)
    return Typography(
        displayLarge = style(40, FontWeight.Bold, -0.25, 1.2f),
        displayMedium = style(36, FontWeight.Bold, 0.0, 1.2f),
        displaySmall = style(32, FontWeight.Bold, 0.0, 1.2f),
        headlineLarge = style(28, FontWeight.Bold, 0.0, 1.2f),
        headlineMedium = style(24, FontWeight.Bold, 0.0, 1.2f),
        headlineSmall = style(20, FontWeight.SemiBold, 0.0, 1.2f),
        titleLarge = style(18, FontWeight.SemiBold, 0.0, 1.2f),
        titleMedium = style(16, FontWeight.SemiBold, 0.15, 1.2f),
        titleSmall = style(14, FontWeight.Medium, 0.1, 1.2f),
        labelLarge = style(14, FontWeight.SemiBold, 0.1, 1.2f),
        labelMedium = style(12, FontWeight.Medium, 0.5, 1.2f),
        labelSmall = style(11, FontWeight.Medium, 0.5, 1.2f),
        bodyLarge = style(16, FontWeight.Medium, 0.5, 1.5f),
        bodyMedium = style(14, FontWeight.Normal, 0.25, 1.5f),
        bodySmall = style(12, FontWeight.Normal, 0.4, 1.5f),
    )
}

/**
 * The labels of controls, which Material's [Typography] has no slot for. Read them through
 * [MahamTheme.controlType]. They grow with the phone's text size up to
 * [CONTROL_TEXT_MAX_GROWTH] times their size, then stop, so a large text setting cannot blow
 * buttons, chips and toolbars up. Body text and row titles have no such cap.
 *
 * @property button the label of a main or key button, a top-bar action and a menu entry:
 *   18sp semibold.
 * @property compact the label of a compact button, a chip and a segmented choice: 17sp
 *   semibold.
 */
@Immutable
data class ControlType(val button: TextStyle, val compact: TextStyle)

/** How far the label of a control grows with the phone's text size, as a share of its size. */
const val CONTROL_TEXT_MAX_GROWTH = 1.5f

internal fun mahamControlType(naturalLineHeight: Boolean, density: Density) = ControlType(
    button = scaleStyle(18, FontWeight.SemiBold, 0.0, 1.2f, naturalLineHeight).cappedFor(density),
    compact = scaleStyle(17, FontWeight.SemiBold, 0.0, 1.2f, naturalLineHeight).cappedFor(density),
)

/**
 * The style with its font size held at [CONTROL_TEXT_MAX_GROWTH] times its default size. The
 * size is compared on the screen, through the density, so Android 14's non-linear font scaling,
 * which already damps large sizes, is taken into account before the cap applies.
 */
internal fun TextStyle.cappedFor(density: Density): TextStyle {
    if (!fontSize.isSp) return this
    val grown = with(density) { fontSize.toDp() }
    // At the default text size one sp is one dp.
    val limit = (fontSize.value * CONTROL_TEXT_MAX_GROWTH).dp
    if (grown <= limit) return this
    return copy(fontSize = with(density) { limit.toSp() })
}

private fun scaleStyle(size: Int, weight: FontWeight, tracking: Double, lineHeight: Float, naturalLineHeight: Boolean) = TextStyle(
    fontSize = size.sp,
    fontWeight = weight,
    letterSpacing = tracking.sp,
    lineHeight = if (naturalLineHeight) TextUnit.Unspecified else lineHeight.em,
    lineHeightStyle = LineHeightStyle(LineHeightStyle.Alignment.Center, LineHeightStyle.Trim.None),
)
