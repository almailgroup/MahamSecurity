package solutions.maham.designsystem.message

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Snackbar
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material3.SnackbarVisuals
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.flow.Flow
import solutions.maham.R
import solutions.maham.designsystem.text.resolve
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.designsystem.theme.TINT_ALPHA
import solutions.maham.designsystem.theme.contrast

private class MessageVisuals(
    override val message: String,
    val kind: MessageKind,
    override val actionLabel: String?,
) : SnackbarVisuals {
    override val withDismissAction: Boolean = false

    // A message with a button stays long enough to reach the button.
    override val duration: SnackbarDuration =
        if (kind == MessageKind.ERROR || actionLabel != null) SnackbarDuration.Long else SnackbarDuration.Short
}

/** Feeds [messages] into [hostState] while the app is in front, one at a time. */
@Composable
fun MessageEffect(messages: Flow<AppMessage>, hostState: SnackbarHostState) {
    val lifecycleOwner = LocalLifecycleOwner.current
    val resources by rememberUpdatedState(LocalResources.current)
    LaunchedEffect(messages, hostState, lifecycleOwner) {
        lifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
            messages.collect { message ->
                val visuals = MessageVisuals(
                    message = message.text.resolve(resources),
                    kind = message.kind,
                    actionLabel = message.action?.label?.resolve(resources),
                )
                if (hostState.showSnackbar(visuals) == SnackbarResult.ActionPerformed) message.action?.perform?.invoke()
            }
        }
    }
}

/** Draws the messages of [hostState] in the MAHAM look, with an icon for the kind of message. */
@Composable
fun MahamSnackbarHost(hostState: SnackbarHostState, modifier: Modifier = Modifier) {
    SnackbarHost(hostState = hostState, modifier = modifier) { data ->
        val kind = (data.visuals as? MessageVisuals)?.kind ?: MessageKind.INFO
        val colors = MaterialTheme.colorScheme
        val status = MahamTheme.status
        val (icon, kindColor) = when (kind) {
            MessageKind.INFO -> R.drawable.ic_info to status.info
            MessageKind.SUCCESS -> R.drawable.ic_tick to status.success
            MessageKind.ERROR -> R.drawable.ic_close_circle to status.danger
        }
        val actionLabel = data.visuals.actionLabel
        Snackbar(
            modifier = Modifier.padding(Spacing.medium),
            action = actionLabel?.let { label ->
                {
                    TextButton(
                        onClick = data::performAction,
                        modifier = Modifier.heightIn(min = Sizes.buttonHeight),
                        shape = MaterialTheme.shapes.small,
                        // A tinted shape, so the action reads as a button and not as part of the message.
                        colors = ButtonDefaults.textButtonColors(
                            containerColor = colors.inversePrimary.copy(alpha = TINT_ALPHA),
                            contentColor = colors.inversePrimary,
                        ),
                    ) {
                        Text(label, style = MahamTheme.controlType.button)
                    }
                }
            },
            shape = MaterialTheme.shapes.small,
            containerColor = colors.inverseSurface,
            contentColor = colors.inverseOnSurface,
        ) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(
                    painter = painterResource(icon),
                    contentDescription = null,
                    modifier = Modifier.size(20.dp),
                    // The state colour where it can be told from the background, else the text colour.
                    tint = if (contrast(kindColor, colors.inverseSurface) >= 3f) kindColor else colors.inverseOnSurface,
                )
                Text(data.visuals.message)
            }
        }
    }
}
