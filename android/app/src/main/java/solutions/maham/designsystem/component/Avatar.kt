package solutions.maham.designsystem.component

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import coil3.compose.AsyncImage
import java.text.BreakIterator
import solutions.maham.R
import solutions.maham.designsystem.theme.Sizes

// Keeps two Arabic or Urdu initials from joining into one shape. Invisible between other letters.
private val ZERO_WIDTH_NON_JOINER = Char(0x200C)

/**
 * The initials of a name: the first letter of the first word and of the last word, in upper
 * case where the script has one. One word gives one letter; no letters give an empty text.
 */
internal fun initialsOf(name: String?): String {
    val words = name.orEmpty().split(Regex("\\s+")).filter { word -> word.any(Char::isLetterOrDigit) }
    if (words.isEmpty()) return ""
    val letters = listOf(words.first(), words.last()).take(words.size.coerceAtMost(2)).map(::firstLetter)
    return letters.joinToString(ZERO_WIDTH_NON_JOINER.toString()).uppercase()
}

/** The first letter as a reader sees it, with the marks that belong to it. */
private fun firstLetter(word: String): String {
    val start = word.indexOfFirst(Char::isLetterOrDigit)
    val boundaries = BreakIterator.getCharacterInstance().apply { setText(word) }
    val end = boundaries.following(start)
    return word.substring(start, if (end == BreakIterator.DONE) word.length else end)
}

/**
 * A round picture of a person or a company. The initials are drawn first and stay when there
 * is no picture, while it loads and when it cannot be loaded.
 *
 * @param name read out as the description of the avatar; pass null when the name stands next
 *   to it anyway.
 */
@Composable
fun Avatar(
    name: String?,
    imageUrl: String?,
    modifier: Modifier = Modifier,
    size: Dp = Sizes.avatar,
) {
    val colors = MaterialTheme.colorScheme
    val initials = remember(name) { initialsOf(name) }
    Box(
        modifier = modifier
            .size(size)
            .clip(CircleShape)
            .background(colors.secondaryContainer)
            .clearAndSetSemantics { if (!name.isNullOrBlank()) contentDescription = name },
        contentAlignment = Alignment.Center,
    ) {
        if (initials.isEmpty()) {
            Icon(
                painter = painterResource(R.drawable.ic_profile),
                contentDescription = null,
                modifier = Modifier.size(size * 0.5f),
                tint = colors.onSecondaryContainer,
            )
        } else {
            // Sized from the circle, not from the font scale, so that large text cannot
            // push the letters out of it.
            val fontSize = with(LocalDensity.current) { (size * 0.38f).toSp() }
            Text(
                text = initials,
                color = colors.onSecondaryContainer,
                fontSize = fontSize,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
            )
        }
        if (!imageUrl.isNullOrBlank()) {
            AsyncImage(
                model = imageUrl,
                contentDescription = null,
                modifier = Modifier.matchParentSize(),
                contentScale = ContentScale.Crop,
            )
        }
    }
}
