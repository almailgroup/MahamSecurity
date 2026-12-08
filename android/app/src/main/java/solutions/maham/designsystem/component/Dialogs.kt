package solutions.maham.designsystem.component

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.sizeIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import solutions.maham.R
import solutions.maham.designsystem.message.MessageLayer
import solutions.maham.designsystem.theme.Spacing

/**
 * The frame of every dialog: a title, [content] that scrolls when it is long, and [buttons]
 * stacked at the foot, each the full width and the same size (see [StackedButtons]). Put the
 * main action first and the safe choice last, nearest the thumb.
 *
 * @param onDismissRequest called on back and on a tap outside, unless [properties] turn them off.
 */
@Composable
fun MahamDialog(
    title: String,
    onDismissRequest: () -> Unit,
    buttons: @Composable () -> Unit,
    modifier: Modifier = Modifier,
    properties: DialogProperties = DialogProperties(),
    content: (@Composable ColumnScope.() -> Unit)? = null,
) {
    Dialog(onDismissRequest = onDismissRequest, properties = properties) {
        // Messages raised while the dialog is open are drawn over it, not under its scrim.
        MessageLayer()
        // A dialog opened from a card's actions does not take their compact size. Its fields are
        // in a window of their own, so its button scrolls to its own fields.
        val errorFields = remember { FormErrorFields() }
        CompositionLocalProvider(LocalButtonSize provides ButtonSize.REGULAR, LocalFormErrorFields provides errorFields) {
            DialogSurface(title, buttons, modifier, content)
        }
    }
}

@Composable
private fun DialogSurface(
    title: String,
    buttons: @Composable () -> Unit,
    modifier: Modifier,
    content: (@Composable ColumnScope.() -> Unit)?,
) {
    Surface(
        modifier = modifier.sizeIn(minWidth = DialogMinWidth, maxWidth = DialogMaxWidth),
        shape = MaterialTheme.shapes.large,
        color = MaterialTheme.colorScheme.surfaceContainerLow,
        contentColor = MaterialTheme.colorScheme.onSurface,
    ) {
        Column(modifier = Modifier.padding(Spacing.xLarge)) {
            // The buttons stay in view; a long text or a large font scrolls above them.
            Column(modifier = Modifier.weight(1f, fill = false).verticalScroll(rememberScrollState())) {
                Text(
                    text = title,
                    modifier = Modifier.semantics { heading() },
                    style = MaterialTheme.typography.headlineSmall,
                )
                if (content != null) {
                    Spacer(Modifier.height(Spacing.normal))
                    content()
                }
            }
            Spacer(Modifier.height(Spacing.xLarge))
            StackedButtons(modifier = Modifier.fillMaxWidth(), content = buttons)
        }
    }
}

private val DialogMinWidth = 280.dp
private val DialogMaxWidth = 560.dp

/** The message of a dialog, in the colour and style of every dialog's text. */
@Composable
fun DialogMessage(text: String, modifier: Modifier = Modifier) {
    Text(
        text = text,
        modifier = modifier,
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
    )
}

/**
 * Asks the user to confirm an action. Show it while a flag in the screen's state is set, and
 * clear the flag in [onDismiss].
 *
 * The confirming button is filled and comes first; the dismissing one is outlined and comes
 * last, nearest the thumb, so the safe choice is the easiest to reach.
 *
 * @param destructive draws the confirming button in the destructive red.
 * @param confirmLoading keeps the dialog open with a spinner while the action runs; the dialog
 *   cannot be dismissed meanwhile.
 * @param dismissible false for a dialog that must be answered with one of its buttons.
 */
@Composable
fun ConfirmationDialog(
    title: String,
    confirmLabel: String,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
    message: String? = null,
    dismissLabel: String = stringResource(R.string.cancel),
    destructive: Boolean = false,
    confirmLoading: Boolean = false,
    dismissible: Boolean = true,
) {
    val canLeave = dismissible && !confirmLoading
    MahamDialog(
        title = title,
        onDismissRequest = { if (canLeave) onDismiss() },
        modifier = modifier,
        properties = DialogProperties(dismissOnBackPress = canLeave, dismissOnClickOutside = canLeave),
        buttons = {
            PrimaryButton(text = confirmLabel, onClick = onConfirm, loading = confirmLoading, destructive = destructive)
            SecondaryButton(text = dismissLabel, onClick = onDismiss, enabled = !confirmLoading)
        },
        content = message?.let { { DialogMessage(it) } },
    )
}

/**
 * Tells the user that something has happened and waits for the one button, such as "Continue"
 * after a step of a flow has succeeded.
 *
 * @param onDismiss called when the user leaves the dialog without the button (back, a tap
 *   outside); null for a dialog that can only be answered with its button.
 */
@Composable
fun NoticeDialog(
    title: String,
    confirmLabel: String,
    onConfirm: () -> Unit,
    modifier: Modifier = Modifier,
    message: String? = null,
    onDismiss: (() -> Unit)? = null,
) {
    MahamDialog(
        title = title,
        onDismissRequest = { onDismiss?.invoke() },
        modifier = modifier,
        properties = DialogProperties(dismissOnBackPress = onDismiss != null, dismissOnClickOutside = onDismiss != null),
        buttons = { PrimaryButton(text = confirmLabel, onClick = onConfirm) },
        content = message?.let { { DialogMessage(it) } },
    )
}
