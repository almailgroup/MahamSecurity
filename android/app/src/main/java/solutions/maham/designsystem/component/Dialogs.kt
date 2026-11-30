package solutions.maham.designsystem.component

import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.window.DialogProperties
import solutions.maham.R

/**
 * Asks the user to confirm an action. Show it while a flag in the screen's state is set, and
 * clear the flag in [onDismiss].
 *
 * @param destructive draws the confirming button in the error colour.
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
    AlertDialog(
        onDismissRequest = { if (canLeave) onDismiss() },
        confirmButton = {
            MahamTextButton(text = confirmLabel, onClick = onConfirm, loading = confirmLoading, destructive = destructive)
        },
        modifier = modifier,
        dismissButton = {
            MahamTextButton(text = dismissLabel, onClick = onDismiss, enabled = !confirmLoading)
        },
        title = { Text(title) },
        text = message?.let { { Text(it) } },
        shape = MaterialTheme.shapes.large,
        containerColor = MaterialTheme.colorScheme.surfaceContainerLow,
        titleContentColor = MaterialTheme.colorScheme.onSurface,
        textContentColor = MaterialTheme.colorScheme.onSurfaceVariant,
        properties = DialogProperties(dismissOnBackPress = canLeave, dismissOnClickOutside = canLeave),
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
    AlertDialog(
        onDismissRequest = { onDismiss?.invoke() },
        confirmButton = { MahamTextButton(text = confirmLabel, onClick = onConfirm) },
        modifier = modifier,
        title = { Text(title) },
        text = message?.let { { Text(it) } },
        shape = MaterialTheme.shapes.large,
        containerColor = MaterialTheme.colorScheme.surfaceContainerLow,
        titleContentColor = MaterialTheme.colorScheme.onSurface,
        textContentColor = MaterialTheme.colorScheme.onSurfaceVariant,
        properties = DialogProperties(dismissOnBackPress = onDismiss != null, dismissOnClickOutside = onDismiss != null),
    )
}
