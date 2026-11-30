package solutions.maham.designsystem.component

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.unit.dp
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Spacing

/** What a [StatusChip] says about its item. The feature maps its own states to one of these. */
enum class StatusTone { NEUTRAL, PENDING, IN_PROGRESS, SUCCESS, INFO, DANGER }

/**
 * A small label for the state of an item: "Pending", "Approved", "Rejected".
 *
 * The state colour is a dot and a faint background; the words stay in the normal text colour,
 * so the chip reads in light and dark and does not rely on colour alone.
 */
@Composable
fun StatusChip(label: String, tone: StatusTone, modifier: Modifier = Modifier) {
    val status = MahamTheme.status
    val color = when (tone) {
        StatusTone.NEUTRAL -> MaterialTheme.colorScheme.onSurfaceVariant
        StatusTone.PENDING -> status.pending
        StatusTone.IN_PROGRESS -> status.inProgress
        StatusTone.SUCCESS -> status.success
        StatusTone.INFO -> status.info
        StatusTone.DANGER -> status.danger
    }
    Row(
        modifier = modifier
            .clip(CircleShape)
            .background(color.copy(alpha = 0.16f))
            .padding(horizontal = Spacing.xMedium, vertical = Spacing.xSmall),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(modifier = Modifier.size(8.dp).background(color, CircleShape))
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurface)
    }
}
