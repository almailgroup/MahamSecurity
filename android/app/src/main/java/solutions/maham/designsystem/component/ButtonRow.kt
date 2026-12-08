package solutions.maham.designsystem.component

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.unit.Constraints
import kotlin.math.max
import solutions.maham.designsystem.theme.Spacing

/** Where the buttons of a [ButtonRow] go while they sit side by side. */
enum class ButtonRowArrangement {
    /** Together at the end edge, as the actions under a card. */
    END,

    /**
     * The first button at the start edge and the others at the end edge. Put a destructive
     * action first, so that it stays apart from the safe ones; or "Read more" first, next to the
     * text it opens. A button on its own goes to the end edge, as with [END].
     */
    APART,

    /** Every button an equal share of the width, such as two choices of the same weight. */
    FILL,
}

/**
 * The one row of buttons of the app: the actions under a card, the buttons beside content, two
 * choices next to each other. The buttons sit side by side, [Spacing.betweenButtons] apart,
 * only while every label fits on one line at its full size; as soon as one would wrap or
 * shrink, they stack, each as wide as the row, one under the other, [Spacing.betweenButtons]
 * apart, in the order given. Either way they are all as tall as the tallest.
 *
 * @param size the size of the buttons that are not given one: [ButtonSize.COMPACT] for the
 *   secondary actions of a card or a row.
 */
@Composable
fun ButtonRow(
    modifier: Modifier = Modifier,
    arrangement: ButtonRowArrangement = ButtonRowArrangement.END,
    size: ButtonSize = ButtonSize.COMPACT,
    content: @Composable () -> Unit,
) {
    Layout(
        content = { CompositionLocalProvider(LocalButtonSize provides size, content = content) },
        modifier = modifier,
    ) { measurables, constraints -> measureButtonRow(measurables, constraints, arrangement) }
}

/** Whether buttons that need [widths] at full size on one line fit side by side in [available]. */
internal fun fitsSideBySide(widths: List<Int>, available: Int, gap: Int, arrangement: ButtonRowArrangement): Boolean {
    if (widths.size <= 1 || available == Constraints.Infinity) return true
    val gaps = gap * (widths.size - 1)
    return if (arrangement == ButtonRowArrangement.FILL) {
        val share = (available - gaps) / widths.size
        widths.all { it <= share }
    } else {
        widths.sum() + gaps <= available
    }
}

private fun MeasureScope.measureButtonRow(
    measurables: List<Measurable>,
    constraints: Constraints,
    arrangement: ButtonRowArrangement,
): MeasureResult {
    if (measurables.isEmpty()) return layout(constraints.minWidth, constraints.minHeight) {}
    val gap = Spacing.betweenButtons.roundToPx()
    // The width each button needs with its label on one line at full size.
    val wanted = measurables.map { it.maxIntrinsicWidth(Constraints.Infinity) }
    val available = constraints.maxWidth
    if (fitsSideBySide(wanted, available, gap, arrangement)) {
        val widths = if (arrangement == ButtonRowArrangement.FILL && available != Constraints.Infinity) {
            val share = (available - gap * (measurables.size - 1)) / measurables.size
            List(measurables.size) { share }
        } else {
            wanted
        }
        val height = measurables.indices.maxOf { measurables[it].maxIntrinsicHeight(widths[it]) }
            .coerceAtLeast(constraints.minHeight)
        val placeables = measurables.mapIndexed { index, measurable ->
            measurable.measure(Constraints(minWidth = widths[index], maxWidth = widths[index], minHeight = height))
        }
        val total = placeables.sumOf { it.width } + gap * (placeables.size - 1)
        val rowWidth = if (available == Constraints.Infinity) total else max(available, constraints.minWidth)
        val rowHeight = placeables.maxOf { it.height }
        return layout(rowWidth, rowHeight) {
            var x = when {
                arrangement == ButtonRowArrangement.FILL -> 0
                arrangement == ButtonRowArrangement.APART && placeables.size > 1 -> 0
                else -> rowWidth - total
            }
            placeables.forEachIndexed { index, placeable ->
                if (arrangement == ButtonRowArrangement.APART && index == 1) {
                    x = rowWidth - placeables.drop(1).sumOf { it.width } - gap * (placeables.size - 2)
                }
                placeable.placeRelative(x, (rowHeight - placeable.height) / 2)
                x += placeable.width + gap
            }
        }
    }
    // Stacked: each button across the whole row, all as tall as the tallest.
    val height = measurables.maxOf { it.maxIntrinsicHeight(available) }
    val placeables = measurables.map { it.measure(Constraints(minWidth = available, maxWidth = available, minHeight = height)) }
    val total = placeables.sumOf { it.height } + gap * (placeables.size - 1)
    return layout(available, total.coerceIn(constraints.minHeight, constraints.maxHeight)) {
        var y = 0
        placeables.forEach { placeable ->
            placeable.placeRelative(0, y)
            y += placeable.height + gap
        }
    }
}
