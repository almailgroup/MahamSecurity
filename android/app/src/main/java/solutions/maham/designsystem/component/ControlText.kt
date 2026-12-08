package solutions.maham.designsystem.component

import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.foundation.text.modifiers.TextAutoSizeLayoutScope
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.graphics.takeOrElse
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.Hyphens
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.isSpecified
import java.util.Locale
import kotlin.math.max
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.designsystem.theme.cappedFor

/*
 * The words of buttons, chips, top-bar actions and menu entries. The owner's rule: a label stays
 * on one line when it fits; otherwise it wraps between words, to at most two lines; a word that
 * still does not fit shrinks a little instead of breaking. A word is never split and a label is
 * never cut with an ellipsis. Labels start with a capital letter, and an icon next to a label is
 * a little smaller than the words and sits on their first line.
 */

/** The share of the label's size that an icon next to it takes. */
private const val ICON_TO_LABEL = 0.85f

/** How far a label shrinks, at most, so that no word is split. */
internal const val LABEL_MIN_SCALE = 0.8f

/** The steps a label shrinks by, from its full size down to [LABEL_MIN_SCALE]. */
private val LabelScales = listOf(1f, 0.95f, 0.9f, 0.85f, LABEL_MIN_SCALE)

/** The most lines a label wraps to before it shrinks. */
internal const val LABEL_MAX_LINES = 2

/**
 * Smaller steps, below [LABEL_MIN_SCALE], for the one case the rule cannot otherwise meet: a
 * single word wider than the whole of the space even at 80%. Shrinking further is better than
 * splitting it.
 */
private val LastResortScales = listOf(0.75f, 0.7f, 0.65f, 0.6f, 0.55f, 0.5f)

/**
 * [text] with its first letter in upper case, by the rules of [locale]: "read more" becomes
 * "Read more". Scripts without letter case, such as Arabic and Urdu, stay as they are. The
 * translations are not touched; the controls apply this when they draw a label.
 */
fun sentenceCase(text: String, locale: Locale): String =
    text.replaceFirstChar { if (it.isLowerCase()) it.titlecase(locale) else it.toString() }

/** [sentenceCase] in the language the app is shown in. */
@Composable
@ReadOnlyComposable
fun controlLabel(text: String): String = sentenceCase(text, currentLocale)

/**
 * The size of an icon next to a label in [style]: about 85% of the words, so that it grows
 * with the text size no faster than the label and stops where the label stops.
 */
@Composable
@ReadOnlyComposable
fun controlIconSize(style: TextStyle): Dp = with(LocalDensity.current) { style.fontSize.toDp() } * ICON_TO_LABEL

/**
 * Whether a line of this layout ends inside a word, as Compose does when a word is wider than
 * the line. Only a space or a line break counts as the end of a word.
 */
fun TextLayoutResult.breaksInsideAWord(): Boolean {
    val text = layoutInput.text.text
    for (line in 0 until lineCount - 1) {
        val end = getLineEnd(line)
        if (end <= 0 || end >= text.length) continue
        if (!text[end - 1].isWhitespace() && !text[end].isWhitespace()) return true
    }
    return false
}

/**
 * Picks the font size of a control's label: the full [size] when the words fit on at most
 * [LABEL_MAX_LINES] lines without a word being split, else the largest of a few smaller steps
 * down to [LABEL_MIN_SCALE] that does. At that size a label may take a third line rather than
 * split a word.
 */
internal data class WordSafeAutoSize(val size: TextUnit) : TextAutoSize {
    override fun TextAutoSizeLayoutScope.getFontSize(constraints: Constraints, text: AnnotatedString): TextUnit {
        for (scale in LabelScales) {
            val candidate = size * scale
            val layout = performLayout(constraints, text, candidate)
            if (layout.lineCount <= LABEL_MAX_LINES && !layout.breaksInsideAWord()) return candidate
        }
        val smallest = size * LABEL_MIN_SCALE
        if (!performLayout(constraints, text, smallest).breaksInsideAWord()) return smallest
        for (scale in LastResortScales) {
            val candidate = size * scale
            if (!performLayout(constraints, text, candidate).breaksInsideAWord()) return candidate
        }
        return size * LastResortScales.last()
    }
}

/** The style of a control's label: breaks only between words, and never adds a hyphen. */
private fun TextStyle.forLabel(): TextStyle = merge(
    TextStyle(
        lineBreak = LineBreak(LineBreak.Strategy.Balanced, LineBreak.Strictness.Normal, LineBreak.WordBreak.Default),
        hyphens = Hyphens.None,
    ),
)

/**
 * The words of a control in [style], which should be one of [MahamTheme.controlType]: starting
 * with a capital letter, on one line when they fit, otherwise wrapped between words and, if a
 * word still does not fit, a little smaller. Never split inside a word, never cut.
 *
 * @param singleLine keeps the words on one line, for a place that shows the label only when
 *   it fits whole, such as a top-bar action.
 */
@Composable
fun ControlLabel(
    text: String,
    style: TextStyle,
    modifier: Modifier = Modifier,
    color: Color = Color.Unspecified,
    textAlign: TextAlign = TextAlign.Center,
    singleLine: Boolean = false,
    onTextLayout: ((TextLayoutResult) -> Unit)? = null,
) {
    val labelStyle = style.forLabel()
    val autoSize = remember(labelStyle.fontSize) {
        if (labelStyle.fontSize.isSpecified && !singleLine) WordSafeAutoSize(labelStyle.fontSize) else null
    }
    Text(
        text = controlLabel(text),
        modifier = modifier,
        color = color,
        autoSize = autoSize,
        textAlign = textAlign,
        overflow = TextOverflow.Clip,
        softWrap = !singleLine,
        maxLines = if (singleLine) 1 else Int.MAX_VALUE,
        onTextLayout = onTextLayout,
        style = labelStyle,
    )
}

