package solutions.maham.designsystem.component

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import solutions.maham.R
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

private val ButtonPadding = PaddingValues(horizontal = Spacing.normal, vertical = Spacing.medium)

/**
 * The main action of a screen or a dialog. Pass `Modifier.fillMaxWidth()` for the full-width
 * button at the foot of a form.
 *
 * @param loading shows a spinner in place of the label and ignores taps; the button keeps its
 *   size and colour, so the layout does not jump while a request runs.
 * @param destructive draws the button in the error colour, for delete and sign-out.
 */
@Composable
fun PrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    destructive: Boolean = false,
    leadingIcon: Painter? = null,
) {
    val colors = MaterialTheme.colorScheme
    Button(
        onClick = { if (!loading) onClick() },
        modifier = modifier.heightIn(min = Sizes.touchTarget).loadingState(loading),
        enabled = enabled,
        shape = MaterialTheme.shapes.small,
        colors = ButtonDefaults.buttonColors(
            containerColor = if (destructive) colors.error else colors.primary,
            contentColor = if (destructive) colors.onError else colors.onPrimary,
            disabledContainerColor = colors.onSurface.copy(alpha = 0.12f),
            disabledContentColor = colors.onSurfaceVariant,
        ),
        contentPadding = ButtonPadding,
    ) {
        ButtonContent(text, loading, leadingIcon)
    }
}

/** The second choice next to a [PrimaryButton]: outlined, on the card colour. */
@Composable
fun SecondaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    leadingIcon: Painter? = null,
) {
    val colors = MaterialTheme.colorScheme
    OutlinedButton(
        onClick = { if (!loading) onClick() },
        modifier = modifier.heightIn(min = Sizes.touchTarget).loadingState(loading),
        enabled = enabled,
        shape = MaterialTheme.shapes.small,
        colors = ButtonDefaults.outlinedButtonColors(
            containerColor = colors.surfaceContainerLowest,
            contentColor = colors.onSurface,
            disabledContentColor = colors.onSurfaceVariant,
        ),
        border = BorderStroke(1.dp, if (enabled) colors.onSurfaceVariant else colors.outlineVariant),
        contentPadding = ButtonPadding,
    ) {
        ButtonContent(text, loading, leadingIcon)
    }
}

/** A low-emphasis action: "Forgot password?", "Cancel", "Retry". */
@Composable
fun MahamTextButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    destructive: Boolean = false,
) {
    val colors = MaterialTheme.colorScheme
    TextButton(
        onClick = { if (!loading) onClick() },
        modifier = modifier.heightIn(min = Sizes.touchTarget).loadingState(loading),
        enabled = enabled,
        shape = MaterialTheme.shapes.small,
        colors = ButtonDefaults.textButtonColors(contentColor = if (destructive) colors.error else colors.primary),
    ) {
        ButtonContent(text, loading, leadingIcon = null)
    }
}

@Composable
private fun Modifier.loadingState(loading: Boolean): Modifier {
    if (!loading) return this
    val description = stringResource(R.string.loading)
    return semantics { stateDescription = description }
}

@Composable
private fun ButtonContent(text: String, loading: Boolean, leadingIcon: Painter?) {
    Box(contentAlignment = Alignment.Center) {
        // The label stays in the layout while loading, so the button keeps its width and a
        // screen reader still names it.
        Row(
            modifier = Modifier.alpha(if (loading) 0f else 1f),
            horizontalArrangement = Arrangement.spacedBy(Spacing.small),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (leadingIcon != null) {
                Icon(leadingIcon, contentDescription = null, modifier = Modifier.size(20.dp))
            }
            Text(text, style = MaterialTheme.typography.labelLarge, textAlign = TextAlign.Center)
        }
        if (loading) {
            CircularProgressIndicator(
                modifier = Modifier.size(20.dp),
                color = LocalContentColor.current,
                strokeWidth = 2.dp,
            )
        }
    }
}
