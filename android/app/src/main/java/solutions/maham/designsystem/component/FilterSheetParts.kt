package solutions.maham.designsystem.component

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import solutions.maham.R
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/*
 * The parts every filter sheet of a list is made of: its heading, the "from" and "to" days and
 * the buttons at its foot.
 */

/** The heading of a filter sheet: "Filter" and what it filters. */
@Composable
fun FilterHeading(subtitle: String) {
    Column {
        Text(
            text = stringResource(R.string.filter),
            modifier = Modifier.semantics { heading() },
            style = MaterialTheme.typography.titleLarge,
        )
        Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

/** The "from" and "to" fields of a filter. */
@Composable
fun FilterDateRow(
    from: String?,
    to: String?,
    onPickFrom: () -> Unit,
    onPickTo: () -> Unit,
    onClearFrom: () -> Unit,
    onClearTo: () -> Unit,
) {
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        PickerField(
            label = stringResource(R.string.from_date),
            value = from,
            onClick = onPickFrom,
            onClear = onClearFrom,
            modifier = Modifier.weight(1f),
            iconRes = R.drawable.ic_calendar,
        )
        PickerField(
            label = stringResource(R.string.to_date),
            value = to,
            onClick = onPickTo,
            onClear = onClearTo,
            modifier = Modifier.weight(1f),
            iconRes = R.drawable.ic_calendar,
        )
    }
}

/** "Apply" and, while a filter is applied, "Clear Filters" below it, stacked across the width. */
@Composable
fun FilterButtons(canClear: Boolean, onClear: () -> Unit, onApply: () -> Unit) {
    StackedButtons(modifier = Modifier.fillMaxWidth()) {
        PrimaryButton(
            text = stringResource(R.string.apply),
            onClick = onApply,
            leadingIcon = painterResource(R.drawable.ic_tick),
        )
        if (canClear) {
            SecondaryButton(
                text = stringResource(R.string.clear_filters),
                onClick = onClear,
                leadingIcon = painterResource(R.drawable.ic_close_circle),
            )
        }
    }
}

/**
 * The filter a list is narrowed to, said above the list: its words next to the filter symbol,
 * and a "Clear" button that removes it. A list opened from a count ("Leave 3") opens on that
 * count's filter, and this shows why it holds only part.
 */
@Composable
fun AppliedFilterBar(label: String, onClear: () -> Unit, modifier: Modifier = Modifier) {
    ButtonRow(modifier = modifier.fillMaxWidth(), arrangement = ButtonRowArrangement.APART) {
        Row(
            modifier = Modifier.heightIn(min = Sizes.compactButtonHeight),
            horizontalArrangement = Arrangement.spacedBy(Spacing.small),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(
                painter = painterResource(R.drawable.ic_filter),
                contentDescription = stringResource(R.string.filter),
                modifier = Modifier.size(IconSizes.listLeading),
                tint = MaterialTheme.colorScheme.primary,
            )
            Text(text = label, style = MaterialTheme.typography.titleMedium)
        }
        SecondaryButton(
            text = stringResource(R.string.clear),
            onClick = onClear,
            leadingIcon = painterResource(R.drawable.ic_close_circle),
        )
    }
}
