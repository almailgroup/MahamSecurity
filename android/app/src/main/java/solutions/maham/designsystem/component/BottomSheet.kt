package solutions.maham.designsystem.component

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.SheetValue
import androidx.compose.material3.rememberBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import solutions.maham.designsystem.theme.Spacing

/**
 * A sheet that slides up over the screen, for pickers, filters and short forms. Show it while a
 * flag in the screen's state is set, and clear the flag in [onDismiss].
 *
 * The sheet opens at its full height and its content scrolls, so that it works at large text
 * sizes and above the keyboard. The content gets no horizontal padding: rows reach the edges,
 * anything else adds [Spacing.normal] itself.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MahamBottomSheet(
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
    title: String? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        modifier = modifier,
        // No half-open position: the sheet is either closed or as tall as its content.
        sheetState = rememberBottomSheetState(
            initialValue = SheetValue.Hidden,
            enabledValues = setOf(SheetValue.Hidden, SheetValue.Expanded),
        ),
        shape = RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp),
        containerColor = MaterialTheme.colorScheme.surfaceContainerLow,
        contentColor = MaterialTheme.colorScheme.onSurface,
    ) {
        Column(modifier = Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(bottom = Spacing.normal)) {
            if (title != null) {
                Text(
                    text = title,
                    modifier = Modifier
                        .padding(horizontal = Spacing.normal)
                        .padding(bottom = Spacing.small)
                        .semantics { heading() },
                    style = MaterialTheme.typography.titleLarge,
                )
            }
            content()
        }
    }
}
