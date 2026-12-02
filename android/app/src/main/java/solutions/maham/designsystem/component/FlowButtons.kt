package solutions.maham.designsystem.component

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import solutions.maham.designsystem.theme.Spacing

/** Buttons that share a row while they fit and wrap at large text sizes, as the action row under a card. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun FlowButtons(content: @Composable () -> Unit) {
    FlowRow(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(Spacing.small, Alignment.End),
        verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
    ) {
        content()
    }
}
