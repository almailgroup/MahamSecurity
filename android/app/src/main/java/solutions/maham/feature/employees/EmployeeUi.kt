package solutions.maham.feature.employees

import androidx.annotation.DrawableRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import solutions.maham.R
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.theme.Spacing

/** "Active" or "Inactive". */
@Composable
internal fun ActiveStatusChip(active: Boolean, modifier: Modifier = Modifier) {
    StatusChip(
        label = stringResource(if (active) R.string.active else R.string.inactive),
        tone = if (active) StatusTone.SUCCESS else StatusTone.DANGER,
        modifier = modifier,
    )
}

/** A line of a card: an icon and its text. */
@Composable
internal fun IconLine(@DrawableRes icon: Int, text: String, modifier: Modifier = Modifier, maxLines: Int = Int.MAX_VALUE) {
    Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.Top) {
        Icon(
            painter = painterResource(icon),
            contentDescription = null,
            modifier = Modifier.padding(top = 2.dp).size(16.dp),
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Text(text, style = MaterialTheme.typography.bodyMedium, maxLines = maxLines, modifier = Modifier.weight(1f))
    }
}

/** A field the form shows but does not let the user change, drawn like a picker that is off. */
@Composable
internal fun LockedField(label: String, value: String?, modifier: Modifier = Modifier) {
    val colors = MaterialTheme.colorScheme
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(MaterialTheme.shapes.small)
            .border(BorderStroke(1.dp, colors.outlineVariant), MaterialTheme.shapes.small)
            .background(colors.surfaceContainerHighest.copy(alpha = 0.4f))
            .heightIn(min = 56.dp)
            .padding(horizontal = Spacing.medium, vertical = Spacing.small)
            .semantics(mergeDescendants = true) { disabled() },
        verticalArrangement = Arrangement.Center,
    ) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = colors.onSurfaceVariant)
        Text(value ?: "-", style = MaterialTheme.typography.bodyLarge, color = colors.onSurfaceVariant)
    }
}

/**
 * The status filter of a list (Flutter `commonFilterStatusDialog`): all, active or inactive,
 * applied or cleared with the sheet's buttons.
 *
 * @param subtitle the list the filter is for.
 */
@Composable
internal fun ActiveStatusFilterSheet(
    subtitle: String,
    draft: ActiveStatusFilter,
    canClear: Boolean,
    onChoose: (ActiveStatusFilter) -> Unit,
    onDismiss: () -> Unit,
    onClear: () -> Unit,
    onApply: () -> Unit,
) {
    MahamBottomSheet(onDismiss = onDismiss) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal)) {
            FilterHeading(subtitle = subtitle)
        }
        Column(modifier = Modifier.selectableGroup().padding(vertical = Spacing.small)) {
            ActiveStatusFilter.entries.forEach { option ->
                ChoiceRow(label = stringResource(option.labelRes), selected = option == draft, onClick = { onChoose(option) })
            }
        }
        Column(modifier = Modifier.padding(horizontal = Spacing.normal)) {
            FilterButtons(canClear = canClear, onClear = onClear, onApply = onApply)
        }
    }
}