/**
 * An icon and the words of a control side by side, [Spacing.small] apart: the icon about 85%
 * of the label's size and centred on the label's first line, so it stays beside the first words
 * when the label wraps. The label wraps and shrinks as [ControlLabel] does.
 */
@Composable
fun IconAndLabel(
    text: String,
    style: TextStyle,
    icon: Painter?,
    modifier: Modifier = Modifier,
    color: Color = Color.Unspecified,
    iconTint: Color = color.takeOrElse { LocalContentColor.current },
    textAlign: TextAlign = TextAlign.Center,
) {
    val holder = remember { FirstLineHolder() }
    val iconSize = controlIconSize(style)
    Layout(
        content = {
            if (icon != null) Icon(icon, contentDescription = null, tint = iconTint, modifier = Modifier.size(iconSize))
            ControlLabel(text = text, style = style, color = color, textAlign = textAlign, onTextLayout = { holder.layout = it })
        },
        modifier = modifier,
        measurePolicy = remember(holder, icon != null) { IconAndLabelPolicy(holder, hasIcon = icon != null) },
    )
}

/** The last layout of a label, read while the label is measured, to place its icon. */
private class FirstLineHolder {
    var layout: TextLayoutResult? = null
}

private class IconAndLabelPolicy(private val holder: FirstLineHolder, private val hasIcon: Boolean) : MeasurePolicy {

    override fun MeasureScope.measure(measurables: List<Measurable>, constraints: Constraints): MeasureResult {
        val loose = constraints.copy(minWidth = 0, minHeight = 0)
        if (!hasIcon) {
            val label = measurables[0].measure(loose)
            val width = max(constraints.minWidth, label.width)
            val height = max(constraints.minHeight, label.height)
            return layout(width, height) { label.placeRelative((width - label.width) / 2, (height - label.height) / 2) }
        }
        val icon = measurables[0].measure(loose)
        val gap = Spacing.small.roundToPx()
        val labelMax = if (constraints.hasBoundedWidth) (constraints.maxWidth - icon.width - gap).coerceAtLeast(0) else Constraints.Infinity
        val label = measurables[1].measure(loose.copy(maxWidth = labelMax))
        val contentWidth = icon.width + gap + label.width
        val contentHeight = max(icon.height, label.height)
        val width = max(constraints.minWidth, contentWidth)
        val height = max(constraints.minHeight, contentHeight)
        // The middle of the first line, where the icon goes; the middle of the label without a layout yet.
        val firstLine = holder.layout?.takeIf { it.lineCount > 0 }
        val lineMiddle = firstLine?.let { ((it.getLineTop(0) + it.getLineBottom(0)) / 2f).toInt() } ?: (label.height / 2)
        val labelTop = (height - contentHeight) / 2 + max(0, icon.height / 2 - lineMiddle)
        val iconTop = labelTop + lineMiddle - icon.height / 2
        return layout(width, height) {
            val start = (width - contentWidth) / 2
            icon.placeRelative(start, iconTop)
            label.placeRelative(start + icon.width + gap, labelTop)
        }
    }

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(measurables: List<IntrinsicMeasurable>, height: Int): Int =
        measurables.sumOf { it.maxIntrinsicWidth(height) } + gaps(measurables.size)

    override fun IntrinsicMeasureScope.minIntrinsicWidth(measurables: List<IntrinsicMeasurable>, height: Int): Int =
        measurables.sumOf { it.minIntrinsicWidth(height) } + gaps(measurables.size)

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(measurables: List<IntrinsicMeasurable>, width: Int): Int =
        heightFor(measurables, width) { measurable, w -> measurable.maxIntrinsicHeight(w) }

    override fun IntrinsicMeasureScope.minIntrinsicHeight(measurables: List<IntrinsicMeasurable>, width: Int): Int =
        heightFor(measurables, width) { measurable, w -> measurable.minIntrinsicHeight(w) }

    private fun IntrinsicMeasureScope.gaps(count: Int): Int = if (count > 1) Spacing.small.roundToPx() else 0

    private fun IntrinsicMeasureScope.heightFor(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
        height: (IntrinsicMeasurable, Int) -> Int,
    ): Int {
        if (measurables.size == 1) return height(measurables[0], width)
        val iconWidth = measurables[0].maxIntrinsicWidth(Constraints.Infinity)
        val labelWidth = if (width == Constraints.Infinity) width else (width - iconWidth - gaps(2)).coerceAtLeast(0)
        return max(height(measurables[0], iconWidth), height(measurables[1], labelWidth))
    }
}

/**
 * The words of a tab of a tab row, in the tab's own style: never cut or split, with the growth
 * cap of the other controls.
 */
@Composable
fun TabLabel(
    text: String,
    modifier: Modifier = Modifier,
    color: Color = Color.Unspecified,
    style: TextStyle = LocalTextStyle.current,
) {
    ControlLabel(
        text = text,
        style = style.cappedFor(LocalDensity.current),
        modifier = modifier,
        color = color,
    )
}
