package solutions.maham.designsystem.theme

import androidx.compose.material3.Typography
import androidx.compose.runtime.Immutable
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.unit.TextUnit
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
 * [MahamTheme.controlType].
 *
 * @property button the label of every button, chip and labelled action: 18sp semibold, the
 *   smallest the owner allows on anything a guard taps.
 * @property keyAction the label of a key guard action such as check-in or SOS: 20sp semibold.
 */
@Immutable
data class ControlType(val button: TextStyle, val keyAction: TextStyle)

internal fun mahamControlType(naturalLineHeight: Boolean) = ControlType(
    button = scaleStyle(18, FontWeight.SemiBold, 0.0, 1.2f, naturalLineHeight),
    keyAction = scaleStyle(20, FontWeight.SemiBold, 0.0, 1.2f, naturalLineHeight),
)

private fun scaleStyle(size: Int, weight: FontWeight, tracking: Double, lineHeight: Float, naturalLineHeight: Boolean) = TextStyle(
    fontSize = size.sp,
    fontWeight = weight,
    letterSpacing = tracking.sp,
    lineHeight = if (naturalLineHeight) TextUnit.Unspecified else lineHeight.em,
    lineHeightStyle = LineHeightStyle(LineHeightStyle.Alignment.Center, LineHeightStyle.Trim.None),
)
