package solutions.maham.core.visitor

import java.util.Locale

/**
 * One line of text that on-device recognition found in a photo, with its box in the photo's
 * pixels: [top] grows downwards.
 */
data class TextLineBox(
    val text: String,
    val left: Float,
    val top: Float,
    val right: Float,
    val bottom: Float,
) {
    val width: Float
        get() = right - left

    val height: Float
        get() = bottom - top
}

/**
 * Guesses the number plate among the lines recognised in a vehicle photo, as the Flutter
 * `VehicleNumberScannerHelper` does. Many plates print the number in two stacked rows (`KA53`
 * over `J2497`); lines stacked in one column are joined into one candidate (`KA53J2497`).
 */
object PlateReader {

    private const val MIN_LENGTH = 4
    private const val MAX_LENGTH = 13

    // Plate characters are large; a faint watermark or a small country label is much smaller.
    private const val SIGNIFICANT_HEIGHT_SHARE = 0.5f

    // Lines overlap this much of the narrower one horizontally to count as one column.
    private const val COLUMN_OVERLAP = 0.3f

    // The gap between stacked rows is at most this many average line heights.
    private const val STACK_GAP = 1.5f

    private const val BOTH_LETTERS_AND_DIGITS_BONUS = 100

    /** The likeliest plate number, upper case letters and digits only; null without a plausible one. */
    fun bestCandidate(lines: List<TextLineBox>): String? {
        if (lines.isEmpty()) return null
        val tallest = lines.maxOf { it.height }
        val significant = lines.filter { it.height >= tallest * SIGNIFICANT_HEIGHT_SHARE }.sortedBy { it.top }

        var best: String? = null
        var bestScore = -1
        for (cluster in stackedColumns(significant)) {
            val cleaned = cluster.joinToString("") { line -> line.text.uppercase(Locale.ROOT).filter { it in 'A'..'Z' || it in '0'..'9' } }
            if (cleaned.length !in MIN_LENGTH..MAX_LENGTH) continue
            val hasLetter = cleaned.any { it in 'A'..'Z' }
            val hasDigit = cleaned.any { it in '0'..'9' }
            if (!hasLetter && !hasDigit) continue
            val score = (if (hasLetter && hasDigit) BOTH_LETTERS_AND_DIGITS_BONUS else 0) + cleaned.length
            if (score > bestScore) {
                bestScore = score
                best = cleaned
            }
        }
        return best
    }

    // Lines sorted top to bottom join the first column whose last line they sit right under.
    private fun stackedColumns(sorted: List<TextLineBox>): List<List<TextLineBox>> {
        val columns = mutableListOf<MutableList<TextLineBox>>()
        for (line in sorted) {
            val column = columns.firstOrNull { isStackedBelow(it.last(), line) }
            if (column != null) column += line else columns += mutableListOf(line)
        }
        return columns
    }

    private fun isStackedBelow(previous: TextLineBox, current: TextLineBox): Boolean {
        val overlap = minOf(previous.right, current.right) - maxOf(previous.left, current.left)
        val narrower = minOf(previous.width, current.width)
        val aligned = narrower > 0 && overlap / narrower >= COLUMN_OVERLAP
        val gap = current.top - previous.bottom
        val close = gap <= (previous.height + current.height) / 2 * STACK_GAP
        return aligned && close
    }
}
