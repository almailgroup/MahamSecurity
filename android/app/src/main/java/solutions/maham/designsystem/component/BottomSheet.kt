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
import androidx.compose.material3.SheetValue
import androidx.compose.material3.Text
import androidx.compose.material3.rememberBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import solutions.maham.designsystem.message.MessageLayer
import solutions.maham.designsystem.theme.Spacing

/**
 * A sheet that slides up over the screen, for pickers, filters and short forms. Show it while a
 * flag in the screen's state is set, and clear the flag in [onDismiss].
 *
 * The sheet opens at its full height and its content scrolls, so that it works at large text
 * sizes and above the keyboard. The content gets no horizontal padding: rows reach the edges,
 * anything else adds [Spacing.normal] itself. Buttons go at the foot in [SheetButtons].
 *
 * @param scrollsContent false for content that scrolls by itself, such as a lazy list; a lazy
 *   list inside a scrolling sheet cannot be measured.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MahamBottomSheet(
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
    title: String? = null,
    scrollsContent: Boolean = true,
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
        // Messages raised while the sheet is open are drawn over it, not under its scrim.
        MessageLayer()
        val scroll = if (scrollsContent) Modifier.verticalScroll(rememberScrollState()) else Modifier
        // A sheet opened from a card's compact actions still gets full-size buttons of its own.
        // Its fields are in a window of their own, so its button scrolls to its own fields.
        val errorFields = remember { FormErrorFields() }
        CompositionLocalProvider(LocalButtonSize provides ButtonSize.REGULAR, LocalFormErrorFields provides errorFields) {
            Column(modifier = Modifier.fillMaxWidth().then(scroll).padding(bottom = Spacing.normal)) {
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
}

/**
 * The buttons at the foot of a [MahamBottomSheet]: stacked, each the full width of the sheet's
 * gutter and the same size, [Spacing.betweenButtons] apart. Put the main action first and the
 * safe choice last, nearest the thumb.
 */
@Composable
fun SheetButtons(modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    StackedButtons(
        modifier = modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.normal),
        content = content,
    )
}
