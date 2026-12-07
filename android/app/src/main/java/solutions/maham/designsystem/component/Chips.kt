package solutions.maham.designsystem.component

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import solutions.maham.R
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/**
 * A choice that is on or off, such as one day of a week: at least [Sizes.chipMinHeight] tall,
 * filled with the accent and ticked while chosen, outlined otherwise, so the state does not
 * rest on colour alone. Lay several out in [ChoiceChips].
 *
 * @param role [Role.Checkbox] where any number may be chosen, [Role.RadioButton] where only one.
 * @param trailing something after the label, such as a count.
 */
@Composable
fun ChoiceChip(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    role: Role = Role.Checkbox,
    trailing: (@Composable () -> Unit)? = null,
) {
    val colors = MaterialTheme.colorScheme
    val shape = MaterialTheme.shapes.small
    val content = when {
        !enabled -> colors.onSurfaceVariant
        selected -> colors.onPrimary
        else -> colors.onSurface
    }
    val container = when {
        !enabled -> colors.onSurface.copy(alpha = 0.08f)
        selected -> colors.primary
        else -> colors.surfaceContainerLowest
    }
    Row(
        modifier = modifier
            .heightIn(min = Sizes.chipMinHeight)
            .clip(shape)
            .background(container)
            .border(BorderStroke(1.dp, if (selected && enabled) colors.primary else colors.onSurfaceVariant), shape)
            .selectable(selected = selected, enabled = enabled, role = role, onClick = onClick)
            .padding(horizontal = Spacing.normal, vertical = Spacing.small),
        horizontalArrangement = Arrangement.spacedBy(Spacing.small, Alignment.CenterHorizontally),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (selected) {
            Icon(painterResource(R.drawable.ic_tick), contentDescription = null, modifier = Modifier.size(20.dp), tint = content)
        }
        Text(label, style = MahamTheme.controlType.button, color = content, textAlign = TextAlign.Center)
        trailing?.invoke()
    }
}

/** [ChoiceChip]s that wrap onto more lines as needed, [Spacing.betweenButtons] apart. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ChoiceChips(modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    FlowRow(
        modifier = modifier,
        horizontalArrangement = Arrangement.spacedBy(Spacing.betweenButtons),
        verticalArrangement = Arrangement.spacedBy(Spacing.betweenButtons),
    ) {
        content()
    }
}

/**
 * A choice of one of a few options side by side, such as employees or site supervisors. Each
 * segment takes an equal share of the width and is at least [Sizes.chipMinHeight] tall; a long
 * label wraps instead of being cut, and every segment grows with the tallest.
 *
 * @param trailing something after an option's label, such as its count.
 */
@Composable
fun <T> SegmentedChoice(
    options: List<T>,
    selected: T,
    label: @Composable (T) -> String,
    onSelect: (T) -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    trailing: (@Composable (T) -> Unit)? = null,
) {
    val colors = MaterialTheme.colorScheme
    val shape = MaterialTheme.shapes.small
    Row(
        modifier = modifier
            .fillMaxWidth()
            .height(IntrinsicSize.Min)
            .clip(shape)
            .border(BorderStroke(1.dp, colors.onSurfaceVariant), shape)
            .background(colors.surfaceContainerLowest)
            .selectableGroup(),
    ) {
        options.forEachIndexed { index, option ->
            if (index > 0) {
                Box(Modifier.width(1.dp).fillMaxHeight().background(colors.onSurfaceVariant))
            }
            val isSelected = option == selected
            val content = when {
                !enabled -> colors.onSurfaceVariant
                isSelected -> colors.onPrimary
                else -> colors.onSurface
            }
            val container = when {
                !enabled && isSelected -> colors.onSurface.copy(alpha = 0.12f)
                isSelected -> colors.primary
                else -> colors.surfaceContainerLowest
            }
            Row(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .heightIn(min = Sizes.chipMinHeight)
                    .background(container)
                    .selectable(selected = isSelected, enabled = enabled, role = Role.RadioButton, onClick = { onSelect(option) })
                    .padding(horizontal = Spacing.medium, vertical = Spacing.small),
                horizontalArrangement = Arrangement.spacedBy(Spacing.small, Alignment.CenterHorizontally),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (isSelected) {
                    Icon(painterResource(R.drawable.ic_tick), contentDescription = null, modifier = Modifier.size(20.dp), tint = content)
                }
                Text(label(option), style = MahamTheme.controlType.button, color = content, textAlign = TextAlign.Center)
                trailing?.invoke(option)
            }
        }
    }
}
