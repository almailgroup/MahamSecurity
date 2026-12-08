package solutions.maham.feature.shifting

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import solutions.maham.R
import solutions.maham.core.shifting.ShiftingPrerequisite
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.EmptyState

/**
 * Shown in place of a list the role may not open. A tab of the bottom bar has nowhere to go
 * back to, so it shows the words without the button.
 */
@Composable
internal fun NoAccessState(onBack: (() -> Unit)?, modifier: Modifier = Modifier) {
    if (onBack != null) {
        AccessDeniedState(onGoBack = onBack, modifier = modifier)
    } else {
        EmptyState(
            title = stringResource(R.string.access_denied),
            message = stringResource(R.string.you_dont_have_permission_to_access_this_page),
            icon = painterResource(R.drawable.ic_info),
            modifier = modifier,
        )
    }
}

/** The words of a missing site, as the shift and instruction banners list it. */
@Composable
internal fun ShiftingPrerequisite.text(): String = stringResource(
    when (this) {
        ShiftingPrerequisite.ADD_SITE -> R.string.guard_prerequisite_add_site
        ShiftingPrerequisite.INACTIVE_SITE -> R.string.guard_prerequisite_inactive_site
    },
)

/** A line under a field: why it cannot be chosen yet, or what it lacks. */
@Composable
internal fun FieldHint(text: String, modifier: Modifier = Modifier, isError: Boolean = false) {
    Text(
        text = text,
        modifier = modifier,
        style = MaterialTheme.typography.bodySmall,
        color = if (isError) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant,
    )
}
