package solutions.maham.designsystem.component

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import solutions.maham.R
import solutions.maham.designsystem.text.ErrorText
import solutions.maham.designsystem.text.asString
import solutions.maham.designsystem.text.toErrorText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** Fills its area with a spinner while the first content of a screen loads. */
@Composable
fun LoadingState(modifier: Modifier = Modifier) {
    val description = stringResource(R.string.loading)
    Box(modifier = modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        CircularProgressIndicator(modifier = Modifier.semantics { contentDescription = description })
    }
}

/**
 * Fills its area when a list or a screen has nothing to show.
 *
 * @param action usually one [PrimaryButton] that creates the first item.
 */
@Composable
fun EmptyState(
    title: String,
    modifier: Modifier = Modifier,
    message: String? = null,
    icon: Painter = painterResource(R.drawable.ic_instruction),
    action: (@Composable () -> Unit)? = null,
) {
    StateLayout(icon = icon, title = title, message = message, modifier = modifier, action = action)
}

/**
 * The empty state of a list, which is never a dead end. A list that is empty because of its
 * filter or search says so and offers "Clear"; any other empty list offers its main action, such
 * as "Add Complaint", next to the same button at the foot of the screen.
 *
 * @param isFiltered a filter or a search is applied; with [onClear] the list then says that
 *   nothing matches instead of [title].
 * @param onClear takes the filter and the search out.
 * @param actionText the words of the list's main action; null for a list without one.
 */
@Composable
fun EmptyListState(
    title: String,
    icon: Painter,
    modifier: Modifier = Modifier,
    message: String? = null,
    isFiltered: Boolean = false,
    onClear: (() -> Unit)? = null,
    actionText: String? = null,
    onAction: () -> Unit = {},
    actionIcon: Painter = painterResource(R.drawable.ic_add),
) {
    if (isFiltered && onClear != null) {
        EmptyState(
            title = stringResource(R.string.empty_list_no_matches),
            icon = painterResource(R.drawable.ic_search),
            modifier = modifier,
            action = {
                SecondaryButton(text = stringResource(R.string.clear), onClick = onClear, leadingIcon = painterResource(R.drawable.ic_close_circle))
            },
        )
    } else {
        EmptyState(
            title = title,
            message = message,
            icon = icon,
            modifier = modifier,
            action = actionText?.let { text -> { PrimaryButton(text = text, onClick = onAction, leadingIcon = actionIcon) } },
        )
    }
}

/**
 * Fills its area when a screen could not load.
 *
 * @param onRetry shows a "Try Again" button; null when trying again cannot help.
 */
@Composable
fun ErrorState(
    error: ErrorText,
    modifier: Modifier = Modifier,
    onRetry: (() -> Unit)? = null,
) {
    StateLayout(
        icon = painterResource(R.drawable.ic_info),
        title = error.title.asString(),
        message = error.message.asString(),
        modifier = modifier,
        isError = true,
        action = onRetry?.let { retry ->
            { PrimaryButton(text = stringResource(R.string.try_again_button_label), onClick = retry) }
        },
    )
}

/** The same for a caught failure, worded as the rest of the app words it. */
@Composable
fun ErrorState(
    error: Throwable,
    modifier: Modifier = Modifier,
    onRetry: (() -> Unit)? = null,
) {
    ErrorState(error = error.toErrorText(), modifier = modifier, onRetry = onRetry)
}

/**
 * Shown in place of a screen the signed-in role may not open.
 *
 * @param onGoBack on a pushed screen, go back; on a tab, select the Home tab.
 */
@Composable
fun AccessDeniedState(onGoBack: () -> Unit, modifier: Modifier = Modifier) {
    StateLayout(
        icon = painterResource(R.drawable.ic_info),
        title = stringResource(R.string.access_denied),
        message = stringResource(R.string.you_dont_have_permission_to_access_this_page),
        modifier = modifier,
        action = { SecondaryButton(text = stringResource(R.string.go_back), onClick = onGoBack) },
    )
}

@Composable
private fun StateLayout(
    icon: Painter,
    title: String,
    message: String?,
    modifier: Modifier = Modifier,
    isError: Boolean = false,
    action: (@Composable () -> Unit)? = null,
) {
    val colors = MaterialTheme.colorScheme
    // Scrollable for two reasons: at large text sizes the content can be taller than the
    // screen, and pull-to-refresh needs something that scrolls.
    Column(
        modifier = modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(Spacing.xLarge),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(
            modifier = Modifier
                .size(72.dp)
                .background(if (isError) colors.errorContainer else colors.secondaryContainer, CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                painter = icon,
                contentDescription = null,
                modifier = Modifier.size(32.dp),
                tint = if (isError) colors.error else colors.onSecondaryContainer,
            )
        }
        Spacer(Modifier.height(Spacing.normal))
        Text(
            text = title,
            modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
            style = MaterialTheme.typography.titleLarge,
            color = colors.onSurface,
            textAlign = TextAlign.Center,
        )
        if (message != null) {
            Spacer(Modifier.height(Spacing.small))
            Text(
                text = message,
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                style = MaterialTheme.typography.bodyMedium,
                color = colors.onSurfaceVariant,
                textAlign = TextAlign.Center,
            )
        }
        if (action != null) {
            Spacer(Modifier.height(Spacing.xLarge))
            action()
        }
    }
}
