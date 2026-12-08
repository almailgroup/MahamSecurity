package solutions.maham.designsystem.component

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import solutions.maham.R
import solutions.maham.designsystem.theme.Spacing

/**
 * The last reasons this person typed to reject a request, as one-tap choices above the reason
 * field: a tap puts the reason in [field], where it can still be changed. The one that matches
 * the field shows as chosen. Nothing shows while there are none.
 */
@Composable
fun RecentReasonChips(reasons: List<String>, field: TextFieldState, modifier: Modifier = Modifier, enabled: Boolean = true) {
    if (reasons.isEmpty()) return
    val typed = field.text.toString().trim()
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
        Text(
            text = stringResource(R.string.recent_reasons),
            style = MaterialTheme.typography.labelLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        ChoiceChips(modifier = Modifier.selectableGroup()) {
            reasons.forEach { reason ->
                ChoiceChip(
                    label = reason,
                    selected = reason == typed,
                    onClick = { field.setTextAndPlaceCursorAtEnd(reason) },
                    enabled = enabled,
                    role = Role.RadioButton,
                )
            }
        }
    }
}
