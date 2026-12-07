package solutions.maham.designsystem.component

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import solutions.maham.R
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
